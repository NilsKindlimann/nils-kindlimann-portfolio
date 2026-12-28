// Die Balkontür von «Nach neun»: ein Flügel an seiner Angel, von Hand oder per Knopf zu schliessen und zu öffnen.
// Oben die reine Rechnung (ohne DOM, getestet in test/story-door.test.js), unten die Tür in der Szene.
// Holz, Schnitt und Licht: models/room-leaf.js · Keil, Leiter, Lichtspalt: story-props.js
// Winkel in Grad: 0 = zu, 10 = eine Handbreit offen auf dem Keil, 80 = ganz offen.
import * as THREE from 'three';
import { ROOM } from './models/room-size.js';
import { HINGE, LEAF_W, createLeafLight } from './models/room-leaf.js';
import { wrap, SWIVEL } from './swivel.js';

const { W, FLOOR, DOOR: HOLE } = ROOM;
const RAD = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const DOOR = {
  rest: { gap: 10, shut: 0, wide: 80, side: 13 }, // side: der Flügel lehnt an Hope, die auf der Schwelle liegt
  give: 2.2, // so weit gibt er gegen den verklemmten Keil nach (rund 3 cm an der Kante)
  hold: 1.2, // s am Rahmen oder am Anschlag, dann ist es entschieden
  near: 2, // so nah am Rahmen oder am Anschlag gilt es als dort
  drag: 0.27, // Grad pro Bildpunkt, wenn der Flügel aus 4,9 m rund 145 px breit ist
};
export const POSES = Object.keys(DOOR.rest);
/** nachgiebig, aber nie weiter als max */
const give = (x, max) => max * Math.tanh(x / (max * 2.6));

/**
 * Bewegung des Flügels. movable(): darf der Besucher jetzt entscheiden? on(name, stärke): Geräusche und Ereignisse
 *   Geräusche  creak, rattle, handle, latch, stop, wedge · Ereignisse  tried, closed, opened
 * calm(): Bewegung reduzieren, dann ein Schritt statt Schwung
 */
export function createSwing({ calm = () => false, movable = () => false, on = () => {} } = {}) {
  let pose = 'gap';
  let wedge = 'jammed'; // 'jammed' | 'loose' | 'floor'
  let a = DOOR.rest.gap;
  let v = 0;
  let hand = null; // Winkel, den die Hand will
  let auto = null; // Fahrt per Knopf: { to, from, t, T }
  let held = 0; // Sekunden am Rahmen oder am Anschlag
  let dip = 0; // Griff nach dem Antippen, klingt ab
  let grip = 0; // Griff, weich
  let told = false; // dieser Zug hat schon geknarrt
  let time = 0;
  let gust = 3;
  let puff = 0; // Rest eines Windstosses, s

  let room = 0; // so weit braucht Hope den Spalt gerade, in Grad
  const rest = () => Math.max(DOOR.rest[pose], ['gap', 'side'].includes(pose) ? room : 0);
  const free = () => pose === 'gap' && wedge !== 'jammed' && movable();
  function hum(level = 1) { v += (v > 0 ? -1 : 1) * 26 * level; on('rattle', level); }

  /** So weit lässt die Tür die Hand */
  function reach(h) {
    if (pose === 'shut') return give(Math.max(0, h), 0.45);
    if (pose === 'wide') return h > 80 ? 80 + give(h - 80, 1.2) : 80 - give(80 - h, 5);
    if (pose === 'side') return rest() + give(h - rest(), 0.5); // er lehnt an Hope: weiter zu geht er nicht
    if (!free()) return DOOR.rest.gap + give(h - DOOR.rest.gap, DOOR.give);
    // Aufstossen: zuerst hält der lose Keil noch dagegen, dann rutscht er weg
    if (wedge === 'loose' && h > 10) return h < 17 ? 10 + (h - 10) * 0.3 : h;
    return clamp(h, 0, 80 + give(Math.max(0, h - 80), 0.8));
  }
  function settle(to) {
    pose = to;
    wedge = 'floor';
    hand = auto = null;
    held = 0;
    v = 0;
    if (calm()) a = rest();
    on(to === 'shut' ? 'latch' : 'stop', 1);
    // Die Geschichte sagt mit false, dass es nicht zählt: dann geht alles zurück auf die Handbreit
    if (on(to === 'shut' ? 'closed' : 'opened') === false) { pose = 'gap'; wedge = 'loose'; }
  }
  const atEnd = () => (a < DOOR.near ? 'shut' : a > 80 - DOOR.near ? 'wide' : null);

  return {
    get angle() { return a + (puff > 0 ? 0.45 * Math.sin(time * 41) * Math.min(1, puff * 3) : 0); },
    get pose() { return pose; },
    get wedge() { return wedge; },
    get held() { return hand !== null; },
    get busy() { return !!auto; },
    /** 0…1: wie lange schon am Rahmen oder am Anschlag gehalten */
    get progress() { return Math.min(1, held / DOOR.hold); },
    /** 0 = Griff waagrecht … 1 = ganz unten */
    get grip() { return grip; },
    get latched() { return pose === 'shut'; },
    /** Grundzustand aus der Geschichte. Während die Hand zieht oder ein Knopf läuft, gewinnt der neue Zustand */
    set(state = {}, snap = false) {
      const { leaf = pose, wedge: w = wedge } = typeof state === 'string' ? { leaf: state, ...(['shut', 'wide'].includes(state) && { wedge: 'floor' }) } : state;
      if (!POSES.includes(leaf)) { console.warn(`[tür] unbekannter Zustand «${leaf}»`); return; }
      const moved = leaf !== pose;
      pose = leaf;
      wedge = w;
      if (!moved && !snap) return;
      hand = auto = null;
      held = 0;
      if (snap || calm()) { a = rest(); v = 0; }
    },
    grab(yes) {
      if (yes) { if (auto) return false; hand = a; told = false; if (pose === 'shut') { dip = 1; on('handle', 1); } return true; }
      if (hand === null) return false;
      const far = Math.abs(a - rest());
      const wide = free() && a > 66;
      hand = null;
      held = 0;
      if (wide) return this.go('wide'); // fast ganz auf losgelassen ist entschieden. Zu geht er nur gehalten: das wäre sonst ein Versehen
      if (pose === 'gap' && far > 0.4 && far < 3) on('rattle', 0.6);
      if (calm()) { a = rest(); v = 0; }
      return true;
    },
    /** Winkel, zu dem die Hand den Flügel ziehen will */
    push(angle) {
      if (hand === null) return;
      hand = clamp(angle, -12, 95);
      if (told || pose !== 'gap' || Math.abs(hand - 10) < 1.5) return;
      told = true;
      if (!free()) { if (wedge === 'jammed') on('creak', 1); on('tried'); }
    },
    /** Hope streift hindurch: der Flügel weicht bis hierhin aus und fällt danach zurück (0 = sie ist vorbei) */
    yieldTo(deg) { room = deg; },
    /** Knopf: 'shut' | 'wide' */
    go(to) {
      if (!free() || auto) return false;
      hand = null;
      held = 0;
      if (calm()) { a = DOOR.rest[to]; settle(to); return true; }
      auto = { to, from: a, t: 0, T: to === 'shut' ? 0.9 : 1.7 };
      return true;
    },
    /** Antippen: jede Lage antwortet anders, keine ändert etwas */
    knock() {
      if (hand !== null || auto) return;
      if (pose === 'shut') { dip = 1; v += 5; on('handle', 1); return; }
      if (pose === 'side') return;
      if (pose === 'wide') { v -= 22; on('stop', 0.3); return; }
      hum(1);
      on('tried');
    },
    rattle(level = 1) { if (pose === 'gap') hum(level); },
    /** Windstille: so lange klappert der lose Keil nicht von selbst (s) */
    hush(sec) { gust = Math.max(gust, sec); puff = 0; },
    handle() { dip = 1; on('handle', 1); },
    tick(dt) {
      time += dt;
      dip = Math.max(0, dip - dt * 2.4);
      const old = a;
      if (auto) {
        auto.t = Math.min(auto.T, auto.t + dt);
        const s = auto.t / auto.T;
        a = auto.from + (DOOR.rest[auto.to] - auto.from) * s * s * (3 - 2 * s);
        if (s >= 1) held += dt * 2.6; // der Knopf muss nicht so lange halten wie eine Hand
        if (held >= DOOR.hold) settle(auto.to);
      } else {
        const goal = hand === null ? rest() : reach(hand);
        // [Härte, Dämpfung]: Hand schwer und ruhig · weit weg vom Keil gemächlich · auf dem Keil kurz und klapprig
        const [k, c] = hand !== null ? [190, 27] : pose === 'gap' && Math.abs(a - goal) > 3 ? [16, 6.4] : pose === 'wide' ? [22, 5] : [420, 15];
        const n = Math.max(1, Math.ceil(dt / 0.006));
        for (let i = 0; i < n; i++) { v += ((goal - a) * k - v * c) * (dt / n); a += v * (dt / n); }
        if (a < 0) { a = 0; v = Math.max(0, v); }
        const end = hand !== null && free() ? atEnd() : null;
        held = end ? held + dt : 0;
        if (held >= DOOR.hold) settle(end);
      }
      if (wedge === 'loose' && old < 13 && a >= 13 && pose === 'gap' && !room) { wedge = 'floor'; on('wedge', 1); }
      // Zugluft: auf dem losen Keil klappert der Flügel hin und wieder von selbst
      puff = Math.max(0, puff - dt);
      if (pose === 'gap' && wedge === 'loose' && hand === null && !auto && !calm() && (gust -= dt) < 0) {
        gust = 3.5 + 3 * Math.abs(Math.sin(time * 1.7));
        puff = 0.55;
        on('rattle', 0.25);
      }
      const want = Math.max(pose === 'gap' && atEnd() === 'shut' ? this.progress : 0, dip > 0 ? Math.sin(Math.min(1, dip) * Math.PI) : 0);
      grip += (want - grip) * (calm() ? 1 : 1 - Math.exp(-dt * 26));
      return this.angle;
    },
  };
}

/** Drehung (rad) von der Grundrichtung from → to, damit point in der Mitte steht. Gier positiv = nach links, Nick positiv = nach unten */
export function lookTo(point, from, to, eye = from) {
  const dir = (p, q) => { const d = [0, 1, 2].map((i) => q[i] - p[i]); return { yaw: Math.atan2(d[0], d[2]), phi: Math.acos(d[1] / Math.hypot(...d)) }; };
  const a = dir(from, to);
  const b = dir(eye, point);
  return { yaw: wrap(b.yaw - a.yaw), pitch: b.phi - a.phi, phi: b.phi };
}

export const DOOR_AT = [-W, FLOOR + 1.12, HOLE.z]; // Mitte der Tür, etwas unter der halben Höhe: Klinke und Boden sind im Bild
/**
 * Blick zur Balkontür und zurück, in beiden Layouts. Alles wird gereicht, nichts importiert, was ein DOM braucht:
 * rig (camera.js), chair() (chair.js), lookMode() (look-mode.js), overview() (camera.js), seat() = Augenpunkt im Stuhl,
 * mobile(), calm()
 */
export function createDoorTurn({ rig, chair, lookMode, overview, seat, mobile, calm }) {
  let cut = false; // Handy mit «Bewegung reduzieren»: ein Schnitt statt der Drehung
  const goal = () => {
    const o = overview();
    return lookTo(DOOR_AT, o.pos.toArray(), o.target.toArray(), mobile() ? undefined : seat().toArray());
  };
  return {
    /** Raststelle des Drehstuhls (rad), für chair.js extra() */
    yaw: () => goal().yaw,
    async turn() {
      const g = goal();
      if (!mobile()) return chair().face(g.yaw, g.phi - SWIVEL.phi);
      if (!calm()) return lookMode().turnTo(g);
      const o = overview();
      cut = true;
      rig.set({ ...o, target: new THREE.Vector3(...DOOR_AT) });
      return true;
    },
    /** wieder nach vorn zum Tisch */
    async home() {
      if (!mobile()) return chair().home();
      if (cut) { cut = false; return rig.set(overview()); }
      return calm() ? undefined : lookMode().turnTo({ yaw: 0, pitch: 0 });
    },
  };
}

/**
 * parts: roomDetail.door (room-detail.js) oder null, wenn die Einrichtung fehlt; dann läuft nur die Rechnung
 * movable(): story.can('door') · calm(): Bewegung reduzieren
 * play(name, { at, level }): Geräusch · on: { tried(), closed(), opened() }, closed/opened geben false zurück, wenn es nicht zählt
 * turn(): Blick zur Tür drehen (Drehstuhl oder Handy) · needsTurn(): den Knopf dafür zeigen
 */
export function createDoor({ parts = null, camera, movable, calm = () => false, play = () => {}, on = {}, turn = null, needsTurn = () => false }) {
  const cut = parts?.cut ?? null;
  const light = cut ? createLeafLight(cut, DOOR.rest.wide * RAD) : null;
  const leaf = cut?.leaf ?? new THREE.Group();
  if (!cut) leaf.position.copy(HINGE);
  const latchAt = new THREE.Vector3(HINGE.x, FLOOR + 1.06, HINGE.z - LEAF_W);
  const swing = createSwing({
    calm, movable,
    on(name, level) {
      if (name === 'tried' || name === 'closed' || name === 'opened') return on[name]?.();
      play(name, { at: latchAt, level });
      return undefined;
    },
  });

  // ---------- Auf dem Bildschirm ----------
  const v = new THREE.Vector3();
  /** Punkt auf dem Flügel: r = 0 Angel … 1 Kante, y = Höhe über dem Boden */
  const onLeaf = (r, y, out = new THREE.Vector3()) => {
    const a = swing.angle * RAD;
    return out.set(HINGE.x + Math.sin(a) * LEAF_W * r, FLOOR + y, HINGE.z - Math.cos(a) * LEAF_W * r);
  };
  const seen = (p) => { v.copy(p).project(camera); return v; };
  /** Ist die Tür im Bild (beide Flügel fast ganz, im Hochformat reicht die Mitte)? */
  function inView(cam = camera) {
    const p = new THREE.Vector3();
    const x = [HOLE.z - HOLE.w / 2, HOLE.z, HOLE.z + HOLE.w / 2].map((z) => { p.set(-W, FLOOR + 1.1, z).project(cam); return p.z < 1 ? p.x : 9; });
    return Math.abs(x[1]) < 0.72 && x.filter((q) => Math.abs(q) < 1.02).length >= (cam.aspect < 0.85 ? 1 : 3);
  }
  /** Ist sie wenigstens so weit im Bild, dass man sieht, worum es geht? Dann stehen die Knöpfe da und die Uhr wartet */
  function glimpse(cam = camera) {
    const p = new THREE.Vector3(-W, FLOOR + 1.1, HOLE.z).project(cam);
    return p.z < 1 && Math.abs(p.x) < 0.96;
  }
  /** Liegt der Bildpunkt auf dem beweglichen Flügel? tol in Pixeln */
  function hit(x, y, tol = 0) {
    const q = [[0, 0.03], [1, 0.03], [1, 2.6], [0, 2.6]].map(([r, h]) => { seen(onLeaf(r, h, new THREE.Vector3())); return v.z < 1 ? [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight] : null; });
    if (q.some((p) => !p)) return false;
    // im Viereck, oder höchstens tol daneben. Ganz offen steht der Flügel fast auf der Kante: mindestens 14 px breit
    const lo = Math.min(...q.map((p) => p[0]));
    const hi = Math.max(...q.map((p) => p[0]));
    const pad = Math.max(tol, 14 - (hi - lo) / 2);
    if (x < lo - pad || x > hi + pad) return false;
    const k = hi - lo < 1 ? 0 : clamp((x - q[0][0]) / (q[1][0] - q[0][0]), 0, 1);
    return y < q[0][1] + (q[1][1] - q[0][1]) * k + tol && y > q[3][1] + (q[2][1] - q[3][1]) * k - tol;
  }
  // Der Flügel schwingt fast genau auf den Betrachter zu: seinem Bild zu folgen wäre am Rahmen tausendfach zu empfindlich.
  // Darum zählt wie beim Fenstervorhang nur der Weg der Hand, gemessen an der Breite des Flügels.
  let grab = null;
  const width = () => { const a = seen(v.copy(HINGE).setY(0.2)).x; return Math.max(40, (Math.abs(seen(v.set(HINGE.x, 0.2, HINGE.z - LEAF_W)).x - a) * innerWidth) / 2); };
  const drag = {
    start(e) {
      if (!swing.grab(true)) return false;
      const k = (DOOR.drag * 145) / width();
      // steht die Tür am linken Bildrand, reicht der Platz sonst nicht bis ganz auf
      grab = { x: e.clientX, y: e.clientY, a: swing.angle, k, open: Math.max(k, (84 - swing.angle) / Math.max(60, e.clientX - 16)) };
      return true;
    },
    // nach links und zu sich her = auf. Der Griff liegt rechts, die Angel links
    move(e) { if (!grab || !swing.held) return; const d = grab.x - e.clientX + (e.clientY - grab.y) * 0.35; swing.push(grab.a + d * (d > 0 ? grab.open : grab.k)); },
    end() { grab = null; swing.grab(false); },
  };

  const ready = () => movable() && !swing.busy && swing.pose === 'gap';
  const nowhere = new THREE.Vector3(0, 99, 0); // reine Knöpfe trifft man in der Szene nicht
  /** Einträge für die Antipp-Liste (story-tap.js): tap.add(...) für jeden */
  const taps = [
    { id: 'balcony-door', at: () => onLeaf(0.5, 1.2), radius: 0.42, hit, label: null, enabled: () => true, onTap: () => swing.knock(), drag, button: null },
    { id: 'door-shut', at: () => nowhere, radius: 0, label: null, enabled: () => ready() && glimpse(), onTap: () => swing.go('shut'), drag: null, button: 'story.ui.zuziehen' },
    { id: 'door-wide', at: () => nowhere, radius: 0, label: null, enabled: () => ready() && glimpse(), onTap: () => swing.go('wide'), drag: null, button: 'story.ui.aufstossen' },
    { id: 'door-turn', at: () => nowhere, radius: 0, label: null, enabled: () => !!turn && needsTurn() && movable() && !glimpse(), onTap: () => turn(), drag: null, button: 'story.ui.balkontuer' },
  ];

  function apply(angle) {
    leaf.rotation.y = -angle * RAD;
    if (cut) cut.handle.rotation.x = -swing.grip * 0.62;
    light?.(angle * RAD);
  }
  apply(swing.angle);

  return {
    leaf, taps, inView, glimpse, hit, onLeaf,
    get angle() { return swing.angle; },
    get pose() { return swing.pose; },
    get wedge() { return swing.wedge; },
    get held() { return swing.held; },
    get busy() { return swing.busy; },
    get progress() { return swing.progress; },
    get latched() { return swing.latched; },
    set: (state, snap) => { swing.set(state, snap); if (snap) apply(swing.angle); },
    push: swing.push, grab: swing.grab, rattle: swing.rattle, hush: swing.hush, handle: swing.handle, go: swing.go, knock: swing.knock, yieldTo: swing.yieldTo,
    tick(dt) { apply(swing.tick(dt)); },
  };
}
