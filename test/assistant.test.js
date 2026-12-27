// Assistent im Kontakt-Chat: Namen erkennen, Themen finden, Gesprächsplan bis zur fertigen Nachricht
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAssistant, find, fixEmail, readName } from '../src/assistant.js';

const make = () => { const a = createAssistant({ hour: 14, random: () => 0 }); a.start(); return a; };

test('Namen: erkennt Vorstellungen, aber keine Fragen oder Stimmungen', () => {
  assert.equal(readName('Hoi, ich bin anna'), 'Anna');
  assert.equal(readName('Mein Name ist Anna-Lea Müller.'), 'Anna-Lea Müller');
  assert.equal(readName('Jean-Luc'), 'Jean-Luc');
  for (const t of ['ja', 'ich bin müde', 'Was kostet das?', 'Hope', 'Wie geht es dir', 'hallo', '1234']) assert.equal(readName(t), null, t);
});

test('typische Fragen treffen das richtige Thema', () => {
  const cases = {
    'Was kostet ein Video bei dir?': 'price', 'Bist du ein Mensch oder ein Bot?': 'bot', 'Wer ist Nils?': 'who', 'Wo wohnt er?': 'place',
    'Mit welchen Programmen arbeitet er? Adobe?': 'tools', 'Hast du ein Praktikum?': 'job', 'Hast du einen Witz?': 'joke', 'Was studiert er?': 'school',
    'Ich brauche ein Logo': 'project', 'Was passiert mit meinen Daten?': 'privacy', 'Wo ist Hope?': 'hint', 'Wie wurde die Seite gebaut?': 'made',
    'Mega coole Seite!': 'praise', 'Merci vielmal': 'thanks', 'Do you speak English?': 'english', 'Gibt es Spiele?': 'game', 'wie gahts?': 'you', 'Hoi': 'hi', 'Tschüss': 'bye', 'Wie ist das Wetter?': 'weather',
  };
  for (const [q, id] of Object.entries(cases)) assert.equal(find(q)[0], id, `${q} → ${find(q)}`);
});

test('Plaudern, dann Projekt: Rückfragen landen in der Nachricht', () => {
  const a = make();
  assert.match(a.reply('Ich bin Anna').say[0], /Anna/);
  assert.match(a.reply('ganz gut, danke').say.join(' '), /führt dich/);
  assert.match(a.reply('Projekt anfragen', 'project').say[0], /Worum/);
  assert.equal(a.reply('ein kurzer Film').say.length, 2);
  a.reply('bis Ende März');
  const r = a.reply('Ein Imagefilm für unsere Bäckerei');
  assert.match(r.say[1], /Projekt: Video · Termin: bis Ende März\n\nEin Imagefilm/);
  assert.deepEqual(a.reply('Ja').done, { topic: 'project', message: 'Projekt: Video · Termin: bis Ende März\n\nEin Imagefilm für unsere Bäckerei' });
  assert.equal(a.name, 'Anna');
});

test('Nachricht prüfen: ergänzen und neu schreiben', () => {
  const a = make();
  a.reply('x', 'write');
  assert.match(a.reply('kurz').say[0], /mindestens 10/);
  a.reply('Das ist meine Nachricht');
  assert.match(a.reply('und noch ein Satz').say[1], /Nachricht\nund noch ein Satz/);
  a.reply('Neu schreiben', 'redo');
  assert.equal(a.reply('Ganz neuer Text hier').say[1], 'Ganz neuer Text hier');
});

test('langer Text geht nicht verloren, sondern wird zum Weiterleiten angeboten', () => {
  const a = make();
  const text = 'Letzte Woche habe ich im Zug jemanden getroffen, der von dir erzählt hat, und jetzt bin ich neugierig geworden auf alles, was du sonst noch so treibst.';
  assert.equal(a.reply(text).chips[0].id, 'forward');
  assert.equal(a.reply('ja gern').say[1], text);
  assert.equal(a.reply('Passt so', 'send').done.message, text);
});

test('unbekannte Fragen: ehrlich, beim zweiten Mal zu Nils', () => {
  const a = make();
  a.reply('Lieber ohne Namen', 'noname');
  a.reply('gut');
  assert.match(a.reply('Blubb blubb').say[0], /nicht verstanden/);
  assert.equal(a.reply('Quux').chips[0].id, 'write');
});

test('jeder Vorschlag führt irgendwohin und wiederholt sich nicht wortgleich', () => {
  const seen = new Set();
  const walk = (path, depth) => {
    const a = make();
    let turn = a.start();
    for (const id of path) turn = a.reply('x', id);
    for (const c of turn.chips) {
      if (c.href) { assert.match(c.href, /^https:/); continue; }
      if (c.id === 'type' || seen.has(c.id)) continue;
      seen.add(c.id);
      const b = make();
      for (const id of path) b.reply('x', id);
      const r = b.reply(c.label, c.id);
      assert.ok(r.say.length || r.done, c.id);
      for (const s of r.say) assert.ok(s && !/undefined|\{n\}/.test(s), `${c.id}: ${s}`);
      if (depth) walk([...path, c.id], depth - 1);
    }
  };
  walk([], 4);
  assert.ok(seen.size > 25, String(seen.size));
  const a = make();
  assert.notEqual(a.reply('Witz').say[0], a.reply('Witz').say[0]);
});

test('E-Mail-Tippfehler', () => {
  assert.equal(fixEmail('anna@gmial.com'), 'anna@gmail.com');
  assert.equal(fixEmail('anna@bluewin.ch'), null);
});

test('Tastatur nur, wenn ein eigener Text gefragt ist', () => {
  const a = createAssistant({ hour: 14, random: () => 0 });
  assert.equal(a.start().text, true); // Name
  const mood = a.reply('Anna');
  assert.equal(mood.text, false);
  assert.equal(mood.chips.at(-1).id, 'type');
  assert.equal(a.reply('x', 'project').text, false);
  assert.equal(a.reply('x', 'k:web').text, false);
  assert.equal(a.reply('x', 'w:open').text, true); // Nachricht
  const review = a.reply('Eine Website für den Verein');
  assert.equal(review.text, false);
  assert.ok(!review.chips.some((c) => c.id === 'type'));
  assert.equal(a.reply('x', 'more').text, true);
});
