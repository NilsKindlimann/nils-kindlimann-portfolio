import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTrack, toVec, toView } from '../src/film-camera.js';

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
