import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQuest, QUEST_CODE, QUEST_TEXT, DONE, FINDS } from '../src/quest.js';

// Speicher wie localStorage, aber nur im Test (nie das echte localStorage von Node anfassen)
function fakeStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
}
const log = (q) => {
  const l = [];
  q.on((m) => l.push(m));
  return l;
};
const explore = (q) => ['monitor', 'phone', 'card'].forEach((id) => q.emit('open', { id }));

test('nach drei Objekten ist die Quest bereit, Hope verschwindet erst mit «vanish»', () => {
  const q = createQuest(null);
  q.emit('vanish');
  assert.equal(q.stage, 0, 'zu früh: vanish wird ignoriert');
  q.emit('open', { id: 'monitor' });
  q.emit('open', { id: 'monitor' });
  q.emit('open', { id: 'phone' });
  assert.equal(q.ready, false);
  q.emit('open', { id: 'card' });
  assert.equal(q.ready, true);
  assert.equal(q.stage, 0);
  const l = log(q);
  q.emit('vanish');
  assert.equal(q.stage, 1);
  assert.equal(q.hidden, true);
  assert.deepEqual(l.map((m) => [m.stage, m.prev, m.reason]), [[1, 0, 'vanish']]);
});

test('120 s aktive Zeit machen die Quest auch bereit', () => {
  const q = createQuest(null);
  for (let i = 0; i < 119; i++) q.emit('tick', { dt: 1 });
  assert.equal(q.ready, false);
  q.emit('tick', { dt: 1 });
  assert.equal(q.ready, true);
  q.emit('tick', { dt: NaN }); // kaputtes dt wirft nicht
  q.emit('tick', { dt: 5000 }); // Riesensprung (Tab im Hintergrund) zählt höchstens 1 s
});

test('ganzer Weg: Licht aus → Skizzenbuch → Tracker → Foto', () => {
  const q = createQuest(null);
  explore(q);
  q.emit('vanish');
  q.emit('lamp', { on: true });
  assert.equal(q.stage, 1, 'Licht an zählt nicht');
  q.emit('lamp', { on: false });
  assert.equal(q.stage, 2);
  q.emit('clue');
  assert.equal(q.stage, 3);
  assert.equal(q.emit('locate', { text: 'nope' }), 'wrong');
  assert.equal(q.emit('locate', { text: ' hope 2511 ' }), 'ok');
  assert.equal(q.stage, 4);
  assert.equal(q.emit('photo', { hope: false }), 'nohope');
  assert.equal(q.emit('photo', { hope: true }), 'ok');
  assert.equal(q.stage, DONE);
  assert.equal(q.hidden, false, 'nach dem Fund ist Hope wieder auf der Matte');
  assert.equal(q.emit('photo', { hope: true }), null);
  assert.equal(q.emit('locate', { text: QUEST_CODE }), null);
});

test('Abkürzungen: Hope entdecken oder die Nummer kennen springt vor, nie zurück', () => {
  const q = createQuest(null);
  explore(q);
  q.emit('vanish');
  assert.equal(q.emit('spot'), 'ok');
  assert.equal(q.stage, 4);
  q.emit('lamp', { on: false });
  q.emit('clue');
  assert.equal(q.stage, 4, 'frühere Stationen werfen nicht zurück');
  const q2 = createQuest(null);
  explore(q2);
  q2.emit('vanish');
  assert.equal(q2.emit('locate', { text: 'HOPE_2511' }), 'ok');
  assert.equal(q2.stage, 4);
  const q3 = createQuest(null);
  explore(q3);
  q3.emit('vanish');
  assert.equal(q3.emit('photo', { hope: true }), 'ok', 'wer sie direkt fotografiert, ist fertig');
  assert.equal(q3.stage, DONE);
});

test('vor dem Verschwinden: Nummer und Foto antworten «early», nichts passiert', () => {
  const q = createQuest(null);
  assert.equal(q.emit('locate', { text: QUEST_CODE }), 'early');
  assert.equal(q.emit('photo', { hope: true }), 'early');
  assert.equal(q.emit('spot'), null);
  q.emit('clue');
  q.emit('lamp', { on: false });
  assert.equal(q.stage, 0);
});

test('Tipps kommen nach 60/120/180 s aktiver Zeit in einer Stufe, dann nicht mehr', () => {
  const q = createQuest(null);
  explore(q);
  q.emit('vanish');
  const l = log(q);
  for (let i = 0; i < 250; i++) q.emit('tick', { dt: 1 });
  assert.deepEqual(l.filter((m) => m.type === 'hint').map((m) => [m.stage, m.n]), [[1, 0], [1, 1], [1, 2]]);
  q.emit('lamp', { on: false });
  for (let i = 0; i < 60; i++) q.emit('tick', { dt: 1 });
  assert.deepEqual(l.filter((m) => m.type === 'hint').at(-1), { type: 'hint', stage: 2, n: 0 }, 'neue Stufe, Zähler von vorn');
  for (const [st, list] of QUEST_TEXT.hints.entries()) if (st >= 1 && st < DONE) assert.equal(list.length, 3, `3 Tipps für Stufe ${st}`);
  for (let st = 1; st <= DONE; st++) assert.ok(QUEST_TEXT.lines[st].length > 0, `Text für Stufe ${st}`);
});

test('Stand übersteht ein Neuladen, auch die Tipps', () => {
  const store = fakeStorage();
  const q = createQuest(store);
  explore(q);
  q.emit('vanish');
  q.emit('lamp', { on: false });
  for (let i = 0; i < 61; i++) q.emit('tick', { dt: 1 });
  const q2 = createQuest(store);
  assert.equal(q2.stage, 2);
  const l = log(q2);
  q2.restore();
  assert.deepEqual(l, [{ type: 'stage', stage: 2, prev: 2, reason: 'restore' }]);
  for (let i = 0; i < 58; i++) q2.emit('tick', { dt: 1 });
  assert.equal(l.filter((m) => m.type === 'hint').length, 0, 'der erste Tipp kommt nicht nochmal');
  for (let i = 0; i < 3; i++) q2.emit('tick', { dt: 1 });
  assert.deepEqual(l.filter((m) => m.type === 'hint'), [{ type: 'hint', stage: 2, n: 1 }], 'zweiter Tipp bei 120 s');
});

test('kaputter oder alter Speicher wirft nicht', () => {
  for (const raw of ['{', 'null', '[]', '"x"', JSON.stringify({ stage: 99, seen: 'x', active: -5, hints: 9 })]) {
    const q = createQuest(fakeStorage({ 'nk-quest-v2': raw }));
    assert.ok(q.stage >= 0 && q.stage <= DONE);
    q.emit('tick', { dt: 1 });
  }
  const q = createQuest(fakeStorage({ 'nk-quest-v1': JSON.stringify({ stage: 3 }) }));
  assert.equal(q.stage, 0, 'alter Stand (v1) zählt nicht mehr: neue Geschichte');
  const full = { getItem: () => null, setItem: () => { throw new Error('voll'); } };
  const q2 = createQuest(full);
  explore(q2);
  q2.emit('vanish');
  assert.equal(q2.stage, 1);
});

test('reset und jump', () => {
  const q = createQuest(null);
  q.jump(4);
  assert.equal(q.stage, 4);
  q.jump(2);
  assert.equal(q.stage, 2, 'jump darf zum Testen zurück');
  q.jump('x');
  q.jump(99);
  assert.equal(q.stage, DONE);
  const l = log(q);
  q.reset();
  assert.equal(q.stage, 0);
  assert.equal(q.ready, false);
  assert.deepEqual(l.at(-1), { type: 'stage', stage: 0, prev: DONE, reason: 'reset' });
});

test('ein fehlerhafter Zuhörer reisst die anderen nicht mit', () => {
  const q = createQuest(null);
  const seen = [];
  const err = console.error;
  console.error = () => {};
  q.on(() => { throw new Error('kaputt'); });
  q.on((m) => seen.push(m.stage));
  explore(q);
  q.emit('vanish');
  console.error = err;
  assert.deepEqual(seen, [1]);
});

test('Streicheln hält Hope 30 s wach', () => {
  let t = 100;
  const q = createQuest(null, () => t);
  assert.equal(q.hopeAwake(), false);
  q.emit('pet');
  t += 29;
  assert.equal(q.hopeAwake(), true);
  t += 2;
  assert.equal(q.hopeAwake(), false);
});

test('Leckerli: vor dem Orten raschelt die Dose nur, danach kommt Hope hervor', () => {
  const q = createQuest(null);
  assert.equal(q.emit('treat'), null, 'ohne Quest keine Dose');
  explore(q);
  q.emit('vanish');
  assert.equal(q.emit('treat'), 'early');
  assert.equal(q.lured, false);
  q.emit('locate', { text: QUEST_CODE });
  const l = log(q);
  assert.equal(q.emit('photo', { hope: false, eyes: true }), 'eyes', 'nur die Augen: noch nicht fertig');
  assert.equal(q.stage, 4);
  assert.equal(q.hintText(4, 0), QUEST_TEXT.hints[4][0]);
  assert.equal(q.emit('treat'), 'ok');
  assert.equal(q.lured, true);
  assert.equal(q.emit('treat'), null, 'nur eines');
  assert.deepEqual(l, [{ type: 'lured', reason: 'treat' }]);
  assert.equal(q.hintText(4, 0), QUEST_TEXT.photoHints[0], 'danach helfen die Tipps beim Foto');
  assert.equal(q.emit('photo', { hope: true }), 'ok');
  assert.equal(q.lured, false);
});

test('Augen früh fotografiert: Abkürzung auf Stufe 4, aber nicht ins Ziel', () => {
  const q = createQuest(null);
  explore(q);
  q.emit('vanish');
  assert.equal(q.emit('photo', { eyes: true }), 'eyes');
  assert.equal(q.stage, 4);
});

test('keine Sackgasse: ohne Leckerli kommt Hope mit dem dritten Tipp von selbst, dann neue Tipps', () => {
  const q = createQuest(null);
  explore(q);
  q.emit('vanish');
  q.emit('spot');
  const l = log(q);
  for (let i = 0; i < 180; i++) q.emit('tick', { dt: 1 });
  assert.deepEqual(l.map((m) => m.type), ['hint', 'hint', 'hint', 'lured']);
  assert.equal(l.at(-1).reason, 'patience');
  assert.equal(q.inStage, 0);
  for (let i = 0; i < 60; i++) q.emit('tick', { dt: 1 });
  assert.deepEqual(l.at(-1), { type: 'hint', stage: 4, n: 0 });
  assert.equal(QUEST_TEXT.photoHints.length, 3);
});

test('Spuren und Leckerli überstehen ein Neuladen, reset räumt auf', () => {
  const store = fakeStorage();
  const q = createQuest(store);
  assert.equal(q.emit('find', { id: 'pen' }), null, 'vor der Quest gibt es nichts zu finden');
  explore(q);
  q.emit('vanish');
  assert.equal(q.emit('find', { id: 'pen' }), 'new');
  assert.equal(q.emit('find', { id: 'pen' }), 'known');
  assert.equal(q.emit('find', { id: 'quatsch' }), null);
  q.emit('spot');
  q.emit('treat');
  const q2 = createQuest(store);
  assert.equal(q2.stage, 4);
  assert.equal(q2.lured, true);
  assert.equal(q2.found('pen'), true);
  assert.equal(q2.found('tin'), false);
  q2.reset();
  assert.equal(q2.lured, false);
  assert.ok(FINDS.every((id) => !q2.found(id)));
});

test('Stand aus der ersten Fassung (ohne finds/lured) läuft in jeder Stufe weiter', () => {
  for (let stage = 0; stage <= DONE; stage++) {
    const q = createQuest(fakeStorage({ 'nk-quest-v2': JSON.stringify({ stage, seen: ['card'], active: 3, at: 1, inStage: 5, hints: 0 }) }));
    assert.equal(q.stage, stage);
    assert.equal(q.lured, false);
    assert.equal(q.found('pen'), false);
  }
  const q = createQuest(fakeStorage({ 'nk-quest-v2': JSON.stringify({ stage: 2, finds: 'x', lured: true }) }));
  assert.equal(q.lured, false, 'hervorgekommen gibt es nur in Stufe 4');
  assert.equal(q.emit('find', { id: 'hair' }), 'new');
});

test('Mira reagiert auf neue Funde, einmal pro Fund; die Dose in Stufe 4 meldet nur «lured»', () => {
  const q = createQuest(null, () => 0);
  const got = [];
  q.on((m) => got.push(m.type === 'find' ? `find:${m.id}` : m.type));
  q.jump(1);
  got.length = 0;
  assert.equal(q.emit('find', { id: 'pen' }), 'new');
  assert.equal(q.emit('find', { id: 'pen' }), 'known');
  assert.equal(q.emit('find', { id: 'tag' }), 'new'); // darauf antwortet Mira erst mit der Stufe
  assert.deepEqual(got, ['find:pen']);
  q.jump(4);
  got.length = 0;
  q.emit('find', { id: 'tin' });
  q.emit('treat');
  assert.deepEqual(got, ['lured']);
  for (const id of Object.keys(QUEST_TEXT.react)) assert.ok(QUEST_TEXT.react[id].length > 10);
});
