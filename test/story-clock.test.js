import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STORY, storyLength, tempoOf, deskFree, createCalm, BLOCKERS } from '../src/story-clock.js';
import { createQuest, DONE, QUEST_TEXT } from '../src/quest.js';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
/** Besucher, der nur zuschaut: main.js meldet 'vanish', sobald es Zeit ist */
function watch(q, sec, { free = () => true, tempo, dt = 0.05 } = {}) {
  const l = [];
  let t = 0;
  const off = q.on((m) => l.push([+t.toFixed(1), m.type, m.stage ?? '', m.n ?? m.reason]));
  while (t < sec && q.stage < DONE) { t += dt; if (q.due) q.emit('vanish'); q.emit('tick', { dt, tempo, free: free(t) }); }
  off();
  return { t, l };
}

test('der Fahrplan dauert rund fünf Minuten, Tipps liegen im Fenster', () => {
  assert.equal(storyLength(), 300);
  for (const s of Object.values(STORY.stages)) { assert.equal(s.hints.length, 2); assert.ok(s.hints[0] < s.hints[1] && s.hints[1] < s.window - 8); }
  for (const n of [1, 2, 3, 4]) assert.equal(QUEST_TEXT.hints[n].length, 3);
});

test('wer nur zuschaut, sieht die Geschichte bis zum Ende', () => {
  const q = createQuest(null);
  const { t, l } = watch(q, 600);
  assert.equal(q.stage, DONE);
  assert.ok(t > 295 && t < 330, `${t} s`);
  assert.deepEqual(l.filter((x) => x[1] !== 'hint').map((x) => x[3]), ['vanish', 'help', 'help', 'help', 'patience', 'help']);
  // Hilfe kommt nie ohne Ankündigung kurz davor
  l.forEach((x, i) => { if (x[3] === 'help' || x[3] === 'patience') { assert.equal(l[i - 1][3], 2); assert.ok(Math.abs(x[0] - l[i - 1][0] - STORY.lead) < 0.2); } });
});

test('wer selbst handelt, ist schneller; das nächste Fenster beginnt neu', () => {
  const q = createQuest(null);
  q.jump(1);
  watch(q, 10);
  q.emit('lamp', { on: false });
  assert.equal(q.stage, 2);
  assert.equal(q.inStage, 0);
  const { l } = watch(q, STORY.stages[2].window - 1);
  assert.equal(q.stage, 2, JSON.stringify(l));
});

test('ist der Besucher beschäftigt, wartet die Geschichte und hilft erst danach', () => {
  const q = createQuest(null);
  q.jump(2);
  let { l } = watch(q, 150, { free: () => false });
  assert.equal(q.stage, 2);
  assert.equal(l.filter((x) => x[1] === 'hint').length, 2);
  ({ l } = watch(q, 2));
  assert.equal(l.at(-1)[3], 2, 'jetzt die Ankündigung');
  watch(q, 20, { free: () => false });
  assert.equal(q.stage, 2, 'fängt er wieder an, bleibt es bei der Ankündigung');
  watch(q, 0.2);
  assert.equal(q.stage, 3);
});

test('Neuladen: die Uhr läuft weiter, auch zwischen Ankündigung und Hilfe', () => {
  const s = store();
  const q = createQuest(s);
  q.jump(3);
  watch(q, STORY.stages[3].window + 1);
  assert.equal(q.stage, 3);
  const q2 = createQuest(s);
  const { t, l } = watch(q2, 30);
  assert.equal(l[0][1], 'stage');
  assert.equal(l[0][3], 'help');
  assert.ok(l[0][0] <= STORY.lead + 0.2 && t > 0);
});

test('?tempo=N beschleunigt, bleibt aber im Rahmen', () => {
  const of = (q) => tempoOf(new URLSearchParams(q));
  assert.deepEqual([of(''), of('tempo=4'), of('tempo=999'), of('tempo=-1'), of('tempo=x')], [1, 4, 20, 1, 1]);
  const q = createQuest(null);
  assert.ok(watch(q, 100, { tempo: 10 }).t < 35);
  assert.equal(q.stage, DONE);
});

test('Szenen fangen nur am freien Tisch an, nach 1.5 s Ruhe am Stück', () => {
  assert.equal(deskFree({ focus: '' }), true);
  for (const k of BLOCKERS) assert.equal(deskFree({ [k]: true }), false, k);
  const c = createCalm();
  let t = 0;
  while (!c.tick(0.1, {})) t += 0.1;
  assert.ok(t > 1.3 && t < 1.6);
  c.tick(0.1, { flight: true });
  assert.equal(c.ok, false, 'jede Störung stellt die Ruhe zurück');
});
