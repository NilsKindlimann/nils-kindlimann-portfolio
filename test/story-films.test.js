// Die sechs Filme ohne Browser: gleicher Endzustand, Zeitgrenze, keine Sprünge, genau zurück zur Ansicht des Besuchers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createDirector, TRAVEL } from '../src/cutscene.js';
import { toVec, toView, blocked } from '../src/film-camera.js';
import { FILMS } from '../src/story-films.js';
import { nodeOf } from '../src/story-graph.js';
import { PLACES } from '../src/hope-ways.js';

const DATA = JSON.parse(readFileSync(new URL('./fixtures/hope-scene.json', import.meta.url)));
const CASES = [['s1'], ['knock', 'self'], ['knock', 'nils'], ['knock', 'silent'], ['ret'], ['s_closed'], ['s4', 'open'], ['s4', 'sold'], ['s_across']];
const SEC = { out: 6, in: 5, gap: 3, sill: 5.6, desk: 9, leap: 1 }; // so lange dauern Hopes Wege ungefähr
const ENDS = { in: 'gap', desk: 'mat', leap: 'out' };

/** Bühne aus Attrappen: merkt sich, was gerade gilt */
function stage(layout, { sway = () => 0, reduced = false } = {}) {
  const now = { t: 0, env: 0, light: false, feet: 0, glow: 1, shade: 1, city: 0, look: undefined };
  const views = [];
  const ends = [];
  const said = [];
  const played = [];
  let jobs = [];
  const later = (sec, fn) => { jobs.push({ at: now.t + sec, fn }); return sec; };
  const V = (a) => ({ x: a[0], y: a[1], z: a[2], toArray: () => [...a], clone() { return V(a); } });
  const at = () => V(PLACES[now.hope]?.p ?? DATA[layout].places.mat);
  const hope = {
    get at() { return now.hope; }, moving: false, visible: true,
    place(id) { now.hope = id; jobs = jobs.filter((j) => !j.walk); this.moving = false; },
    walk(name, { onMark, done } = {}) {
      now.hope = ENDS[name] ?? name;
      if (reduced) { onMark?.({ type: 'land' }); done?.(); return 0; }
      this.moving = true;
      jobs.push({ at: now.t + SEC[name], walk: true, fn: () => { this.moving = false; done?.(); } });
      return SEC[name];
    },
    finish() { jobs.filter((j) => j.walk).forEach((j) => j.fn()); jobs = jobs.filter((j) => !j.walk); },
    clip: () => 3, flick() {}, hear() {}, dot(on) { now.dot = on; }, look(p) { now.look = p; },
    homePose: () => ({ p: V(DATA[layout].places.mat), k: 1, yaw: 0.35 }), headAt: at, tagAt: at, center: at, get lean() { return 0; },
  };
  const door = { angle: 10, set(s) { Object.assign(now, typeof s === 'string' ? { leaf: s } : s); }, rattle() {}, hush() {}, onLeaf: () => V([-4.8, 0, 1.2]) };
  const line = (id) => id;
  const sound = { play(name, o) { played.push(name); assert.ok(o === undefined || !o.at || o.at.length === 3 || o.at.x !== undefined, name); }, city(k) { now.city = k; }, stop() {} };
  const live = () => { // Maus oder Handy bewegen die Übersicht auch während des Films weiter
    const v = toVec(DATA[layout].live);
    v[3] += sway(now.t);
    v[0] += 0.03 * Math.sin(now.t * 1.3);
    return toView(v);
  };
  const film = createDirector({ live, view: (v) => views.push(v), reduced: () => reduced, fade: () => views.push('fade'), say: (t) => said.push(t), onEnd: (f, why) => ends.push(why) });
  const parts = {
    hope, door, sound, line, portrait: () => layout === 'mobile',
    paper: { envelope: { slide(k) { now.env = k; } } },
    props: { curtain: { swing() {} } },
    stair: { light(on) { now.light = on; }, get on() { return now.light; }, shadows(a, b) { now.feet = !!a + !!b; }, glow(k = 1) { now.glow = k; } },
    objects: { phone: { getWorldPosition: () => V([0, 0, 0]) }, cat: {} },
    shade(k = 1) { now.shade = k; }, buzz() {},
  };
  return {
    now, film, views, ends, said, played, live,
    play(id, v) { film.play({ id, max: nodeOf(id).sec, later: true, ...FILMS[id](parts, v) }); },
    tick(dt = 1 / 60) { now.t += dt; const due = jobs.filter((j) => j.at <= now.t); jobs = jobs.filter((j) => j.at > now.t); due.forEach((j) => j.fn()); if (!film.moving) views.push(live()); film.tick(dt); },
  };
}
/** Was nach dem Film gilt. Hope, Türflügel und Punkt stellt danach die Geschichte selbst (story-wire.js, apply) */
const left = ({ env, light, feet, glow, city, look }) => JSON.stringify({ env, light, feet, glow, city, look: look ?? null });

// Grösster Schritt zwischen zwei Bildern: mm, Grad, Grad Bildwinkel. Und grösste Änderung davon (Ruck)
function steps(views) {
  const m = { mm: 0, deg: 0, fov: 0, jerk: 0, spin: 0 };
  let last = null;
  let was = null;
  for (const v of views.map(toVec)) {
    if (last) {
      const d = v.map((x, i) => x - last[i]);
      d[3] = Math.atan2(Math.sin(d[3]), Math.cos(d[3]));
      m.mm = Math.max(m.mm, Math.hypot(d[0], d[1], d[2]) * 1000);
      m.deg = Math.max(m.deg, Math.hypot(d[3] * Math.cos(v[4]), d[4]) * 57.3);
      m.fov = Math.max(m.fov, Math.abs(d[5]));
      if (was) { m.jerk = Math.max(m.jerk, Math.hypot(...[0, 1, 2].map((i) => d[i] - was[i])) * 1000); m.spin = Math.max(m.spin, Math.hypot(d[3] - was[3], d[4] - was[4]) * 57.3); }
      was = d;
    }
    last = v;
  }
  return m;
}
const within = (m, name, lim) => { for (const k of Object.keys(lim)) assert.ok(m[k] <= lim[k], `${name}: ${k} ${m[k].toFixed(2)} > ${lim[k]}`); };

for (const layout of ['desktop', 'mobile']) for (const [id, v] of CASES) {
  const name = `${layout} ${id}${v ? `/${v}` : ''}`;
  const full = () => { const s = stage(layout); s.play(id, v); while (s.film.moving) s.tick(); return left(s.now); };

  test(`${name}: in der Zeit, ohne Sprung, genau zurück`, () => {
    const s = stage(layout, { sway: (t) => 0.15 * Math.sin(t) });
    for (let i = 0; i < 30; i++) s.tick();
    s.play(id, v);
    let n = 0;
    while (s.film.moving && n < 1200) { s.tick(); n++; }
    for (let i = 0; i < 5; i++) s.tick();
    const sec = nodeOf(id).sec;
    assert.ok(n / 60 <= sec + 0.05 && n / 60 > sec - 1.2, `${(n / 60).toFixed(2)} s statt ${sec}`);
    const m = steps(s.views);
    if (process.env.SHOW) console.log(name, (n / 60).toFixed(1), JSON.stringify(m));
    within(m, name, { mm: 60, deg: 2.9, fov: 1.2, jerk: 5, spin: 0.5 });
    // Die Möbel am Boden stammen in dieser Datei aus dem früheren, schmaleren Zimmer: hier zählt nur, was auf dem Tisch steht
    assert.equal(blocked(s.views.map((x) => x.pos), DATA[layout].boxes.filter((b) => b.min[1] > -0.1), 0.02), 0, 'fährt durch nichts auf dem Tisch');
    assert.deepEqual(s.ends, ['end']);
    assert.equal(s.said.at(-1) ?? '', '', 'Untertitel weg');
  });

  test(`${name}: übersprungen, abgebrochen, «Bewegung reduzieren»: gleicher Endzustand`, () => {
    const want = full();
    for (const at of [0, 4, 30, 100, 170, 260, 330, 420, 560, 700]) for (const how of ['skip', 'cut']) {
      const s = stage(layout);
      s.play(id, v);
      for (let i = 0; i < at; i++) s.tick();
      if (!s.film.active) continue;
      s.film[how]();
      assert.equal(s.film.active, false);
      let back = 0;
      while (s.film.moving) { s.tick(); back++; }
      assert.ok(back / 60 <= TRAVEL.skip + 0.05);
      assert.equal(left(s.now), want, `${how} nach ${at} Bildern`);
      assert.deepEqual(s.ends, [how === 'skip' ? 'skip' : 'end']);
      if (how === 'skip') within(steps(s.views), `${name}, Bild ${at}`, { deg: 11, fov: 5, spin: 1.6 });
    }
    const calm = stage(layout, { reduced: true });
    calm.play(id, v);
    let n = 0;
    while (calm.film.moving && n < 1200) { calm.tick(); n++; }
    assert.equal(left(calm.now), want, 'reduziert');
    const pics = calm.views.filter((x) => x !== 'fade');
    const jumps = pics.slice(1).filter((x, i) => Math.hypot(...x.pos.map((q, k) => q - pics[i].pos[k])) > 0.05).length;
    assert.ok(jumps <= 4, `stille Bilder statt einer Fahrt (${jumps} Wechsel)`);
    assert.ok(calm.views.filter((x) => x === 'fade').length >= 2);
    assert.ok(Math.abs(n / 60 - nodeOf(id).sec) < 0.2, 'gleich lang');
  });

  test(`${name}: «nicht jetzt» räumt auf`, () => {
    const s = stage(layout);
    const before = left(s.now);
    s.play(id, v);
    for (let i = 0; i < 50; i++) s.tick();
    s.film.later();
    while (s.film.moving) s.tick();
    assert.equal(left(s.now), before);
    assert.deepEqual(s.ends, ['later']);
  });
}

test('Handy um mehr als 180° gedreht: hin und zurück auf dem kurzen Weg', () => {
  for (const turn of [200, 340, 560, -200, -560]) {
    const s = stage('mobile', { sway: () => (turn * Math.PI) / 180 });
    s.tick();
    s.play('knock', 'nils');
    let sum = 0;
    let last = null;
    while (s.film.moving) {
      s.tick();
      const [,,, yaw] = toVec(s.views.at(-1));
      if (last !== null) sum += Math.abs(Math.atan2(Math.sin(yaw - last), Math.cos(yaw - last)));
      last = yaw;
    }
    assert.ok((sum * 180) / Math.PI < 2 * 180 + 30, `${turn}°: Weg ${Math.round((sum * 180) / Math.PI)}°`);
  }
});

test('auch bei ungleichen Bildern (Ruckler) landet die Kamera genau auf der Übersicht', () => {
  const s = stage('mobile');
  s.play('knock', 'nils');
  for (let i = 0; s.film.moving && i < 2000; i++) s.tick([0.008, 0.016, 0.05, 0.033][i % 4]);
  const at = toVec(s.views.at(-1));
  assert.ok(toVec(s.live()).every((v, i) => Math.abs(v - at[i]) < 1e-6));
});
