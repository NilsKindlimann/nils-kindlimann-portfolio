// Mitteilungen, Antippen und Bildschirm wach halten: die Teile ohne DOM
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNoticeQueue } from '../src/notice-queue.js';
import { reach } from '../src/story-tap.js';
import { createWakeLock } from '../src/wake-lock.js';

function queue() {
  const log = [];
  let t = 0;
  const q = createNoticeQueue({ show: (n) => log.push([Math.round(t), n.text]), hide: () => log.push([Math.round(t), '-']) });
  return { q, log, run(sec, free = true) { for (let i = 0; i < sec * 10; i++) { q.tick(0.1, free); t += 0.1; } } };
}

test('Mitteilungen: eine nach der anderen, sechs Sekunden lang', () => {
  const { q, log, run } = queue();
  q.push({ thread: 'l', text: 'a' });
  q.push({ thread: 'l', text: 'b' });
  q.push({ thread: 'mira', text: 'c' });
  run(20);
  assert.deepEqual(log.filter((x) => x[1] !== '-').map((x) => x[1]), ['a', 'b', 'c']);
  const at = log.filter((x) => x[1] !== '-').map((x) => x[0]);
  assert.ok(at[1] - at[0] >= 6 && at[2] - at[1] >= 6, String(at));
  assert.equal(q.busy, false);
});

test('Mitteilungen: über Offenem nie, die ältere derselben Person fällt weg', () => {
  const { q, log, run } = queue();
  run(1, false);
  q.push({ thread: 'l', text: 'alt' });
  q.push({ thread: 'mira', text: 'mira' });
  q.push({ thread: 'l', text: 'neu' });
  run(10, false);
  assert.deepEqual(log, []);
  run(14);
  assert.deepEqual(log.filter((x) => x[1] !== '-').map((x) => x[1]), ['mira', 'neu']);
});

test('Mitteilungen: etwas öffnen schliesst die offene', () => {
  const { q, log, run } = queue();
  q.push({ thread: 'l', text: 'a' });
  run(1);
  run(1, false);
  assert.equal(log.at(-1)[1], '-');
  assert.equal(q.now, null);
});

test('Antippen: Abstand auf dem Bildschirm, hinter dem Besucher nie', () => {
  const o = { radius: 0.1, tol: 10, fov: 90, w: 1000, h: 1000, px: 500, py: 500 };
  assert.equal(reach({ x: 0, y: 0, z: 0.5 }, 1, o), 0);
  assert.ok(reach({ x: 0.11, y: 0, z: 0.5 }, 1, o) < 1); // 55 px, Reichweite 60
  assert.ok(reach({ x: 0.13, y: 0, z: 0.5 }, 1, o) > 1);
  assert.equal(reach({ x: 0, y: 0, z: 1.2 }, 1, o), Infinity);
});

test('Bildschirm wach halten: erst nach dem ersten Tipp, frei am Schluss, ein Nein ist kein Fehler', async () => {
  const on = {};
  const doc = { visibilityState: 'visible', addEventListener: (n, fn) => { on[n] = fn; } };
  let want = true;
  let asked = 0;
  let freed = 0;
  const nav = { wakeLock: { request: async () => { asked++; if (asked === 1) throw new Error('nein'); return { addEventListener() {}, release: async () => { freed++; } }; } } };
  const w = createWakeLock({ wanted: () => want, nav, doc });
  await w.sync();
  assert.equal(asked, 0);
  on.pointerup(); await new Promise((r) => setTimeout(r));
  assert.deepEqual([asked, w.held], [1, false]);
  on.pointerup(); await new Promise((r) => setTimeout(r));
  assert.deepEqual([asked, w.held], [2, true]);
  want = false; await w.sync();
  assert.deepEqual([freed, w.held], [1, false]);
  assert.equal(createWakeLock({ wanted: () => true, nav: {}, doc }).supported, false);
});
