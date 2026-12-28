// Was von der alten Suche «Wo ist Hope?» bleibt: die Feder, das Antippen kleiner Dinge über die Entfernung auf dem
// Bildschirm (kein Strahl) und das Hochheben vor die Kamera. Alles ohne Wissen über einzelne Dinge.
import * as THREE from 'three';

/** Feder: folgt dem Ziel mit Schwung (k = Härte, c = Dämpfung) */
export function spring(x = 0, k = 170, c = 16) {
  const s = {
    x, v: 0, to: x,
    set(a) { s.x = s.to = a; s.v = 0; },
    tick(dt) {
      for (let left = dt; left > 0; left -= 1 / 120) { // kleine Schritte, sonst wird sie bei langsamen Bildern instabil
        const h = Math.min(left, 1 / 120);
        s.v += ((s.to - s.x) * k - s.v * c) * h;
        s.x += s.v * h;
      }
      return s.x;
    },
  };
  return s;
}

/**
 * Das nächste Ding unter dem Finger. items: [{ p: Vector3 (Mitte, Welt), r: Radius in m, … }], x/y und tol in Bildpunkten.
 * size: Bildgrösse { w, h }. Ergebnis: das Ding oder null
 */
export function tapNearest(items, camera, x, y, tol = 14, size = { w: innerWidth, h: innerHeight }) {
  const v = new THREE.Vector3();
  let best = null;
  for (const it of items) {
    v.copy(it.p).project(camera);
    if (v.z > 1) continue; // hinter der Kamera
    const dist = it.p.distanceTo(camera.position);
    const r = (it.r / (dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))) * (size.h / 2) + tol;
    const d = Math.hypot(((v.x + 1) / 2) * size.w - x, ((1 - v.y) / 2) * size.h - y) / r;
    if (d < 1 && (!best || d < best.d)) best = { it, d };
  }
  return best?.it ?? null;
}

/**
 * Ein Ding schwebt vor die Kamera und wieder an seinen Platz. Es bleibt oben, bis putBack() kommt.
 * up(g, { size, flat }): size = Höhe in m, flat = liegt auf dem Tisch und richtet sich auf · tick(dt) pro Bild
 */
export function createLift({ camera, reduced = () => false }) {
  const k = spring(0, 95, 17);
  const v = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const FACE_UP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  let it = null;
  const drop = () => { it.g.position.copy(it.p); it.g.quaternion.copy(it.q); it = null; };
  return {
    up(g, { size = 0.12, flat = true } = {}) {
      if (it) drop();
      it = { g, size, flat, p: g.position.clone(), q: g.quaternion.clone() };
      k.set(0);
      k.to = 1;
    },
    putBack() { k.to = 0; },
    get held() { return k.to === 1 ? it?.g ?? null : null; },
    tick(dt) {
      if (!it) return;
      const u = reduced() ? (k.x = k.to) : k.tick(dt);
      if (k.to === 0 && u < 0.004) { drop(); return; }
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const d = it.size / (camera.aspect < 0.85 ? 0.62 * camera.aspect : 0.5) / (2 * tan); // halbe Bildhöhe, am Handy gut die halbe Breite
      camera.updateMatrixWorld();
      v.set(0, d * tan * 0.12, -d).applyMatrix4(camera.matrixWorld);
      q.copy(camera.quaternion);
      if (it.flat) q.multiply(FACE_UP);
      it.g.parent?.worldToLocal(v);
      it.g.position.copy(it.p).lerp(v, u);
      it.g.quaternion.copy(it.q).slerp(q, Math.min(1, Math.max(0, u)));
    },
  };
}
