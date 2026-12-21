// Gästebuch-Notizen: Validierung, Einreichen, Pinnwand und Freigabe, mit Fake-Datenbank im Speicher.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';
import { createMailer } from '../server/mailer.js';
import { validateNote } from '../server/validate.js';

// ---- Validierung ----
const line = (n = 3, c = 0, w = 1) => ({ c, w, p: Array.from({ length: n * 2 }, (_, i) => (i * 7) % 256) });
const note = (over = {}) => ({ bg: 0, strokes: [line()], ...over });

test('validateNote akzeptiert eine gültige Notiz und entfernt fremde Felder', () => {
  const r = validateNote({ bg: 2, extra: 'x', strokes: [{ c: 3, w: 2, p: [0, 0, 255, 255], hack: 1 }, { c: 1, w: 0, p: [10, 10] }] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { bg: 2, strokes: [{ c: 3, w: 2, p: [0, 0, 255, 255] }, { c: 1, w: 0, p: [10, 10] }] });
});

test('validateNote lehnt falsche Typen ab', () => {
  for (const b of [undefined, null, 'x', [], 42]) assert.equal(validateNote(b).ok, false);
  assert.equal(validateNote(note({ bg: '1' })).ok, false);
  assert.equal(validateNote(note({ bg: 1.5 })).ok, false);
  assert.equal(validateNote(note({ strokes: 'x' })).ok, false);
  assert.equal(validateNote(note({ strokes: [null] })).ok, false);
  assert.equal(validateNote(note({ strokes: [{ c: 0, w: 0, p: '1,2,3,4,5,6' }] })).ok, false);
  assert.equal(validateNote(note({ strokes: [{ c: 0, w: 0, p: [1, 2, 3, '4', 5, 6] }] })).ok, false);
  assert.equal(validateNote(note({ strokes: [{ c: true, w: 0, p: [1, 2, 3, 4, 5, 6] }] })).ok, false);
  assert.equal(validateNote(note({ strokes: [{ c: 0, w: 0, p: [1, 2, 3, 4, 5, 6.5] }] })).ok, false);
});

test('validateNote lehnt Werte ausserhalb des Bereichs ab', () => {
  assert.equal(validateNote(note({ bg: 3 })).ok, false);
  assert.equal(validateNote(note({ bg: -1 })).ok, false);
  assert.equal(validateNote(note({ strokes: [line(3, 4)] })).ok, false);
  assert.equal(validateNote(note({ strokes: [line(3, 0, 3)] })).ok, false);
  assert.equal(validateNote(note({ strokes: [{ c: 0, w: 0, p: [0, 0, 256, 0, 1, 1] }] })).ok, false);
  assert.equal(validateNote(note({ strokes: [{ c: 0, w: 0, p: [0, 0, -1, 0, 1, 1] }] })).ok, false);
});

test('validateNote: ungerade Länge, zu viele Punkte und Striche, leer', () => {
  assert.equal(validateNote(note({ strokes: [{ c: 0, w: 0, p: [1, 2, 3, 4, 5] }] })).ok, false);
  assert.equal(validateNote(note({ strokes: [{ c: 0, w: 0, p: [] }, line()] })).ok, false);
  assert.equal(validateNote(note({ strokes: [line(4000)] })).ok, true);
  assert.equal(validateNote(note({ strokes: [line(4000), line(1)] })).ok, false);
  assert.equal(validateNote(note({ strokes: Array.from({ length: 80 }, () => line(1)) })).ok, true);
  assert.equal(validateNote(note({ strokes: Array.from({ length: 81 }, () => line(1)) })).ok, false);
  assert.equal(validateNote(note({ strokes: [] })).ok, false);
  assert.equal(validateNote(note({ strokes: [line(1), line(1)] })).ok, false); // nur 2 Punkte
  assert.equal(validateNote(note({ strokes: [line(1), line(1), line(1)] })).ok, true);
  assert.match(validateNote(note({ strokes: [] })).error, /leer/);
});

// ---- API ----
const store = { notes: [], down: false };
let nextId = 1;
const check = () => { if (store.down) throw new Error('db down'); };
const db = {
  ping: async () => true,
  messages: async () => [],
  addNote: async (n) => { check(); const row = { id: nextId++, ...structuredClone(n), status: 'pending', created_at: new Date(Date.now() + nextId), reviewed_at: null }; store.notes.push(row); return { id: row.id, status: row.status }; },
  notes: async (status, limit) => { check(); return store.notes.filter((n) => n.status === status).sort((a, b) => b.created_at - a.created_at).slice(0, limit); },
  countNotes: async (status) => { check(); return store.notes.filter((n) => n.status === status).length; },
  setNoteStatus: async (id, status) => { check(); const n = store.notes.find((x) => x.id === id); if (!n) return null; n.status = status; n.reviewed_at = new Date(); return { id, status }; },
  deleteNote: async (id) => { check(); const i = store.notes.findIndex((x) => x.id === id); if (i < 0) return false; store.notes.splice(i, 1); return true; },
};
const quiet = { error() {} };
const mails = [];
const mailer = { notify: async () => {}, confirm: async () => {}, notifyNote: async (n) => mails.push(n.id) };
const auth = { authorization: 'Bearer geheim' };
let server;
let base;
const listen = async (opts) => {
  const s = createApp({ db, mailer, adminToken: 'geheim', log: quiet, ...opts }).listen(0);
  await new Promise((r) => s.once('listening', r));
  return [s, `http://127.0.0.1:${s.address().port}`];
};
before(async () => { [server, base] = await listen({ notesMax: 1000 }); });
after(() => server.close());

const req = (method, path, body, headers = {}, b = base) =>
  fetch(b + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });

test('POST /api/notes speichert als pending, ohne fremde Felder, und meldet es per Mail', async () => {
  mails.length = 0;
  const r = await req('POST', '/api/notes', { ...note({ bg: 1 }), name: 'x', status: 'approved' });
  assert.equal(r.status, 201);
  const body = await r.json();
  assert.equal(body.status, 'pending');
  const row = store.notes.find((n) => n.id === body.id);
  assert.equal(row.status, 'pending');
  assert.equal(row.name, undefined);
  assert.equal(row.bg, 1);
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(mails, [body.id]);
});

test('POST /api/notes: grosse gültige Notiz geht (eigener 64-kb-Parser), zu grosse gibt 413', async () => {
  const big = note({ strokes: Array.from({ length: 10 }, () => line(400)) }); // 4000 Punkte, gut 16 kb
  assert.ok(JSON.stringify(big).length > 16 * 1024);
  assert.equal((await req('POST', '/api/notes', big)).status, 201);
  const huge = note({ strokes: [{ c: 0, w: 0, p: Array(40000).fill(255) }] });
  assert.equal((await req('POST', '/api/notes', huge)).status, 413);
});

test('POST /api/notes lehnt Ungültiges mit 400 und deutscher Meldung ab', async () => {
  const r = await req('POST', '/api/notes', note({ strokes: [] }));
  assert.equal(r.status, 400);
  assert.match((await r.json()).error, /leer/);
  assert.equal((await req('POST', '/api/notes', '{kaputt')).status, 400);
  assert.equal((await fetch(`${base}/api/notes`, { method: 'POST', body: 'hallo' })).status, 400);
});

test('Mailfehler bremsen das Einreichen nicht', async () => {
  const [s, b] = await listen({ mailer: { notifyNote: async () => { throw new Error('smtp down'); } } });
  try {
    assert.equal((await req('POST', '/api/notes', note(), {}, b)).status, 201);
  } finally { s.close(); }
});

test('POST /api/notes: Rate-Limit 4 pro 10 Minuten', async () => {
  const [s, b] = await listen({});
  try {
    for (let i = 0; i < 4; i++) assert.equal((await req('POST', '/api/notes', note(), {}, b)).status, 201);
    assert.equal((await req('POST', '/api/notes', note(), {}, b)).status, 429);
  } finally { s.close(); }
});

test('POST /api/notes: ab 300 ausstehenden Notizen 503', async () => {
  const saved = store.notes;
  store.notes = Array.from({ length: 300 }, (_, i) => ({ id: 10_000 + i, bg: 0, strokes: [], status: 'pending', created_at: new Date() }));
  try {
    const r = await req('POST', '/api/notes', note());
    assert.equal(r.status, 503);
    assert.match((await r.json()).error, /Gästebuch ist gerade voll/);
    assert.equal(store.notes.length, 300);
  } finally { store.notes = saved; }
});

test('ohne Datenbank: 503 statt Absturz', async () => {
  store.down = true;
  try {
    assert.equal((await req('POST', '/api/notes', note())).status, 503);
    assert.equal((await fetch(`${base}/api/notes`)).status, 503);
  } finally { store.down = false; }
});

test('Admin: ohne oder mit falschem Token 404', async () => {
  for (const h of [{}, { authorization: 'Bearer falsch!' }, { authorization: 'Bearer geheimX' }, { authorization: 'geheim ' }]) {
    assert.equal((await fetch(`${base}/api/admin/notes`, { headers: h })).status, 404);
    assert.equal((await req('POST', '/api/admin/notes/1', { status: 'approved' }, h)).status, 404);
    assert.equal((await req('DELETE', '/api/admin/notes/1', undefined, h)).status, 404);
  }
  // ohne konfiguriertes ADMIN_TOKEN gibt es die Admin-Endpunkte gar nicht
  const [s, b] = await listen({ adminToken: '' });
  try {
    assert.equal((await fetch(`${b}/api/admin/notes`, { headers: { authorization: 'Bearer ' } })).status, 404);
  } finally { s.close(); }
});

test('Freigabe: nur freigegebene Notizen sind öffentlich; ablehnen und löschen', async () => {
  store.notes = [];
  const ids = [];
  for (let i = 0; i < 3; i++) ids.push((await (await req('POST', '/api/notes', note({ bg: i }))).json()).id);
  const pub = async () => (await fetch(`${base}/api/notes`)).json();
  assert.deepEqual(await pub(), []);

  const pending = await (await fetch(`${base}/api/admin/notes?status=pending`, { headers: auth })).json();
  assert.equal(pending.length, 3);
  assert.equal((await fetch(`${base}/api/admin/notes?status=bogus`, { headers: auth })).status, 400);

  const ok = await req('POST', `/api/admin/notes/${ids[0]}`, { status: 'approved' }, auth);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).status, 'approved');
  assert.equal((await req('POST', `/api/admin/notes/${ids[1]}`, { status: 'rejected' }, auth)).status, 200);
  assert.equal((await req('POST', `/api/admin/notes/${ids[2]}`, { status: 'pending' }, auth)).status, 400);
  assert.equal((await req('POST', '/api/admin/notes/999999', { status: 'approved' }, auth)).status, 404);
  assert.equal((await req('POST', '/api/admin/notes/abc', { status: 'approved' }, auth)).status, 404);

  const r = await fetch(`${base}/api/notes`);
  assert.match(r.headers.get('cache-control'), /max-age=60/);
  const list = await r.json();
  assert.equal(list.length, 1);
  assert.deepEqual(Object.keys(list[0]).sort(), ['bg', 'created_at', 'id', 'strokes']);
  assert.equal(list[0].id, ids[0]);
  assert.equal((await (await fetch(`${base}/api/admin/notes?status=rejected`, { headers: auth })).json())[0].id, ids[1]);

  assert.equal((await req('DELETE', `/api/admin/notes/${ids[1]}`, undefined, auth)).status, 204);
  assert.equal((await req('DELETE', `/api/admin/notes/${ids[1]}`, undefined, auth)).status, 404);
  assert.equal(store.notes.length, 2);
});

test('Pinnwand: neueste zuerst, höchstens 40', async () => {
  store.notes = Array.from({ length: 45 }, (_, i) => ({ id: i + 1, bg: 0, strokes: [line()], status: 'approved', created_at: new Date(1_000_000 + i * 1000) }));
  const list = await (await fetch(`${base}/api/notes`)).json();
  assert.equal(list.length, 40);
  assert.equal(list[0].id, 45);
  store.notes = [];
});

test('Mailer: Notiz-Hinweis an CONTACT_TO mit Link zur Admin-Seite', async () => {
  const sent = [];
  const m = createMailer({ CONTACT_TO: 'nils@example.ch', CONTACT_FROM: 'hallo@example.ch', SITE_URL: 'https://example.ch/' }, { transport: { sendMail: async (x) => sent.push(x) } });
  await m.notifyNote({ id: 7 });
  assert.equal(sent[0].to, 'nils@example.ch');
  assert.equal(sent[0].subject, 'Neue Notiz wartet auf Freigabe');
  assert.match(sent[0].text, /https:\/\/example\.ch\/admin\.html/);
});
