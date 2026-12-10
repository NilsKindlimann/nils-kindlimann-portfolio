// Kamera: Übersicht je Layout und Fahrten zu Objekten.
// Nahansichten werden aus der Bounding Box des Objekts berechnet – passen also auch nach Umplatzieren oder Modell-Tausch.
import * as THREE from 'three';
import { LAYOUTS, layoutName } from './layout.js';
import { focusInfo } from './objects.js';

export const isMobileLayout = () => layoutName() === 'mobile';

export function overview() {
  const o = LAYOUTS[layoutName()].overview;
  return { pos: new THREE.Vector3(...o.pos), target: new THREE.Vector3(...o.target), fov: o.fov };
}

// Flache Objekte von schräg oben, stehende von vorne. Abstand so, dass das Objekt etwa die Hälfte des Bildes füllt.
const FLAT = ['phone', 'card', 'sketchbook'];

export function closeup(obj) {
  // Objekte, die sich beim Fokus bewegen (Handy, Skizzenbuch), geben ihr Ziel selbst an
  const fb = obj.userData.focusBox?.();
  const { center, size } = fb ?? focusInfo(obj);
  const mobile = isMobileLayout();
  const id = obj.userData.id;
  const flat = !fb && FLAT.includes(id);
  const fov = mobile ? 52 : 42;
  const extent = Math.max(size.x, size.z * (flat ? 1 : 0.5), size.y);
  const fill = fb?.fill ?? (flat ? (mobile ? 0.42 : 0.4) : (mobile ? 0.62 : 0.55));
  let dist = extent / fill / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
  if (fb) {
    // Angehobene Objekte: so weit weg, dass Höhe UND Breite in den freien Bildbereich passen
    const tanH = 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const aspect = window.innerWidth / window.innerHeight;
    dist = Math.max(size.y / (mobile ? 0.44 : fill) / tanH, size.x / ((mobile ? 0.9 : 0.5) * aspect) / tanH);
  } else if (mobile) dist *= 1.25; // Hochformat: Breite ist der Engpass
  dist = Math.max(dist, 0.28);

  const target = center.clone();
  const pos = flat
    ? new THREE.Vector3(center.x, center.y + dist * 0.9, center.z + dist * 0.45)
    : new THREE.Vector3(center.x, center.y + dist * 0.22, center.z + dist);
  if (!mobile) {
    // Platz für das Panel rechts: Bildmitte nach rechts schieben
    const shift = dist * 0.3;
    pos.x += shift;
    target.x += shift;
  } else {
    // Objekt in die obere Bildhälfte, Sheet liegt unten
    target.y -= dist * 0.22;
    if (flat) target.z += dist * 0.25;
  }
  return { pos, target, fov };
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createRig(camera) {
  const target = new THREE.Vector3();
  let anim = null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  function set(view) {
    anim?.resolve();
    anim = null;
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
      target.lerp(base.target, Math.min(1, dt * 3));
    }
    camera.lookAt(target);
  }

  return { set, fly, update, setParallax, get busy() { return !!anim; } };
}
