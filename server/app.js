// Express-App: JSON-API unter /api und (in Produktion) die gebaute Website aus dist/.
import express from 'express';
import { existsSync } from 'node:fs';
import { timingSafeEqual } from 'node:crypto';
import { validateContact, rateLimiter } from './validate.js';

export function createApp({ db, distDir, adminToken = process.env.ADMIN_TOKEN, log = console }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // hinter dem Proxy von Coolify die echte IP verwenden
  app.use('/api', express.json({ limit: '16kb' }));

  const contactLimit = rateLimiter({ max: 5, windowMs: 10 * 60_000 });
  const petLimit = rateLimiter({ max: 20, windowMs: 60_000 });
  const fail = (res, e) => {
    log.error(e);
    res.status(503).json({ error: 'Datenbank gerade nicht erreichbar.' });
  };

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

  app.post('/api/contact', async (req, res) => {
    if (!contactLimit(req.ip)) return res.status(429).json({ error: 'Zu viele Nachrichten. Bitte später nochmal.' });
    const r = validateContact(req.body);
    if (!r.ok) return res.status(400).json({ error: 'Bitte die markierten Felder prüfen.', fields: r.errors });
    if (r.bot) return res.status(201).json({ ok: true }); // Bots bekommen eine Erfolgsmeldung, gespeichert wird nichts
    try {
      await db.addMessage(r.value);
      res.status(201).json({ ok: true });
    } catch (e) {
      fail(res, e);
    }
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

  // Nachrichten lesen: nur mit ADMIN_TOKEN (Authorization: Bearer …). Ohne Token gibt es den Endpunkt nicht.
  app.get('/api/messages', async (req, res) => {
    const given = Buffer.from((req.get('authorization') ?? '').replace(/^Bearer /, ''));
    const want = Buffer.from(adminToken ?? '');
    if (!adminToken || given.length !== want.length || !timingSafeEqual(given, want)) return res.status(404).json({ error: 'Nicht gefunden.' });
    try {
      res.json(await db.messages());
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
    app.get(/^(?!\/api\/).*/, (req, res) => res.set('Cache-Control', 'no-cache').sendFile('index.html', { root: distDir }));
  }

  // Ungültiges JSON und andere Fehler
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Ungültiges JSON.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Anfrage zu gross.' });
    log.error(err);
    res.status(500).json({ error: 'Serverfehler.' });
  });
  return app;
}
