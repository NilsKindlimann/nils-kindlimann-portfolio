// Echte PBR-Karten (public/pbr, gebaut mit blender/pbr/): Rauheit, Metall und Normalen der Blender-Modelle.
// Sie kommen nach dem ersten Bild: bis dahin steht in jeder Karte ein einziger Bildpunkt mit dem festen Wert aus finish.js.
// So ändert sich kein Shader, wenn die Karte da ist, und die Seite wartet nicht.
import * as THREE from 'three';

const base = `${import.meta.env.BASE_URL}pbr/`;
// [Material, Datei, { n: Normalen (Stärke), metal: Metall aus der Karte, dull: so viel matter }]. Nur am Computer:
// das Handy bleibt bei den festen Werten und den gescannten Kacheln (Speicher)
const MAPS = [
  [/^1920s Wooden Office Desk/, 'desk', { n: 0.65 }],
  [/^Bookcase wood/, 'bookcase', { n: 0.8, dull: 1.3 }],
  [/^window\.?001/, 'window', {}],
  [/^Rideau_baked/, 'curtain-a', {}],
  [/^Plane\.?004_baked/, 'curtain-b', {}],
  [/^Tringle/, 'rod', {}],
  [/^Back cover_baked/, 'mac-back', { metal: true }],
  [/^Corps_baked/, 'mac-body', { metal: true }],
  [/^Kayboard back_baked/, 'mac-deck', {}],
  [/^Keyboard_baked/, 'mac-keys', {}],
  [/^Top Key_baked/, 'mac-top', {}],
  [/^Screan_baked/, 'mac-lid', { metal: true }],
  [/^monitor_displaypro/, 'monitor', { metal: true }],
  [/^magic_keyboard/, 'keyboard', {}],
  [/^magic_mouse/, 'mouse', {}],
  [/^Cube_baked/, 'ph-a', { metal: true }],
  [/^Cube\.?002_baked/, 'ph-b', { metal: true }],
  [/^Cube\.?005_baked/, 'ph-c', {}],
  [/^Circle_baked/, 'ph-d', { metal: true }],
  [/^mug_/, 'mug', { n: 1 }],
  [/^Snake Plant/, 'plant', {}],
  [/^Barres/, 'usm-bars', {}],
  [/^Pieds/, 'usm-feet', {}],
];

const queue = []; // { tex, file }
/** Ein Bildpunkt als Platzhalter, load() füllt später dieselbe Textur: auch Klone des Materials (Hover) bekommen sie */
function later(file, rgb, { flipY = false, srgb = false, repeat = true } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const x = c.getContext('2d');
  x.fillStyle = `rgb(${rgb.map((v) => Math.round(v * 255)).join(',')})`;
  x.fillRect(0, 0, 1, 1);
  const tex = new THREE.Texture(c);
  tex.flipY = flipY;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  queue.push({ tex, file });
  return tex;
}
const cache = new Map();
const once = (file, ...a) => { if (!cache.has(file)) cache.set(file, later(file, ...a)); return cache.get(file); };

/** Karten an ein Material hängen (finish.js ruft das mit den festen Werten auf). true = hat Karten */
export function addMaps(m, lite) {
  const [, file, o] = MAPS.find(([re]) => re.test(m.name)) ?? [];
  if (!file || lite) return false;
  const rm = once(`${file}-rm`, [1, m.roughness, m.metalness]);
  m.roughnessMap = rm;
  m.roughness = o.dull ?? 1;
  if (o.metal) { m.metalnessMap = rm; m.metalness = 1; }
  if (o.n) { m.normalMap = once(`${file}-n`, [0.5, 0.5, 1]); m.normalScale.setScalar(o.n); }
  m.needsUpdate = true;
  return true;
}
/** Boden: gescanntes Holz als Fischgrät (surfaces.js zeichnet bis dahin ein einfaches) */
export function addParquet(m, lite) {
  queue.push({ tex: m.map, file: `parquet-color${lite ? '-lite' : ''}` });
  if (lite) return;
  m.normalMap = later('parquet-normal', [0.5, 0.5, 1], { flipY: true });
  m.roughnessMap = later('parquet-rough', [1, m.roughness, 0], { flipY: true });
  m.roughness = 0.98; // nicht 1: das hiesse in finish.js «noch nicht eingestellt»
  m.map.anisotropy = m.normalMap.anisotropy = 8;
}

/** Bild im Hintergrund auspacken (ein <img> würde erst beim Hochladen ausgepackt: 150 ms Stocken). Werte unverändert */
export async function bitmap(url, flipY = false) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return createImageBitmap(await r.blob(), { imageOrientation: flipY ? 'flipY' : 'from-image', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}

/** Alles laden, drei Bilder gleichzeitig. Was fehlt, behält seinen festen Wert */
export async function loadMaps(wait = () => Promise.resolve()) {
  const list = queue.splice(0);
  const next = async () => {
    for (let q = list.shift(); q; q = list.shift()) {
      try {
        const img = await bitmap(`${base}${q.file}.webp`, q.tex.flipY);
        await wait(); // nicht zwei grosse Bilder im selben Bild hochladen
        q.tex.dispose(); // andere Grösse: neu anlegen
        q.tex.image = img;
        q.tex.needsUpdate = true;
      } catch (e) { console.warn(`[pbr] ${q.file} fehlt`, e); }
    }
  };
  await Promise.all([next(), next(), next()]);
}
