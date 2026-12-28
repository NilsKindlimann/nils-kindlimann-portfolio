import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STORY, tempoOf, deskFree, createCalm, BLOCKERS } from '../src/story-clock.js';

test('?tempo=N beschleunigt, bleibt aber im Rahmen', () => {
  const of = (q) => tempoOf(new URLSearchParams(q));
  assert.deepEqual([of(''), of('tempo=4'), of('tempo=999'), of('tempo=-1'), of('tempo=x')], [1, 4, 20, 1, 1]);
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

test('wer nur zuschaut, bleibt länger als die Geschichte dauert', () => assert.ok(STORY.away > 420));
