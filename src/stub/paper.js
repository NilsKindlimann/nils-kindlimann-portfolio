// PLATZHALTER für src/story-paper.js (Paket 3): kein Papier zu sehen. Der Knopf «Umschlag» holt ihn, öffnet ihn und legt den Brief
// gleich wieder hin, damit sich jeder Weg durchspielen lässt. Dazu ein einfacher Umschlag für den Film «Unter der Tür».
import * as THREE from 'three';
import { ROOM } from '../models/room-size.js';

const C6 = { w: 0.162, d: 0.114, h: 0.0022 };
const DOOR = ROOM.BACK - 0.012; // Vorderseite der Wohnungstür
/** Wo der Umschlag steckt: k = 0 ganz draussen im Treppenhaus … 1 liegt eine Handbreit vor der Tür auf dem Parkett */
export const envelopeAt = (k) => ({ x: 2.52, z: DOOR + 0.09 - 0.33 * k, turn: 0.1 + 0.22 * k * k });

export function createPaper({ story, tap, scene }) {
  let state = { env: 'none' };
  const env = new THREE.Mesh(new THREE.BoxGeometry(C6.w, C6.h, C6.d), new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: 0.85 }));
  env.name = 'story-envelope';
  env.visible = false;
  env.raycast = () => {};
  scene.add(env);
  function slide(k, lit = 0) {
    env.material.emissive.set('#ffe0ae').multiplyScalar(0.1 + 0.42 * lit);
    const { x, z, turn } = envelopeAt(k);
    env.visible = k > 0;
    env.position.set(x, ROOM.FLOOR + 0.0035 + C6.h / 2, z);
    env.rotation.y = turn;
  }
  tap.add({
    id: 'envelope', radius: 0, button: 'story.ui.umschlag',
    enabled: () => state.env === 'floor' || state.env === 'desk',
    onTap: () => { if (state.env === 'floor') story.act('fetchEnvelope'); else { story.act('openEnvelope'); story.act('letterDown'); } },
  });
  return {
    /** state: { env, letter, money, turn, note: 1 | 2 } */
    show(s) { state = s; slide(s.env === 'floor' ? 1 : 0); },
    /** k: 0 = draussen, 0.5 = halb durch, 1 = liegt drinnen · lit: 1 = das Licht aus dem Türspalt fällt darauf */
    envelope: { slide },
    cue() {},
    chip() {},
    /** welche Nahansicht offen ist: null | 'note' | 'letter' | 'print' */
    get view() { return null; },
    putDown() {},
  };
}
