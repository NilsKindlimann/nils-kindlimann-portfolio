// Licht im Raum ohne echte Lichtquellen. Alles, was sich nicht bewegt, ist in Blender Cycles gebacken
// (blender/room/bake.py), in drei getrennten Teilen:
//   Lampen      warmes Licht aller Raumlampen samt Rückwurf von Wand und Boden → folgt der Tischlampe
//   Tageslicht  was durch Fenster und Fenstertür hereinkommt                    → folgt der Tageszeit
//   Verdeckung  wie viel Umgebung ein Punkt sieht (Ecken, Fugen, unter Möbeln)  → dämpft das Umgebungslicht, immer
// Wände, Boden und Decke lesen sie aus einer kleinen Lichtkarte, Möbel aus Werten an ihren Eckpunkten.
// Ein echtes Licht würde jedes Material der Szene mitrechnen, auch jede Fellschale der Katze; am Handy wäre das zu teuer.
import * as THREE from 'three';
import { LIGHTMAP } from './room-size.js';

// at = Ort, power = Watt in Blender, r = Grösse (weiche Schatten), aim = Ziel (nur Bilderleuchten), halo = Schein auf der Website
export const ROOM_LAMPS = [
  { at: [-2.42, 0.87, -0.55], color: '#ffc084', power: 46, r: 0.05, halo: 1.0 }, // Stehlampe beim Sessel
  { at: [-2.7, 1.12, 2.5], color: '#ffc992', power: 62, r: 0.13, halo: 0.95 }, // Kugelleuchte über dem Couchtisch
  { at: [0.86, 0.35, 3.95], color: '#ffba78', power: 22, r: 0.045, halo: 0.75 }, // Tischlampe auf dem Sideboard
  { at: [0.2, 1.55, 3.99], color: '#ffd0a0', power: 26, r: 0.03, aim: [0.2, 0.75, 4.2] }, // Bilderleuchte Sideboard
  { at: [4.59, 1.68, 0.48], color: '#ffd0a0', power: 40, r: 0.03, aim: [4.8, 0.8, 0.48] }, // Bilderleuchten rechts
  { at: [4.59, 1.68, 1.65], color: '#ffd0a0', power: 40, r: 0.03, aim: [4.8, 0.8, 1.65] },
  { at: [4.59, 1.68, 2.82], color: '#ffd0a0', power: 40, r: 0.03, aim: [4.8, 0.8, 2.82] },
  { at: [4.45, -0.58, 3.86], color: '#ffc68e', power: 70, r: 0.04, aim: [4.3, 2.7, 3.7] }, // Bodenleuchte hinter dem Baum
];
const N = ROOM_LAMPS.length;

const grey = new THREE.DataTexture(new Uint8Array([120, 100, 80, 255, 210, 90, 0, 255]), 2, 1); // bis die Karte da ist: gleichmässig
grey.needsUpdate = true;

export const ROOM_U = {
  uRoomK: { value: 0 }, // Lampen: 0 = aus … 1 = Abendlicht
  uRoomDay: { value: new THREE.Color(0) }, // Farbe und Stärke des Tageslichts
  uRoomMap: { value: grey },
  uRoomAt: { value: ROOM_LAMPS.map((l) => new THREE.Vector4(...l.at, l.power)) },
};

/** Lichtkarte laden. Fehlt sie, bleibt das gleichmässige Ersatzlicht. */
export function loadRoomLight() {
  new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}wall/room-light.webp`, (t) => {
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    ROOM_U.uRoomMap.value = t;
  });
}

/**
 * Material nimmt das gebackene Raumlicht an. Nach allen anderen Materialzusätzen aufrufen (vorhandene bleiben erhalten).
 *   from: 'map' = Lichtkarte (Attribut aLight = UV), 'vertex' = Eckpunktwerte (Attribut _light: Lampe Rot, Lampe Grün, Verdeckung, Tag)
 *   glow: Eckpunktfarben leuchten zusätzlich selbst (Lampenschirme)
 */
export function roomLit(mat, { from = 'vertex', glow = 0 } = {}) {
  if (mat.userData.roomLit) return mat;
  mat.userData.roomLit = true;
  const before = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  const map = from === 'map';
  const type = map ? 'vec2' : 'vec4';
  const name = map ? 'aLight' : '_light';
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    Object.assign(sh.uniforms, ROOM_U);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', `attribute ${type} ${name}; varying ${type} vRoomL; varying vec3 vRoomDir; uniform vec4 uRoomAt[${N}];\nvoid main() {`)
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        vRoomL = ${name};
        // Woher das meiste Lampenlicht kommt: daran richten sich Relief (Normal-Map) und Glanz aus
        vRoomDir = vec3(0.0);
        vec3 roomP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        for (int i = 0; i < ${N}; i++) {
          vec3 l = uRoomAt[i].xyz - roomP;
          float d2 = dot(l, l);
          vRoomDir += l / sqrt(d2 + 0.01) * uRoomAt[i].w / (0.3 + d2 * d2);
        }
        vRoomDir = mat3(viewMatrix) * vRoomDir;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `varying ${type} vRoomL; varying vec3 vRoomDir; uniform float uRoomK; uniform vec3 uRoomDay; uniform sampler2D uRoomMap;\nvoid main() {`)
      // Lampenschirme: ohne Strom heller Stoff, die warme Eckpunktfarbe ist nur ihr Leuchten
      .replace('#include <color_fragment>', glow ? '#include <color_fragment>\n  diffuseColor.rgb = mix(vec3(0.6, 0.54, 0.45), diffuseColor.rgb, uRoomK);' : '#include <color_fragment>')
      .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
        {
          ${map ? /* glsl */ `vec3 lamp = texture2D(uRoomMap, vec2(vRoomL.x * 0.5, vRoomL.y)).rgb;
          vec2 occ = texture2D(uRoomMap, vec2(vRoomL.x * 0.5 + 0.5, vRoomL.y)).rg;` : /* glsl */ `vec3 lamp = vec3(clamp(vRoomL.xy, 0.0, 1.0), 0.0); // begrenzt: an geglätteten Kanten schiessen die Werte sonst übers Ziel (helle Punkte)
          lamp.b = min(lamp.g, lamp.g * lamp.g / max(lamp.r, 0.02)); // warmes Licht: Blau folgt aus Rot und Grün
          vec2 occ = clamp(vRoomL.zw, 0.0, 1.0);`}
          lamp *= lamp * ${LIGHTMAP.lampMax.toFixed(2)} * uRoomK;
          lamp = mix(lamp, vec3(dot(lamp, vec3(0.2126, 0.7152, 0.0722))), 0.22); // sonst wird abends alles gleich bernsteinfarben
          occ *= occ;
          reflectedLight.indirectDiffuse *= occ.x;
          reflectedLight.indirectSpecular *= occ.x;
          reflectedLight.directDiffuse *= 0.35 + 0.65 * occ.x;
          vec3 ld = normalize(vRoomDir + vec3(1e-4));
          // Feine Normalen kippen das gebackene Licht zur Hauptlampe hin oder von ihr weg
          float tilt = clamp(1.0 + 1.5 * (dot(normal, ld) - dot(nonPerturbedNormal, ld)), 0.3, 1.8);
          totalEmissiveRadiance += diffuseColor.rgb * (1.0 - 0.8 * metalnessFactor) * (lamp * tilt + uRoomDay * (occ.y * ${LIGHTMAP.dayMax.toFixed(2)}));
          // Glanz der Hauptlampe auf Messing, Lack und Parkett
          float gl = max(1.0 - roughnessFactor, 0.02);
          float hl = pow(max(dot(normal, normalize(ld + normalize(vViewPosition))), 0.0), 4.0 + 220.0 * gl * gl * gl);
          totalEmissiveRadiance += lamp * hl * gl * gl * mix(vec3(0.5), diffuseColor.rgb * 5.0, metalnessFactor);
          reflectedLight.indirectSpecular *= 1.0 + metalnessFactor * dot(lamp, vec3(0.33)) * 2.0; // Metall lebt von der Spiegelung: im Lampenlicht heller
          ${glow ? `totalEmissiveRadiance += vColor.rgb * uRoomK * ${glow.toFixed(2)};` : ''}
        }`);
  };
  mat.customProgramCacheKey = () => `${key}|room-${from}-${glow}`;
  mat.needsUpdate = true;
  return mat;
}
