import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTrack, toVec, toView, blocked } from '../src/film-camera.js';
import { RUN_MAX, TRAVEL } from '../src/cutscene.js';

// Echte Masse aus der laufenden Szene (Übersicht, Verstecke, Pfoten, Möbel) für beide Layouts
const DATA = JSON.parse(readFileSync(new URL('./fixtures/hope-scene.json', import.meta.url)));

// createHopeScenes baut die Kinobalken ins DOM: hier genügt eine Attrappe
const el = () => ({ classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, append() {}, addEventListener() {}, focus() {}, blur() {}, querySelector: el, isConnected: false });
globalThis.document = { createElement: el, body: el(), activeElement: null };
globalThis.addEventListener ??= () => {};
const { createHopeScenes } = await import('../src/hope-scenes.js');
const { createQuest } = await import('../src/quest.js');

const V = (a) => ({ x: a[0], y: a[1], z: a[2], clone() { return V(a); }, project() { return this; } });
function stage(layout, { sway = () => 0, reduced = false } = {}) {
  const d = DATA[layout];
  const quest = createQuest(null);
  let time = 0;
  let views = [];
  let hopeAt = d.places.den;
  let jobs = [];
  const later = (sec, fn) => { jobs.push({ at: time + sec, fn }); return sec; };
  const hope = {
    pose: { p: V([0, 0, 0]) }, shy: true, state: 'hidden', dark: true,
    places: () => Object.fromEntries(Object.entries(d.places).map(([k, p]) => [k, V(p)])),
    obstacles: () => ({ boxes: d.boxes }), center: () => V(hopeAt),
    paws: { prints: d.prints.map((p) => ({ p, trail: 0 })), lightTo() {} }, den: { show() {}, perk() {} }, look() {}, say() {}, slipped() {},
    clues: { throwTreat: (_, done) => later(0.9, done) },
    comeOut() { hopeAt = d.places.spot; }, emerge: (done) => later(1.6, done), goHome() { hopeAt = d.places.mat; }, rest() {}, arrive() {},
    // Hope springt: hart, in drei Sätzen (schlimmer als der echte Weg)
    leapHome: ({ done }) => { const [a, b] = [d.places.spot, d.places.mat]; for (let i = 1; i <= 3; i++) later(i * 1.2, () => { hopeAt = a.map((v, k) => v + ((b[k] - v) * i) / 3); if (i === 3) done(); }); },
  };
  const state = {};
  const live = () => { // Maus oder Handy bewegen die Übersicht auch während der Szene weiter
    const v = toVec(d.live);
    v[3] += sway(time);
    v[0] += 0.03 * Math.sin(time * 1.3);
    return toView(v);
  };
  const films = createHopeScenes({
    hope, quest, live, reduced: () => reduced, portrait: () => layout === 'mobile',
    objects: { phone: { getWorldPosition: () => V(d.phone) }, sketchbook: { getWorldPosition: () => V(d.sketchbook) } },
    camera: (v) => views.push(v), begin() {}, end() {}, fade() { views.push('fade'); }, state: () => state, notice() {}, light() {}, tell() {},
  });
  return {
    hope, films, quest, state, live, boxes: d.boxes, get views() { return views; },
    tick(dt = 1 / 60) { time += dt; jobs = jobs.filter((j) => (j.at <= time ? (j.fn(), false) : true)); if (!films.moving) views.push(live()); films.tick(dt); },
  };
}
// Grösster Schritt zwischen zwei Bildern: mm, Grad, Grad Bildwinkel. Und grösste Änderung davon (Ruck)
function steps(views) {
  const m = { mm: 0, deg: 0, fov: 0, jerk: 0, spin: 0 };
  let last = null;
  let was = null;
  for (const v of views.map(toVec)) {
    if (last) {
      const d = v.map((x, i) => x - last[i]);
      d[3] = Math.atan2(Math.sin(d[3]), Math.cos(d[3]));
      const mm = Math.hypot(d[0], d[1], d[2]) * 1000;
      const deg = Math.hypot(d[3] * Math.cos(v[4]), d[4]) * 57.3;
      m.mm = Math.max(m.mm, mm); m.deg = Math.max(m.deg, deg); m.fov = Math.max(m.fov, Math.abs(d[5]));
      if (was) { m.jerk = Math.max(m.jerk, Math.hypot(...[0, 1, 2].map((i) => d[i] - was[i])) * 1000); m.spin = Math.max(m.spin, Math.hypot(d[3] - was[3], d[4] - was[4]) * 57.3); }
      was = d;
    }
    last = v;
  }
  return m;
}
const smoothEnough = (m, name, lim) => { for (const k of Object.keys(lim)) assert.ok(m[k] <= lim[k], `${name}: ${k} ${m[k].toFixed(2)} > ${lim[k]}`); };

for (const layout of ['desktop', 'mobile']) {
  test(`${layout}: jede Szene ohne Sprung, vom Besucherblick bis genau dorthin zurück`, () => {
    for (let n = 1; n <= 5; n++) {
      const s = stage(layout, { sway: (t) => 0.2 * Math.sin(t) });
      for (let i = 0; i < 30; i++) s.tick();
      s.films.play(n);
      let frames = 0;
      let ran = 0;
      while (s.films.moving && frames < 900) { if (s.films.active) ran++; s.tick(); frames++; }
      for (let i = 0; i < 10; i++) s.tick();
      if (process.env.SHOW) console.log(layout, n, (frames / 60).toFixed(1), JSON.stringify(steps(s.views)), blocked(s.views.map((v) => v.pos), s.boxes, 0.02));
      assert.ok(ran / 60 <= RUN_MAX + 0.05 && frames / 60 <= 9.1, `Szene ${n} dauert ${(frames / 60).toFixed(1)} s`);
      assert.ok(frames > 120, `Szene ${n} lief wirklich`);
      smoothEnough(steps(s.views), `Szene ${n}`, { mm: 36, deg: 2.6, fov: 1.2, jerk: 3.2, spin: 0.5 });
      assert.equal(blocked(s.views.map((v) => v.pos), s.boxes, 0.02), 0, `Szene ${n} fährt durch kein Möbel`);
    }
  });
  test(`${layout}: Überspringen in jedem Moment gleitet zurück, ohne Ruck, in ${TRAVEL.skip} s`, () => {
    for (let n = 1; n <= 5; n++) for (const at of [0, 5, 20, 50, 90, 150, 220]) {
      const s = stage(layout);
      for (let i = 0; i < 30; i++) s.tick();
      s.films.play(n);
      for (let i = 0; i < at; i++) s.tick();
      if (!s.films.active) continue;
      s.films.skip();
      assert.equal(s.films.active, false, 'Zustand gilt sofort');
      let back = 0;
      while (s.films.moving) { s.tick(); back++; }
      s.tick();
      assert.ok(Math.abs(back / 60 - TRAVEL.skip) < 0.05, `${back} Bilder`);
      const m = steps(s.views);
      if (process.env.SHOW) console.log(layout, n, at, JSON.stringify(m));
      smoothEnough(m, `Szene ${n}, Bild ${at}`, { mm: 125, deg: 6.5, fov: 3.5, jerk: 22, spin: 1.2 });
    }
  });
}

test('auch bei ungleichen Bildern (Ruckler) landet die Kamera genau auf der Übersicht', () => {
  const s = stage('mobile');
  s.films.play(3);
  for (let i = 0; s.films.moving && i < 2000; i++) s.tick([0.008, 0.016, 0.05, 0.033][i % 4]);
  const at = toVec(s.views.at(-1));
  s.tick(0);
  assert.ok(toVec(s.live()).every((v, i) => Math.abs(v - at[i]) < 1e-6));
});

test('Handy um mehr als 180° gedreht: hin und zurück auf dem kurzen Weg', () => {
  for (const turn of [200, 340, 560, -200, -560]) {
    const s = stage('mobile', { sway: () => (turn * Math.PI) / 180 });
    s.tick();
    s.films.play(1);
    let sum = 0;
    let last = null;
    while (s.films.moving) {
      s.tick();
      const [,,, yaw] = toVec(s.views.at(-1));
      if (last !== null) sum += Math.abs(Math.atan2(Math.sin(yaw - last), Math.cos(yaw - last)));
      last = yaw;
    }
    assert.ok((sum * 180) / Math.PI < 2 * 180 + 60, `${turn}°: Weg ${Math.round((sum * 180) / Math.PI)}°`);
  }
});

test('Dreht sich das Handy während der Rückfahrt über ±180°, kippt die Fahrt nicht', () => {
  const t = createTrack();
  let yaw = 3;
  const src = (dt) => { yaw += dt * 1.5; return toView([0, 0, 0, yaw, 0, 50]); };
  const views = [];
  t.start(toView([0, 0, 0, 0, 0, 50]));
  t.go(src, 1);
  for (let i = 0; i < 70; i++) views.push(t.tick(1 / 60));
  assert.ok(steps(views).spin < 0.6);
});

test('«Bewegung reduzieren»: stille Bilder mit Überblendung statt Fahrt', () => {
  const s = stage('desktop', { reduced: true });
  s.films.play(3);
  while (s.films.moving) s.tick();
  assert.ok(s.views.filter((v) => v === 'fade').length >= 2);
  const still = new Set(s.views.filter((v) => v !== 'fade').map((v) => v.fov.toFixed(1)));
  assert.equal(still.size, 2, 'nur Szene und Übersicht');
});

test('Warteschlange: nie über einer Nahansicht, nur die neuste Szene, danach nichts im Rücken', () => {
  const s = stage('desktop');
  const run = (sec) => { for (let i = 0; i < sec * 60; i++) s.tick(); };
  s.state.focus = 'macbook';
  s.quest.jump(1);
  s.quest.emit('lamp', { on: false });
  run(20);
  assert.equal(s.films.pending, 2);
  s.quest.emit('locate', { text: 'HOPE-2511' });
  run(20);
  assert.deepEqual([s.films.active, s.films.pending], [false, 3], 'die ältere ist vergessen');
  s.state.focus = '';
  s.state.flight = true;
  run(1);
  s.state.flight = false;
  run(1.4);
  assert.equal(s.films.active, false, 'erst Ruhe');
  run(0.2);
  assert.equal(s.films.id, 3);
  run(12);
  assert.deepEqual([s.films.moving, s.films.pending], [false, 0]);
});

test('Lampe vor der Szene wieder an: die Spur-Szene fällt weg, statt ins Leere zu fliegen', () => {
  const s = stage('desktop');
  s.quest.jump(1);
  s.quest.emit('lamp', { on: false });
  s.hope.dark = false;
  for (let i = 0; i < 300; i++) s.tick();
  assert.deepEqual([s.films.moving, s.films.pending], [false, 0]);
});
