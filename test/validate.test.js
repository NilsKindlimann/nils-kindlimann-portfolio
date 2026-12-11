import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateContact, rateLimiter } from '../server/validate.js';

test('gültige Nachricht wird bereinigt', () => {
  const r = validateContact({ name: '  Nils ', email: 'Nils@Example.CH ', message: 'Hallo, ich hätte ein Projekt.' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { name: 'Nils', email: 'nils@example.ch', message: 'Hallo, ich hätte ein Projekt.' });
  assert.equal(r.bot, false);
});

test('fehlende und falsche Felder geben Fehler pro Feld', () => {
  const r = validateContact({ name: 'N', email: 'keine-mail', message: 'kurz' });
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), ['email', 'message', 'name']);
});

test('kein Objekt oder falsche Typen werfen nicht', () => {
  assert.equal(validateContact(null).ok, false);
  assert.equal(validateContact({ name: 42, email: [], message: {} }).ok, false);
});

test('ausgefüllter Honigtopf wird als Bot erkannt', () => {
  const r = validateContact({ name: 'Bot', email: 'bot@spam.io', message: 'Buy cheap stuff now!!', website: 'http://spam' });
  assert.equal(r.bot, true);
});

test('Rate-Limit sperrt nach max Anfragen und gibt nach dem Fenster wieder frei', () => {
  let t = 0;
  const allow = rateLimiter({ max: 2, windowMs: 1000, now: () => t });
  assert.equal(allow('a'), true);
  assert.equal(allow('a'), true);
  assert.equal(allow('a'), false);
  assert.equal(allow('b'), true); // andere IP unabhängig
  t = 1001;
  assert.equal(allow('a'), true);
});
