// Hopes Halsband: ein schmales Band, ein runder Anhänger mit einer Telefonnummer und (nach «ret») ein gelber Punkt.
// Auf dem Anhänger steht nur die Nummer, nie ein Name. Das Band ist aus der Haut des Halses gemessen und bewegt sich mit
// deren Knochen (jeder Punkt mit seinen Gewichten): es sitzt in jeder Haltung an, das Fell (scene-fx.js) deckt es seitlich
// und im Nacken halb zu. Der Anhänger pendelt an seinem Ring unter der Kehle.
import * as THREE from 'three';
import { std, canvasTex } from './models/util.js';
import { CAT_U } from './models/scene-fx.js';

// Erfunden: nach der Vorwahl beginnt in der Schweiz keine Nummer mit 0
export const TAG_PHONE = '079 012 34 56';
const TAG = 0.0125; // Radius in Metern
const LINK = 0.0036; // Radius des Rings, an dem er hängt
const L = TAG + 0.0036 + LINK * 2; // Bügel bis Mitte des Anhängers
const AT = new THREE.Vector3(0, 0.289, 0.637); // Mitte des Bands in der Grundhaltung des Modells (wie die Rille im Fell, scene-fx.js)
const N = new THREE.Vector3(0, 0.48, 0.877); // seine Richtung: Hals entlang zum Kopf
const LOW = new THREE.Vector3(0, -0.877, 0.48); // vom Hals zur Kehle
const TURN = -1.1; // im Liegen dreht sich der Anhänger ihr nach rechts: von dort schaut man ihr zu
const SEG = 48;
const [WIDE, THICK, OFF] = [0.027, 0.008, 0.003]; // Breite, Dicke, Abstand von der Haut (Masse des Modells)
const CHEST = 0.085; // so weit unter dem Band liegt der Anhänger auf der Brust auf
// Querschnitt: flaches Band mit gerundeten Kanten [quer, nach aussen, Normale quer, Normale aussen]
const CUT = [[-0.5, 0.25, -1, -0.2], [-0.5, 0.7, -0.9, 0.45], [-0.36, 1, -0.3, 0.95], [0.36, 1, 0.3, 0.95], [0.5, 0.7, 0.9, 0.45], [0.5, 0.25, 1, -0.2], [0, 0, 0, -1]];

/** Umriss der Haut in der Ebene quer zum Hals, s vor (+) oder hinter (−) dem Band: je Richtung Radius und Knochengewichte */
function neckLine(skin, s) {
  const { position: P, skinIndex: I, skinWeight: W } = skin.geometry.attributes;
  const ix = skin.geometry.index;
  const at = AT.clone().addScaledVector(N, s);
  const [p, q] = [new THREE.Vector3(), new THREE.Vector3()];
  const cuts = [];
  for (let t = 0; t < (ix ?? P).count; t += 3) {
    for (let j = 0; j < 3; j++) {
      const [a, b] = [t + j, t + ((j + 1) % 3)].map((n) => (ix ? ix.getX(n) : n));
      const d = p.fromBufferAttribute(P, a).sub(at).dot(N);
      const e = q.fromBufferAttribute(P, b).sub(at).dot(N);
      if (d * e >= 0) continue;
      const u = d / (d - e);
      p.lerp(q, u);
      const y = p.dot(LOW);
      const r = Math.hypot(p.x, y);
      if (r < 0.25) cuts.push({ a: Math.atan2(p.x, y), r, from: [[a, 1 - u], [b, u]] });
    }
  }
  const raw = Array.from({ length: SEG }, (_, k) => {
    const a = (k / SEG) * Math.PI * 2;
    const off = (c) => Math.abs(Math.atan2(Math.sin(c.a - a), Math.cos(c.a - a)));
    const near = cuts.filter((c) => off(c) < 0.14);
    const best = (near.length ? near : cuts).reduce((x, c) => ((near.length ? c.r > x.r : off(c) < off(x)) ? c : x));
    const w = new Map();
    for (const [n, f] of best.from) for (let c = 0; c < 4; c++) { const b = I.getComponent(n, c); w.set(b, (w.get(b) ?? 0) + W.getComponent(n, c) * f); }
    return { r: best.r, w };
  });
  // über die Nachbarn geglättet: ein Band knickt nicht
  return raw.map((_, k) => {
    let r = 0;
    const w = new Map();
    for (let d = -3; d <= 3; d++) {
      const o = raw[(k + d + SEG) % SEG];
      const f = (4 - Math.abs(d)) / 16;
      r += o.r * f;
      for (const [b, x] of o.w) w.set(b, (w.get(b) ?? 0) + x * f);
    }
    const sum = [...w.values()].reduce((x, y) => x + y, 0);
    const a = (k / SEG) * Math.PI * 2;
    const out = new THREE.Vector3(Math.sin(a), 0, 0).addScaledVector(LOW, Math.cos(a));
    return { p: at.clone().addScaledVector(out, r), out, w: [...w].map(([b, x]) => [b, x / sum]).filter(([, x]) => x > 0.004) };
  });
}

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
  if (!bones.some((b) => b.name === 'DEF-spine005')) return null;
  const line = neckLine(skin, 0);
  const below = neckLine(skin, -CHEST);
  const chest = [below[0], below[2], below[SEG - 2]];
  const used = [...new Set([...line, ...chest].flatMap(({ w }) => w.map(([b]) => b)))];
  const pose = new Map(used.map((b) => [b, new THREE.Matrix4()]));
  const S = new THREE.Matrix4();
  /** Lage eines Hautpunkts jetzt (Welt): gewichtete Summe seiner Knochen */
  const at = ({ w }) => {
    const e = S.elements.fill(0);
    for (const [b, x] of w) { const m = pose.get(b).elements; for (let c = 0; c < 16; c++) e[c] += m[c] * x; }
    return S;
  };

  const g = new THREE.Group();
  g.name = 'story-collar';
  const mute = (m) => { m.raycast = () => {}; m.userData.fx = true; m.castShadow = false; m.receiveShadow = true; return m; };
  // Band: jedes Bild neu aus den Hautpunkten gelegt (48 × 7 Ecken, auf der CPU)
  const R = CUT.length;
  const geo = new THREE.BufferGeometry();
  const P = new THREE.BufferAttribute(new Float32Array(SEG * R * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const Q = P.clone();
  geo.setAttribute('position', P).setAttribute('normal', Q);
  geo.setIndex(Array.from({ length: SEG * R }, (_, n) => {
    const [k, j] = [Math.floor(n / R), n % R];
    const [a, b, c, d] = [n, k * R + ((j + 1) % R), ((k + 1) % SEG) * R + j, ((k + 1) % SEG) * R + ((j + 1) % R)];
    return [a, b, c, b, d, c];
  }).flat());
  const band = mute(new THREE.Mesh(geo, std('#7c2f2a', { roughness: 0.75 })));
  band.frustumCulled = false;
  g.add(band);

  const tag = new THREE.Group();
  const steel = std('#c9c3b6', { roughness: 0.34, metalness: 0.55 });
  const disc = mute(new THREE.Mesh(new THREE.CylinderGeometry(TAG, TAG, 0.0014, 36).rotateX(Math.PI / 2), steel));
  const face = mute(new THREE.Mesh(new THREE.CircleGeometry(TAG * 0.985, 36), std('#ffffff', { map: tagFace(phone), roughness: 0.42, metalness: 0.15 })));
  face.position.z = 0.0008;
  const eye = mute(new THREE.Mesh(new THREE.TorusGeometry(0.0028, 0.0006, 6, 18), steel));
  eye.position.y = TAG + 0.0018;
  const split = mute(new THREE.Mesh(new THREE.TorusGeometry(LINK, 0.0006, 6, 24).rotateY(Math.PI / 2), steel)); // Ring durch Öse und Bügel
  split.position.y = L - LINK;
  const loop = mute(new THREE.Mesh(new THREE.TorusGeometry(0.0042, 0.0008, 6, 20), steel)); // Bügel am Band
  // 12-mm-Aufkleber, etwas über den Rand geklebt: unter der Nummer, die bleibt lesbar
  const dot = mute(new THREE.Mesh(new THREE.CircleGeometry(0.006, 28), std('#f4c414', { roughness: 0.7 })));
  dot.name = 'story-dot';
  dot.position.set(0.0012, -TAG * 0.56, 0.0013);
  dot.visible = false;
  tag.add(disc, face, eye, split, dot);
  g.add(tag, loop);
  scene.add(g);
  // Aufhellung an der Tür (wie beim Fell): jedes Material leuchtet in seiner eigenen Farbe mit
  const lit = [band, disc, face, dot].map(({ material: m }) => { m.emissiveMap = m.map; m.emissiveIntensity = 1; return { m, c: m.color.clone(), base: m === dot.material ? 0.08 : 0 }; });

  // ---------- Pendel ----------
  const hook = new THREE.Vector3(); // unterster Punkt des Bügels: hier hängt der Ring
  const bob = new THREE.Vector3();
  const vel = new THREE.Vector3();
  const out = new THREE.Vector3();
  const rest = new THREE.Vector3();
  const [bx, by, bz] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let fresh = true;
  const [c, o, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let twist = 0;
  let spin = 0;
  function wrap() {
    for (const b of used) pose.get(b).multiplyMatrices(bones[b].matrixWorld, boneInverses[b]).multiply(skin.bindMatrix);
    line.forEach((l, k) => {
      const m = at(l);
      c.copy(l.p).applyMatrix4(m);
      o.copy(l.out).transformDirection(m);
      n.copy(N).transformDirection(m);
      n.addScaledVector(o, -n.dot(o)).normalize();
      const unit = Math.cbrt(Math.abs(m.determinant()));
      CUT.forEach(([x, y, nx, ny], j) => {
        P.setXYZ(k * R + j, ...bx.copy(c).addScaledVector(n, x * WIDE * unit).addScaledVector(o, (OFF + y * THICK) * unit));
        Q.setXYZ(k * R + j, ...bx.copy(n).multiplyScalar(nx).addScaledVector(o, ny).normalize());
      });
      if (k) return;
      // Bügel: an der unteren Kante des Bands, in dessen Fläche
      loop.position.copy(c).addScaledVector(n, -0.42 * WIDE * unit).addScaledVector(o, (OFF + THICK) * unit);
      loop.quaternion.setFromRotationMatrix(S.makeBasis(bx.crossVectors(n, o), n, o));
      hook.copy(n);
    });
    P.needsUpdate = Q.needsUpdate = true;
  }
  return {
    group: g,
    dot(on) { dot.visible = on; },
    get dotted() { return dot.visible; },
    /** Mitte des Anhängers (Welt) */
    at: () => tag.getWorldPosition(new THREE.Vector3()),
    /** nach Animation und Skelett: Band und Anhänger nachführen. k = Grösse der Katze, fwd = ihre Blickrichtung, lift = Aufhellung,
     *  lie = sie liegt (0 … 1) */
    tick(dt, { visible, k, fwd, lift, lie = 0 }) {
      const turn = TURN * lie;
      g.visible = visible;
      if (!visible) { fresh = true; return; }
      for (const { m, c, base } of lit) m.emissive.setRGB(c.r * (lift.x + base), c.g * (lift.y + base), c.b * (lift.z + base));
      wrap();
      hook.multiplyScalar(-0.0042 * k).add(loop.position);
      // Richtung weg von der Brust; dort liegt er auf dem Fell auf, im Liegen drückt es ihn weiter nach vorn
      out.copy(chest[0].out).transformDirection(at(chest[0])).addScaledVector(fwd, 0.6).setY(0).normalize();
      const fur = (0.02 * CAT_U.uFurTrim.value + 0.014 * lie) * k;
      const front = Math.max(...chest.map((l) => { const m = at(l); return c.copy(l.p).applyMatrix4(m).addScaledVector(o.copy(l.out).transformDirection(m), fur).sub(hook).dot(out); }));
      const lean = THREE.MathUtils.clamp(front / (L * k), 0, 0.75);
      rest.copy(hook).addScaledVector(out, lean * L * k).y -= Math.sqrt(1 - lean * lean) * L * k;
      if (fresh || bob.distanceTo(rest) > 0.12) { bob.copy(rest); vel.set(0, 0, 0); twist = turn; spin = 0; fresh = false; }
      for (let left = Math.min(dt, 0.05); left > 1e-6; left -= 1 / 240) {
        const h = Math.min(left, 1 / 240);
        spin = (spin + (turn - twist) * 30 * h) * Math.exp(-2.6 * h); // er dreht sich träger, als er schwingt
        twist += spin * h;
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
      bz.applyAxisAngle(by, twist);
      bx.crossVectors(by, bz);
      tag.quaternion.setFromRotationMatrix(S.makeBasis(bx, by, bz));
      tag.position.copy(hook).addScaledVector(by, -L * k);
      tag.scale.setScalar(k);
      loop.scale.setScalar(k);
    },
  };
}
