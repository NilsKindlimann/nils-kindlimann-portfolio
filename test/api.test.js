// API-Tests mit einer Fake-Datenbank im Speicher, damit kein Postgres nötig ist.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.js';

const store = { messages: [], counters: {}, down: false };
const check = () => { if (store.down) throw new Error('db down'); };
const db = {
  ping: async () => { check(); return true; },
  videos: async () => { check(); return [{ title: 'Test', tag: 't', text: '', img: '', url: 'https://x' }]; },
  addMessage: async (m) => { check(); store.messages.push(m); return { id: store.messages.length }; },
  messages: async () => [...store.messages],
  counter: async (k) => store.counters[k] ?? 0,
  counters: async (ks) => { check(); return Object.fromEntries(ks.filter((k) => k in store.counters).map((k) => [k, store.counters[k]])); },
  decrement: async (k) => (store.counters[k] = Math.max((store.counters[k] ?? 0) - 1, 0)),
  increment: async (k) => (store.counters[k] = (store.counters[k] ?? 0) + 1),
};
const quiet = { error() {} };
const sent = [];
const mailer = { notify: async (m) => sent.push(['notify', m.email]), confirm: async (m) => sent.push(['confirm', m.email, ...(m.lang ? [m.lang] : [])]) };
// Rechenaufgabe holen und richtig lösen
async function solved() {
  const { token, prompt } = await (await fetch(`${base}/api/captcha`)).json();
  const [a, b] = prompt.split('+').map(Number);
  return { captchaToken: token, captchaAnswer: a + b };
}
let server;
let base;
before(async () => {
  server = createApp({ db, mailer, adminToken: 'geheim', log: quiet, contactMax: 50 }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const post = (path, body, headers = {}) =>
  fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });

test('health meldet die Datenbank', async () => {
  const r = await fetch(`${base}/api/health`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, db: true });
});

test('videos kommen aus der Datenbank', async () => {
  const r = await fetch(`${base}/api/videos`);
  assert.equal(r.status, 200);
  assert.equal((await r.json())[0].title, 'Test');
});

test('kontakt: Sprache der Seite kommt bis zur Bestätigung, Unbekanntes nicht', async () => {
  for (const [lang, want] of [['en', ['en']], ['xx', []]]) {
    sent.length = 0;
    await post('/api/contact', { name: 'Anna', email: 'anna@example.ch', message: 'Hello Nils, nice portfolio!', lang, ...(await solved()) });
    assert.deepEqual(sent.at(-1), ['confirm', 'anna@example.ch', ...want]);
  }
});

test('kontakt speichert gültige Nachrichten und schickt beide Mails', async () => {
  sent.length = 0;
  const r = await post('/api/contact', { name: 'Anna', email: 'anna@example.ch', message: 'Hallo Nils, schönes Portfolio!', ...(await solved()) });
  assert.equal(r.status, 201);
  assert.equal((await r.json()).confirmation, true);
  assert.equal(store.messages.at(-1).name, 'Anna');
  assert.deepEqual(sent, [['notify', 'anna@example.ch'], ['confirm', 'anna@example.ch']]);
});

test('kontakt ohne oder mit falscher Rechenaufgabe wird abgelehnt', async () => {
  const msg = { name: 'Anna', email: 'anna@example.ch', message: 'Hallo Nils, schönes Portfolio!' };
  const none = await post('/api/contact', msg);
  assert.equal(none.status, 400);
  assert.ok((await none.json()).fields.captcha);
  const c = await solved();
  const wrong = await post('/api/contact', { ...msg, captchaToken: c.captchaToken, captchaAnswer: c.captchaAnswer + 1 });
  assert.equal(wrong.status, 400);
  const forged = await post('/api/contact', { ...msg, captchaToken: c.captchaToken.replace(/.$/, 'x'), captchaAnswer: c.captchaAnswer });
  assert.equal(forged.status, 400);
});

test('kontakt lehnt ungültige Eingaben mit Feldern ab', async () => {
  const r = await post('/api/contact', { name: '', email: 'x', message: '' });
  assert.equal(r.status, 400);
  assert.ok((await r.json()).fields.email);
});

test('kontakt: Bots bekommen 201, aber nichts wird gespeichert', async () => {
  const n = store.messages.length;
  const r = await post('/api/contact', { name: 'Bot', email: 'b@spam.io', message: 'Spam spam spam spam', website: 'x' });
  assert.equal(r.status, 201);
  assert.equal(store.messages.length, n);
});

test('ungültiges JSON gibt 400', async () => {
  const r = await post('/api/contact', '{kaputt');
  assert.equal(r.status, 400);
});

test('katze zählt Streicheleinheiten', async () => {
  const a = await (await post('/api/cat/pet', {})).json();
  const b = await (await post('/api/cat/pet', {})).json();
  assert.equal(b.pets, a.pets + 1);
  assert.equal((await (await fetch(`${base}/api/cat`)).json()).pets, b.pets);
});

test('Hope gefunden: zählt, aber höchstens 3× pro Stunde und IP', async () => {
  const n = [];
  for (let i = 0; i < 4; i++) n.push((await (await post('/api/hope/found', {})).json()).found);
  assert.deepEqual(n.slice(0, 3), [n[0], n[0] + 1, n[0] + 2]);
  assert.equal(n[3], n[2], 'vierter Fund zählt nicht mehr');
});

test('nachrichten nur mit richtigem Token', async () => {
  assert.equal((await fetch(`${base}/api/messages`)).status, 404);
  assert.equal((await fetch(`${base}/api/messages`, { headers: { authorization: 'Bearer falsch!' } })).status, 404);
  const ok = await fetch(`${base}/api/messages`, { headers: { authorization: 'Bearer geheim' } });
  assert.equal(ok.status, 200);
  assert.ok(Array.isArray(await ok.json()));
});

test('ohne Datenbank: 503 statt Absturz', async () => {
  store.down = true;
  assert.equal((await fetch(`${base}/api/videos`)).status, 503);
  assert.equal((await fetch(`${base}/api/health`)).status, 503);
  store.down = false;
});

test('unbekannte API-Pfade geben 404 JSON', async () => {
  const r = await fetch(`${base}/api/gibtsnicht`);
  assert.equal(r.status, 404);
});

// Gebaute Website: fehlende Dateien sind 404, unbekannte Seiten bekommen die Startseite
test('statische Dateien: fehlende Datei = 404, Seite = index.html', async () => {
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'dist-'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>Start</title>');
  const s = createApp({ db, mailer, distDir: dir, log: quiet }).listen(0);
  await new Promise((r) => s.once('listening', r));
  const url = `http://127.0.0.1:${s.address().port}`;
  try {
    const missing = await fetch(`${url}/models/gibt-es-nicht.glb`);
    assert.equal(missing.status, 404);
    assert.doesNotMatch(await missing.text(), /<title>/);
    const page = await fetch(`${url}/irgendwo`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /<title>Start/);
    assert.equal((await fetch(`${url}/api/gibt-es-nicht`)).status, 404);
  } finally {
    s.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('reels: Like zählt, lässt sich zurücknehmen und fällt nie unter 0', async () => {
  const like = (method, id = 'usm') => fetch(`${base}/api/reels/${id}/like`, { method });
  assert.equal((await (await fetch(`${base}/api/reels/likes`)).json()).usm, 0);
  assert.deepEqual(await (await like('POST')).json(), { likes: 1 });
  assert.equal((await (await fetch(`${base}/api/reels/likes`)).json()).usm, 1);
  assert.deepEqual(await (await like('DELETE')).json(), { likes: 0 });
  assert.deepEqual(await (await like('DELETE')).json(), { likes: 0 });
  assert.equal((await like('POST', 'gibt-es-nicht')).status, 404);
});

test('reels: zu viele Likes werden gebremst', async () => {
  let last;
  for (let i = 0; i < 41; i++) last = await fetch(`${base}/api/reels/usm/like`, { method: 'POST' });
  assert.equal(last.status, 429);
});

test('mit Add Captcha (Cap) zählt nur ein geprüftes Token', async () => {
  const cap = { endpoint: 'https://captcha.example/key/', verify: async (t) => (t === 'gut' ? 'passed' : t === 'weg' ? 'unavailable' : 'failed') };
  const s = createApp({ db, mailer, cap, log: quiet, contactMax: 50 }).listen(0);
  await new Promise((r) => s.once('listening', r));
  const b = `http://127.0.0.1:${s.address().port}`;
  const send = (capToken) => fetch(`${b}/api/contact`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Anna', email: 'anna@example.ch', message: 'Hallo Nils, schönes Portfolio!', capToken }) });
  assert.deepEqual(await (await fetch(`${b}/api/captcha`)).json(), { type: 'cap', endpoint: 'https://captcha.example/key/' });
  assert.equal((await send('falsch')).status, 400);
  assert.equal((await send('weg')).status, 503);
  assert.equal((await send('gut')).status, 201);
  s.close();
});
