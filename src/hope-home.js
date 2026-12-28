// Hope in der Geschichte «Nach neun»: fünf Plätze (mat, out, gap, door, sill) und die Wege dazwischen.
// Sie ist eine gewöhnliche, ruhige Katze: wenige Bewegungen, jede mit Gewicht, dazwischen Stille.
//   hope-ways.js (Plätze und Wege, rein) · hope-moves.js (Zeitplan der Pfoten) · hope-rig.js (Knochen)
//   hope-collar.js (Halsband) · hope-mat.js (Haare auf der Matte) · models/cat-life.js (Ohren, Blick, Atem)
import * as THREE from 'three';
import { createRig } from './hope-rig.js';
import { buildMoves, place as offset, smooth, clamp } from './hope-moves.js';
import { PLACES, route, ground, leanFor } from './hope-ways.js';
import { createCollar } from './hope-collar.js';
import { createMatTrace } from './hope-mat.js';
import { createContacts } from './models/contact-shadows.js';
import { CAT_U } from './models/scene-fx.js';
import { ROOM_U } from './models/room-light.js';

// Weg → Platz, an dem er endet
const ENDS = { out: 'out', in: 'gap', gap: 'gap', door: 'door', sill: 'sill', desk: 'mat', leap: 'out' };
const LYING = 13; // Grad: so weit steht der Flügel offen, der an ihrer Seite lehnt, wenn sie auf der Schwelle liegt
const TRIM = 0.66; // Felllänge unterwegs und an der Tür, wo die Kamera nah ist
const SLEEPY = 1.2; // Sekunden: so lange sitzt sie auf der Schwelle, bevor sie sich hinlegt

/**
 * camera: für das linke Ohr unter dem Finger · onSound(art, { at, on }): 'land' | 'step', on: 'wood' | 'stone' | 'desk'
 * reduced(): «Bewegung reduzieren»
 */
export function createHopeHome({ scene, camera, objects, onSound = () => {}, reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches }) {
  const { cat } = objects;
  const body = cat.children[0]; // Hope selbst; die Matte (decor-mat) und die Trefferbox bleiben auf dem Tisch
  const proxy = cat.children.find((c) => c.userData.hitProxy);
  const mat = cat.getObjectByName('decor-mat');
  const home = { p: body.position.clone(), q: body.quaternion.clone(), s: body.scale.clone() };
  const act = cat.userData;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0);
  const SIDE = V(1, 0, 0);
  const noRay = () => {};
  const rays = new Map([proxy, mat].filter(Boolean).map((m) => [m, m.raycast]));
  const v = V();
  const q = new THREE.Quaternion();
  const turnQ = new THREE.Quaternion();
  const turnV = V();

  let skin = null;
  body.traverse((m) => { if (m.isSkinnedMesh && m.material.name === 'cat body') skin = m; });
  const bone = (n) => skin?.skeleton.bones.find((b) => b.name === n);
  const [skull, earL, earR] = ['ORG-spine006', 'earL', 'earR'].map(bone);
  const rig = createRig(cat, body); // null bei der gecodeten Ersatzkatze: dann bewegt sich nur der ganze Körper
  const collar = skin && createCollar({ skin, scene });
  let traceTop = 0.002;
  if (mat) { cat.updateMatrixWorld(true); traceTop = cat.worldToLocal(V(0, new THREE.Box3().setFromObject(mat).max.y, 0)).y; }
  const trace = createMatTrace({ cat, top: traceTop, c: home.p });

  // Trefferbox auf Hope, solange sie nicht auf der Matte ist (grosszügig: von weitem ist sie klein)
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.34), new THREE.MeshBasicMaterial({ visible: false }));
  box.userData.hitProxy = true;
  box.raycast = noRay;
  cat.add(box);

  // Schatten, wo sie den Boden berührt: einer unter dem Bauch, vier unter den Pfoten
  const shade = createContacts(5);
  shade.mesh.name = 'hope-shade';
  shade.mesh.visible = false;
  scene.add(shade.mesh);

  // ---------- Stand ----------
  const pose = { p: V(), yaw: 0, k: 1, tilt: 0 }; // Welt; k = wirkliche Grösse (1 = wie auf der Matte am Desktop)
  let at = 'mat'; // Platz, unterwegs das Ziel
  let move = null; // { plan, t, now, onMark, done, wide, … }
  let settle = 0; // Sekunden bis zum Hinlegen auf der Schwelle
  let lean = 0;
  let gaze; // undefined: folgt dem Besucher (nur auf der Matte), null: schaut geradeaus, Vector3: dorthin

  const homePose = () => {
    cat.updateMatrixWorld(true);
    const f = v.set(0, 0, 1).applyQuaternion(cat.getWorldQuaternion(q).multiply(home.q));
    return { yaw: Math.atan2(f.x, f.z), p: cat.localToWorld(home.p.clone()), k: cat.scale.x };
  };
  /** Matte und Tischkante im jetzigen Layout, für hope-ways.js */
  const desk = () => {
    const h = homePose();
    const { w } = scene.getObjectByName('desk')?.userData.size ?? { w: 2.1 };
    return { p: [h.p.x, Math.max(h.p.y, traceTop * cat.scale.y), h.p.z], k: h.k, yaw: h.yaw, edge: -w / 2 };
  };
  function applyPose() {
    cat.updateMatrixWorld(true);
    body.position.copy(cat.worldToLocal(v.copy(pose.p)));
    body.quaternion.copy(cat.getWorldQuaternion(q).invert()).multiply(turnQ.setFromAxisAngle(UP, pose.yaw)).multiply(turnQ.setFromAxisAngle(SIDE, -pose.tilt));
    body.scale.copy(home.s).multiplyScalar(pose.k / cat.scale.x);
  }
  function applyHome() {
    body.position.copy(home.p);
    body.quaternion.copy(home.q);
    body.scale.copy(home.s);
  }
  const touchable = (where) => { // wo man sie streicheln kann
    for (const [m, r] of rays) m.raycast = where === 'mat' ? r : noRay;
    box.raycast = where === 'floor' ? THREE.Mesh.prototype.raycast : noRay;
  };

  /** Sofort an einen Platz, ohne Weg. Bricht einen laufenden Weg ab. Mehrmals aufrufen schadet nicht */
  function place(id) {
    const p = PLACES[id];
    if (!p) throw new Error(`Platz «${id}» gibt es nicht`);
    move = null;
    settle = 0;
    rig?.apply(null);
    act.setLeap?.(0);
    at = id;
    const mine = id === 'mat';
    if (mine) { applyHome(); act.pin?.(null); } else {
      pose.p.set(...p.p);
      pose.yaw = p.yaw;
      pose.k = 1;
      pose.tilt = p.tilt ?? 0;
      applyPose();
      act.pin?.(p.rest === 'lie' ? 'lie' : 'sit', 0.01);
    }
    gaze = mine ? undefined : null;
    act.softEyes?.(mine ? 0 : 0.2);
    body.visible = !p.hidden;
    trace.show(!mine);
    touchable(mine ? 'mat' : p.hidden ? 'none' : 'floor');
    lean = id === 'sill' ? LYING : 0;
    ground4();
  }

  // ---------- Unterwegs ----------
  /**
   * Weg gehen (Namen: hope-ways.js). wide: die Tür steht ganz offen. from: Platz, an dem sie beginnt (sonst dort, wo sie ist).
   * onMark({ type, … }): 'leave' | 'land' (Sprung) · 'step' {on} · 'sill' (erste Pfote auf dem Stein)
   *   · 'leaf' (sie berührt den Flügel) · 'clear' (sie ist vorbei). done(): angekommen
   * Ergebnis: Dauer in Sekunden. «Bewegung reduzieren»: sofort am Ziel, alle Marken der Reihe nach, Ergebnis 0.
   */
  function walk(name, { speed, wide = false, from, onMark, done } = {}) {
    if (!(name in ENDS)) throw new Error(`Weg «${name}» gibt es nicht`);
    if (from) place(from); else if (move) finish();
    if (ENDS[name] === at && !move) { done?.(); return 0; }
    if (at === 'mat') { const h = homePose(); Object.assign(pose, { yaw: h.yaw, k: h.k }); pose.p.copy(h.p); }
    const stand = at === 'out'; // kommt schon im Gang ins Bild
    const steps = route(name, { from: [pose.p.x, pose.p.z], wide, mat: desk(), speed });
    const plan = buildMoves({ p: pose.p.toArray(), yaw: pose.yaw, k: pose.k }, steps, { stand });
    act.pin?.(null);
    act.wake?.();
    act.setLeap?.(0);
    body.visible = true;
    trace.show(true);
    touchable('none');
    gaze = null;
    act.softEyes?.(0.12);
    settle = 0;
    move = { plan, free: name === 'door', /* der Flügel ist dann schon zu */ t: 0, now: plan.sample(0), onMark, done, wide, end: ENDS[name], down: [true, true, true, true], sill: false, leaf: 0, quiet: false };
    at = ENDS[name];
    step(0);
    if (reduced()) { finish(); return 0; }
    return plan.T;
  }
  function step(dt) {
    const mv = move;
    if (!mv) return;
    const { plan } = mv;
    const was = mv.t;
    mv.t = Math.min(plan.T, was + dt);
    const s = mv.now = plan.sample(mv.t);
    // Die Gruppe folgt dem Rumpf; darin stellt das Skelett Beine und Rücken
    pose.p.set(...offset(s.m, s.yaw, s.k, [0, -0.13, -0.012]));
    pose.yaw = s.yaw;
    pose.k = s.k;
    pose.tilt = mv.end === 'sill' ? PLACES.sill.tilt * smooth((mv.t - plan.T + 0.38) / 0.38) : 0; // beim Hinsetzen über der Stufe
    act.setLeap?.(s.w * (s.air ? 1 : 0.8)); // unterwegs weht das Fell weniger nach
    if (!mv.quiet) applyPose();
    const mark = (m) => { mv.onMark?.(m); };
    for (const m of plan.marks) if (m.t > was && m.t <= mv.t) { if (m.type === 'land' && !mv.quiet) onSound('land', { at: pose.p.clone(), on: s.m[1] > -0.2 ? 'desk' : 'wood' }); mark(m); }
    s.feet.forEach((f, i) => {
      if (f.down && !mv.down[i] && !s.air) {
        const on = f.p[1] > -0.2 ? 'desk' : f.p[0] < -4.8 ? 'stone' : 'wood';
        if (!mv.quiet) onSound('step', { at: v.set(...f.p).clone(), on });
        if (on === 'stone' && !mv.sill) { mv.sill = true; mark({ type: 'sill', paw: i }); }
        mark({ type: 'step', paw: i, on });
      }
      mv.down[i] = f.down;
    });
    lean = mv.free ? 0 : leanFor(s);
    if (!mv.wide) {
      if (lean > 11 && !mv.leaf) { mv.leaf = 1; mark({ type: 'leaf' }); }
      if (lean < 9 && mv.leaf === 1) { mv.leaf = 2; mark({ type: 'clear' }); }
    }
    if (move === mv && mv.t >= plan.T) arrive(mv);
  }
  function arrive(mv) {
    move = null;
    act.setLeap?.(0);
    const end = mv.end;
    if (end === 'sill') {
      pose.p.set(...PLACES.sill.p);
      pose.tilt = PLACES.sill.tilt; // sitzt erst einen Moment, die Vorderpfoten auf dem Stein, dann legt sie sich hin
      touchable('floor');
      act.pin?.('sit');
      settle = SLEEPY;
      if (mv.quiet) place('sill');
    } else {
      place(end);
      if (end === 'mat') act.doze?.();
    }
    mv.done?.();
  }
  /** Laufenden Weg sofort beenden: gleicher Endzustand, gleiche Marken, nichts zu hören */
  function finish() {
    const mv = move;
    if (mv) { mv.quiet = true; while (move === mv) step(1 / 30); }
    if (settle > 0) place('sill');
  }

  // Nach Animation und Leben der Katze: Knochen des Wegs, dann das Halsband
  const lift = V(); // Aufhellung an der Tür, siehe brighten()
  const animate = act.tick;
  const fwd = V();
  act.tick = (...a) => {
    animate?.(...a);
    rig?.apply(move?.now ?? null);
    if (!collar) return;
    body.updateMatrixWorld(true);
    fwd.set(0, 0, 1).transformDirection(skin.matrixWorld);
    collar.tick(a[0], { visible: body.visible && cat.visible, k: move?.now.k ?? (at === 'mat' ? cat.scale.x : pose.k), fwd, lift });
  };
  // Der Tisch lenkt ihren Blick zum Zeiger (desk-life.js). An der Tür hat sie anderes im Sinn
  const follow = act.lookAt;
  if (follow) act.lookAt = (p) => { if (gaze === undefined) follow(p); };

  // ---------- Schatten und Licht am Boden ----------
  const M = new THREE.Matrix4();
  function blob(i, x, z, yaw, w, d, soft, op, y) {
    M.makeRotationY(yaw).setPosition(x, y + 0.002, z);
    shade.set(i, M, w, d, soft, op);
  }
  function ground4() {
    const on = at !== 'mat' || !!move;
    shade.mesh.visible = on && body.visible;
    if (!shade.mesh.visible) return;
    const s = move?.now;
    const { yaw, k } = pose;
    const [x, , z] = s?.m ?? offset(pose.p.toArray(), yaw, k, [0, 0, 0.03]);
    const onDesk = (s ? s.m[1] : pose.p.y) > -0.12;
    const y = onDesk ? 0.004 : ground(x);
    const high = s ? clamp((s.m[1] - y) / k - 0.17, 0, 1) : 0; // im Sprung wird er weit und schwach
    const lying = !s && at === 'sill' && settle <= 0;
    blob(0, x, z, yaw, (lying ? 0.07 : 0.045) * k, (lying ? 0.15 : 0.1) * k, (0.09 + high * 0.2) * k, 0.62 * (1 - smooth(high * 2.4)), y);
    for (let i = 0; i < 4; i++) {
      const f = s?.feet[i];
      const p = f ? f.p : offset(pose.p.toArray(), yaw, k, [(i % 2 ? -1 : 1) * (i < 2 ? 0.024 : 0.036), 0, i < 2 ? 0.091 : 0.017]);
      const h = clamp((p[1] - (p[1] > -0.12 ? 0 : ground(p[0]))) / 0.05);
      blob(i + 1, p[0], p[2], yaw, 0.01 * k, 0.016 * k, 0.016 * k, lying ? 0 : 0.55 * (1 - h), p[1] > -0.12 ? 0.004 : ground(p[0]));
    }
  }
  /** Wie gross sie im Bild ist: von nah zeichnet das Fell feine, spitze Haare (scene-fx.js), von weitem bleibt es billig */
  function closeness() {
    camera.getWorldPosition(v);
    const c = move ? move.now.m : at === 'mat' ? cat.getWorldPosition(turnV).toArray() : pose.p.toArray();
    const far = Math.hypot(v.x - c[0], v.y - c[1] - 0.12, v.z - c[2]) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    CAT_U.uFurNear.value = 1 - smooth(clamp((far - 0.32) / 0.12));
  }
  /** An der Balkontür kommt kein Licht des Tischs an: das Material hellt sich dort auf (kein neues Licht) */
  function brighten(dt) {
    const k = at === 'mat' && !move ? 0 : smooth((-1.7 - (move?.now.m[0] ?? pose.p.x)) / 1.6);
    const day = ROOM_U.uRoomDay.value;
    const lamp = ROOM_U.uRoomK.value;
    lift.set(day.r * 0.42 + lamp * 0.52, day.g * 0.42 + lamp * 0.29, day.b * 0.42 + lamp * 0.15).multiplyScalar(k);
    CAT_U.uCatLift.value.copy(lift);
    const trim = at === 'mat' && !move ? 1 : TRIM;
    CAT_U.uFurTrim.value += (trim - CAT_U.uFurTrim.value) * (1 - Math.exp(-dt * 5));
  }

  // ---------- Pro Bild ----------
  function tick(dt) {
    step(dt);
    if (settle > 0 && (settle -= dt) <= 0) { act.pin?.('lie', 1.6); lean = LYING; }
    if (!move && at !== 'mat') applyPose(); // die Gruppe der Katze gehört zum Tisch und kann sich bewegen
    if (follow && gaze !== undefined) follow(gaze);
    box.position.copy(cat.worldToLocal(v.copy(pose.p).setY(pose.p.y + 0.15)));
    box.scale.setScalar(1 / cat.scale.x);
    ground4();
    brighten(dt);
    closeness();
  }

  // ---------- Hand und Ohr ----------
  const px = (p) => { const n = p.project(camera); return n.z > 1 ? null : [((n.x + 1) / 2) * innerWidth, ((1 - n.y) / 2) * innerHeight]; };
  const tip = (b) => b.getWorldPosition(V()).addScaledVector(UP, 0.012 * (at === 'mat' ? cat.scale.x : 1));
  /** Liegt der Finger (Bildpunkte) auf ihrem linken Ohr? */
  function onLeftEar(x, y) {
    if (!earL || !body.visible) return false;
    const [l, r, h] = [tip(earL), tip(earR), skull.getWorldPosition(V())];
    const dist = l.distanceTo(camera.position);
    const size = (0.026 / (dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))) * (innerHeight / 2);
    const [a, b, c] = [px(l), px(r), px(h)];
    if (!a) return false;
    const d = (p) => (p ? Math.hypot(p[0] - x, p[1] - y) : Infinity);
    return d(a) < Math.max(size, 9) && d(a) < d(b) && d(a) <= d(c);
  }
  /**
   * Streicheln an einer Stelle des Bilds. 'ear': linkes Ohr, sie nimmt den Kopf weg (kein Schnurren, nicht zählen)
   * · 'ok': angenommen · 'busy': gerade nicht · 'away': sie ist nicht da
   */
  function pet(x, y) {
    if (!body.visible || move) return at === 'out' ? 'away' : 'busy';
    if (onLeftEar(x, y)) { turnAway(); flick('left', 2); return 'ear'; }
    return act.pet0?.() === false ? 'busy' : 'ok';
  }
  act.pet0 = act.pet; // main.js legt später seinen eigenen Umschlag um pet
  const flick = (side = 'left', n = 2) => act.flick?.(side, n);
  const turnAway = () => act.avert?.('left', 1.5);

  return {
    place, walk, finish, tick, pet, flick, turnAway, onLeftEar,
    /** 'yawn' | 'wash' | 'sleep' ab Sekunde from, speed-mal so schnell. Ergebnis: Restdauer */
    clip: (name, opts) => act.clip?.(name, opts) ?? 0,
    /** Das nähere Ohr dreht sich zu einem Geräusch am Ort p ([x, y, z]) */
    hear: (p, sec) => act.hear?.(v.set(...p), sec),
    /** Blick: [x, y, z], null = geradeaus, ohne Angabe = folgt wieder dem Besucher */
    look: (p) => { gaze = p ? V(...p) : p; },
    dot: (on) => collar?.dot(on),
    /** Kopf in der Welt */
    headAt: () => (move && !skull ? V(...move.now.m) : skull ? skull.getWorldPosition(V()) : pose.p.clone()),
    tagAt: () => collar?.at() ?? pose.p.clone(),
    /** Mitte des Körpers */
    center: () => (move ? V(...move.now.m) : (at === 'mat' ? homePose().p : pose.p.clone()).add(v.set(0, 0.11, 0))),
    get at() { return at; },
    get moving() { return !!move; },
    get visible() { return body.visible; },
    /** So viele Grad muss der Flügel ihretwegen mindestens offen stehen (0 = berührt ihn nicht) */
    get lean() { return lean; },
    /** nach einem Layoutwechsel: ein Weg endet sofort, sie sitzt am Ziel */
    relayout() { finish(); place(at); },
    pose, rig, collar, homePose,
    get move() { return move; },
  };
}
