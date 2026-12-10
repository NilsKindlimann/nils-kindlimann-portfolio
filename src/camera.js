// Kamera: Übersicht je Layout (Desktop/Mobile) und Fahrten zu Objekten.
import * as THREE from 'three';

export const isMobileLayout = () => window.innerWidth / window.innerHeight < 0.85;

// Übersicht: Desktop sieht den ganzen Tisch, Mobile steiler von oben, damit alles ins Hochformat passt.
export function overview() {
  return isMobileLayout()
    ? { pos: new THREE.Vector3(0, 2.75, 2.0), target: new THREE.Vector3(0, 0.02, 0.05), fov: 58 }
    : { pos: new THREE.Vector3(0, 1.05, 1.85), target: new THREE.Vector3(0, 0.22, -0.15), fov: 40 };
}

// Nahansicht eines Objekts: Kamera vor das Objekt, leicht erhöht. Auf Desktop seitlich versetzt, damit das Panel Platz hat.
export function closeup(obj) {
  const f = obj.userData.focus.clone();
  const mobile = isMobileLayout();
  const flat = ['phone', 'card', 'sketchbook'].includes(obj.userData.id);
  const dist = { monitor: 1.45, macbook: 0.7, phone: 0.35, sketchbook: 0.55, card: 0.3, lamp: 0.5 }[obj.userData.id] ?? 0.6;
  const pos = flat
    ? new THREE.Vector3(f.x, f.y + dist * (mobile ? 1.5 : 1.1), f.z + dist * 0.45)
    : new THREE.Vector3(f.x, f.y + dist * 0.25, f.z + dist * (mobile ? 1.4 : 1));
  const target = f.clone();
  if (!mobile) { pos.x += dist * 0.28; target.x += dist * 0.28; } // Platz für Panel rechts
  else { target.y -= dist * 0.35; } // Objekt in obere Bildhälfte, Panel unten
  return { pos, target, fov: mobile ? 55 : 42 };
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createRig(camera) {
  const target = new THREE.Vector3();
  let anim = null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  function set(view) {
    camera.position.copy(view.pos);
    target.copy(view.target);
    camera.fov = view.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
  }

  function fly(view, duration = 1.1) {
    if (reduced.matches) { set(view); return Promise.resolve(); }
    anim?.resolve();
    return new Promise((resolve) => {
      anim = {
        t: 0, duration, resolve,
        fromPos: camera.position.clone(), fromTarget: target.clone(), fromFov: camera.fov,
        view,
      };
    });
  }

  // leichte Parallaxe in der Übersicht
  const parallax = new THREE.Vector2();
  function setParallax(x, y) { parallax.set(x, y); }

  function update(dt, idle) {
    if (anim) {
      anim.t = Math.min(1, anim.t + dt / anim.duration);
      const k = ease(anim.t);
      camera.position.lerpVectors(anim.fromPos, anim.view.pos, k);
      target.lerpVectors(anim.fromTarget, anim.view.target, k);
      camera.fov = anim.fromFov + (anim.view.fov - anim.fromFov) * k;
      camera.updateProjectionMatrix();
      if (anim.t >= 1) { const r = anim.resolve; anim = null; r(); }
    } else if (idle && !reduced.matches) {
      const base = overview();
      const goal = base.pos.clone().add(new THREE.Vector3(parallax.x * 0.08, parallax.y * 0.04, 0));
      camera.position.lerp(goal, Math.min(1, dt * 3));
    }
    camera.lookAt(target);
  }

  return { set, fly, update, setParallax, get busy() { return !!anim; } };
}
