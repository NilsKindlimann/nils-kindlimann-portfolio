// Mailer: ohne SMTP aus; mit Transport Benachrichtigung (Antworten an die Person) und Bestätigung
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMailer } from '../server/mailer.js';

test('ohne SMTP-Variablen oder ohne Passwort kein Mailer', () => {
  assert.equal(createMailer({}), null);
  assert.equal(createMailer({ SMTP_HOST: 'h', SMTP_USER: 'u', CONTACT_TO: 't' }), null);
});

test('Benachrichtigung an CONTACT_TO, Bestätigung an die Person', async () => {
  const mails = [];
  const m = createMailer({ CONTACT_TO: 'nils@example.ch', CONTACT_FROM: 'hallo@example.ch' }, { transport: { sendMail: async (x) => mails.push(x) } });
  const msg = { name: 'Anna Muster', email: 'anna@example.ch', message: 'Hallo\nzweite Zeile' };
  await m.notify(msg);
  await m.confirm(msg);
  assert.equal(mails[0].to, 'nils@example.ch');
  assert.match(mails[0].replyTo, /anna@example\.ch/);
  assert.equal(mails[1].to, 'anna@example.ch');
  assert.match(mails[1].text, /Hallo Anna/);
  assert.match(mails[1].text, /> zweite Zeile/);
});

test('Thema aus dem Chat: Betreff und persönlicher Satz', async () => {
  const mails = [];
  const m = createMailer({ CONTACT_TO: 'nils@example.ch', CONTACT_FROM: 'hallo@example.ch' }, { transport: { sendMail: async (x) => mails.push(x) } });
  const msg = { name: 'Anna Muster', email: 'anna@example.ch', message: 'Hallo zusammen', topic: 'project' };
  await m.notify(msg);
  await m.confirm(msg);
  assert.equal(mails[0].subject, 'Projekt: Neue Nachricht von Anna Muster');
  assert.match(mails[1].text, /Projektanfrage/);
});
