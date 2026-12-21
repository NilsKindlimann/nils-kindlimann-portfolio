import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQuest, QUEST_CODE } from '../src/quest.js';

// Speicher wie localStorage, aber nur im Test (nie das echte localStorage von Node anfassen)
function fakeStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
}
// Uhr zum Weiterdrehen, in Sekunden
function fakeClock(t = 1000) {
  const c = () => t;
  c.add = (s) => { t += s; };
  return c;
}
const stages = (q) => {
  const log = [];
  q.on((m) => log.push(m));
  return log;
};

test('drei verschiedene Objekte lösen Stufe 1 aus, doppelte zählen nicht', () => {
  const q = createQuest(null);
  const log = stages(q);
  q.emit('open', { id: 'monitor' });
  q.emit('open', { id: 'monitor' });
  q.emit('open', { id: 'phone' });
  assert.equal(q.stage, 0);
  q.emit('open', { id: 'card' });
  assert.equal(q.stage, 1);
  assert.deepEqual(log.map((m) => [m.stage, m.prev, m.reason]), [[1, 0, 'explored']]);
});

test('120 s aktive Zeit lösen Stufe 1 aus', () => {
  const q = createQuest(null);
  for (let i = 0; i < 119; i++) q.emit('tick', { dt: 1 });
  assert.equal(q.stage, 0);
  q.emit('tick', { dt: 1 });
  assert.equal(q.stage, 1);
  q.emit('tick', { dt: NaN }); // kaputtes dt wirft nicht
});

test('Foto: keine Katze, schlafend, wach', () => {
  const clock = fakeClock();
  const q = createQuest(null, clock);
  assert.equal(q.emit('photo', { hope: true }), null); // Stufe 0: Quest reagiert nicht
  q.jump(1);
  assert.equal(q.emit('photo', { hope: false }), 'nohope');
  assert.equal(q.emit('photo', { hope: true }), 'sleeping');
  q.emit('pet');
  clock.add(31); // 30 s später ist sie wieder eingeschlafen
  assert.equal(q.emit('photo', { hope: true }), 'sleeping');
  q.emit('pet');
  clock.add(5);
  assert.equal(q.hopeAwake(), true);
  assert.equal(q.emit('photo', { hope: true }), 'ok');
  assert.equal(q.stage, 2);
});

test('Code wird erkannt: mit/ohne Strich, Gross/klein, Leerzeichen', () => {
  for (const text of [QUEST_CODE, 'hope2511', ' Hope-2511 ', 'hope 2511', 'HOPE_2511']) {
    const q = createQuest(null);
    q.jump(2);
    assert.equal(q.emit('code', { text }), 'ok', text);
    assert.equal(q.stage, 3);
  }
});

test('falscher Code und Code zu früh', () => {
  const q = createQuest(null);
  assert.equal(q.emit('code', { text: QUEST_CODE }), null); // vor Stufe 2 nichts verraten
  q.jump(2);
  assert.equal(q.emit('code', { text: 'HOPE-2512' }), 'wrong');
  assert.equal(q.emit('code', { text: '' }), 'wrong');
  assert.equal(q.emit('code', {}), 'wrong');
  assert.equal(q.stage, 2);
});

test('Fortschritt bleibt gespeichert und restore meldet ihn', () => {
  const st = fakeStorage();
  const a = createQuest(st);
  a.emit('open', { id: 'monitor' });
  a.jump(2);
  const b = createQuest(st);
  assert.equal(b.stage, 2);
  assert.equal(b.progress.seen, 1);
  const log = stages(b);
  b.restore();
  assert.deepEqual(log, [{ type: 'stage', stage: 2, prev: 2, reason: 'restore' }]);
});

test('aktive Zeit übersteht ein Neuladen', () => {
  const st = fakeStorage();
  const a = createQuest(st);
  for (let i = 0; i < 100; i++) a.emit('tick', { dt: 1 });
  const b = createQuest(st);
  for (let i = 0; i < 20; i++) b.emit('tick', { dt: 1 });
  assert.equal(b.stage, 1);
});

test('kaputter oder fremder Speicherstand wirft nicht', () => {
  for (const raw of ['{kaputt', '{"stage":"x","seen":"monitor"}', '{"stage":99,"seen":[1,"a"]}', 'null']) {
    const q = createQuest(fakeStorage({ 'nk-quest-v1': raw }));
    assert.ok(q.stage >= 0 && q.stage <= 3, raw);
    q.emit('open', { id: 'monitor' });
  }
  assert.equal(createQuest(fakeStorage({ 'nk-quest-v1': '{"stage":99}' })).stage, 3);
});

test('jump ignoriert Unsinn (?quest=abc)', () => {
  const q = createQuest(null);
  q.jump(Number('abc'));
  assert.equal(q.stage, 0);
  q.jump(7);
  assert.equal(q.stage, 3);
});

test('reset setzt alles zurück und meldet die alte Stufe', () => {
  const st = fakeStorage();
  const clock = fakeClock();
  const q = createQuest(st, clock);
  q.emit('open', { id: 'monitor' });
  q.emit('pet');
  q.jump(1);
  const log = stages(q);
  q.reset();
  assert.equal(q.stage, 0);
  assert.equal(q.progress.seen, 0);
  assert.equal(q.hopeAwake(), false);
  assert.deepEqual(log.at(-1), { type: 'stage', stage: 0, prev: 1, reason: 'reset' });
  assert.equal(createQuest(st).stage, 0);
});

test('ein fehlerhafter Zuhörer stoppt die anderen nicht', () => {
  const q = createQuest(null);
  const orig = console.error;
  console.error = () => {};
  let got = 0;
  q.on(() => { throw new Error('kaputt'); });
  q.on(() => { got++; });
  try {
    q.jump(1);
  } finally {
    console.error = orig;
  }
  assert.equal(got, 1);
});
