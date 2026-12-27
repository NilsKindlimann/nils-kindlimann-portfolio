// Greifbare Spuren zur Quest «Wo ist Hope?»: umgeworfener Stift, Katzenhaare, Leckerli-Dose, Halsband-Anhänger
// und am Schluss ein Sofortbild als Andenken. Alle freiwillig, alle aus einfachen Formen gebaut.
// Antippen geht über die Entfernung auf dem Bildschirm (kein Strahl): die Dinge sind klein.
import * as THREE from 'three';
import { std, canvasTex, rr, rng } from './models/util.js';
import { QUEST_CODE } from './quest.js';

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

function hairTexture(seed) {
  const { ctx, tex } = canvasTex(256, 256);
  const R = rng(seed);
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const a = R() * Math.PI * 2;
    const d = R() ** 1.6 * 74;
    const x = 128 + Math.cos(a) * d;
    const y = 128 + Math.sin(a) * d * 0.7;
    const dir = R() * Math.PI * 2;
    const len = 20 + R() * 34;
    const curl = (R() - 0.5) * 30;
    ctx.strokeStyle = `rgba(${R() < 0.3 ? '150,146,144' : '236,230,222'},${0.45 + R() * 0.5})`;
    ctx.lineWidth = 0.8 + R() * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(dir) * len * 0.5 - Math.sin(dir) * curl, y + Math.sin(dir) * len * 0.5 + Math.cos(dir) * curl, x + Math.cos(dir) * len, y + Math.sin(dir) * len);
    ctx.stroke();
  }
  return tex;
}

const mesh = (geo, mat, parent) => {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
};

function makeTin() {
  const g = new THREE.Group();
  const metal = std('#c9543a', { roughness: 0.42, metalness: 0.35 });
  const rim = std('#d9d2c4', { roughness: 0.3, metalness: 0.8 });
  mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.02, 40), metal, g).position.y = 0.01;
  const lid = new THREE.Group();
  lid.position.y = 0.02;
  mesh(new THREE.CylinderGeometry(0.0283, 0.0283, 0.006, 40), rim, lid).position.y = 0.002;
  const { ctx, tex } = canvasTex(256, 256);
  ctx.fillStyle = '#c9543a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = ctx.fillStyle = '#f6ead4';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); // Fisch
  ctx.ellipse(116, 118, 50, 27, 0, 0, Math.PI * 2);
  ctx.moveTo(156, 118); ctx.lineTo(196, 92); ctx.lineTo(188, 118); ctx.lineTo(196, 144); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c9543a';
  ctx.beginPath(); ctx.arc(88, 112, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f6ead4';
  ctx.font = '700 25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LECKERLI', 128, 184);
  const top = mesh(new THREE.CircleGeometry(0.0262, 40), std('#ffffff', { map: tex, roughness: 0.5 }), lid);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.0053;
  g.add(lid);
  return { g, lid };
}

function makeTreat() {
  const s = new THREE.Shape(); // kleiner Fisch
  s.absellipse(0, 0, 0.011, 0.0062, 0, Math.PI * 2);
  const g = new THREE.Group();
  const mat = std('#b9763a', { roughness: 0.9 });
  const o = { depth: 0.004, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2 };
  mesh(new THREE.ExtrudeGeometry(s, o), mat, g);
  const f = new THREE.Shape([[0.008, 0], [0.018, 0.0066], [0.0155, 0], [0.018, -0.0066]].map(([x, y]) => new THREE.Vector2(x, y)));
  mesh(new THREE.ExtrudeGeometry(f, o), mat, g);
  g.rotation.x = -Math.PI / 2;
  const w = new THREE.Group();
  w.add(g);
  return w;
}

function makeTag() {
  const g = new THREE.Group(); // liegt flach, Schrift nach oben
  const brass = std('#d8a647', { roughness: 0.32, metalness: 0.75 });
  mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.0022, 48), brass, g).position.y = 0.0011;
  const { ctx, tex } = canvasTex(256, 256);
  ctx.fillStyle = '#d8a647';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(74,48,12,.55)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#4a300c';
  ctx.textAlign = 'center';
  ctx.font = '800 58px Georgia, serif';
  ctx.fillText('Hope', 128, 128);
  ctx.font = '700 31px ui-monospace, Menlo, monospace';
  ctx.fillText(QUEST_CODE, 128, 172);
  const face = mesh(new THREE.CircleGeometry(0.0205, 48), std('#ffffff', { map: tex, roughness: 0.36, metalness: 0.3, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12 }), g);
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.0024;
  const ring = mesh(new THREE.TorusGeometry(0.006, 0.0011, 8, 28), std('#d9d2c4', { roughness: 0.25, metalness: 0.9 }), g);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.0014, -0.0258);
  return { g, face };
}

// Sofortbild: Rahmen mit Foto und Datum. draw(img, crop, at) zeichnet neu
function makePolaroid() {
  const g = new THREE.Group(); // steht, Ursprung = Mitte Unterkante, Bild schaut nach +Z
  const W = 0.1;
  const H = 0.121;
  const { ctx, tex, c } = canvasTex(400, 484);
  const card = mesh(new THREE.BoxGeometry(W, H, 0.0012), std('#efeae0', { roughness: 0.7 }), g);
  card.position.y = H / 2;
  const front = mesh(new THREE.PlaneGeometry(W, H), std('#ffffff', { map: tex, roughness: 0.55, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.16 }), g);
  front.position.set(0, H / 2, 0.0008);
  front.castShadow = false;
  const draw = (img, at) => {
    ctx.fillStyle = '#f4efe5';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = '#1b1713';
    ctx.fillRect(26, 26, 348, 348);
    if (img) ctx.drawImage(img, 26, 26, 348, 348);
    ctx.strokeStyle = 'rgba(0,0,0,.12)';
    ctx.lineWidth = 2;
    rr(ctx, 26, 26, 348, 348, 3);
    ctx.stroke();
    ctx.fillStyle = '#2b2622';
    ctx.textAlign = 'center';
    ctx.font = '500 40px "Bradley Hand", "Segoe Print", "Marker Felt", cursive';
    const d = new Date(at);
    ctx.fillText(`Hope, ${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`, 200, 438);
    tex.needsUpdate = true;
  };
  draw(null, Date.now());
  return { g, face: front, draw };
}

export function createClues({ scene, camera, objects, reduced, onTap, height }) {
  const root = new THREE.Group();
  root.name = 'hope-clues';
  scene.add(root);
  const items = {}; // id → { g, r (Radius in m), label, on, rest {p, q}, pop (Feder 0…1) }
  const add = (id, g, r, label, extra = {}) => {
    g.visible = false;
    g.traverse((m) => { if (m.isMesh) m.raycast = () => {}; }); // fängt keine Klicks der Objekte ab
    root.add(g);
    return (items[id] = { id, g, r, label, on: false, rest: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, pop: spring(0, 210, 17), hop: spring(0, 320, 13), ...extra });
  };

  // ---------- Stift: einer der echten Stifte aus dem Becher des Gästebuchs ----------
  let pen = null;
  {
    const list = [];
    objects.notes?.traverse((m) => { if (m.isMesh && m.geometry.type === 'CylinderGeometry' && Math.abs(m.geometry.parameters.height - 0.13) < 0.01) list.push(m); });
    const loud = (m) => m.material.color.r + m.material.color.g * 0.5;
    const src = list.sort((a, b) => loud(b) - loud(a))[0]; // der rötlichste, den sieht man auf dem dunklen Tisch
    if (src) {
      const g = new THREE.Group();
      const shaft = mesh(src.geometry, src.material, g);
      const tip = mesh(new THREE.ConeGeometry(0.0042, 0.012, 10), std('#e8e2d6', { roughness: 0.6 }), g);
      tip.position.y = 0.071;
      pen = add('pen', g, 0.007, 'Umgeworfener Stift', { src, shaft, tip, yaw: 0, roll: spring(1, 9, 2.6), home: 1 });
    }
  }
  const hairMat = (seed) => new THREE.MeshStandardMaterial({ map: hairTexture(seed), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 });
  const tuft = (id, seed, size) => {
    const g = new THREE.Group();
    const m = mesh(new THREE.PlaneGeometry(size, size), hairMat(seed), g);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = false;
    m.renderOrder = 1;
    return add(id, g, size * 0.4, 'Katzenhaare', { mat: m.material, away: 0 });
  };
  const hair = tuft('hair', 77, 0.1);
  const matHair = tuft('hair2', 4711, 0.13);
  const tin = add('tin', new THREE.Group(), 0.03, 'Leckerli-Dose');
  const tinParts = makeTin();
  tin.g.add(tinParts.g);
  const treat = makeTreat();
  treat.visible = false;
  treat.traverse((m) => { m.raycast = () => {}; });
  root.add(treat);
  const tagParts = makeTag();
  const tag = add('tag', tagParts.g, 0.024, 'Hopes Anhänger', { face: tagParts.face, text: `Tracker-Nummer ${QUEST_CODE}` });
  const pol = makePolaroid();
  const photo = add('photo', pol.g, 0.07, 'Dein Foto von Hope', { face: pol.face, mid: 0.06 });

  // ---------- Hochheben: Ding schwebt vor die Kamera und wieder zurück ----------
  const lift = { item: null, k: spring(0, 95, 17), t: 0 };
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const FACE_UP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); // liegende Dinge aufrichten
  function pickUp(it) {
    lift.item = it;
    lift.t = 7; // legt sich nach 7 s von selbst zurück
    lift.k.to = 1;
  }
  const putBack = () => { lift.k.to = 0; };

  function show(it, on, instant = false) {
    if (!it || it.on === on) return;
    it.on = on;
    it.pop.to = on ? 1 : 0;
    if (instant || reduced()) it.pop.set(on ? 1 : 0);
    if (!on && lift.item === it) putBack();
  }
  function place(it, p, yaw = 0, tilt = 0) {
    if (!it) return;
    it.rest.p.copy(p);
    it.rest.q.setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ'));
  }

  // ---------- Stift: rollt aus, steht nach dem Antippen wieder im Becher ----------
  const penFrom = new THREE.Vector3();
  const penQ = new THREE.Quaternion();
  const LIE = new THREE.Quaternion();
  function penHome() { pen.src.updateWorldMatrix(true, false); pen.src.matrixWorld.decompose(penFrom, penQ, w); }
  /** state: 'cup' | 'lying'. home = 1 im Becher, 0 auf dem Tisch; dazwischen fliegt er im Bogen */
  function setPen(state, instant = false) {
    if (!pen || pen.on === (state === 'lying')) return;
    pen.on = state === 'lying';
    if (pen.on) {
      pen.shaft.geometry = pen.src.geometry; // desk-life.js gibt den Stiften erst nach dem Start Kappe und Clip
      pen.tip.visible = !pen.src.geometry.userData.pen;
      pen.src.visible = false;
      pen.roll.set(0);
    }
    if (instant || reduced()) { pen.home = pen.on ? 0 : 1; pen.roll.set(1); pen.src.visible = !pen.on; }
  }

  // ---------- Leckerli: Bogen von der Dose zum Ziel ----------
  let toss = null;
  function throwTreat(to, done) {
    tin.hop.v = 2.2;
    lidK.v = 26;
    if (reduced()) { treat.position.copy(to); treat.visible = true; treat.scale.setScalar(1); setTimeout(done, 300); return; }
    toss = { t: 0, from: tin.rest.p.clone().setY(tin.rest.p.y + 0.03), to: to.clone(), done, T: 0.62 + 0.18 * tin.rest.p.distanceTo(to), bounce: 0 };
    treat.visible = true;
  }
  const lidK = spring(0, 150, 11);
  let eaten = 0;

  let shift = 0;
  function tick(dt, t) {
    for (const it of Object.values(items)) {
      const s = it.pop.tick(dt);
      if (it === pen) continue;
      it.g.visible = it.on || s > 0.02;
      if (!it.g.visible) continue;
      const hop = it.hop.tick(dt);
      it.g.position.copy(it.rest.p);
      it.g.position.y += Math.abs(hop) * 0.03;
      it.g.quaternion.copy(it.rest.q);
      it.g.scale.setScalar(Math.max(0.001, s));
      if (it.away > 0) { // Haare weggepustet: heben ab, treiben zur Seite, verschwinden
        it.away = Math.min(1, it.away + dt / 1.5);
        it.g.position.x += it.away * 0.09;
        it.g.position.y += Math.sin(it.away * 1.6) * 0.07;
        it.g.rotation.y += it.away * 1.4;
        it.mat.opacity = 1 - it.away ** 2;
        if (it.away >= 1) { it.on = false; it.pop.set(0); it.away = 0; it.mat.opacity = 1; }
      }
    }
    if (pen) {
      pen.home = THREE.MathUtils.clamp(pen.home + (pen.on ? -dt / 0.5 : dt / 0.75), 0, 1);
      if (pen.on && pen.home === 0) pen.roll.to = 1; // gelandet: rollt aus
      const roll = pen.roll.tick(dt);
      pen.g.visible = pen.on || pen.home < 1;
      if (!pen.on && pen.home === 1) pen.src.visible = true;
      if (pen.g.visible) {
        LIE.setFromAxisAngle(v.set(0, 1, 0), pen.yaw).multiply(q.setFromAxisAngle(v.set(0, 0, 1), Math.PI / 2 - 0.02));
        const side = 0.085 * (1 - roll); // rollt quer zu seiner Achse vom Becher weg
        v.set(-Math.sin(pen.yaw), 0, -Math.cos(pen.yaw)).multiplyScalar(side);
        pen.g.position.copy(pen.rest.p).add(v);
        pen.g.quaternion.copy(LIE).multiply(q.setFromAxisAngle(v.set(0, 1, 0), side / 0.0042));
        pen.g.scale.setScalar(objects.notes.scale.x);
        if (pen.home > 0) {
          penHome();
          const k = pen.home * pen.home * (3 - 2 * pen.home);
          pen.g.position.lerp(penFrom, k);
          pen.g.position.y += Math.sin(Math.PI * k) * 0.13;
          pen.g.quaternion.slerp(penQ, Math.min(1, k * 1.25));
        }
      }
    }
    // Dose: Deckel klappt beim Rascheln kurz auf
    const l = lidK.tick(dt);
    tinParts.lid.position.y = 0.02 + Math.max(0, l) * 0.012;
    tinParts.lid.rotation.z = l * 0.16;
    if (toss) {
      toss.t = Math.min(1, toss.t + dt / toss.T);
      treat.position.lerpVectors(toss.from, toss.to, toss.t);
      treat.position.y += 4 * toss.t * (1 - toss.t) * (toss.bounce ? 0.02 : 0.28); // Wurfparabel, dann ein kleiner Hüpfer
      treat.rotation.set(0, toss.t * 7, (1 - toss.t) * 5 * (toss.bounce ? 0.1 : 1));
      treat.scale.setScalar(toss.bounce ? 1 : Math.min(1, toss.t * 6));
      if (toss.t >= 1) {
        if (!toss.bounce) { toss.bounce = 1; toss.t = 0; toss.T = 0.2; toss.from.copy(toss.to); toss.done(); } else toss = null;
      }
    }
    if (eaten > 0) {
      eaten -= dt;
      if (eaten < 0.5) treat.scale.setScalar(Math.max(0.001, eaten / 0.5));
      if (eaten <= 0) treat.visible = false;
    }
    // Anhänger fängt ab und zu Licht
    shift = Math.max(0, shift - dt * 1.6);
    tagParts.face.material.emissiveIntensity = 0.12 + shift * 0.8 + 0.1 * Math.max(0, Math.sin(t * 1.3)) ** 12;
    // hochgehobenes Ding
    const it = lift.item;
    if (it) {
      lift.t -= dt;
      if (lift.t <= 0) putBack();
      const k = reduced() ? (lift.k.x = lift.k.to) : lift.k.tick(dt);
      if (lift.k.to === 0 && k < 0.004) { lift.item = null; it.face.material.emissiveIntensity = it === tag ? 0.12 : 0.16; } else {
        const size = it === tag ? 0.046 : 0.121;
        const portrait = camera.aspect < 0.85;
        const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const d = size / (portrait ? 0.62 * camera.aspect : 0.5) / (2 * tan); // halbe Bildhöhe, am Handy gut die halbe Breite
        camera.updateMatrixWorld();
        v.set(0, d * tan * 0.12, -d).applyMatrix4(camera.matrixWorld);
        q.copy(camera.quaternion);
        if (it === tag) q.multiply(FACE_UP); else v.sub(w.set(0, it.mid, 0).applyQuaternion(q));
        it.g.position.lerp(v, k);
        it.g.quaternion.slerp(q, Math.min(1, Math.max(0, k)));
        it.face.material.emissiveIntensity = 0.14 + 0.45 * k;
      }
    }
  }

  // ---------- Treffen ----------
  const c = new THREE.Vector3();
  const px = (p, out) => { v.copy(p).project(camera); return out.set(((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight); };
  const at = new THREE.Vector2();
  const end = [new THREE.Vector2(), new THREE.Vector2()];
  const axis = new THREE.Vector3();
  /** Abstand zum Ding in Pixeln. Der Stift ist lang und dünn: Abstand zur Strecke statt zur Mitte */
  function distTo(it, x, y) {
    if (it !== pen) return px(c, at).distanceTo(w.set(x, y, 0));
    axis.set(0, 0.066, 0).applyQuaternion(it.g.quaternion).multiplyScalar(it.g.scale.x);
    px(w.copy(c).sub(axis), end[0]);
    px(w.copy(c).add(axis), end[1]);
    end[1].sub(end[0]);
    at.set(x, y).sub(end[0]);
    const k = THREE.MathUtils.clamp(at.dot(end[1]) / Math.max(1, end[1].lengthSq()), 0, 1);
    return at.addScaledVector(end[1], -k).length();
  }
  function hit(x, y, tol) {
    let best = null;
    for (const it of Object.values(items)) {
      if (!it.on || it.away > 0 || !it.g.visible) continue;
      c.copy(it === pen ? it.g.position : it.rest.p);
      if (it.mid) c.y += it.mid;
      const dist = c.distanceTo(camera.position);
      if (v.copy(c).project(camera).z > 1) continue;
      const r = (it.r / (dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))) * (innerHeight / 2) + tol;
      const d = distTo(it, x, y);
      if (d < r && (!best || d / r < best.d)) best = { it, d: d / r };
    }
    return best?.it ?? null;
  }

  return {
    items, pen, hair, matHair, tin, tag, photo, treat,
    show, place, setPen, throwTreat, hit, height,
    drawPhoto: pol.draw,
    /** Dose raschelt */
    shake() { tin.hop.v = 3.4; lidK.v = 14; },
    glint() { shift = 1; tag.hop.v = 2.2; },
    blow(it) { if (reduced()) it.on = false; else it.away = 0.001; },
    eat(sec) { eaten = sec; },
    hideTreat() { treat.visible = false; toss = null; eaten = 0; },
    pickUp,
    putBack,
    get lifted() { return lift.item && lift.k.to === 1 ? lift.item.id : null; },
    get liftedText() { return lift.item?.text ?? lift.item?.label; },
    tap: (it) => onTap(it),
    tick,
  };
}
