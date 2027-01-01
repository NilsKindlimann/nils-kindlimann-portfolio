// Visitenkarte in der Nahansicht: mit Schwung um alle Achsen drehen. Läuft der Schwung aus, zieht eine Feder die
// Karte in die nächste lesbare Lage (Vorder- oder Rückseite aufrecht zur Kamera). Antippen wendet sie.
// Ohne Fokus legt sie sich wieder flach auf den Tisch, ohne in die Platte zu tauchen.
import * as THREE from 'three';
import { Spring, calmMotion } from './spring.js';
import { sfx } from './audio/sound.js';

const V = () => new THREE.Vector3();
const HALF = [0.0425, 0.0275]; // halbe Kartenmasse (m)
const FLAT = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1);

export function createCardMotion({ canvas, camera, object, isFocused, isHovered, onDragEnd }) {
  const card = object.getObjectByName('card');
  const w = V(); // Winkelgeschwindigkeit in Weltkoordinaten
  const lift = new Spring(150, 19);
  const state = { drag: null, intro: 1, side: 1, free: 0 };
  const right = V();
  const up = V();
  const back = V();
  const axis = V();
  const q = new THREE.Quaternion();
  const pq = new THREE.Quaternion();
  const rest = new THREE.Quaternion();
  const basis = new THREE.Matrix4();
  const tilt = { x: new Spring(60, 13), y: new Spring(60, 13) };
  const look = addSheen(card);

  function rotateWorld(ax, angle) {
    card.parent.getWorldQuaternion(pq);
    q.setFromAxisAngle(ax, angle);
    q.premultiply(pq.clone().invert()).multiply(pq);
    card.quaternion.premultiply(q).normalize();
  }
  // Ruhelage (lokal): Karte schaut zur Kamera, Schrift aufrecht; side −1 = Rückseite
  function restPose() {
    camera.matrixWorld.extractBasis(right, up, back);
    const s = state.side;
    basis.makeBasis(right.clone().multiplyScalar(s), back.clone().multiplyScalar(s), up.clone().negate());
    rest.setFromRotationMatrix(basis);
    // ein Hauch Neigung zum Zeiger hin: das Licht wandert über das Papier
    rest.premultiply(q.setFromAxisAngle(up, tilt.x.x)).premultiply(q.setFromAxisAngle(right, tilt.y.x));
    card.parent.getWorldQuaternion(pq);
    return rest.premultiply(pq.invert());
  }
  // Welche Seite schaut gerade zur Kamera?
  function facing() {
    card.getWorldQuaternion(q);
    camera.matrixWorld.extractBasis(right, up, back);
    return axis.set(0, 1, 0).applyQuaternion(q).dot(back) >= 0 ? 1 : -1;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!isFocused()) return;
    state.drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
    w.set(0, 0, 0); // festhalten
    state.intro = 1;
    state.free = 0;
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      tilt.x.goal = (e.clientX / innerWidth - 0.5) * 0.24;
      tilt.y.goal = (e.clientY / innerHeight - 0.5) * 0.2;
    }
    const d = state.drag;
    if (!d || !isFocused()) return;
    const now = performance.now();
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    const step = Math.max(0.008, (now - d.t) / 1000);
    Object.assign(d, { x: e.clientX, y: e.clientY, t: now });
    d.moved += Math.hypot(dx, dy);
    const k = 0.011; // Bogenmass pro Pixel
    camera.matrixWorld.extractBasis(right, up, back);
    axis.copy(up).multiplyScalar(dx * k).addScaledVector(right, dy * k);
    const angle = axis.length();
    if (angle < 1e-6) return;
    w.lerp(back.copy(axis).divideScalar(step).clampLength(0, 20), 0.6);
    rotateWorld(axis.divideScalar(angle), angle);
  });
  const end = () => {
    if (!state.drag) return;
    if (state.drag.moved > 6) onDragEnd();
    if (performance.now() - state.drag.t > 90) w.set(0, 0, 0); // vor dem Loslassen stillgehalten: kein Schwung
    state.drag = null;
  };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);

  return {
    get drag() { return state.drag; },
    /** beim Öffnen einmal ganz um die Hochachse drehen, landet mit der Vorderseite oben */
    open() {
      w.set(0, 0, 0);
      state.side = 1;
      state.free = 0;
      state.intro = calmMotion.matches ? 1 : 0;
    },
    /** Karte wenden (Antippen, Leertaste/Enter) */
    flip() {
      if (state.intro < 1) return false;
      sfx('card');
      state.side = -facing();
      state.free = calmMotion.matches ? 0 : 0.2;
      camera.matrixWorld.extractBasis(right, up, back);
      w.copy(up).multiplyScalar(9.5);
      return true;
    },
    update(dt) {
      if (!card) return;
      const on = isFocused();
      tilt.x.step(dt);
      tilt.y.step(dt);
      const held = on && state.drag; // zurück zum Tisch mit gedrückter Taste: Karte loslassen
      if (!on) state.intro = 1;
      if (!on && state.drag) w.set(0, 0, 0);
      if (state.intro < 1 && !held) {
        state.intro = Math.min(1, state.intro + dt / 1.15);
        const e = 1 - (1 - state.intro) ** 3;
        card.quaternion.slerpQuaternions(FLAT, restPose(), e).multiply(q.setFromAxisAngle(Z, -Math.PI * 2 * e));
      } else if (!held) {
        const speed = w.length();
        if (speed > 1e-3) rotateWorld(axis.copy(w).divideScalar(speed), speed * dt);
        state.free = Math.max(0, state.free - dt);
        if (!on) {
          w.multiplyScalar(Math.exp(-dt * 9));
          card.quaternion.slerp(FLAT, 1 - Math.exp(-dt * 7));
        } else if (calmMotion.matches) {
          w.set(0, 0, 0);
          card.quaternion.copy(restPose());
        } else if (!state.free) {
          if (speed > 3.5 && state.side) state.side = facing(); // solange sie wirbelt, entscheidet erst das Ausrollen
          // Drehfeder: greift erst, wenn der Schwung nachlässt
          const grip = THREE.MathUtils.smoothstep(7 - speed, 0, 5);
          const err = restPose().multiply(q.copy(card.quaternion).invert());
          if (err.w < 0) err.set(-err.x, -err.y, -err.z, -err.w);
          const ang = 2 * Math.acos(Math.min(1, err.w));
          card.parent.getWorldQuaternion(pq);
          axis.set(err.x, err.y, err.z);
          if (axis.lengthSq() > 1e-12) w.addScaledVector(axis.normalize().applyQuaternion(pq), ang * 46 * grip * dt);
          w.multiplyScalar(Math.exp(-dt * (1.5 + 8.5 * grip)));
        }
      }
      if (held) state.side = facing();
      // Höhe: in der Nahansicht schwebt sie; beim Zurücklegen nie tiefer, als die gekippte Kante es erlaubt
      lift.goal = on ? 0.065 : isHovered() ? 0.012 : 0;
      if (calmMotion.matches) lift.snap(lift.goal); else lift.step(dt);
      const c = card.quaternion;
      const edge = Math.abs(axis.set(1, 0, 0).applyQuaternion(c).y) * HALF[0] + Math.abs(axis.set(0, 0, 1).applyQuaternion(c).y) * HALF[1];
      card.position.y = Math.max(lift.x, edge);
      look.value += ((on ? 1 : isHovered() ? 0.45 : 0.12) - look.value) * (1 - Math.exp(-dt * 4));
    },
  };
}

// Streiflicht auf Papier und Kante: ein gedachtes weiches Licht oben links neben der Kamera. Kein echtes Licht,
// das würde jedes Material der Szene verteuern.
function addSheen(card) {
  const uSheen = { value: 0.12 };
  card?.traverse((m) => {
    if (!m.isMesh) return;
    m.material.onBeforeCompile = (sh) => {
      sh.uniforms.uSheen = uSheen;
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', 'uniform float uSheen;\nvoid main() {')
        .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
          {
            vec3 kl = normalize(vec3(-0.42, 0.62, 0.66));
            float diff = max(dot(normal, kl), 0.0);
            float spec = pow(max(dot(normal, normalize(kl + normalize(vViewPosition))), 0.0), mix(60.0, 9.0, roughnessFactor));
            totalEmissiveRadiance += uSheen * vec3(1.0, 0.9, 0.78) * (diffuseColor.rgb * diff * 0.5 + spec * mix(0.55, 0.03, roughnessFactor));
          }`);
    };
    m.material.customProgramCacheKey = () => 'card-sheen';
    m.material.needsUpdate = true;
  });
  return uSheen;
}
