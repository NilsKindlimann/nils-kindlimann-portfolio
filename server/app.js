// Express-App: JSON-API unter /api und (in Produktion) die gebaute Website aus dist/.
// Fehler, die Besucher sehen, tragen einen `code`: der Browser übersetzt ihn (src/lang/<code>/errors.js), `error` bleibt deutsch.
import express from 'express';
import { existsSync } from 'node:fs';
import { timingSafeEqual } from 'node:crypto';
import { validateContact, validateNote, rateLimiter } from './validate.js';
import { createCaptcha } from './captcha.js';
import { REELS } from '../src/content.js';

export function createApp({ db, distDir, adminToken = process.env.ADMIN_TOKEN, log = console, mailer = null, captcha = createCaptcha(), cap = null, contactMax = 5, notesMax = 4, notesPendingMax = 300 }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // hinter dem Proxy von Coolify die echte IP verwenden
  // Gezeichnete Notizen sind grösser als Formulare: eigener Parser vor dem allgemeinen (der überspringt dann)
  app.use('/api/notes', express.json({ limit: '64kb' }));
  app.use('/api', express.json({ limit: '16kb' }));

  const contactLimit = rateLimiter({ max: contactMax, windowMs: 10 * 60_000 });
  const petLimit = rateLimiter({ max: 20, windowMs: 60_000 });
  const foundLimit = rateLimiter({ max: 3, windowMs: 60 * 60_000 }); // Quest: höchstens 3 Funde pro Stunde und IP
  const likeLimit = rateLimiter({ max: 40, windowMs: 10 * 60_000 });
  const captchaLimit = rateLimiter({ max: 30, windowMs: 10 * 60_000 });
  const notesLimit = rateLimiter({ max: notesMax, windowMs: 10 * 60_000 });
  const fail = (res, e) => {
    log.error(e);
    res.status(503).json({ error: 'Datenbank gerade nicht erreichbar.', code: 'db' });
  };
  // Admin-Endpunkte nur mit ADMIN_TOKEN (Authorization: Bearer …). Ohne Token gibt es sie nicht (404).
  const isAdmin = (req) => {
    const m = /^Bearer (.+)$/.exec(req.get('authorization') ?? '');
    const given = Buffer.from(m ? m[1] : '');
    const want = Buffer.from(adminToken ?? '');
    return Boolean(adminToken) && given.length === want.length && timingSafeEqual(given, want);
  };
  const requireAdmin = (req, res, next) => (isAdmin(req) ? next() : res.status(404).json({ error: 'Nicht gefunden.' }));

  app.get('/api/health', async (req, res) => {
    let dbOk = false;
    try {
      dbOk = await db.ping();
    } catch { /* Status unten */ }
    res.status(dbOk ? 200 : 503).json({ ok: dbOk, db: dbOk });
  });

  app.get('/api/videos', async (req, res) => {
    try {
      res.set('Cache-Control', 'public, max-age=60');
      res.json(await db.videos());
    } catch (e) {
      fail(res, e);
    }
  });

  // Captcha fürs Kontaktformular: Add Captcha (Cap), wenn eingerichtet, sonst die signierte Rechenaufgabe
  app.get('/api/captcha', (req, res) => {
    if (!captchaLimit(req.ip)) return res.status(429).json({ error: 'Zu viele Anfragen. Bitte später nochmal.', code: 'many' });
    res.set('Cache-Control', 'no-store');
    res.json(cap ? { type: 'cap', endpoint: cap.endpoint } : { type: 'math', ...captcha.issue() });
  });

  app.post('/api/contact', async (req, res) => {
    if (!contactLimit(req.ip)) return res.status(429).json({ error: 'Zu viele Nachrichten. Bitte später nochmal.', code: 'manyMessages' });
    const r = validateContact(req.body);
    if (!r.ok) return res.status(400).json({ error: 'Bitte die markierten Felder prüfen.', code: 'fields', fields: r.errors });
    if (r.bot) return res.status(201).json({ ok: true }); // Bots bekommen eine Erfolgsmeldung, gespeichert wird nichts
    if (cap) {
      const v = await cap.verify(req.body.capToken);
      if (v === 'unavailable') return res.status(503).json({ error: 'Die Prüfung ist gerade nicht erreichbar. Bitte später nochmal.', code: 'capDown' });
      if (v !== 'passed') return res.status(400).json({ error: 'Die Prüfung hat nicht geklappt.', code: 'capFailed', fields: { captcha: 'Die Prüfung hat nicht geklappt.' } });
    } else {
      const c = captcha.verify(req.body.captchaToken, req.body.captchaAnswer);
      if (!c.ok) return res.status(400).json({ error: c.error, code: c.code, fields: { captcha: c.error } });
    }
    // Speichern und Mail an Nils: es reicht, wenn eins davon klappt
    let stored = false;
    let notified = false;
    try { await db.addMessage(r.value); stored = true; } catch (e) { log.error(e); }
    if (mailer) {
      try { await mailer.notify(r.value); notified = true; } catch (e) { log.error(e); }
    }
    if (!stored && !notified) return res.status(503).json({ error: 'Gerade nicht erreichbar. Bitte später nochmal.', code: 'down' });
    let confirmed = false;
    if (mailer) {
      try { await mailer.confirm(r.value); confirmed = true; } catch (e) { log.error(e); }
    }
    res.status(201).json({ ok: true, confirmation: confirmed });
  });

  app.get('/api/cat', async (req, res) => {
    try {
      res.json({ pets: await db.counter('cat_pets') });
    } catch (e) {
      fail(res, e);
    }
  });
  app.post('/api/cat/pet', async (req, res) => {
    try {
      const pets = petLimit(req.ip) ? await db.increment('cat_pets') : await db.counter('cat_pets');
      res.json({ pets });
    } catch (e) {
      fail(res, e);
    }
  });

  // Quest «Wo ist Hope?»: wie viele Besucher Hope schon gefunden haben (zählt nur, kein Tracking)
  app.post('/api/hope/found', async (req, res) => {
    try {
      const found = foundLimit(req.ip) ? await db.increment('hope_found') : await db.counter('hope_found');
      res.json({ found });
    } catch (e) {
      fail(res, e);
    }
  });

  // NK Reels: Likes zählen (nur bekannte IDs, kein Tracking). Wer schon geliked hat, merkt sich der Browser.
  const reelKey = (id) => `reel_like:${id}`;
  app.get('/api/reels/likes', async (req, res) => {
    try {
      const all = await db.counters(REELS.map((r) => reelKey(r.id)));
      res.set('Cache-Control', 'no-store');
      res.json(Object.fromEntries(REELS.map((r) => [r.id, all[reelKey(r.id)] ?? 0])));
    } catch (e) {
      fail(res, e);
    }
  });
  const changeLike = (change) => async (req, res) => {
    if (!REELS.some((r) => r.id === req.params.id)) return res.status(404).json({ error: 'Nicht gefunden.' });
    if (!likeLimit(req.ip)) return res.status(429).json({ error: 'Zu viele Likes. Bitte später nochmal.' });
    try {
      res.json({ likes: await db[change](reelKey(req.params.id)) });
    } catch (e) {
      fail(res, e);
    }
  };
  app.post('/api/reels/:id/like', changeLike('increment'));
  app.delete('/api/reels/:id/like', changeLike('decrement'));

  // Nachrichten lesen: nur mit ADMIN_TOKEN
  app.get('/api/messages', requireAdmin, async (req, res) => {
    try {
      res.json(await db.messages());
    } catch (e) {
      fail(res, e);
    }
  });

  // Gästebuch: Notiz einreichen. Öffentlich wird sie erst nach Freigabe, darum kein Captcha.
  app.post('/api/notes', async (req, res) => {
    if (!notesLimit(req.ip)) return res.status(429).json({ error: 'Zu viele Notizen. Bitte später nochmal.' });
    const r = validateNote(req.body);
    if (!r.ok) return res.status(400).json({ error: r.error });
    let note;
    try {
      if ((await db.countNotes('pending')) >= notesPendingMax) return res.status(503).json({ error: 'Gästebuch ist gerade voll. Bitte später nochmal.' });
      note = await db.addNote(r.value);
    } catch (e) {
      return fail(res, e);
    }
    // Mail an Nils im Hintergrund: ein langsamer oder kaputter SMTP-Server bremst die Antwort nicht
    if (mailer?.notifyNote) Promise.resolve().then(() => mailer.notifyNote({ id: note.id })).catch((e) => log.error(e));
    res.status(201).json({ id: note.id, status: 'pending' });
  });

  // Freigegebene Notizen für die Pinnwand, neueste zuerst
  app.get('/api/notes', async (req, res) => {
    try {
      const rows = await db.notes('approved', 40);
      res.set('Cache-Control', 'public, max-age=60');
      res.json(rows.map(({ id, bg, strokes, created_at }) => ({ id, bg, strokes, created_at })));
    } catch (e) {
      fail(res, e);
    }
  });

  // Notizen prüfen (Seite /admin.html)
  const STATUSES = ['pending', 'approved', 'rejected'];
  const noteId = (req) => (/^[1-9]\d{0,9}$/.test(req.params.id) && Number(req.params.id) <= 2147483647 ? Number(req.params.id) : null);
  app.get('/api/admin/notes', requireAdmin, async (req, res) => {
    const status = req.query.status ?? 'pending';
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Unbekannter Status.' });
    try {
      res.set('Cache-Control', 'no-store');
      res.json(await db.notes(status, 200));
    } catch (e) {
      fail(res, e);
    }
  });
  app.post('/api/admin/notes/:id', requireAdmin, async (req, res) => {
    const id = noteId(req);
    const status = req.body?.status;
    if (!id) return res.status(404).json({ error: 'Nicht gefunden.' });
    if (status !== 'approved' && status !== 'rejected') return res.status(400).json({ error: 'Status muss approved oder rejected sein.' });
    try {
      const note = await db.setNoteStatus(id, status);
      if (!note) return res.status(404).json({ error: 'Nicht gefunden.' });
      res.json(note);
    } catch (e) {
      fail(res, e);
    }
  });
  app.delete('/api/admin/notes/:id', requireAdmin, async (req, res) => {
    const id = noteId(req);
    if (!id) return res.status(404).json({ error: 'Nicht gefunden.' });
    try {
      if (!(await db.deleteNote(id))) return res.status(404).json({ error: 'Nicht gefunden.' });
      res.status(204).end();
    } catch (e) {
      fail(res, e);
    }
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Nicht gefunden.' }));

  // Gebaute Website ausliefern (nur wenn dist/ existiert, also in Produktion)
  if (distDir && existsSync(distDir)) {
    app.use(express.static(distDir, { index: 'index.html', maxAge: '1h', setHeaders: (res, p) => {
      if (p.includes('/assets/')) res.set('Cache-Control', 'public, max-age=31536000, immutable');
      // HTML immer neu prüfen, sonst sieht man nach einem Deploy bis zu 1 h die alte Version
      else if (p.endsWith('.html')) res.set('Cache-Control', 'no-cache');
    } }));
    // Fehlende Dateien (Bild, Modell, Skript …) sind ein echtes 404, nicht die Startseite mit Status 200
    app.get(/^(?!\/api\/).*\.[a-z0-9]{2,5}$/i, (req, res) => res.status(404).type('text').send('Nicht gefunden.'));
    app.get(/^(?!\/api\/).*/, (req, res) => res.set('Cache-Control', 'no-cache').sendFile('index.html', { root: distDir }));
  }

  // Ungültiges JSON und andere Fehler
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Ungültiges JSON.', code: 'server' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Anfrage zu gross.', code: 'large' });
    log.error(err);
    res.status(500).json({ error: 'Serverfehler.', code: 'server' });
  });
  return app;
}
