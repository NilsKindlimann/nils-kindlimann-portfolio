import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDirector, mixView, once, FILM_MAX, TRAVEL } from '../src/cutscene.js';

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
  const film = createDirector({ live: () => V(-5), view: (v) => views.push(v), onEnd: (s, why) => ends.push(why), ...opts });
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

test('kein Film dauert länger als sein Limit samt Rückfahrt, ein kaputter hält die Geschichte nicht auf', () => {
  for (const max of [undefined, 9, 14]) {
    const { film, state, ends } = setup();
    film.play({ id: 1, max, * run() { yield () => false; }, finish() { state.hope = 'da'; } });
    let t = 0;
    for (; film.moving && t < 30; t += 0.05) film.tick(0.05);
    assert.ok(t <= (max ?? FILM_MAX) + 0.11, `${t}`);
    assert.equal(state.hope, 'da');
    assert.deepEqual(ends, ['end']);
  }
  const { film, ends } = setup();
  const err = console.error;
  console.error = () => {};
  let done = 0;
  film.play({ id: 2, * run() { yield 0.1; throw new Error('kaputt'); }, finish() { done++; } });
  film.tick(0.2);
  console.error = err;
  assert.equal(film.active, false);
  assert.equal(done, 1);
  assert.deepEqual(ends, ['end'], 'zählt nicht als übersprungen');
});

test('«nicht jetzt»: kein Endzustand, aufgeräumt wird trotzdem; nur wenn es erlaubt ist', () => {
  const { film, scene, state, ends } = setup();
  let dropped = 0;
  film.play({ ...scene, later: false });
  film.later();
  assert.equal(film.active, true);
  film.cut();
  state.finished = 0;
  film.play({ ...scene, later: true, drop() { dropped++; } });
  film.tick(0.1);
  film.later();
  assert.deepEqual([film.active, state.finished, dropped, ends.at(-1)], [false, 0, 1, 'later']);
});

test('Untertitel wechseln im Film und sind danach weg', () => {
  const said = [];
  const { film } = setup({ say: (t, head) => said.push(head ? `${head}: ${t}` : t) });
  film.play({ id: 3, * run(s) { s.say('a'); yield s.until(0.5); s.say('b', { head: 'L' }); yield s.until(1); }, finish() {} });
  for (let i = 0; i < 40; i++) film.tick(0.05);
  assert.deepEqual(said, ['a', 'L: b', '']);
});

test('eine neue Szene beendet die laufende zuerst', () => {
  const { film, scene, state } = setup();
  film.play(scene);
  film.play({ id: 8, * run() { assert.equal(state.hope, 'da'); yield 1; } });
  assert.equal(film.id, 8);
  assert.equal(state.finished, 1);
});

test('Kamera: startet am Platz des Besuchers und kehrt dorthin zurück; «Bewegung reduzieren» zeigt gleich das Bild', () => {
  const a = setup();
  a.film.play(a.scene);
  a.film.tick(1 / 60);
  assert.ok(Math.abs(a.views[0].pos[0] + 5) < 0.01, 'erstes Bild = Übersicht');
  for (let i = 0; i < 600 && a.film.moving; i++) a.film.tick(1 / 60);
  assert.ok(Math.abs(a.views.at(-1).pos[0] + 5) < 1e-9);
  const b = setup({ reduced: () => true });
  b.film.play(b.scene);
  b.film.tick(1 / 60);
  assert.ok(b.views.every((v) => v.pos[0] === 10));
  assert.equal(mixView(V(0), V(4), 0.25).pos[0], 1);
});

test('nach dem Überspringen gilt der Endzustand sofort, die Kamera gleitet noch', () => {
  const { film, scene, state } = setup();
  film.play(scene);
  for (let i = 0; i < 30; i++) film.tick(1 / 60);
  film.skip();
  assert.deepEqual([film.active, film.moving, state.finished], [false, true, 1]);
  for (let i = 0; i < 40; i++) film.tick(1 / 60);
  assert.equal(film.moving, false);
  film.play({ id: 9, * run() { yield 5; }, finish() {} });
  film.cut(); // Layoutwechsel oder Zurück: keine Rückfahrt
  assert.equal(film.moving, false);
});
