// Hopes Halsband: ein schmales Band, ein runder Anhänger mit einer Telefonnummer und (nach «ret») ein gelber Punkt.
// Auf dem Anhänger steht nur die Nummer, nie ein Name. Das Band folgt dem Halsknochen, der Anhänger hängt an einem
// kleinen Pendel davor: immer vor dem Fell, nie darin.
import * as THREE from 'three';
import { std, canvasTex } from './models/util.js';
import { CAT_U } from './models/scene-fx.js';

// Erfunden: nach der Vorwahl beginnt in der Schweiz keine Nummer mit 0
export const TAG_PHONE = '079 012 34 56';
const TAG = 0.0125; // Radius in Metern
const FUR = [0.011, 0.024]; // so weit steht er vor der Haut: bei kurzem und bei ganzem Fell
const AT = new THREE.Vector3(0, 0.303, 0.663); // Mitte des Bands in der Grundhaltung des Modells (wie die Rille im Fell, scene-fx.js)
const N = new THREE.Vector3(0, 0.48, 0.877); // seine Richtung: Hals entlang zum Kopf
const LOW = new THREE.Vector3(0, -0.877, 0.48); // vom Hals zur Kehle

function tagFace(text) {
  const { ctx, tex } = canvasTex(256, 256);
  ctx.fillStyle = '#d9d3c6';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(40,34,26,.45)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(128, 128, 114, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#2d2820';
  ctx.textAlign = 'center';
  ctx.font = '700 46px "Helvetica Neue", Arial, sans-serif';
  const [a, ...rest] = text.split(' ');
  ctx.fillText(a, 128, 70);
  ctx.font = '700 41px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText(rest.join(' '), 128, 114);
  return tex;
}

/** skin: Körper der Katze (SkinnedMesh) · scene: das Halsband hängt frei in der Szene, damit es nichts von ihr erbt */
export function createCollar({ skin, scene, phone = TAG_PHONE }) {
  const { bones, boneInverses } = skin.skeleton;
  const i = bones.findIndex((b) => b.name === 'DEF-spine005');
  if (i < 0) return null;
  // Umriss des Halses in der Bandebene, aus dem Mesh gemessen: in 32 Richtungen der äusserste Punkt nahe der Ebene
  const X = new THREE.Vector3(1, 0, 0);
  const SEG = 32;
  const r = Array(SEG).fill(0);
  const v = new THREE.Vector3();
  const pos = skin.geometry.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    v.fromBufferAttribute(pos, k).sub(AT);
    if (Math.abs(v.dot(N)) > 0.03) continue;
    const [x, y] = [v.dot(X), v.dot(LOW)];
    const d = Math.hypot(x, y);
    if (d > 0.3) continue;
    const a = Math.round((Math.atan2(x, y) / (Math.PI * 2)) * SEG + SEG) % SEG;
    r[a] = Math.max(r[a], d);
  }
  const mean = r.filter(Boolean).reduce((a, b) => a + b, 0) / (r.filter(Boolean).length || 1);
  for (let k = 0; k < SEG; k++) r[k] ||= mean;
  const round = r.map((_, k) => [-2, -1, 0, 1, 2].reduce((s, d) => s + r[(k + d + SEG) % SEG], 0) / 5 + 0.02);
  const ring = round.map((q, k) => { const a = (k / SEG) * Math.PI * 2; return AT.clone().addScaledVector(X, Math.sin(a) * q).addScaledVector(LOW, Math.cos(a) * q); });

  const g = new THREE.Group();
  g.name = 'story-collar';
  const mute = (m) => { m.raycast = () => {}; m.userData.fx = true; m.castShadow = false; m.receiveShadow = true; return m; };
  // Band: flacher Schlauch entlang des Umrisses
  const curve = new THREE.CatmullRomCurve3(ring, true);
  const band = mute(new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.016, 8, true), std('#7c2f2a', { roughness: 0.75 })));
  band.matrixAutoUpdate = false;
  g.add(band);

  const tag = new THREE.Group();
  const steel = std('#c9c3b6', { roughness: 0.34, metalness: 0.55 });
  const disc = mute(new THREE.Mesh(new THREE.CylinderGeometry(TAG, TAG, 0.0014, 36).rotateX(Math.PI / 2), steel));
  const face = mute(new THREE.Mesh(new THREE.CircleGeometry(TAG * 0.985, 36), std('#ffffff', { map: tagFace(phone), roughness: 0.42, metalness: 0.15 })));
  face.position.z = 0.0008;
  const eye = mute(new THREE.Mesh(new THREE.TorusGeometry(0.0028, 0.0006, 6, 18), steel));
  eye.position.y = TAG + 0.0018;
  // 12-mm-Aufkleber, etwas über den Rand geklebt: unter der Nummer, die bleibt lesbar
  const dot = mute(new THREE.Mesh(new THREE.CircleGeometry(0.006, 28), std('#f4c414', { roughness: 0.7 })));
  dot.name = 'story-dot';
  dot.position.set(0.0012, -TAG * 0.56, 0.0013);
  dot.visible = false;
  tag.add(disc, face, eye, dot);
  g.add(tag);
  scene.add(g);
  // Aufhellung an der Tür (wie beim Fell): jedes Material leuchtet in seiner eigenen Farbe mit
  const lit = [band, disc, face, dot].map(({ material: m }) => { m.emissiveMap = m.map; m.emissiveIntensity = 1; return { m, c: m.color.clone(), base: m === dot.material ? 0.08 : 0 }; });

  // ---------- Pendel ----------
  const M = new THREE.Matrix4();
  const hook = new THREE.Vector3(); // hier hängt der Ring, vor dem Fell
  const bob = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const out = new THREE.Vector3();
  const rest = new THREE.Vector3();
  const [bx, by, bz] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const L = TAG + 0.004; // Ring bis Mitte des Anhängers
  let fresh = true;
  const low = ring[0].clone().addScaledVector(LOW, 0.012);
  return {
    group: g,
    dot(on) { dot.visible = on; },
    get dotted() { return dot.visible; },
    /** Mitte des Anhängers (Welt) */
    at: () => tag.getWorldPosition(new THREE.Vector3()),
    /** nach Animation und Skelett: Band und Anhänger nachführen. k = Grösse der Katze, fwd = ihre Blickrichtung, lift = Aufhellung */
    tick(dt, { visible, k, fwd, lift }) {
      g.visible = visible;
      if (!visible) { fresh = true; return; }
      for (const { m, c, base } of lit) m.emissive.setRGB(c.r * (lift.x + base), c.g * (lift.y + base), c.b * (lift.z + base));
      M.multiplyMatrices(bones[i].matrixWorld, boneInverses[i]).multiply(skin.bindMatrix);
      band.matrix.copy(M);
      band.matrixWorldNeedsUpdate = true;
      hook.copy(low).applyMatrix4(M);
      // aus dem Fell heraus: im Sitzen nach vorn, im Gehen unter die Kehle
      out.copy(LOW).transformDirection(M);
      hook.addScaledVector(out, THREE.MathUtils.mapLinear(CAT_U.uFurTrim.value, 0.66, 1, ...FUR) * k);
      out.addScaledVector(bx.copy(fwd), 0.6).setY(0).normalize();
      rest.copy(hook).y -= L * k;
      if (fresh || bob.distanceTo(rest) > 0.12) { bob.copy(rest); vel.set(0, 0, 0); fresh = false; }
      for (let left = Math.min(dt, 0.05); left > 1e-6; left -= 1 / 240) {
        const h = Math.min(left, 1 / 240);
        vel.addScaledVector(bx.copy(rest).sub(bob), 190 * h).multiplyScalar(Math.exp(-3.4 * h)); // schwingt etwa zweimal pro Sekunde aus
        bob.addScaledVector(vel, h);
        // nicht ins Fell zurück
        const depth = bx.copy(bob).sub(rest).dot(out);
        if (depth < 0) { bob.addScaledVector(out, -depth); const into = vel.dot(out); if (into < 0) vel.addScaledVector(out, -into * 1.25); }
      }
      by.copy(hook).sub(bob).normalize();
      if (by.y < 0.55) { // bei einem Ruck schlägt er höchstens zur Seite aus, nie über den Ring
        by.setY(0).setLength(0.835).setY(0.55);
        bob.copy(hook).addScaledVector(by, -L * k);
        vel.multiplyScalar(0.3);
      }
      bz.copy(out).addScaledVector(by, -out.dot(by)).normalize();
      bx.crossVectors(by, bz);
      tag.matrix.makeBasis(bx, by, bz);
      tag.quaternion.setFromRotationMatrix(tag.matrix);
      tag.position.copy(hook).addScaledVector(by, -L * k);
      tag.scale.setScalar(k);
    },
  };
}
