// Drehstuhl am Desktop: die reine Rechnung (ohne DOM, getestet in test/swivel.test.js).
// Winkel in rad wie im Kamera-Rig: gier positiv = nach links, nick positiv = nach unten, 0/0 = Blick auf den Tisch.
import { k0, k1 } from './film-camera.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
/** Winkel auf -π…π */
export const wrap = (a) => a - Math.round(a / TAU) * TAU;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const SWIVEL = {
  step: 60 * RAD, // ein Druck auf A/D oder einen Randknopf
  away: 70 * RAD, // ab hier sitzt man ganz im Stuhl, davor geht es fliessend aus der Tischansicht heraus
  pitch: 34 * RAD, // so weit hoch und runter
  catch: 12 * RAD, // bleibt der Stuhl fast vor dem Tisch stehen, rastet er dort ein
  friction: 2.1, // 1/s
  drag: 0.12, // rad/s², bringt den Rest zum Stehen, statt ewig zu kriechen
  max: 5, // rad/s
  phi: 95 * RAD, // Blick im Stuhl: knapp unter dem Horizont (90° = waagrecht)
};

/** 0 = Tischansicht, 1 = im Stuhl. Beginnt und endet ohne Ruck */
export function seatWeight(yaw) {
  const s = Math.min(1, Math.abs(wrap(yaw)) / SWIVEL.away);
  return s * s * s * (10 - 15 * s + 6 * s * s);
}

/** Vertikaler Bildwinkel im Stuhl: rund 78° breit, in schmalen und sehr breiten Fenstern begrenzt (kein Fischauge) */
export const seatFov = (aspect) => clamp((2 * Math.atan(Math.tan(39 * RAD) / aspect)) / RAD, 36, 58);

/** Nächste Raststelle von from aus. extra = zusätzliche Stelle (z. B. die Balkontür), null = nur die festen */
export function nextStop(from, dir, extra = null) {
  const S = SWIVEL.step;
  let n = dir > 0 ? Math.floor(from / S + 1e-6) + 1 : Math.ceil(from / S - 1e-6) - 1;
  if (Math.abs(n * S - from) < S / 3) n += dir;
  if (extra === null) return n * S;
  const e = extra + Math.round((from + dir * S * 0.5 - extra) / TAU) * TAU;
  const ahead = (e - from) * dir;
  return ahead > 6 * RAD && ahead < (n * S - from) * dir ? e : n * S;
}

/** calm(): Bewegung reduzieren, dann kein Schwung und nur kurze Drehungen · extra(): zusätzliche Raststelle (rad) oder null */
export function createSwivel({ calm = () => false, extra = () => null } = {}) {
  let yaw = 0;
  let pitch = 0;
  let v = [0, 0];
  let held = false;
  let rolled = 0; // Sekunden, in denen das Trackpad noch als «in Bewegung» gilt
  let turn = null; // { yaw, pitch, off, v, t, T }: Fahrt zu einem Winkel, übernimmt das laufende Tempo

  function turnTo(y, p) {
    const off = [yaw - y, pitch - p];
    const far = Math.hypot(...off);
    turn = { yaw: y, pitch: p, off, v: calm() ? [0, 0] : v, t: 0, T: calm() ? 0.35 : clamp(0.7 + 0.42 * far, 0.7, 2) };
  }
  function set(y, p) {
    const n = Math.round(y / TAU) * TAU;
    yaw = y - n;
    if (turn) turn.yaw -= n;
    pitch = clamp(p, -SWIVEL.pitch, SWIVEL.pitch);
  }
  const still = () => { v = [0, 0]; };

  return {
    get yaw() { return yaw; },
    get pitch() { return pitch; },
    get held() { return held; },
    /** dreht sich noch oder wird gedreht */
    get moving() { return held || !!turn || rolled > 0 || v[0] !== 0 || v[1] !== 0; },
    /** vom Tisch abgewandt (und nicht schon auf dem Rückweg) */
    get turned() { return turn ? Math.abs(wrap(turn.yaw)) + Math.abs(turn.pitch) > 1e-6 : yaw !== 0 || pitch !== 0; },
    grab() { held = true; turn = null; still(); },
    /** dy, dp in rad, dt in s seit der letzten Bewegung */
    pull(dy, dp, dt) {
      if (!held) return;
      set(yaw + dy, pitch + dp);
      const h = Math.max(0.004, dt);
      const f = 1 - Math.exp(-h / 0.04); // einzelne Mausereignisse zittern: Tempo über rund 40 ms mitteln
      v = [dy / h, dp / h].map((x, i) => clamp(v[i] + (x - v[i]) * f, -SWIVEL.max, SWIVEL.max));
    },
    /** idle: Sekunden seit der letzten Bewegung. Wer vor dem Loslassen anhält, bekommt keinen Schwung */
    release(idle = 0) { held = false; if (idle > 0.08 || calm()) still(); },
    /** Trackpad oder Rad: das System liefert den Schwung schon selbst */
    roll(dy) { if (held) return; turn = null; still(); set(yaw + dy, pitch); rolled = 0.25; },
    /** eine Stufe weiter: 1 = nach links, -1 = nach rechts. Mehrmals drücken zählt zusammen und trifft immer wieder den Tisch */
    step(dir) {
      turnTo(nextStop(turn ? turn.yaw : yaw, dir, extra()), 0);
    },
    /** zu einem bestimmten Winkel, auf dem kürzeren Weg */
    face(y, p = 0) { held = false; turnTo(yaw + wrap(y - yaw), clamp(p, -SWIVEL.pitch, SWIVEL.pitch)); },
    /** zurück zum Tisch, auf dem kürzeren Weg */
    home() { if (yaw || pitch || turn) turnTo(0, 0); },
    reset() { yaw = pitch = 0; held = false; rolled = 0; turn = null; still(); },
    tick(dt) {
      if (held) return;
      rolled = Math.max(0, rolled - dt);
      if (turn) {
        turn.t = Math.min(turn.T, turn.t + dt);
        const s = turn.t / turn.T;
        const at = turn.off.map((o, i) => o * k0(s) + turn.v[i] * turn.T * k1(s));
        const [y, p] = [yaw, pitch];
        const next = [turn.yaw + at[0], turn.pitch + at[1]];
        if (dt > 0) v = [(next[0] - y) / dt, (next[1] - p) / dt];
        set(...next);
        if (s >= 1) { const t = turn; turn = null; still(); set(t.yaw, t.pitch); if (Math.abs(yaw) < 1e-9) yaw = 0; }
        return;
      }
      const speed = Math.hypot(...v);
      if (speed > 0) {
        const left = Math.max(0, speed * Math.exp(-SWIVEL.friction * dt) - SWIVEL.drag * dt);
        const f = left < 0.004 ? 0 : left / speed;
        set(yaw + v[0] * dt, pitch + v[1] * dt);
        v = [v[0] * f, Math.abs(pitch) >= SWIVEL.pitch ? 0 : v[1] * f];
        if (Math.abs(v[1]) < 1e-6) v[1] = 0;
        return;
      }
      if (rolled <= 0 && (yaw || pitch) && Math.abs(yaw) < SWIVEL.catch && Math.abs(pitch) < SWIVEL.catch) turnTo(0, 0);
    },
  };
}
