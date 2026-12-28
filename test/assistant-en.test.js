// Assistent auf Englisch: gleicher Ablauf wie auf Deutsch (test/assistant.test.js), eigene Stichwörter und Antworten
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createAssistant, find, readName } from '../src/assistant.js';
import { area, useLang } from '../src/i18n.js';

await useLang('en');
after(() => useLang('de'));
const make = () => { const a = createAssistant({ hour: 14, random: () => 0 }); a.start(); a.tap = (id) => a.reply('', id); return a; };
const say = (r) => r.say.join(' ');

test('Namen: erkennt Vorstellungen, aber keine Fragen oder Stimmungen', () => {
  assert.equal(readName('Hi, I’m anna'), 'Anna');
  assert.equal(readName("I'm Anna"), 'Anna');
  assert.equal(readName('My name is Anna-Lea Müller.'), 'Anna-Lea Müller');
  assert.equal(readName('Hey there, call me Joe'), 'Joe');
  for (const t of ['yes', 'no', 'I’m fine', 'I am tired', 'I’m looking for a designer', 'I’m from Berlin', 'How much is it?', 'Hope', 'how are you', 'hello', 'not telling you', '1234']) assert.equal(readName(t), null, t);
});

test('typische Fragen treffen das richtige Thema', () => {
  const cases = {
    'How much does a video cost?': 'price', 'Are you a human or a bot?': 'bot', 'Who is Nils?': 'who', 'Where does he live?': 'place', 'Which software does he use?': 'tools',
    'Do you have an internship?': 'job', 'Tell me a joke': 'joke', 'What does he study?': 'school', 'I need a logo': 'project', 'What happens to my data?': 'privacy',
    'Where is Hope?': 'hint', 'How was this site made?': 'made', 'This is so cool!': 'praise', 'Thanks a lot': 'thanks', 'Kannst du auch Deutsch?': 'german',
    'Are there any games?': 'game', 'How are you?': 'you', 'Hi': 'hi', 'Goodbye': 'bye', 'What’s the weather like?': 'weather', 'Can I see your cat?': 'hope', 'Could we work together?': 'collab',
    'I found a bug': 'feedback', 'When will I get an answer?': 'time', 'Can I talk to Nils?': 'human', 'Is he on Instagram?': 'social', 'Show me his films': 'film', 'Good job!': 'praise',
  };
  for (const [t, id] of Object.entries(cases)) assert.equal(find(t)[0], id, `${t} → ${find(t)}`);
  assert.deepEqual(find('hovercraft full of eels'), []);
  // «hope» als gewöhnliches Wort ist nicht die Katze
  for (const t of ['I hope you are well', 'Hope to hear from you soon', 'I hope so']) assert.ok(!find(t).includes('hope'), t);
});

test('Projekt von Anfang bis zur fertigen Nachricht', () => {
  const a = make();
  a.reply('Anna');
  assert.equal(a.name, 'Anna');
  assert.match(say(a.tap('m:good')), /what brings you/i);
  assert.match(say(a.tap('project')), /what is it about/i);
  assert.match(say(a.tap('k:video')), /when do you need it/i);
  const w = a.tap('w:open');
  assert.match(say(w), /Noted, Anna/);
  assert.equal(w.text, true);
  const r = a.reply('A short film about our bakery, please.');
  assert.match(say(r), /Project: Video · Date: Still open\n\nA short film/);
  assert.deepEqual(r.chips.map((c) => c.id), ['send', 'more', 'redo']);
  assert.match(a.tap('send').done.message, /^Project: Video/);
});

test('Freitext in den Rückfragen: Stichwörter zählen', () => {
  const a = make();
  a.tap('project');
  assert.match(say(a.reply('a website for my shop')), /website, then/);
  const b = make();
  b.tap('job');
  b.reply('It is an internship');
  assert.match(say(b.reply('We are a small studio in Berne.')), /Job: Internship/);
});

test('jedes Thema hat Antworten und beschriftete Vorschläge, nichts bleibt offen', () => {
  for (const id of Object.keys(area('assistant').intents)) {
    const a = make();
    const r = a.tap(id);
    assert.ok(r.say.length && r.say.every((s) => s && !/\{\w+\}|undefined/.test(s)), `${id}: ${r.say}`);
    for (const c of r.chips) assert.ok(c.label && (c.id || c.href), `${id}: ${JSON.stringify(c)}`);
  }
});

test('auf Deutsch angesprochen: Knopf zum Umschalten', () => {
  const r = make().reply('Hallo, sprichst du Deutsch?');
  assert.equal(r.chips[0].id, 'lang:de');
  assert.match(say(r), /auf Deutsch/);
});
