// Notizwand: Ordnung und gespeicherte Lage der Zettel (ohne Browser, localStorage nachgebaut)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BH, BW, FRAME, WN, arrange, clampPose, clearPoses, loadPoses, savePoses, slotPose } from '../src/note-layout.js';

let store = {};
beforeEach(() => {
  store = {};
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
});
const list = (...ids) => ids.map((id) => ({ id }));

test('ohne gespeicherte Lage hängen alle im Raster, die neueste vorne', () => {
  const a = arrange(list(3, 2, 1));
  assert.equal(a.custom, false);
  assert.deepEqual(a.order, [2, 1, 0]);
  assert.deepEqual(a.poses[1], slotPose(1, 'n2'));
});

test('Zettel bleiben ganz im Rahmen', () => {
  for (const [x, y] of [[9, 9], [-9, -9]]) {
    const p = clampPose({ x, y, r: 1 });
    assert.ok(Math.abs(p.x) + WN / 2 <= BW / 2 - FRAME && p.y - WN / 2 >= FRAME && p.y + WN / 2 <= BH - FRAME);
  }
});

test('Lage überlebt fehlende und neue Zettel; neue überdecken möglichst nichts', () => {
  const notes = list(3, 2, 1);
  const { poses } = arrange(notes);
  poses[0] = { x: 0.1, y: 0.1, r: 0.05 };
  savePoses(notes, poses, [2, 1, 0]);
  const b = arrange(list(4, 3, 1), loadPoses());
  assert.equal(b.custom, true);
  assert.deepEqual(b.poses[1], { x: 0.1, y: 0.1, r: 0.05 });
  assert.equal(b.order.at(-1), 0); // der neue liegt obenauf
  for (const k of [1, 2]) assert.ok(Math.abs(b.poses[0].x - b.poses[k].x) > WN * 0.9 || Math.abs(b.poses[0].y - b.poses[k].y) > WN * 0.9);
  // Zettel 2 war weg und kommt wieder: gleicher Platz
  assert.ok(Math.abs(arrange(list(2), loadPoses()).poses[0].x - poses[1].x) < 1e-3);
});

test('eigener Zettel behält seinen Platz, auch wenn er die id erst später bekommt', () => {
  savePoses([{ at: 5, id: null }], [{ x: 0.05, y: 0.2, r: 0 }], [0]);
  assert.equal(arrange([{ at: 5, id: 99 }], loadPoses()).poses[0].x, 0.05);
});

test('kaputter Speicher und Aufräumen', () => {
  for (const bad of ['{', 'null', '[]', '{"p":{"n1":[1,2],"n2":"x","n3":[0,0,null,1]}}']) {
    store['nk-notewall-v1'] = bad;
    assert.deepEqual(loadPoses(), {});
  }
  savePoses(list(1), [{ x: 0, y: 0.2, r: 0 }], [0]);
  clearPoses();
  assert.deepEqual(loadPoses(), {});
});
