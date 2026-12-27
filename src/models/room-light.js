// Licht im Raum ohne echte Lichtquellen: Stehlampe, Tischlampen, Softbox … sind nur Punkte in einem kleinen
// Shader-Zusatz für Wand, Boden und Möbel. Ein echtes Licht würde jedes Material der Szene mitrechnen,
// auch jede Fellschale der Katze; am Handy wäre das zu teuer.
// Alle Lampen hängen an der Tischlampe: geht sie aus, wird der ganze Raum dunkel (die Quest braucht das).
import * as THREE from 'three';

// at = Ort, power = Helligkeit, reach = Reichweite (m), cone = Anteil, der wie bei einem Lampenschirm nur nach oben und unten fällt
export const ROOM_LAMPS = [
  { at: [-2.98, 0.86, -0.5], color: '#ffb063', power: 0.95, reach: 3.4, cone: 0.75 }, // Stehlampe neben dem Sofa
  { at: [-2.98, 0.2, 2.2], color: '#ffa552', power: 0.55, reach: 2.7, cone: 0.7 }, // Lampe auf dem Beistelltisch
  { at: [0.3, 0.2, 2.28], color: '#ffb468', power: 0.3, reach: 1.7, cone: 0 }, // Lichtleiste unter dem Kameraregal
  { at: [0.9, 1.2, 2.2], color: '#ff9f4d', power: 0.42, reach: 3.0, cone: 0 }, // Lichterkette
  { at: [1.98, 0.66, 2.36], color: '#ffac5e', power: 0.34, reach: 2.2, cone: 0.7 }, // Lämpchen auf dem grünen Schrank
  { at: [2.72, 0.95, 0.55], color: '#ffc58a', power: 0.62, reach: 2.6, cone: 0.35 }, // Zeichenlampe
  { at: [2.55, 0.7, -0.1], color: '#ffd9ae', power: 0.42, reach: 3.0, cone: 0 }, // Softbox
];
const N = ROOM_LAMPS.length;

export const ROOM_U = {
  uRoomK: { value: 0 }, // 0 = alles aus … 1 = Abendlicht
  uRoomAt: { value: ROOM_LAMPS.map((l) => new THREE.Vector4(...l.at, l.reach)) },
  uRoomCol: { value: ROOM_LAMPS.map((l) => new THREE.Vector4(...new THREE.Color(l.color).multiplyScalar(l.power).toArray(), l.cone)) },
};

/** Material nimmt das Raumlicht an. glow: Eckpunktfarben leuchten zusätzlich selbst (Lampenschirme, Birnchen). */
export function roomLit(mat, { glow = 0 } = {}) {
  if (mat.userData.roomLit) return mat;
  mat.userData.roomLit = true;
  const before = mat.onBeforeCompile; // vorhandene Zusätze (z. B. aus finish.js) bleiben erhalten
  const key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    Object.assign(sh.uniforms, ROOM_U);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying vec3 vRoomP; varying vec3 vRoomN;\nvoid main() {')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vRoomP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vRoomN = mat3(modelMatrix) * objectNormal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `varying vec3 vRoomP; varying vec3 vRoomN;
        uniform float uRoomK; uniform vec4 uRoomAt[${N}]; uniform vec4 uRoomCol[${N}];
        void main() {`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        if (uRoomK > 0.003) {
          vec3 rn = normalize(vRoomN) * (gl_FrontFacing ? 1.0 : -1.0);
          // Grundhelle: was Wände und Decke zurückwerfen, damit keine Ecke schwarz bleibt
          vec3 room = vec3(0.075, 0.05, 0.032) * (0.8 + 0.2 * rn.y);
          for (int i = 0; i < ${N}; i++) {
            vec3 l = uRoomAt[i].xyz - vRoomP;
            float d = length(l);
            float w = clamp(1.0 - d / uRoomAt[i].w, 0.0, 1.0);
            float a = w * w / (0.35 + d * d);
            l /= max(d, 1e-3);
            a *= max(dot(rn, l) * 0.75 + 0.25, 0.0); // etwas herumgezogen: grosse, weiche Lichtquellen
            a *= mix(1.0, 0.16 + smoothstep(0.35, 0.8, abs(l.y)), uRoomCol[i].w); // Lampenschirm: Kegel an der Wand
            room += uRoomCol[i].rgb * a;
          }
          totalEmissiveRadiance += diffuseColor.rgb * room * uRoomK;
          ${glow ? `totalEmissiveRadiance += vColor.rgb * uRoomK * ${glow.toFixed(2)};` : ''}
        }`);
  };
  mat.customProgramCacheKey = () => `${key}|room${glow}`;
  mat.needsUpdate = true;
  return mat;
}
