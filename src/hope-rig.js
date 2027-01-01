// Hopes Knochen in Bewegung. Die Blender-Katze bringt nur Animationen im Sitzen und Liegen mit. Fürs Springen und
// Gehen (hope-moves.js) wird ihr Skelett darum aus der stehenden Grundhaltung des Modells neu gestellt:
// Wirbelsäule als Kette, Beine über inverse Kinematik, damit jede Pfote genau dort steht, wo sie soll.
// w blendet zwischen Animation (0) und berechneter Haltung (1).
import * as THREE from 'three';
import { SIT } from './hope-moves.js';

const SPINE = ['spine', 'spine001', 'spine002', 'spine003', 'spine004', 'spine005', 'spine006'];
const TAIL = [1, 2, 3, 4, 5, 6].map((i) => `tail00${i}`);
const LEG = {
  F: { top: 'upper_arm', mid: 'forearm', low: 'hand', toe: 'f_toe', bend: -1, on: 'spine003' },
  H: { top: 'thigh', mid: 'shin', low: 'foot', toe: 'r_toe', bend: 1, on: 'spine' },
};
// Knochen, die ein Glied führen; alle anderen hängen starr am nächsten dieser Vorfahren
const JOINTS = [...SPINE, ...TAIL, ...['L', 'R'].flatMap((s) => Object.values(LEG).flatMap((l) => [l.top, l.mid, l.low, l.toe].map((n) => n + s)))];
const nameOf = (n) => n.replace(/^(DEF|ORG)-/, '');

const rot = (y, z, a) => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
/** Winkel zweier Glieder (Länge a, b) von h nach t in der Ebene [y, z]. bend: Knie nach vorn (1) oder hinten (-1) */
export function twoBone(h, t, a, b, bend) {
  const dy = t[0] - h[0];
  const dz = t[1] - h[1];
  const d = Math.min(Math.hypot(dy, dz), (a + b) * 0.998);
  const dir = Math.atan2(dz, -dy); // 0 = senkrecht nach unten, + = nach vorn
  const c = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const up = dir + bend * c;
  const knee = [h[0] - Math.cos(up) * a, h[1] + Math.sin(up) * a];
  const end = [h[0] - Math.cos(dir) * d, h[1] + Math.sin(dir) * d];
  return { knee, end };
}

/**
 * Gelenke für eine Haltung (Sample aus hope-moves.js), alles im Körper: Rumpfmitte = Nullpunkt, Einheit k.
 * bind: Gelenk → [x, y, z] in der Grundhaltung (Meter). Ergebnis: Gelenk → { p: [x, y, z], a: Drehung um x, r: um z, s: um y }
 */
export function solve(bind, pose) {
  const out = {};
  const B = (n) => bind[n];
  // Wirbelsäule: pitch kippt alles, arch rundet den Rücken (hinten runter, vorn runter)
  const { pitch, arch, neck = 0, head = 0, headYaw = 0, len = 0 } = pose;
  const long = 1 + len; // gestreckt oder gestaucht: nur der Rücken, nie die Beine, darum bleiben stehende Pfoten fest
  const up = [pitch + arch, pitch + arch * 0.55, pitch, pitch - arch * 0.5, pitch * 0.45 + neck, pitch * 0.3 + neck, head];
  const pos = [[0, 0]];
  for (let i = 1; i < SPINE.length; i++) {
    const a = B(SPINE[i - 1]);
    const b = B(SPINE[i]);
    const s = i < 5 ? long : 1;
    const [y, z] = rot((b[1] - a[1]) * s, (b[2] - a[2]) * s, -up[i - 1]);
    pos.push([pos[i - 1][0] + y, pos[i - 1][1] + z]);
  }
  const [y0, z0] = pos[2]; // Rumpfmitte in den Nullpunkt
  SPINE.forEach((n, i) => { out[n] = { p: [B(n)[0], pos[i][0] - y0, pos[i][1] - z0], a: -up[i], r: 0, s: i >= 5 ? headYaw * (i === 6 ? 1 : 0.4) : 0 }; });
  const on = (n, parent) => { // Punkt, der starr am Rumpf hängt
    const o = out[parent];
    const [y, z] = rot(B(n)[1] - B(parent)[1], B(n)[2] - B(parent)[2], o.a);
    return [B(n)[0], o.p[1] + y, o.p[2] + z];
  };
  // Schwanz: hängt am Becken, jedes Glied biegt etwas weiter
  let at = on('tail001', 'spine');
  TAIL.forEach((n, i) => {
    const a = pose.tail.base - pitch * 0.55 + pose.tail.curl * i; // folgt der Neigung des Rückens
    const s = pose.tail.sway * (i + 1);
    out[n] = { p: at, a, r: 0, s };
    if (i === 5) return;
    const b = B(n);
    const c = B(TAIL[i + 1]);
    const [y, z] = rot(c[1] - b[1], c[2] - b[2], a);
    at = [at[0] + z * Math.sin(s), at[1] + y, at[2] + z * Math.cos(s)];
  });
  // Beine
  pose.paws.forEach(({ p, tip }, i) => {
    const front = i < 2;
    const side = i % 2 ? 'R' : 'L';
    const L = LEG[front ? 'F' : 'H'];
    const [nt, nm, nl, nq] = [L.top, L.mid, L.low, L.toe].map((n) => n + side);
    const h = on(nt, L.on);
    const len = (a, b) => Math.hypot(B(b)[1] - B(a)[1], B(b)[2] - B(a)[2]);
    const [a, b] = [len(nt, nm), len(nm, nl)];
    const foot = [B(nl)[1] - B(nq)[1], B(nl)[2] - B(nq)[2]];
    const full = a + b + Math.hypot(...foot);
    // Bein zur Seite neigen, bis die Pfote in seiner Ebene liegt
    const plane = Math.atan2(p[0] - h[0], h[1] - p[1]);
    const r = plane - Math.atan2(B(nq)[0] - B(nt)[0], B(nt)[1] - B(nq)[1]);
    const drop = -Math.hypot(p[0] - h[0], h[1] - p[1]) * Math.sign(h[1] - p[1] || 1);
    const t = [drop, p[2] - h[2]];
    const lean = Math.atan2(t[1], -t[0]); // + = Pfote vor der Hüfte
    const d = Math.min(1, Math.hypot(...t) / full);
    // Fuss: gestaucht liegt die Ferse tief und hinten, gestreckt steht sie über den Zehen
    const f = front ? -lean * 0.35 + tip * 0.5 : -lean * 0.75 - 0.85 + 1.15 * Math.min(1, Math.max(0, (d - 0.42) / 0.5)) + tip * 0.25;
    const [fy, fz] = rot(foot[0], foot[1], f);
    const { knee, end } = twoBone([0, 0], [t[0] + fy, t[1] + fz], a, b, L.bend);
    const angle = (from, to, n0, n1) => { // Drehung des Glieds gegenüber der Grundhaltung
      const now = Math.atan2(to[1] - from[1], to[0] - from[0]);
      return now - Math.atan2(B(n1)[2] - B(n0)[2], B(n1)[1] - B(n0)[1]);
    };
    const w = (q) => { const c = Math.cos(plane); const s = Math.sin(plane); return [h[0] - q[0] * s, h[1] + q[0] * c, h[2] + q[1]]; }; // Ebene → Körper
    out[nt] = { p: h, a: angle([0, 0], knee, nt, nm), r, s: 0 };
    out[nm] = { p: w(knee), a: angle(knee, end, nm, nl), r, s: 0 };
    out[nl] = { p: w(end), a: f, r, s: 0 };
    out[nq] = { p: w([end[0] - fy, end[1] - fz]), a: tip, r: r * Math.min(1, tip * 2), s: 0 };
  });
  return out;
}

export function createRig(cat, body) {
  let skin = null;
  body.traverse((m) => { if (m.isSkinnedMesh && m.material.name === 'cat body') skin = m; });
  if (!skin) return null; // gecodete Ersatzkatze (?alt)
  const { bones, boneInverses } = skin.skeleton;
  const index = new Map(bones.map((b, i) => [b.name, i]));
  const bindOf = (i) => boneInverses[i].clone().invert();
  const V = () => new THREE.Vector3();
  // Massstab der Grundhaltung gegenüber dem Modell: Oberarm in der Animation gegen Oberarm in der Grundhaltung
  body.updateMatrixWorld(true);
  const toBody = body.matrixWorld.clone().invert();
  const seatOf = (n) => V().setFromMatrixPosition(bones[index.get(n)].matrixWorld).applyMatrix4(toBody);
  const bindPos = (n) => V().setFromMatrixPosition(bindOf(index.get(n)));
  const need = JOINTS.map((n) => `DEF-${n}`);
  if (need.some((n) => !index.has(n))) return null;
  const S = seatOf('DEF-forearmL').distanceTo(seatOf('DEF-handL')) / bindPos('DEF-forearmL').distanceTo(bindPos('DEF-handL'));
  skin.geometry.computeBoundingBox();
  const sole = skin.geometry.boundingBox.min.y;
  const bind = Object.fromEntries(JOINTS.map((n) => { const p = bindPos(`DEF-${n}`); return [n, [p.x * S, (p.y - sole) * S, p.z * S]]; }));

  // Welche Knochen die Haut wirklich braucht, und an welchem Glied sie hängen
  const used = new Set();
  const { skinIndex: si, skinWeight: sw } = skin.geometry.attributes;
  for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0.001) used.add(si.getComponent(i, k));
  const joints = new Set(JOINTS);
  const list = [...used].sort((a, b) => a - b).map((i) => {
    let j = bones[i];
    while (j?.isBone && !joints.has(nameOf(j.name))) j = j.parent;
    const joint = j?.isBone ? nameOf(j.name) : 'spine002';
    // Lage des Knochens zu seinem Glied in der Grundhaltung, in Metern
    const m = bindOf(i);
    const local = new THREE.Matrix4().makeTranslation(-bind[joint][0], -bind[joint][1], -bind[joint][2])
      .multiply(new THREE.Matrix4().makeScale(S, S, S)).multiply(new THREE.Matrix4().makeTranslation(0, -sole, 0)).multiply(m);
    return { bone: bones[i], joint, local };
  });

  const M = new THREE.Matrix4();
  const frame = new THREE.Matrix4();
  const jm = Object.fromEntries(JOINTS.map((n) => [n, new THREE.Matrix4()]));
  const [pa, pb, sa, sb] = [V(), V(), V(), V()];
  const [qa, qb, qx] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  const X = new THREE.Vector3(1, 0, 0);
  const Y = new THREE.Vector3(0, 1, 0);
  const Z = new THREE.Vector3(0, 0, 1);
  const p = V();
  const earAt = Object.fromEntries(list.filter((o) => /^ear[LR]/.test(nameOf(o.bone.name))).map((o) => [o.bone.name, V().setFromMatrixPosition(o.local)]));
  const E = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  let held = false;
  function hold(on) {
    if (held === on) return;
    held = on;
    for (const { bone } of list) { bone.matrixWorldAutoUpdate = !on; if (!on) bone.matrixWorldNeedsUpdate = true; }
  }
  return {
    bind,
    /** nach der Animation aufrufen: Knochen auf die Haltung stellen (null = nur Animation) */
    apply(pose) {
      if (!pose || pose.w <= 0) return hold(false);
      hold(false);
      body.updateWorldMatrix(true, false);
      for (const c of body.children) c.updateMatrixWorld(true); // Stand der Animation
      hold(true);
      const c = Math.cos(pose.yaw);
      const s = Math.sin(pose.yaw);
      const paws = pose.feet.map((f) => { // Welt → Körper (Rumpfmitte = Nullpunkt, Einheit k). Zehengelenk liegt etwas über der Sohle
        const [x, y, z] = f.p.map((v, i) => (v - pose.m[i]) / pose.k);
        return { p: [x * c - z * s, y, z * c + x * s], tip: f.tip };
      });
      for (let i = 0; i < 4; i++) paws[i].p[1] += bind[i < 2 ? 'f_toeL' : 'r_toeL'][1];
      const joint = solve(bind, { ...pose, paws });
      frame.makeRotationY(pose.yaw).scale(p.setScalar(pose.k)).setPosition(...pose.m);
      for (const n of JOINTS) {
        const j = joint[n];
        qa.setFromAxisAngle(Z, j.r);
        if (j.s) qa.multiply(qx.setFromAxisAngle(Y, j.s));
        qa.multiply(qx.setFromAxisAngle(X, j.a));
        jm[n].compose(p.set(...j.p), qa, one).premultiply(frame);
      }
      for (const { bone, joint: n, local } of list) {
        M.multiplyMatrices(jm[n], local);
        const ear = earAt[bone.name];
        const by = ear && pose.ears?.[nameOf(bone.name).startsWith('earL') ? 0 : 1];
        if (by) M.copy(jm[n]).multiply(E.makeRotationZ(by).setPosition(p.copy(ear).sub(pa.copy(ear).applyAxisAngle(Z, by)))).multiply(local); // Ohr zuckt um seine Wurzel
        if (pose.w < 1) {
          bone.matrixWorld.decompose(pa, qa, sa);
          M.decompose(pb, qb, sb);
          M.compose(pa.lerp(pb, pose.w), qa.slerp(qb, pose.w), sa.lerp(sb, pose.w));
        }
        bone.matrixWorld.copy(M);
      }
    },
    /** Weltposition der vier Zehen (zum Prüfen) */
    toes() { return ['f_toeL', 'f_toeR', 'r_toeL', 'r_toeR'].map((n) => V().setFromMatrixPosition(bones[index.get(`DEF-${n}`)].matrixWorld)); },
    get toeHeight() { return [bind.f_toeL[1], bind.f_toeL[1], bind.r_toeL[1], bind.r_toeL[1]]; },
    sit: SIT,
  };
}
