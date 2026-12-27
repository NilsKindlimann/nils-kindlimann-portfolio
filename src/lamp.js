// Tischlampe: Knopf wird eingedrückt, das Licht blendet weich auf und ab (tiefer = wärmer).
// Gedrückt halten dimmt stufenlos, wie bei der echten Lampe. k = aktuelle Helligkeit 0…1.
import * as THREE from 'three';
import { Spring, calmMotion } from './spring.js';
import { islands, patchParts, pointsIn } from './models/mesh-parts.js';

const WARM = new THREE.Color('#ff8436');
const FULL = new THREE.Color('#ffb866');
const DIM_MIN = 0.16;
const HOLD = 0.38; // Sekunden bis zum Dimmen

export function createLamp({ object, light, isOn, turnOn }) {
  const u = { uPress: { value: 0 }, uRing: { value: 0 } };
  const mesh = object.getObjectByName('Bell_Portable_Moss_Table_Lamp');
  if (mesh?.isMesh) {
    const { pts, inv } = pointsIn(mesh, object);
    const part = new Float32Array(pts.length * 2);
    // Knopf = kleine Teile vorne am Fuss (wenige Millimeter gross, vor der Säule)
    for (const s of islands(mesh, pts)) if (s.box.min.z > 0.02 && s.box.max.y < 0.05) for (const i of s.idx) part[i * 2] = 1;
    patchParts(mesh, {
      part, inv, uniforms: u, key: 'lamp-button', head: 'uniform float uPress, uRing;',
      move: 'off.z = -0.0016 * uPress * aPart.x;',
      glow: 'totalEmissiveRadiance += vec3(1.0, 0.62, 0.26) * uRing * vPart.x;',
    });
  }
  const glow = mesh?.isMesh ? mesh : null;
  const press = new Spring(620, 26);
  const rock = new Spring(260, 11);
  const body = object.children[0];
  let k = 1;
  let dim = 1;
  let started = false;
  let hold = null;
  let heldAt = -1e9;
  let down = 0;

  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  addEventListener('pointermove', (e) => {
    if (hold && !hold.on && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 8) end();
  });
  function end() {
    // nur etwas langsam gedrückt, kaum gedimmt: zählt als normaler Klick
    if (hold?.on) { if (hold.lit || Math.abs(dim - hold.from) > 0.12) heldAt = performance.now(); else dim = hold.from; }
    hold = null;
    press.goal = 0;
  }
  return {
    get k() { return k; },
    /** Finger liegt auf der Lampe */
    hold(e) { hold = { x: e.clientX, y: e.clientY, t: 0, on: false, dir: -1 }; press.goal = 1; },
    /** gerade gedimmt: der Klick danach schaltet nicht um */
    held: () => performance.now() - heldAt < 250,
    /** kurzer Druck (Klick, Knopf «Licht», Tastatur) */
    press() {
      dim = 1;
      down = 0.09;
      if (!calmMotion.matches) rock.v -= 0.28;
    },
    update(dt, party = false) {
      if (hold) {
        hold.t += dt;
        if (!hold.on && hold.t > HOLD) {
          hold.on = true;
          hold.from = dim;
          if (!isOn()) { dim = DIM_MIN; hold.dir = 1; hold.lit = true; turnOn(); }
        }
        if (hold.on) {
          dim += hold.dir * dt * 0.5;
          if (dim <= DIM_MIN) { dim = DIM_MIN; hold.dir = 1; }
          if (dim >= 1) { dim = 1; hold.dir = -1; }
        }
      }
      if (down > 0) { down -= dt; press.goal = down > 0 ? 1 : 0; }
      if (calmMotion.matches) press.snap(press.goal); else press.step(dt);
      u.uPress.value = press.x;
      body.rotation.x = rock.step(dt); // kippt beim Drücken kaum merklich nach hinten
      const goal = isOn() ? dim : 0;
      const was = k;
      if (!started || calmMotion.matches) k = goal;
      else {
        k += (goal - k) * (1 - Math.exp(-dt * (goal > k ? 9 : 6.5))); // geht schneller an als aus
        if (Math.abs(goal - k) < 0.002) k = goal;
      }
      started = true;
      if (glow && k !== was) glow.material.emissiveIntensity = glow.userData.base = 0.03 + 0.97 * k; // Leuchtscheibe unter dem Schirm
      u.uRing.value = 0.55 * k + 0.9 * Math.max(0, press.x);
      if (!party) light.color.copy(WARM).lerp(FULL, Math.sqrt(k));
      return k !== was;
    },
    /** vor dem ersten Bild: ohne Überblenden */
    sync() {
      if (started) return;
      k = isOn() ? dim : 0;
      if (glow) glow.material.emissiveIntensity = glow.userData.base = 0.03 + 0.97 * k;
    },
  };
}
