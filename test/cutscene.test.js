import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDirector, mixView, once } from '../src/cutscene.js';
import { sees, vantage } from '../src/hope-scenes.js';

const V = (x) => ({ pos: [x, 0, 0], target: [0, 0, 0], fov: 40 });
// Szene mit Kamerafahrt, einem Ereignis mitten drin (auch in finish) und einem Endzustand
function setup(opts = {}) {
  const state = { notes: 0, hope: 'weg', finished: 0 };
  const ends = [];
  const views = [];
  const note = once(() => { state.notes++; });
  const scene = {
    id: 7,
    * run(s) { s.shot(V(0), V(10), 1); yield 1; note(); yield () => views.length > 20; yield 0.5; },
    finish() { note(); state.hope = 'da'; state.finished++; },
  };
  const film = createDirector({ view: (v) => views.push(v), onEnd: (s, why) => ends.push(why), ...opts });
  return { film, scene, state, ends, views };
}

test('zu Ende geschaut oder irgendwann übersprungen: gleicher Endzustand, finish genau einmal', () => {
  const want = { notes: 1, hope: 'da', finished: 1 };
  for (const stop of [0, 1, 5, 11, 15, 22, Infinity]) {
    const { film, scene, state, ends } = setup();
    film.play(scene);
    for (let i = 0; i < 100 && film.active; i++) { if (i === stop) film.skip(); film.tick(0.1); }
    assert.equal(film.active, false);
    assert.deepEqual(state, want, `Stopp nach ${stop} Bildern`);
    assert.deepEqual(ends, [stop === Infinity ? 'end' : 'skip']);
    film.skip();
    film.tick(1);
    assert.equal(state.finished, 1, 'danach passiert nichts mehr');
  }
});

test('keine Szene dauert länger als 6 s, eine kaputte hält die Quest nicht auf', () => {
  const { film, state } = setup();
  film.play({ id: 1, * run() { yield () => false; }, finish() { state.hope = 'da'; } });
  for (let t = 0; t < 6.05; t += 0.05) film.tick(0.05);
  assert.equal(film.active, false);
  assert.equal(state.hope, 'da');
  const err = console.error;
  console.error = () => {};
  let done = 0;
  film.play({ id: 2, * run() { yield 0.1; throw new Error('kaputt'); }, finish() { done++; } });
  film.tick(0.2);
  console.error = err;
  assert.equal(film.active, false);
  assert.equal(done, 1);
});

test('eine neue Szene beendet die laufende zuerst', () => {
  const { film, scene, state } = setup();
  film.play(scene);
  film.play({ id: 8, * run() { assert.equal(state.hope, 'da'); yield 1; } });
  assert.equal(film.id, 8);
  assert.equal(state.finished, 1);
});

test('Kamera: fährt weich ans Ziel, bei «Bewegung reduzieren» ist sie sofort dort', () => {
  const a = setup();
  a.film.play(a.scene);
  a.film.tick(0.5);
  assert.ok(Math.abs(a.views.at(-1).pos[0] - 5) < 1e-9);
  const b = setup({ reduced: () => true });
  b.film.play(b.scene);
  assert.ok(b.views.every((v) => v.pos[0] === 10));
  assert.equal(mixView(V(0), V(4), 0.25).pos[0], 1);
});

test('Kameraplatz weicht aus, wenn etwas im Weg steht', () => {
  const box = { min: [-0.1, 0, 0.2], max: [0.1, 1, 0.4] };
  const target = [0, 0.1, 0];
  assert.equal(sees([0, 0.3, 0.8], target, [box]), false);
  const p = vantage(target, { dist: 0.8, height: 0.2 }, [box]);
  assert.ok(sees(p, target, [box]));
  assert.ok(Math.abs(p[0]) > 0.1);
});
