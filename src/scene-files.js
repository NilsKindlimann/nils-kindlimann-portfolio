// Die zwei grossen 3D-Dateien. Eigenes Modul ohne Texte, damit src/boot.js den Download schon starten kann, während noch
// nach der Sprache gefragt wird. main.js wartet auf dasselbe Versprechen.
import { loadBlenderScene } from './models/blender-scene.js';
import { loadRoomDecor } from './models/room-decor.js';
import { track, settle } from './loader.js';

export const query = new URLSearchParams(location.search);
// Touch-Geräte bekommen die leichte Szene (kleinere Texturen)
export const lite = query.has('lite') || (!query.has('full') && (matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700));

// Meldungen für ?debug: bis main.js zuhört, werden sie aufgehoben
const early = [];
let tell = (msg) => early.push(msg);
export function onStatus(fn) { tell = fn; early.splice(0).forEach(fn); }
const say = (msg) => tell(msg);

// [Szene, Deko], je null, wenn die Datei fehlt
export const sceneFiles = query.has('alt') ? Promise.resolve([null, null])
  : Promise.all([
    loadBlenderScene({ lite, onStatus: say, onProgress: track('scene', lite ? 5.6e6 : 6.4e6) }).finally(() => settle('scene')),
    loadRoomDecor({ lite, onStatus: say, onProgress: track('decor', 0.95e6) }).finally(() => settle('decor')),
  ]);
