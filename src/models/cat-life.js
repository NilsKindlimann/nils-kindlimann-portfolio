// Hope lebt auch zwischen den Animationen: schaut dem Zeiger nach (Kopf ruckweise wie eine echte Katze, Augen
// fein nach), blinzelt, schliesst im Schlaf die Augen, atmet, zuckt mit den Ohren und der Schwanzspitze.
// Die Animation schreibt Lage und Drehung der Knochen; hier wird danach nur deren Matrix verändert. So summiert
// sich nichts auf und die Animation bleibt unberührt.
import * as THREE from 'three';
import { Spring, calmMotion } from '../spring.js';
import { CAT_U } from './scene-fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const clamp = THREE.MathUtils.clamp;

export function makeCatLife(skinned) {
  const { bones, boneInverses } = skinned.skeleton;
  const bone = (n) => bones.find((b) => b.name === n);
  // Haut (DEF) und Gesicht (ORG: Ohren, Augen, Kiefer) hängen an getrennten Ketten: beide gleich drehen
  const neck = ['DEF-spine005', 'ORG-spine005'].map(bone).filter(Boolean);
  const head = ['DEF-spine006', 'ORG-spine006'].map(bone).filter(Boolean);
  const ears = ['earL', 'earR'].map(bone).filter(Boolean);
  const tail = [6, 5, 4, 3, 2, 1].map((i) => bone(`DEF-tail00${i}`)).filter(Boolean); // Eltern zuerst: 006 … 001
  const ok = neck.length === 2 && head.length === 2 && ears.length === 2;
  const touched = ok ? [...neck, ...head, ...ears, ...(tail.length === 6 ? tail : [])] : [];
  for (const b of touched) b.matrixAutoUpdate = false;

  // Blickrichtung und «rechts» des Kopfs, gemessen in der Ruhepose des Meshes (+z vorn, +x links/rechts)
  const invRot = ok ? new THREE.Matrix3().setFromMatrix4(boneInverses[bones.indexOf(head[0])]) : null;
  const fwdL = ok ? V(0, 0, 1).applyMatrix3(invRot).normalize() : null;
  const sideL = ok ? V(1, 0, 0).applyMatrix3(invRot).normalize() : null;

  let target = null;
  // Kopf: schwingt beim Umschauen knapp 10 % über und kommt zurück. Die Augen (gx, gy) sind schneller und gehen voraus
  const yaw = new Spring(52, 9);
  const pitch = new Spring(46, 9);
  const attend = new Spring(9, 6);
  const held = { yaw: 0, pitch: 0 }; // Kopf bleibt stehen, bis das Ziel deutlich weiterwandert
  const ear = [new Spring(300, 15), new Spring(300, 15)];
  const flick = new Spring(42, 5);
  // Ohr dreht sich einem Geräusch zu (beide Ohren einzeln); Kopf weicht einer Hand aus (am linken Ohr)
  const swivel = [new Spring(70, 13), new Spring(70, 13)];
  const heard = [0, 0]; // so lange bleibt das Ohr gedreht
  const shy = new Spring(38, 10.5);
  let shyFor = 0;
  let shyDir = 0; // -1 = nach rechts weg (Hand am linken Ohr)
  let shyFrom = null; // Richtung der Nase, als die Hand kam
  // Streicheln: erst duckt sie sich kurz, dann drückt sie den Kopf in die Hand, etwas zu weit, und lässt wieder los
  const press = new Spring(95, 9.5);
  let pressT = -1;
  // Schwanz: jedes Glied folgt dem vorigen verspätet, die Spitze schwingt am weitesten nach
  const links = [new Spring(90, 11), new Spring(64, 8), new Spring(48, 6)];
  let kick = null; // geplanter Ausschlag: erst kurz in die andere Richtung, dann { v, t }
  let twitches = []; // geplante Zucker: { i, t }
  const gx = new Spring(260, 30);
  const gy = new Spring(260, 30);
  const pupil = new Spring(8, 5.5, 1);
  let nextBlink = 2;
  let blinkT = -1;
  let blinkLen = 0.17;
  let nextEar = 4;
  let nextTail = 3;
  let stare = 0;
  let lids = 0;
  let ease = 0; // so weit sind die Lider ruhig gesenkt (0 = weit offen)

  const R = new THREE.Quaternion();
  const Rn = new THREE.Quaternion();
  const ID = new THREE.Quaternion();
  const T = new THREE.Matrix4();
  const M = new THREE.Matrix4();
  const P = V();
  const f = V();
  const d = V();
  const bodyF = V();
  const bodyS = V();
  const q = new THREE.Quaternion();

  // Drehung (Welt) um einen Punkt auf einen Knochen anwenden, Kinder folgen
  const about = (rot, pivot, out) => out.makeRotationFromQuaternion(rot).setPosition(P.copy(pivot).sub(d.copy(pivot).applyQuaternion(rot)));
  function setWorld(b, world) {
    b.matrix.copy(M.copy(b.parent.matrixWorld).invert()).multiply(world);
    b.matrixWorld.copy(world);
  }
  const W = new THREE.Matrix4();
  const pivot = V();
  function turn(list, rot) {
    pivot.setFromMatrixPosition(list[0].matrixWorld);
    about(rot, pivot, T);
    for (const b of list) { W.multiplyMatrices(T, b.matrixWorld); setWorld(b, W); }
  }

  return {
    lookAt(p) { target = p; },
    setDark(k) { pupil.goal = 1 + 0.55 * k; },
    /** Lider ruhig gesenkt: 0 = weit offen … 1 = zu */
    softEyes(k) { ease = k; },
    /** Eine Hand streicht über den Kopf */
    nuzzle() { if (!calmMotion.matches) pressT = 0; },
    /** Ohr zuckt n-mal kurz. side: 'left' | 'right', von ihr aus gesehen */
    flick(side, n = 1) { for (let j = 0; j < n; j++) twitches.push({ i: side === 'left' ? 0 : 1, t: 0.12 + j * 0.3 }); },
    /** Kopf weg von der Hand an diesem Ohr, für eine Weile */
    avert(side = 'left', sec = 1.5) { shyDir = side === 'left' ? -1 : 1; shy.goal = shyDir; shyFor = sec; shyFrom = null; },
    /** Das nähere Ohr dreht sich zu einem Geräusch am Weltpunkt p, für eine Weile */
    hear(p, sec = 2.2) {
      if (!ok) return;
      const e = skinned.matrixWorld;
      bodyF.set(0, 0, 1).transformDirection(e).setY(0).normalize();
      bodyS.crossVectors(UP, bodyF);
      d.copy(p).sub(pivot.setFromMatrixPosition(head[0].matrixWorld)).setY(0).normalize();
      const a = Math.atan2(d.dot(bodyS), d.dot(bodyF)); // + = links von ihr
      const i = a >= 0 ? 0 : 1;
      heard[i] = sec;
      swivel[i].goal = clamp(a, -2, 2) * 0.55;
    },
    apply(dt, t, mood) {
      const calm = calmMotion.matches;
      const sleep = mood === 'sleep';
      for (const b of touched) b.updateMatrix(); // Stand der Animation
      // ---- Augen ----
      nextBlink -= dt;
      if (nextBlink <= 0 && !calm) {
        // Schaut Hope länger zurück, blinzelt sie langsam (bei Katzen ein Zeichen von Vertrauen)
        const slow = stare > 3.5;
        blinkLen = slow ? 1.15 : 0.17;
        if (slow) stare = 0;
        blinkT = 0;
        nextBlink = 2.6 + Math.random() * 4.4;
      }
      let b = 0;
      if (blinkT >= 0) {
        blinkT += dt / blinkLen;
        b = blinkT < 1 ? Math.min(1, Math.sin(Math.PI * blinkT) * 1.25) : 0;
        if (blinkT >= 1) blinkT = -1;
      }
      shyFor -= dt;
      if (shyFor <= 0) shy.goal = 0;
      lids += ((sleep ? 1 : shyFor > 0 ? Math.max(0.3, ease) : ease) - lids) * (1 - Math.exp(-dt * 2.2));
      CAT_U.uBlink.value = Math.max(b, lids);
      CAT_U.uPupil.value = pupil.step(dt);
      // ---- Atem ----
      const rate = sleep ? 1.35 : mood === 'active' ? 2.8 : 1.9;
      breath += dt * rate;
      CAT_U.uBreath.value = calm ? 0 : (0.5 + 0.5 * Math.sin(breath)) ** 1.5 * (sleep ? 0.017 : 0.011);
      if (!ok) return;

      // ---- Blick ----
      head[0].updateWorldMatrix(true, false);
      head[1].updateWorldMatrix(true, false);
      const e = skinned.matrixWorld;
      bodyF.set(0, 0, 1).transformDirection(e).setY(0).normalize();
      bodyS.crossVectors(UP, bodyF);
      pivot.setFromMatrixPosition(head[0].matrixWorld);
      f.copy(fwdL).transformDirection(head[0].matrixWorld);
      let want = 0;
      if (target && mood === 'calm') {
        d.copy(target).sub(pivot).normalize();
        const y = Math.atan2(d.dot(bodyS), d.dot(bodyF));
        const x = Math.asin(clamp(d.y, -1, 1));
        if (Math.abs(y) < 2.1) {
          want = 1;
          const near = clamp(y, -1.15, 1.15);
          const nod = clamp(x, -0.5, 0.45);
          const far = Math.hypot(near - held.yaw, nod - held.pitch);
          if (far > 0.5 && !calm && blinkT < 0) { // weiter Blickwechsel: sie blinzelt dabei, und die Ohren gehen voraus
            blinkT = 0;
            blinkLen = 0.2;
            ear[near > held.yaw ? 0 : 1].v += 3.5;
          }
          if (far > 0.13 || !attend.goal) Object.assign(held, { yaw: near, pitch: nod });
          if (attend.x < 0.02) { yaw.snap(Math.atan2(f.dot(bodyS), f.dot(bodyF))); pitch.snap(Math.asin(clamp(f.y, -1, 1))); }
        }
      }
      attend.goal = want;
      yaw.goal = held.yaw;
      pitch.goal = held.pitch;
      yaw.step(dt);
      pitch.step(dt);
      const k = clamp(attend.step(dt), 0, 1);
      stare = want ? stare + dt : 0;
      if (k > 0.002) {
        const c = Math.cos(pitch.x);
        d.copy(bodyF).multiplyScalar(Math.cos(yaw.x) * c).addScaledVector(bodyS, Math.sin(yaw.x) * c).addScaledVector(UP, Math.sin(pitch.x));
        q.setFromUnitVectors(f, d);
        R.slerpQuaternions(ID, q, k * 0.92);
        Rn.slerpQuaternions(ID, R, 0.38);
        turn(neck, Rn);
        for (const h of head) h.updateWorldMatrix(false, false);
        turn(head, R.multiply(Rn.invert()));
      }
      // Hand am Ohr: der Kopf geht zur anderen Seite und etwas hinunter, der Körper bleibt
      const away = shy.step(dt);
      if (Math.abs(away) > 0.003) {
        const amp = sleep ? 0.3 : 0.62;
        // Die Animation und der Blick drehen den Kopf auch: von der Richtung aus rechnen, in der die Hand ihn traf
        for (const h of [...neck, ...head]) h.updateWorldMatrix(true, false);
        f.copy(fwdL).transformDirection(head[0].matrixWorld);
        const now = Math.atan2(f.dot(bodyS), f.dot(bodyF));
        shyFrom ??= now;
        const by = (clamp(shyFrom + shyDir * amp * 0.8, -0.95, 0.95) - now) * Math.min(1, Math.abs(away)) * 1.6; // rund 60 % kommen an der Nase an
        R.setFromAxisAngle(UP, by).multiply(q.setFromAxisAngle(bodyF, away * amp * 0.45)).multiply(q.setFromAxisAngle(bodyS, Math.abs(away) * 0.16));
        Rn.slerpQuaternions(ID, R, 0.45);
        for (const h of [...neck, ...head]) h.updateWorldMatrix(true, false);
        turn(neck, Rn);
        for (const h of head) h.updateWorldMatrix(false, false);
        turn(head, R.multiply(Rn.invert()));
      }
      // Kopf in die Hand drücken
      if (pressT >= 0) { pressT += dt; press.goal = pressT < 0.12 ? -0.45 : pressT < 0.72 ? 1 : 0; if (pressT > 0.72) pressT = -1; }
      const push = press.step(dt);
      if (Math.abs(push) > 0.003) {
        R.setFromAxisAngle(bodyS, -push * 0.24).multiply(q.setFromAxisAngle(bodyF, push * 0.13));
        Rn.slerpQuaternions(ID, R, 0.45);
        for (const h of [...neck, ...head]) h.updateWorldMatrix(true, false);
        turn(neck, Rn);
        for (const h of head) h.updateWorldMatrix(false, false);
        turn(head, R.multiply(Rn.invert()));
      }
      // Augen: der Rest, den der Kopf noch nicht macht
      let ex = 0;
      let ey = 0;
      if (want) {
        f.copy(fwdL).transformDirection(head[0].matrixWorld);
        d.copy(target).sub(pivot).normalize();
        ex = clamp(d.dot(P.copy(sideL).transformDirection(head[0].matrixWorld)) * 0.7, -0.34, 0.34);
        ey = clamp((d.y - f.y) * 0.6, -0.22, 0.22);
      }
      gx.goal = ex;
      gy.goal = ey;
      CAT_U.uGaze.value.set(gx.step(dt), gy.step(dt));

      // ---- Ohren: ab und zu ein kurzes Zucken, sonst leicht nach vorn gestellt, wenn sie schaut ----
      nextEar -= dt;
      if (nextEar <= 0 && !calm) {
        ear[Math.random() < 0.5 ? 0 : 1].v += 7.5;
        nextEar = (sleep ? 5 : 2.5) + Math.random() * 6;
      }
      twitches = twitches.filter((w) => { if ((w.t -= dt) > 0) return true; ear[w.i].v += 17; return false; });
      f.copy(fwdL).transformDirection(head[0].matrixWorld);
      ears.forEach((o, i) => {
        const a = ear[i].step(dt);
        heard[i] -= dt;
        if (heard[i] <= 0) swivel[i].goal = 0;
        const s = swivel[i].step(dt) + (i ? 1 : -1) * Math.max(0, away * (i ? 1 : -1)) * -0.5; // bedrängtes Ohr legt sich nach hinten
        o.updateWorldMatrix(true, false);
        turn([o], q.setFromAxisAngle(P.copy(f), (i ? 1 : -1) * a * 0.75));
        if (Math.abs(s) > 0.003) turn([o], q.setFromAxisAngle(P.copy(sideL).transformDirection(head[0].matrixWorld).cross(f).negate(), s));
      });

      // ---- Schwanz: Spitze pendelt langsam, schlägt manchmal kurz aus ----
      if (tail.length < 6) return;
      nextTail -= dt;
      if (nextTail <= 0 && !calm) {
        const v = (Math.random() < 0.5 ? -1 : 1) * (sleep ? 0.9 : 2.2);
        flick.v -= v * 0.3; // ausholen
        kick = { v: v * 1.2, t: 0.14 };
        nextTail = (sleep ? 7 : 3) + Math.random() * 5;
      }
      if (kick && (kick.t -= dt) <= 0) { flick.v += kick.v; kick = null; }
      links[0].goal = calm ? 0 : Math.sin(t * 0.7) * 0.05 + flick.step(dt);
      links[1].goal = links[0].step(dt);
      links[2].goal = links[1].step(dt);
      links[2].step(dt);
      tail[5].updateWorldMatrix(true, false);
      worlds.forEach((w, i) => w.copy(tail[i].matrixWorld)); // [006 … 001]
      acc.identity();
      for (const [j, i, share] of [[0, 2, 0.35], [1, 1, 0.5], [2, 0, 0.7]]) { // 004 → 006, jedes Glied biegt weiter
        pivot.setFromMatrixPosition(worlds[i]).applyMatrix4(acc);
        about(q.setFromAxisAngle(UP, links[j].x * share), pivot, T);
        acc.premultiply(T);
        worlds[i].premultiply(acc);
      }
      tail.forEach((o, i) => setWorld(o, worlds[i]));
    },
  };
}
const worlds = Array.from({ length: 6 }, () => new THREE.Matrix4());
const acc = new THREE.Matrix4();
let breath = 0;
