// PLATZHALTER für src/story-door.js (Paket 4): gleiche Fabriken und Felder, ohne bewegliches Blatt. Die Knöpfe wirken schon.
import * as THREE from 'three';

export const DOOR_AT = [-4.93, 0.4, 1.4]; // Mitte der Balkontür
const REST = { gap: 10, shut: 0, wide: 80, side: 13 }; // Grad

/** Blick zur Tür und zurück. Am Handy ein Knopf, am Desktop dreht der Besucher den Stuhl selbst */
export function createDoorTurn({ rig, lookMode, overview, mobile, calm }) {
  let cut = false; // «Bewegung reduzieren»: ein Schnitt statt der Drehung
  return {
    /** Raststelle des Drehstuhls (rad), null = keine */
    yaw: () => null,
    async turn() {
      if (!mobile()) return;
      const o = overview();
      const at = new THREE.Vector3(...DOOR_AT);
      if (calm()) { cut = true; rig.set({ ...o, target: at }); return; }
      const a = new THREE.Spherical().setFromVector3(at.sub(o.pos));
      const b = new THREE.Spherical().setFromVector3(o.target.clone().sub(o.pos));
      lookMode().glideTo({ yaw: a.theta - b.theta, pitch: a.phi - b.phi }, true);
    },
    async home() {
      if (cut) { cut = false; rig.set(overview()); } else if (mobile()) lookMode().glideTo(null);
    },
  };
}

/** movable(): darf er jetzt entscheiden? on: { tried, closed, opened } · turn(), needsTurn(): Knopf «Balkontür» */
export function createDoor({ camera, movable, on = {}, turn = null, needsTurn = () => false }) {
  const at = new THREE.Vector3(...DOOR_AT);
  const p = new THREE.Vector3();
  let leaf = 'gap';
  let wedge = 'jammed';
  let angle = REST.gap;
  const inView = (cam = camera) => { p.copy(at).project(cam); return p.z < 1 && Math.abs(p.x) < 0.72; };
  const ready = () => movable() && inView();
  const taps = [
    { id: 'balcony-door', at: () => at, radius: 0.6, label: null, onTap: () => on.tried?.() },
    { id: 'door-shut', radius: 0, enabled: ready, onTap: () => on.closed?.(), button: 'story.ui.zuziehen' },
    { id: 'door-wide', radius: 0, enabled: ready, onTap: () => on.opened?.(), button: 'story.ui.aufstossen' },
    { id: 'door-turn', radius: 0, enabled: () => !!turn && needsTurn() && movable() && !inView(), onTap: () => turn(), button: 'story.ui.balkontuer' },
  ];
  return {
    taps, inView,
    /** 'gap' | 'shut' | 'wide' | 'side' oder { leaf, wedge: 'jammed' | 'loose' | 'floor' }, snap: ohne Fahrt */
    set(state) {
      if (typeof state === 'string') leaf = state; else { leaf = state.leaf ?? leaf; wedge = state.wedge ?? wedge; }
      angle = REST[leaf];
    },
    get angle() { return angle; },
    get wedge() { return wedge; },
    push(a) { angle = a; },
    grab() {},
    rattle() {},
    handle() {},
    get latched() { return leaf === 'shut'; },
    /** liegt der Bildpunkt auf dem Flügel? (Sperre für Stuhl und Blick) */
    hit: () => false,
    /** die Hand hält den Flügel */
    get held() { return false; },
    tick() {},
  };
}
