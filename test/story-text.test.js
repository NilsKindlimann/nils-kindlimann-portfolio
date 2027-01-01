// Texte der Geschichte: jede Zeile, die story-lines.js je verlangt, gibt es in beiden Sprachen; Mitteilungen passen auf zwei Zeilen
import { test } from 'node:test';
import assert from 'node:assert/strict';
import de from '../src/lang/de/story.js';
import en from '../src/lang/en/story.js';
import { NODES } from '../src/story-graph.js';
import { fresh } from '../src/story.js';
import { script, answers, threadOf, baseOf } from '../src/story-lines.js';

// jede Zeile aus jedem Knoten in jeder Fassung
const lines = new Map();
for (const { id } of NODES) for (const who of ['self', 'nils', 'silent']) for (const toldL of [false, true]) for (const read of [false, true]) for (const log of [[], ['me.mat'], ['me.here'], ['me.haggle'], ['me.page'], ['me.diet', 'me.mouse']]) for (const hour of [3, 12, 19, 20, 23]) {
  const s = fresh();
  Object.assign(s, { node: id, log });
  Object.assign(s.flags, { who, toldL, readLetter: read, knowsMat: log.includes('me.mat'), beeped: true, mouse: true, liked: true });
  for (const l of [...script(id, s, hour), ...answers(s)]) lines.set(l.id, l.plot || lines.get(l.id) || false);
}
// diese kommen nur, wenn ein Film nicht laufen kann
for (const id of ['l.under', 'l.underNils', 'mira.back']) lines.set(id, true);

const strings = (p) => Object.entries(p).filter(([, v]) => typeof v === 'string');
for (const [code, p] of [['de', de], ['en', en]]) {
  test(`${code}: jede Zeile der Geschichte hat ihren Text, und jeder Text wird gebraucht`, () => {
    assert.deepEqual([...lines.keys()].filter((k) => !p[k]), []);
    assert.deepEqual(Object.keys(p).filter((k) => /^(l|mira|sys)\./.test(k) && !lines.has(k)), []);
    for (const k of Object.keys(p).filter((x) => x.startsWith('chip.') && x !== 'chip.page')) assert.equal(p[k], p[k.replace('chip', 'me')], k);
  });
  test(`${code}: ◆ höchstens 90 Zeichen, damit eine Mitteilung auf zwei Zeilen passt`, () => {
    for (const [k, plot] of lines) if (plot) assert.ok(p[k].length <= 90, `${k}: ${p[k].length}`);
  });
  test(`${code}: kein Emoji, kein Ausrufezeichen, kein ß`, () => {
    for (const [k, v] of strings(p)) assert.ok(!/[!ß]|\p{Extended_Pictographic}/u.test(v), `${k}: ${v}`);
  });
}
test('jede Fassung gehört zu genau einer Zeile und einem Chat', () => {
  for (const k of lines.keys()) { assert.ok(baseOf(k) === k || k.startsWith(`${baseOf(k)}.`)); assert.equal(threadOf(k), k.startsWith('mira') ? 'mira' : 'l'); }
});
test('der Donnerstag ist leer', () => assert.deepEqual([de.track[3], de.track.length, en.track], [null, 7, de.track]));
