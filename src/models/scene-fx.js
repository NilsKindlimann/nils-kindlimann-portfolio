// Kleine Effekte für die Blender-Szene: Dampf über der Tasse, Fell für die Katze,
// Ausblick mit Tiefe hinter dem Fenster.
import { THROUGH } from './surface-detail.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return noise(p) * 0.6 + noise(p * 2.1 + 7.3) * 0.3 + noise(p * 4.3 + 1.7) * 0.1; }
`;

// ---------- Dampf über der Tasse ----------
// Fläche zur Kamera gedreht, darin drei dünne Fäden, die sich eindrehen und oben verwehen.
const STEAM = 0.22; // Deckkraft bei voller Tasse
export function makeSteam(width = 0.1, height = 0.22) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: STEAM }, uWind: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uWind;
      void main() {
        vUv = uv;
        // Fläche dreht sich immer zur Kamera (um die Hochachse); Wind verschiebt sie nach oben hin immer stärker
        vec4 mv = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0);
        float sx = length(modelViewMatrix[0].xyz);
        mv.x += (position.x + uWind * uv.y * uv.y) * sx;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime, uOpacity;
      ${NOISE}
      void main() {
        // drei dünne Fäden, die unten zusammen aus der Tasse steigen, sich eindrehen und oben zerfasern
        float y = clamp(vUv.y, 0.0, 1.0); // MSAA kann am Rand über 1 liefern, pow() würde sonst NaN (dunkle Linie)
        float t = uTime * 0.22;
        float x = (vUv.x - 0.5) * 2.0;
        x += (fbm(vec2(x * 1.4 + 9.0, y * 3.2 - t * 1.6)) - 0.5) * 0.9 * y;
        float a = 0.0;
        for (int i = 0; i < 3; i++) {
          float k = float(i);
          float c = (noise(vec2(y * 3.4 - t * (1.5 + k * 0.25), k * 17.3)) - 0.5) * (0.24 + 1.15 * y) + (k - 1.0) * 0.12;
          float w = 0.05 + 0.17 * y;
          float d = (x - c) / w;
          a += exp(-d * d) * smoothstep(0.3, 0.75, noise(vec2(k * 5.1 + 2.0, y * 3.0 - t * 2.2)));
        }
        float fade = smoothstep(0.0, 0.16, y) * pow(1.0 - y, 1.4) * smoothstep(1.0, 0.7, abs(vUv.x - 0.5) * 2.0);
        a = (1.0 - exp(-a * 1.1)) * fade * uOpacity;
        gl_FragColor = vec4(vec3(1.0, 0.98, 0.95), a);
      }`,
  });
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  m.position.y = height / 2;
  m.raycast = () => {};
  m.userData.fx = true;
  g.add(m);
  g.userData.tick = (t) => { mat.uniforms.uTime.value = t; };
  /** Wind in Metern (Spitze) und Stärke 0…1 (desk-life.js) */
  g.userData.wind = (x, k) => { mat.uniforms.uWind.value = x; mat.uniforms.uOpacity.value = STEAM * k; };
  return g;
}

// ---------- Fell: langes, dichtes Fell wie bei einer Sibirischen Waldkatze ----------
// Schalen über dem Körper (shell fur), die dem Skelett folgen. Jede Schale ist dasselbe Mesh, entlang der
// Normalen nach aussen geschoben; ein Rauschmuster lässt nur einzelne Haare stehen.
// Länge und Farbe hängen vom Ort am Körper ab (Ruhepose: +z Kopf, −z Schwanz, +y oben).
// Nach dem Rassestandard: volle Halskrause rund um den Hals, «Hosen» an den Hinterbeinen, buschiger Schwanz,
// langes Bauchfell, Büschel zwischen den Zehen; über den Schulterblättern kürzer. Dreifaches Fell = dichte
// kurze Unterwolle plus weniger, lange Deckhaare (zwei Haar-Raster im Fragment-Shader).

// Bewegte Werte, von allen Fell-Schalen und den Schnurrhaaren geteilt (makeCatDynamics schreibt sie pro Bild).
// Als feste Objekte ausserhalb von onBeforeCompile: so bleiben sie auch nach Neu-Kompilieren und Klonen verbunden.
export const CAT_U = {
  uCatDim: { value: 1 }, // 0 = schwarzer Umriss … 1 = normal
  uCatLift: { value: new THREE.Vector3() }, // Aufhellung an der Balkontür (hope-home.js): dorthin reicht kein Licht des Tischs
  uFurLag: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, // Kopf, Rumpf, Schwanz
  uFurTrim: { value: 1 }, // Länge des ganzen Fells: aus der Nähe und im Gehen kürzer, sonst zerfallen lange Haare in Punkte (hope-home.js)
  uFurSheer: { value: 0 }, // 1 = klein im Bild: Decke und durchscheinender Rand statt aller Schalen (furDetail)
  uFurCoat: { value: 0 }, // Schicht der Decke
  uFurRim: { value: 1 }, // bis zu dieser Neigung zum Blick (0 = Umriss, 1 = zugewandt) reichen die Schalen über der Decke
  uFurSkip: { value: 1 }, // jede wievielte Schale gezeichnet wird (furDetail)
  uCatLie: { value: 0 }, // 1 = sie liegt mit angewinkelten Vorderbeinen (hope-home.js)
  uFurTime: { value: 0 },
  uFurPet: { value: -1 },   // Streichel-Welle: 0 (Kopf) … 1 (Schwanz), −1 = aus
  uWhiskLag: { value: new THREE.Vector3() },
  uWhiskLag2: { value: new THREE.Vector3() },
  uWhiskSweep: { value: 0 }, // + = nach vorn gestellt, − = angelegt
  uWhiskTime: { value: 0 },
  // Leben (cat-life.js): Lider 0 offen … 1 zu, Blick (Anteil der Augenhöhe), Pupille (1 = normal), Atem (Ausdehnung)
  uBlink: { value: 0 },
  uGaze: { value: new THREE.Vector2() },
  uPupil: { value: 1 },
  uBreath: { value: 0 },
};
// Zufall aus einer kleinen Textur statt aus sin(): im nahen Fell rechnet jeder Bildpunkt in vielen Schalen
const RND = (() => {
  const data = new Uint8Array(256 * 256 * 4);
  let a = 7;
  for (let i = 0; i < data.length; i++) { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; data[i] = a >>> 24; }
  const t = new THREE.DataTexture(data, 256, 256);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
})();
const FUR_COMMON = /* glsl */ `
  uniform vec3 uEyeC, uEyeA, uEyeB;
  uniform vec2 uEyeSize, uGaze;
  uniform float uBlink, uPupil, uBreath;
  #define EYE_CENTER vec2(0.066, 0.318)
  #define EYE_RADIUS vec2(0.021, 0.021)
  float furHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float furNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(furHash(i), furHash(i + vec2(1, 0)), f.x), mix(furHash(i + vec2(0, 1)), furHash(i + vec2(1, 1)), f.x), f.y);
  }
  // Felllänge 0..1.5 je nach Körperstelle
  // Abstand zu einer Strecke (für gezeichnete Linien im Gesicht)
  float furSeg(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a; vec2 ba = b - a;
    return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
  }
  float furLength(vec3 p) {
    float l = 1.0;
    l = mix(l, 0.82, smoothstep(0.2, 0.34, p.y) * smoothstep(0.05, 0.2, p.z) * (1.0 - smoothstep(0.4, 0.52, p.z)));          // Schulterblätter kürzer
    l = mix(l, 1.3, (1.0 - smoothstep(-0.08, 0.06, p.y)) * smoothstep(-0.5, -0.3, p.z) * (1.0 - smoothstep(0.2, 0.34, p.z))); // Bauch
    l = mix(l, 1.4, smoothstep(0.44, 0.54, p.z) * (1.0 - smoothstep(0.64, 0.74, p.z)));                                    // Kragen rund um den Hals
    l = mix(l, 1.75, smoothstep(0.2, 0.42, p.z) * (1.0 - smoothstep(0.62, 0.74, p.z)) * (1.0 - smoothstep(0.1, 0.34, p.y))); // Halskrause, Brust
    // Kopf: rundum flauschig, Wangen als Mähne, nur um Augen, Nase und Maul kurz
    float ax = abs(p.x);
    float hd = smoothstep(0.64, 0.74, p.z);
    l = mix(l, 0.5, hd);
    l = mix(l, 1.1, hd * smoothstep(0.07, 0.11, ax) * (1.0 - smoothstep(0.3, 0.36, p.y)));             // Wangen
    l = mix(l, 0.32, hd * smoothstep(0.34, 0.38, p.y) * smoothstep(0.86, 0.92, p.z));                // Stirn
    l = mix(l, 0.3, smoothstep(0.41, 0.45, p.y) * step(0.5, p.z));                                   // Ohren
    // Gesichtsmaske kurz, sonst verwischt die Zeichnung bei schrägem Blick
    l = mix(l, 0.15, smoothstep(0.86, 0.9, p.z) * (1.0 - smoothstep(0.1, 0.125, ax)) * smoothstep(0.27, 0.29, p.y) * (1.0 - smoothstep(0.4, 0.43, p.y)));
    float eyeD = length(vec2(ax, p.y) - EYE_CENTER);
    l = mix(l, 0.06, (1.0 - smoothstep(0.036, 0.07, eyeD)) * smoothstep(0.86, 0.9, p.z));             // um die Augen
    l = mix(l, 0.14, smoothstep(0.9, 0.95, p.z) * (1.0 - smoothstep(0.035, 0.07, ax)) * (1.0 - smoothstep(0.3, 0.35, p.y))); // Nase, Maul
    l = mix(l, 0.65, 1.0 - smoothstep(-0.3, -0.12, p.y));            // Beine
    // «Hosen»: langes Fell hinten an den Oberschenkeln
    l = mix(l, 1.5, (1.0 - smoothstep(-0.34, -0.2, p.z)) * smoothstep(-0.36, -0.26, p.y) * (1.0 - smoothstep(0.0, 0.14, p.y)));
    l = mix(l, 0.3, 1.0 - smoothstep(-0.46, -0.36, p.y));            // Pfoten, mit Büscheln zwischen den Zehen
    l = mix(l, 1.75, 1.0 - smoothstep(-0.72, -0.56, p.z));           // Schwanz
    // Halsband (hope-collar.js): an der Kehle liegt es frei, der Anhänger drückt das Fell darunter flach.
    // Seitlich und im Nacken fallen die Haare büschelweise darüber
    vec3 cq = p - vec3(0.0, 0.289, 0.637);
    float along = dot(cq, vec3(0.0, 0.48, 0.877));
    float low = dot(cq, vec3(0.0, -0.877, 0.48));
    low /= max(length(vec2(cq.x, low)), 0.001);
    float throat = smoothstep(0.35, 0.9, low);
    float band = along / mix(0.052, 0.042, throat);
    l *= 1.0 - mix(0.78 + 0.2 * furNoise(p.xy * 26.0), 0.92, throat) * exp(-band * band) * step(0.5, p.z);
    l *= 1.0 - 0.6 * smoothstep(0.86, 0.98, low) * smoothstep(-0.17, -0.09, along) * (1.0 - smoothstep(-0.02, 0.02, along));
    // Gesicht bleibt so kurz wie vor der Verlängerung des ganzen Fells, damit Augen und Zeichnung frei bleiben
    l *= 1.0 - 0.24 * smoothstep(0.84, 0.9, p.z) * (1.0 - smoothstep(0.11, 0.14, ax)) * smoothstep(0.2, 0.24, p.y);
    return l;
  }
  // Fellfarbe nach Nils' eigener Katze (blue tabby point): Körper cremefarben mit grau-beigem Rücken,
  // graue Gesichtsmaske mit feinen Tigerstreifen, weisse Schnauze, weisse Halskrause, dunkelgrauer Schwanz.
  vec3 furColor(vec3 p, vec3 n) {
    float soft = furNoise(p.zy * 3.0 + 4.0) * 0.6 + furNoise(p.zy * 8.0 + p.x * 5.0) * 0.4;
    vec3 cream = vec3(0.56, 0.47, 0.37);
    vec3 taupe = vec3(0.33, 0.29, 0.26);
    vec3 grey = vec3(0.26, 0.26, 0.30);
    vec3 slate = vec3(0.13, 0.13, 0.15);
    vec3 white = vec3(0.82, 0.80, 0.77);
    // Körper: unten hell, zum Rücken und zu den Schultern hin grau-beige überhaucht
    float back = smoothstep(-0.1, 0.25, p.y + (soft - 0.5) * 0.25);
    vec3 c = mix(cream, taupe, back);
    c = mix(c, grey, smoothstep(0.2, 0.36, p.y) * smoothstep(0.1, 0.45, p.z) * 0.5); // Schultern grauer
    // Halskrause und Brust weiss
    float neck = smoothstep(0.5, 0.6, p.z) * (1.0 - smoothstep(0.72, 0.8, p.z)) * (1.0 - smoothstep(0.1, 0.3, p.y + (soft - 0.5) * 0.2));
    float chest = smoothstep(0.26, 0.4, p.z) * smoothstep(0.15, 0.55, n.z) * (1.0 - smoothstep(0.05, 0.25, p.y));
    float ruff = max(neck, chest) * smoothstep(-0.3, -0.18, p.y); // nicht die Vorderbeine hinunter
    c = mix(c, white, ruff);
    c = mix(c, white, smoothstep(0.4, 0.85, -n.y) * (1.0 - smoothstep(-0.12, 0.0, p.y)) * 0.8); // Bauch
    // Beine leicht grau, Pfoten hell
    c = mix(c, mix(grey, cream, 0.45), (1.0 - smoothstep(-0.3, -0.14, p.y)) * smoothstep(-0.66, -0.54, p.z) * 0.6);
    c = mix(c, white, (1.0 - smoothstep(-0.47, -0.4, p.y)) * 0.7);
    // Schwanz dunkelgrau, zur Spitze dunkler
    float tail = 1.0 - smoothstep(-0.68, -0.52, p.z);
    c = mix(c, mix(grey, slate, smoothstep(-0.6, -0.95, p.z) + soft * 0.3), tail);
    // Kopf nach der Nahaufnahme: fein gesprenkelte («getickte») graue Maske, dunkle Lidränder mit heller
    // «Brille» darum, heller Fleck über jedem Auge und darüber dunkle Brauenlinien (M-Zeichnung), Tränenstrich
    // zur Nase, zwei Wangenstreifen, warm beiger Nasenrücken mit dunklen Kanten.
    float ax = abs(p.x);
    float head = smoothstep(0.64, 0.74, p.z);
    vec2 f = vec2(ax, p.y);
    float fine = furNoise(p.xy * 140.0 + p.z * 60.0);                // feine Haarstruktur
    float wob = (furNoise(p.xy * 22.0) - 0.5);
    // Haarstrich: läuft von der Nase strahlenförmig nach aussen → langgezogenes Rauschen in Polarkoordinaten
    vec2 fr = f - vec2(0.0, 0.275);
    float ang = atan(fr.x, fr.y);
    float rad = length(fr);
    float streak = furNoise(vec2(ang * 75.0, rad * 30.0)) * 0.6 + furNoise(vec2(ang * 170.0, rad * 55.0 + 3.0)) * 0.4;
    vec3 maskLight = vec3(0.40, 0.39, 0.41);
    vec3 maskMid = vec3(0.19, 0.19, 0.22);
    vec3 maskDark = vec3(0.045, 0.042, 0.05);
    vec3 pale = vec3(0.68, 0.66, 0.65);
    vec3 m = mix(maskMid, maskLight, smoothstep(0.35, 0.75, streak));
    m = mix(m, maskDark, (1.0 - smoothstep(0.3, 0.62, streak)) * 0.45 * fine);              // dunkle Haarspitzen
    vec2 e = f - EYE_CENTER;
    float eyeD = length(e * vec2(0.8, 1.0));
    // Stirn: Brauenlinien steigen über dem Auge auf und neigen sich nach aussen; in der Mitte feine Längsstreifen
    float up = p.y - 0.35;
    float u = ax - up * 0.55 + wob * 0.012;
    float brow = smoothstep(0.35, 0.85, sin(u * 165.0 + 0.9) * 0.5 + 0.5);
    float browZone = smoothstep(0.352, 0.366, p.y) * (1.0 - smoothstep(0.415, 0.445, p.y)) * smoothstep(0.012, 0.024, ax);
    m = mix(m, maskDark, brow * browZone * (0.75 + 0.25 * streak));
    float midLine = (1.0 - smoothstep(0.004, 0.01, abs(ax - 0.01))) * smoothstep(0.35, 0.37, p.y);
    m = mix(m, maskDark, midLine * 0.6);
    // kurze dunkle Brauenstriche direkt über dem hellen Fleck
    m = mix(m, maskDark, (1.0 - smoothstep(0.004, 0.009, furSeg(f, vec2(0.046, 0.366), vec2(0.07, 0.372)))) * 0.9);
    m = mix(m, maskDark, (1.0 - smoothstep(0.004, 0.009, furSeg(f, vec2(0.074, 0.366), vec2(0.098, 0.36)))) * 0.8);
    // helle «Brille»: Ring um das Auge, über dem Auge am breitesten
    float ring = smoothstep(0.022, 0.03, eyeD) * (1.0 - smoothstep(0.036, 0.05, eyeD));
    float above = (1.0 - smoothstep(0.012, 0.03, length((f - vec2(0.06, 0.352)) * vec2(0.6, 1.0))));
    float below = (1.0 - smoothstep(0.01, 0.024, length((f - vec2(0.07, 0.288)) * vec2(0.55, 1.0))));
    m = mix(m, pale * (0.9 + 0.15 * streak), clamp(ring * 0.55 + above * 0.85 + below * 0.6, 0.0, 1.0));
    // dunkler Lidrand
    m = mix(m, vec3(0.07, 0.05, 0.05), 1.0 - smoothstep(0.02, 0.027, eyeD));
    // Tränenstrich vom inneren Augenwinkel zur Nasenflanke
    m = mix(m, maskDark, (1.0 - smoothstep(0.004, 0.01, furSeg(f, vec2(0.04, 0.308), vec2(0.022, 0.278)))) * 0.9);
    // Wangenstreifen vom äusseren Augenwinkel nach hinten, ein zweiter darunter
    m = mix(m, maskDark, (1.0 - smoothstep(0.006, 0.013, furSeg(f, vec2(0.096, 0.324), vec2(0.15, 0.345)))) * 0.9);
    m = mix(m, maskDark, (1.0 - smoothstep(0.006, 0.013, furSeg(f, vec2(0.1, 0.298), vec2(0.15, 0.305)))) * 0.75);
    // Nasenrücken: warm beige, kurz und getickt, Kanten dunkler
    float bridge = (1.0 - smoothstep(0.02, 0.034, ax)) * smoothstep(0.28, 0.295, p.y) * (1.0 - smoothstep(0.335, 0.36, p.y));
    m = mix(m, mix(vec3(0.34, 0.29, 0.25), vec3(0.50, 0.44, 0.38), fine), bridge);
    m = mix(m, maskDark, smoothstep(0.02, 0.028, ax) * (1.0 - smoothstep(0.028, 0.038, ax)) * smoothstep(0.285, 0.3, p.y) * (1.0 - smoothstep(0.31, 0.335, p.y)) * 0.45);
    c = mix(c, m, head);
    // Ohren: aussen grau, innen (nach vorn gerichtet) hell mit Büscheln
    float ear = smoothstep(0.39, 0.43, p.y) * step(0.5, p.z);
    c = mix(c, mix(mix(grey, maskDark, 0.35), vec3(0.74, 0.68, 0.66), smoothstep(0.2, 0.6, n.z) * (0.6 + fine * 0.4)), ear);
    // Weiss: Schnauze, Kinn, Wangen und Kehle; die Grenze läuft von der Nase schräg nach aussen unten
    float line = 0.295 - ax * 0.22 + wob * 0.03;
    float lower = head * (1.0 - smoothstep(line - 0.012, line + 0.012, p.y));
    float muzzle = smoothstep(0.9, 0.94, p.z) * (1.0 - smoothstep(0.04, 0.06, ax)) * (1.0 - smoothstep(0.285, 0.3, p.y));
    c = mix(c, white * (0.93 + fine * 0.1), max(lower, muzzle));
    // Schnurrhaarkissen: Reihen kleiner dunkler Punkte, graue Fahne unter dem Auge läuft ins Weiss
    float dots = smoothstep(0.55, 0.9, sin(ax * 520.0) * sin(p.y * 560.0 + ax * 90.0));
    c = mix(c, vec3(0.3, 0.29, 0.3), dots * muzzle * smoothstep(0.022, 0.03, ax) * smoothstep(0.235, 0.245, p.y) * (1.0 - smoothstep(0.272, 0.282, p.y)) * 0.55);
    c = mix(c, vec3(0.36, 0.35, 0.37), head * (1.0 - smoothstep(0.0, 0.03, line - p.y)) * smoothstep(0.045, 0.07, ax) * (1.0 - smoothstep(0.1, 0.13, ax)) * smoothstep(0.4, 0.8, furNoise(vec2(ax * 260.0, p.y * 40.0))) * 0.5);
    // heller Übergang: graue Spitzen laufen in die weisse Mähne aus
    c = mix(c, white, head * smoothstep(0.1, 0.14, ax) * (1.0 - smoothstep(0.3, 0.37, p.y)) * (0.35 + fine * 0.4));
    return c * (0.94 + soft * 0.12);
  }
  // Augen: mandelförmige Öffnung mit dunklem Lidrand, grosse hellblaue Iris mit feinen Strahlen und dunklem
  // Rand, ovale Pupille, Schatten unter dem Oberlid und ein Glanzpunkt. Ort und Grösse aus der Ruhepose.
  vec3 eyeColor(vec3 p, vec3 base) {
    float s = sign(p.x);
    // Koordinaten in der Ebene des Auges (aus dem Mesh gemessen): q.x entlang der Lidspalte nach aussen, q.y nach oben
    vec3 pm = vec3(abs(p.x), p.y, p.z) - uEyeC;
    vec2 q = vec2(dot(pm, uEyeA), dot(pm, uEyeB));
    float R = uEyeSize.y;                                       // halbe Höhe der Lidöffnung
    // Lidöffnung: breite Mandelform, oben flacher, Winkel spitz
    vec2 n = q / uEyeSize;
    float lower = -0.96 + 0.85 * n.x * n.x;
    float upper = mix(0.92 - 0.8 * n.x * n.x, lower - 0.14, uBlink); // Oberlid senkt sich
    float open = smoothstep(0.0, 0.12, upper - n.y) * smoothstep(0.0, 0.12, n.y - lower);
    vec3 lid = vec3(0.06, 0.04, 0.04);                        // dunkler Lidrand («Kajal»)
    // geschlossenes Lid: graues Fell, am unteren Rand bleibt die dunkle Linie
    float fold = smoothstep(0.1, 0.34, n.y - lower) * (1.0 - smoothstep(0.62, 1.0, n.y + 0.8 * n.x * n.x));
    lid = mix(lid, vec3(0.2, 0.195, 0.215) * (0.8 + 0.4 * furNoise(q * 900.0)), fold * smoothstep(0.35, 0.9, uBlink));
    q -= vec2(uGaze.x * s, uGaze.y) * R;                      // Blick
    // runde Iris, oben und unten leicht von den Lidern angeschnitten
    float d = length(q) / (R * 1.12);
    float ang = atan(q.y, q.x);
    float rays = furNoise(vec2(ang * 9.0, d * 3.0)) * 0.5 + furNoise(vec2(ang * 23.0, 1.7)) * 0.5;
    vec3 iris = mix(vec3(0.46, 0.60, 0.78), vec3(0.24, 0.38, 0.62), smoothstep(0.3, 0.95, d));
    iris *= 0.8 + 0.34 * rays;
    iris = mix(iris, vec3(0.10, 0.08, 0.10), smoothstep(0.84, 1.0, d));       // dunkler Irisrand
    vec3 col = mix(iris, vec3(0.2, 0.2, 0.24), smoothstep(1.0, 1.1, d));      // Augenwinkel dunkel, kaum Augenweiss
    // Pupille
    float pu = length(q) / (R * 0.46 * uPupil); // rund und gross, wie auf den Fotos
    col = mix(vec3(0.05, 0.028, 0.02), col, smoothstep(0.85, 1.1, pu));
    // Schatten unter dem Oberlid
    col *= mix(0.4, 1.0, smoothstep(0.0, 0.5, upper - n.y));
    // Glanzpunkte, auf beiden Augen auf derselben Seite (Fensterlicht)
    col = mix(col, vec3(1.0), (1.0 - smoothstep(0.0022, 0.0038, length(q / R - vec2(-0.34 * s, 0.34)) * 0.019)) * 0.95);
    col = mix(col, vec3(1.0), (1.0 - smoothstep(0.001, 0.002, length(q / R - vec2(0.26 * s, -0.3)) * 0.019)) * 0.5);
    return mix(lid, col, open);
  }
`;
// Fertig beleuchtete Farbe abdunkeln (nicht die Materialfarbe: an der Helligkeit erkennt der Fell-Shader Haut und Augen)
function dimmable(sh) {
  sh.uniforms.uCatDim = CAT_U.uCatDim;
  sh.uniforms.uCatLift = CAT_U.uCatLift;
  sh.fragmentShader = `uniform float uCatDim; uniform vec3 uCatLift;\n${sh.fragmentShader}`
    .replace('#include <opaque_fragment>', /* glsl */ `outgoingLight *= uCatDim;
      outgoingLight += diffuseColor.rgb * uCatLift * (0.55 + 0.45 * normal.y);
      #include <opaque_fragment>`);
}
// Material so ändern, dass es die Fellfarbe trägt; layer > 0 macht daraus eine Fellschale.
function furPatch(mat, { layer, step = 0, len, density, key, eye }) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uEyeC = { value: eye.c };
    sh.uniforms.uEyeA = { value: eye.a };
    sh.uniforms.uEyeB = { value: eye.b };
    sh.uniforms.uEyeSize = { value: eye.size };
    sh.uniforms.uLayer = { value: layer };
    sh.uniforms.uStep = { value: step };
    sh.uniforms.uLen = { value: len };
    sh.uniforms.uDensity = { value: density };
    for (const k of ['uBlink', 'uGaze', 'uPupil', 'uBreath']) sh.uniforms[k] = CAT_U[k];
    sh.uniforms.uFurLag = CAT_U.uFurLag;
    sh.uniforms.uFurTime = CAT_U.uFurTime;
    sh.uniforms.uFurTrim = CAT_U.uFurTrim;
    sh.uniforms.uCatLie = CAT_U.uCatLie;
    sh.uniforms.uFurSheer = CAT_U.uFurSheer;
    sh.uniforms.uFurCoat = CAT_U.uFurCoat;
    sh.uniforms.uFurRim = CAT_U.uFurRim;
    sh.uniforms.uFurSkip = CAT_U.uFurSkip;
    sh.uniforms.uRnd = { value: RND };
    sh.uniforms.uFurPet = CAT_U.uFurPet;
    dimmable(sh);
    Object.assign(sh.uniforms, THROUGH);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', /* glsl */ `uniform float uLayer, uStep, uLen, uFurTime, uFurPet, uFurTrim, uFurSkip, uCatLie, uFurSheer, uFurCoat;
        uniform vec3 uFurLag[3];
        varying vec3 vBind; varying vec3 vBindN; varying vec3 vFurCol; varying float vFurL; varying vec4 vFurA, vFurB;
        ${FUR_COMMON}
        void main() {`)
      .replace('#include <begin_vertex>', /* glsl */ `
        vBind = position; vBindN = normalize(normal); vFurL = furLength(position) * uFurTrim * (1.0 + 0.14 * uFurSheer); // der ausgedünnte Rand soll sie nicht schmaler machen
        // Im Liegen steckt der Ellbogen in der Flanke: er nimmt deren Farbe an, sonst steht dort ein heller Fleck
        float furElbow = uCatLie * smoothstep(-0.26, -0.12, position.y) * smoothstep(0.22, 0.32, position.z) * (1.0 - smoothstep(0.5, 0.58, position.z));
        vFurCol = furColor(position + vec3(0.0, 0.24 * furElbow * (1.0 - smoothstep(0.0, 0.2, position.y)), 0.0), vBindN); // Körperfarbe je Eckpunkt (billig); nur der Kopf wird je Bildpunkt gerechnet
        // Büschel: lange Stellen sind ungleich lang, damit der Umriss zottig wird statt glatt
        float furTuft = mix(1.0, 0.8 + 0.4 * furNoise(position.zy * 16.0 + position.x * 11.0), smoothstep(0.5, 1.0, vFurL));
        float furReach = uLen * uLayer * vFurL * furTuft;
        // Die Decke liegt am Schwanz tiefer: dort machen die langen Haare den Umriss, nicht sie
        if (uFurSheer > 0.0 && abs(uLayer - uFurCoat) < 0.001) furReach *= mix(0.72, 1.0, smoothstep(-0.95, -0.55, position.z));
        // Atem: Brustkorb und Flanken weiten sich
        float furChest = smoothstep(-0.5, -0.15, position.z) * (1.0 - smoothstep(0.35, 0.6, position.z)) * smoothstep(-0.22, -0.02, position.y);
        vec3 transformed = position + vBindN * (furReach + uBreath * furChest);
        // Streicheln: eine Welle läuft vom Kopf zum Schwanz, drückt das Fell flach und nach hinten
        if (uFurPet >= 0.0) {
          float zc = mix(0.72, -0.9, uFurPet);
          float dz = (position.z - zc) / 0.2;
          float press = exp(-dz * dz) * smoothstep(0.0, 0.18, position.y) * smoothstep(0.3, 0.9, vFurL) * sin(uFurPet * 3.1416);
          transformed += (vBindN * -0.55 + vec3(0.0, 0.0, -0.6)) * furReach * press;
        }`)
      // lange Haare hängen nach unten: äussere Schichten sinken stärker ab (nach dem Skelett, in Weltrichtung)
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        {
          float ws = length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          float furHead = smoothstep(0.64, 0.74, position.z);
          float droop = uLen * ws * vFurL * uLayer * uLayer * 0.36 * smoothstep(0.45, 1.0, vFurL)
            * (1.0 - 0.85 * furHead); // am Kopf kaum hängen lassen, sonst verdeckt das Fell die Augen
          // Trägheit: Haarspitzen bleiben hinter der Bewegung zurück und federn nach (Kopf, Rumpf, Schwanz getrennt)
          float furTail = 1.0 - smoothstep(-0.7, -0.4, position.z);
          vec3 lag = uFurLag[1] * (1.0 - furHead) * (1.0 - furTail) + uFurLag[0] * furHead + uFurLag[2] * furTail;
          // leises Wogen, damit das Fell auch im Sitzen lebt
          vec3 air = vec3(sin(uFurTime * 1.1 + position.z * 5.0 + position.y * 3.0), 0.0, sin(uFurTime * 0.8 + position.x * 6.0 + 1.7)) * 0.045;
          float flex = uLen * ws * vFurL * uLayer * uLayer * smoothstep(0.25, 0.9, vFurL); // kurzes Fell bleibt steif
          vec3 furMove = vec3(0.0, -1.0, 0.0) * droop + (lag + air) * flex;
          vec3 furBend = (viewMatrix * vec4(furMove, 0.0)).xyz;
          vec3 furUp = normalize(transformedNormal) * uLen * ws * vFurL * furTuft;
          { // Strich: die Haare liegen am Körper, nach hinten und unten gekämmt (klein im Bild lockerer: der Umriss bleibt flauschig)
            vec3 comb = normalize((modelViewMatrix * skinMatrix * vec4(0.0, -0.5, -0.86, 0.0)).xyz);
            comb -= normalize(transformedNormal) * dot(comb, normalize(transformedNormal));
            furBend += comb * uLen * ws * vFurL * uLayer * uLayer * mix(0.42, 0.25, furHead) * (1.0 - 0.6 * uFurSheer);
          }
          mvPosition.xyz += furBend;
          gl_Position = projectionMatrix * mvPosition;
          // Wo dasselbe Haar eine Schale tiefer liegt: daraus schliesst der Bildpunkt die Lücke dazwischen
          vFurA = gl_Position;
          vFurB = projectionMatrix * vec4(mvPosition.xyz - (furUp + furBend * 2.0 / max(uLayer, 0.01)) * uStep * uFurSkip, 1.0);
        }`);
    sh.fragmentShader = sh.fragmentShader
      // Ohren sind dünn: Licht von hinten scheint rötlich durch
      .replace('outgoingLight *= uCatDim;', /* glsl */ `{
          float ear = smoothstep(0.4, 0.46, vBind.y) * smoothstep(0.62, 0.7, vBind.z);
          if (ear > 0.0) {
            vec3 l = (viewMatrix * vec4(uLampAtW, 1.0)).xyz + vViewPosition; float d2 = dot(l, l) + 0.02;
            vec3 s = (viewMatrix * vec4(uSunTo, 0.0)).xyz;
            vec3 back = uLampColW * max(0.0, dot(-normal, l) / sqrt(d2)) / d2 + uSunCol * max(0.0, dot(-normal, s));
            outgoingLight += diffuseColor.rgb * vec3(1.0, 0.42, 0.28) * back * ear * 0.4;
          }
        }
        outgoingLight *= uCatDim;`)
      .replace('void main() {', /* glsl */ `uniform vec3 uSunTo, uSunCol, uLampAtW, uLampColW; uniform float uLayer, uStep, uDensity, uFurSkip, uFurSheer, uFurCoat, uFurRim; uniform sampler2D uRnd;
        varying vec3 vBind; varying vec3 vBindN; varying vec3 vFurCol; varying float vFurL; varying vec4 vFurA, vFurB;
        float furEye;
        float furThin = 1.0;
        vec3 furEyeColor;
        ${FUR_COMMON}
        // Ein Haar läuft zur eigenen Spitze hin zu. Gemessen wird nicht am Punkt, sondern an der Strecke bis zur
        // Schale darunter (a → b, in Haarzellen), sonst zerfällt es schräg gesehen in Scheiben. → Deckung, Zufall, Höhe
        vec3 furStrand(vec2 a, vec2 b, float px, float tall) {
          vec2 id = floor((a + b) * 0.5);
          vec3 rnd = texelFetch(uRnd, ivec2(id) & 255, 0).rgb;
          float h = rnd.x;
          vec2 c = id + 0.5 + (rnd.yz - 0.5) * 0.5;
          float up = uLayer / (tall * (0.5 + 0.5 * h));
          float rad = 0.5 * sqrt(max(0.0, 1.0 - up));
          float e = max(px * 0.7, 0.06);
          // dünner als ein Bildpunkt: blasser statt gröber
          return vec3((1.0 - smoothstep(rad - e, rad + e, furSeg(c, a, b))) * min(1.0, rad * 2.0 / max(px, 0.12)) * step(up, 1.0), h, up);
        }
        void main() {
          // Klein im Bild: über der dichten Decke zählen die äusseren Schalen nur am Rand. Der Rest endet hier, vor aller Beleuchtung
          float furRim = 1.0;
          float furEnd = 1.0; // so weit reichen die äusseren Schalen; Halskrause und Schwanz bedecken sie ganz: dort macht erst das lange Haar die Form
          bool coat = false;
          if (uFurSheer > 0.0 && uLayer > 0.0) {
            coat = abs(uLayer - uFurCoat) < 0.001;
            furRim = abs(dot(normalize(vNormal), normalize(vViewPosition)));
            furEnd = uFurRim + 0.6 * smoothstep(1.55, 1.85, vFurL);
            if (!coat && furRim > furEnd) { discard; return; }
          }`)
      // Flaum streut das Licht: der dünne Rand nimmt das der zugewandten Seite an, sonst säumt ihn eine dunkle Linie
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        normal = normalize(mix(normalize(vViewPosition), normal, 0.35 + 0.65 * furThin));`)
      // Augen glänzen feucht: ein Teil der Farbe leuchtet unabhängig vom Licht, sonst wirken sie im Schatten tot
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * furEye * 0.12;`)
      // nach den Vertexfarben: Augen sind im Modell über Vertexfarben dunkel, nicht über die Textur
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        {
          // Augen, Nase und Ohr-Inneres behalten ihre Farbe und bleiben glatt
          furEye = 0.0;
          float lum = dot(diffuseColor.rgb, vec3(0.333));
          float sat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
          bool skin = lum < 0.45 || sat > 0.16;
          // Haar-Test zuerst: die meisten Bildpunkte einer Schale fallen weg, bevor die teure Fellfarbe gerechnet wird
          float furShade = 1.0;
          if (uLayer > 0.0) {
            if (skin) discard;
            if (diffuseColor.a < 0.5) discard;
            float cover = 0.0;
            float lock;
            {
              vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv);
              float dens = uDensity * 2.4;
              float px = max(length(dx), length(dy)) * dens;
              lock = texture2D(uRnd, vMapUv * uDensity * 0.34 / 256.0).r * 0.65 + texture2D(uRnd, vMapUv * uDensity * 0.11 / 256.0).g * 0.35; // Büschel: ungleich hoch
              // Unterwolle, dicht: darin braucht es keine einzelnen Haare
              float base = 1.0 - smoothstep(-0.06, 0.06, uLayer - 0.2 - 0.16 * texture2D(uRnd, vMapUv * dens / 256.0).a);
              vec3 s = vec3(0.0);
              if (base < 1.0) {
                float tall = 0.45 + 0.9 * lock;
                if (uLayer < tall) { // darüber ist hier kein Haar mehr
                  s.y = 0.5;
                  float fine = vBind.z < -0.6 ? 1.0 : 1.0 - uFurSheer * (1.0 - smoothstep(0.7, 1.1, uFurRim)); // klein im Bild zählt nur die mittlere Deckung, ausser am dunklen Schwanz
                  if (px < 1.3 && fine > 0.0) { // einzelne Haare nur, wo man sie sehen kann
                    vec2 lean = (texture2D(uRnd, vMapUv * 11.0 / 256.0).rg - 0.5) * 0.006 + (texture2D(uRnd, vMapUv * 70.0 / 256.0).ba - 0.5) * 0.006; // Strähnen
                    vec2 sa = vFurA.xy / vFurA.w, sb = vFurB.xy / vFurB.w;
                    vec2 px2 = (sa - sb) / vec2(dFdx(sa.x), dFdy(sa.y)); // so viele Bildpunkte liegt die Schale darunter daneben
                    float low = max(0.0, uLayer - uStep * uFurSkip);
                    vec2 a = (vMapUv + lean * uLayer * uLayer) * dens;
                    vec2 ab = (dx * px2.x + dy * px2.y + lean * (low * low - uLayer * uLayer)) * dens;
                    float reach = length(ab);
                    ab *= min(1.0, 5.0 / max(reach, 0.001));
                    float n = clamp(ceil(reach * 1.2), 1.0, 4.0); // kurze Strecke: ein Blick genügt
                    ab /= n;
                    for (float i = 0.0; i < n; i++) {
                      vec3 one = furStrand(a + ab * i, a + ab * (i + 1.0), px, tall);
                      if (one.x > s.x) s = one;
                      if (s.x > 0.95) break;
                    }
                  }
                  // streifend gesehen sind die Zellen kleiner als ein Bildpunkt: mittlere Deckung statt zufälliger Punkte
                  s.x = mix(s.x, 0.85 * sqrt(max(0.0, 1.0 - uLayer / (tall * 0.92))), max(smoothstep(0.6, 1.3, px), 1.0 - fine));
                }
              }
              cover = max(s.x, base);
              furShade = mix(0.5, 1.0, smoothstep(0.05, 0.8, uLayer)) * mix(1.0, 0.76 + 0.36 * s.y, s.x * (1.0 - smoothstep(0.6, 2.0, px) * 0.7));
              furShade *= 1.0 + uFurSheer * (lock - 0.5) * 0.65; // klein im Bild zeichnen die Büschel das Fell, nicht mehr die Haare
            }
            // wo eine Schale sich vom Blick wegdreht, endet sie: dort dünnt sie aus, sonst zeichnen die Schalen Höhenlinien
            if (coat) { // eine dichte Schale: Strähnen als Rauschen, dem Haar entlang verwischt
              cover = 1.0;
              vec2 sa = vFurA.xy / vFurA.w, sb = vFurB.xy / vFurB.w;
              vec2 px2 = (sa - sb) / vec2(dFdx(sa.x), dFdy(sa.y)) / (uStep * uFurSkip);
              vec2 hair = (dFdx(vMapUv) * px2.x + dFdy(vMapUv) * px2.y) * uDensity;
              hair *= 1.0 / max(1.0, length(hair) / 14.0);
              float a = 0.0, b = 0.0;
              for (float i = -3.0; i <= 3.0; i++) {
                vec2 at = (vMapUv * uDensity + hair * i * 0.22) / 256.0;
                a += texture2D(uRnd, at * 0.8).b;
                b += texture2D(uRnd, at * 1.9).g;
              }
              furShade = 0.86 + (lock - 0.5) * 0.45 + (a / 7.0 - 0.5) * 0.7 + (b / 7.0 - 0.5) * 0.6;
            } else if (uFurSheer > 0.0) {
              furThin = smoothstep(0.0, 0.5, furRim);
              cover *= furThin * (1.0 - smoothstep(furEnd - 0.3, furEnd, furRim));
            }
            furShade = mix(0.95, furShade, furThin); // am Rand liegt nichts mehr darüber, das Schatten wirft
            if (cover < mix(0.2, 0.09, uFurSheer)) discard;
            diffuseColor.a = smoothstep(0.08, 0.65, cover);
          }
          // Die feine Gesichtszeichnung braucht jeden Bildpunkt; am Körper reicht die Farbe aus den Eckpunkten
          if (!skin) diffuseColor.rgb *= vBind.z > 0.6 && (furRim > 0.45 || coat) ? furColor(vBind, vBindN) : vFurCol;
          // Augen: Texel sind im Original schwarz und halb durchsichtig → blaue Iris, deckend
          // (die Originaltextur hat in der Augenmitte einen grauen Fleck, daher die Schwelle nahe der Mitte höher)
          float eyeNear = length((vec2(abs(vBind.x), vBind.y) - EYE_CENTER) * vec2(1.15, 1.0));
          if (uLayer == 0.0 && lum < (eyeNear < 0.016 ? 0.7 : 0.3) && vBind.z > 0.85 && abs(vBind.x) > 0.03 && abs(vBind.x) < 0.1 && vBind.y > 0.29 && vBind.y < 0.345) {
            diffuseColor = vec4(eyeColor(vBind, diffuseColor.rgb), 1.0);
            furEye = 1.0;
          }
          if (uLayer == 0.0 && !skin && vBind.z < 0.8) furShade = mix(0.6, 0.86, uFurSheer); // die Haut darunter liegt im Schatten der Haare
          diffuseColor.rgb *= furShade;
        }`);
  };
  mat.customProgramCacheKey = () => key;
  // Hover klont Materialien; der Shader-Eingriff muss dabei erhalten bleiben
  mat.clone = function () {
    const c = THREE.Material.prototype.clone.call(this);
    c.onBeforeCompile = this.onBeforeCompile;
    c.customProgramCacheKey = this.customProgramCacheKey;
    c.clone = this.clone;
    return c;
  };
}

// Das Katzenmaterial leuchtet im Original weiss (Emission) – das würde jede Fellfarbe auswaschen.
function plain(mat) {
  mat.roughness = 1;
  mat.metalness = 0;
  mat.metalnessMap = null;
  mat.roughnessMap = null;
  mat.normalMap = null;
  mat.emissive.set(0x000000);
  mat.emissiveMap = null;
}

// Lage des Auges aus dem Mesh messen: Mittelpunkt und Achsen der dunklen Augenfläche (rechte Seite, Ruhepose).
// Die Fläche liegt schräg im Kopf; ohne diese Achsen wären Iris und Pupille verzerrt.
function eyeFrame(skinned) {
  const fallback = { c: new THREE.Vector3(0.066, 0.318, 0.925), a: new THREE.Vector3(0.87, 0.1, -0.48), b: new THREE.Vector3(0, 1, 0), size: new THREE.Vector2(0.04, 0.019) };
  const img = skinned.material.map?.image;
  if (!img || !img.width) return fallback;
  let data;
  try {
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    data = ctx.getImageData(0, 0, img.width, img.height).data;
  } catch { return fallback; }
  const pos = skinned.geometry.attributes.position;
  const uv = skinned.geometry.attributes.uv;
  const pts = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (v.z < 0.85 || v.x < 0.03 || v.x > 0.1 || v.y < 0.29 || v.y > 0.345) continue;
    const px = Math.min(img.width - 1, Math.floor(uv.getX(i) * img.width));
    const py = Math.min(img.height - 1, Math.floor(uv.getY(i) * img.height));
    const k = (py * img.width + px) * 4;
    if (data[k] + data[k + 1] + data[k + 2] < 230) pts.push(v.clone());
  }
  if (pts.length < 12) return fallback;
  const c = pts.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(pts.length);
  // Kovarianz und Hauptachsen (Potenzmethode): längste Achse = Lidspalte, kürzeste = Blickrichtung
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const q of pts) {
    const d = [q.x - c.x, q.y - c.y, q.z - c.z];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) C[r][k] += d[r] * d[k];
  }
  const mul = (M, w) => new THREE.Vector3(M[0][0] * w.x + M[0][1] * w.y + M[0][2] * w.z, M[1][0] * w.x + M[1][1] * w.y + M[1][2] * w.z, M[2][0] * w.x + M[2][1] * w.y + M[2][2] * w.z);
  const power = (M, start) => { let w = start.clone(); for (let i = 0; i < 60; i++) w = mul(M, w).normalize(); return w; };
  const a = power(C, new THREE.Vector3(1, 0.1, -0.3));
  if (a.x < 0) a.negate();
  const la = mul(C, a).dot(a);
  const D = C.map((row, r) => row.map((x, k) => x - la * a.getComponent(r) * a.getComponent(k))); // erste Achse entfernen
  const b = power(D, new THREE.Vector3(0, 1, 0.2));
  b.addScaledVector(a, -b.dot(a)).normalize();
  if (b.y < 0) b.negate();
  let ha = 0;
  let hb = 0;
  for (const q of pts) {
    const d = q.clone().sub(c);
    ha = Math.max(ha, Math.abs(d.dot(a)));
    hb = Math.max(hb, Math.abs(d.dot(b)));
  }
  return { c, a, b, size: new THREE.Vector2(ha, hb) };
}

/**
 * Gröberes Netz mit denselben Eckpunkten: alle Ecken in einem Würfel (Kante cell) fallen auf eine zusammen, jede Insel der
 * Textur für sich. Für die durchscheinenden Schalen vom Stuhl aus: dort ist ein Dreieck sonst kleiner als ein Bildpunkt.
 */
function coarse(geo, cell) {
  const { position: P } = geo.attributes;
  const ix = geo.index.array;
  const up = Uint32Array.from({ length: P.count }, (_, i) => i);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < ix.length; t += 3) { up[root(ix[t + 1])] = root(ix[t]); up[root(ix[t + 2])] = root(ix[t]); }
  const first = new Map();
  const to = Array.from({ length: P.count }, (_, i) => {
    const key = `${root(i)}/${[P.getX(i), P.getY(i), P.getZ(i)].map((x) => Math.round(x / cell))}`;
    if (!first.has(key)) first.set(key, i);
    return first.get(key);
  });
  const short = (i) => P.getY(i) < -0.38 || (P.getZ(i) > 0.88 && Math.abs(P.getX(i)) < 0.11 && P.getY(i) < 0.4); // Pfoten und Gesicht: kurzes Fell, da steht nichts über
  const out = [];
  for (let t = 0; t < ix.length; t += 3) {
    const [a, b, c] = [to[ix[t]], to[ix[t + 1]], to[ix[t + 2]]];
    if (a !== b && b !== c && c !== a && !(short(a) && short(b) && short(c))) out.push(a, b, c);
  }
  return reindex(geo, out);
}
/** Dieselben Eckpunkte, andere Dreiecke */
function reindex(geo, index) {
  const g = new THREE.BufferGeometry();
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(index);
  g.boundingBox = geo.boundingBox;
  g.boundingSphere = geo.boundingSphere;
  return g;
}

/**
 * Wie gross sie im Bild ist (far = Abstand × halber Bildwinkel), bestimmt, wie die Schalen gezeichnet werden:
 * Klein, etwa vom Stuhl aus, ist ein Haar dünner als ein Bildpunkt, und Kantenglättung kennt nur vier Stufen (lose Körner).
 * Dort deckt eine einzige dichte Schale (die Decke), und nur am Rand liegen die äusseren durchscheinend darüber, von innen
 * nach aussen: der Umriss läuft weich aus, und fast jeder Bildpunkt wird nur einmal beleuchtet.
 * Gross zuerst die äusseren, dann werden verdeckte Haare gar nicht erst beleuchtet; füllt sie das Bild, genügt jede zweite
 * Schale, auf dem Handy immer. Kein neues Programm.
 */
const fur = { layers: [], shown: [], lite: false, mode: '', coat: 0, turn: 0 };
export function furDetail(far) {
  const { layers, shown, lite, coat } = fur;
  const n = layers.length;
  if (!n) return;
  const on = far > (fur.mode[0] === 's' ? 0.3 : 0.33); // kein Hin und Her an der Grenze
  const near = on && far < (fur.mode === 's1' ? 0.5 : 0.46); // kurz vor der Grenze: volles Netz, alle Schalen über der Decke, damit das Umschalten nicht auffällt
  const skip = !on && (lite || far < 0.07) ? 2 : 1; // jede wievielte Schale; furStrand schliesst die Lücken
  CAT_U.uFurRim.value = 0.7 + 0.6 * THREE.MathUtils.smoothstep(0.55 - far, 0, 0.2); // zur Grenze hin decken die Schalen wieder alles
  const mode = on ? (near ? 's1' : 's2') : `b${skip}`;
  if (fur.mode !== mode) {
    fur.mode = mode;
    CAT_U.uFurSkip.value = skip;
    CAT_U.uFurSheer.value = on ? 1 : 0;
    layers.forEach((s, i) => {
      const rim = on && i > coat;
      shown[i] = on ? i === coat || (rim && (lite || near || i % 3 > 0)) : skip === 1 || i % 2 === 1;
      s.renderOrder = rim ? 6 + i / 100 : n - i;
      s.material.transparent = rim; // nach Schatten und Lichtflecken auf dem Tisch (bis 5, main.js: glow), sonst fehlen die unter dem Rand
      s.material.alphaToCoverage = !rim;
      s.material.blending = rim || lite ? THREE.CustomBlending : THREE.NormalBlending; // ohne Blenden spart die Grafikkarte viel
      s.material.blendSrc = rim ? THREE.SrcAlphaFactor : THREE.OneFactor;
      s.material.blendDst = rim ? THREE.OneMinusSrcAlphaFactor : THREE.ZeroFactor;
    });
  }
  // Reihum läuft je Bild eine verborgene Schale leer mit: sonst richtet three.js beim Umschalten alle auf einmal ein, und der Film stockt
  fur.turn = (fur.turn + 1) % n;
  for (let k = 0; k < n && shown[fur.turn]; k++) fur.turn = (fur.turn + 1) % n;
  layers.forEach((s, i) => {
    s.visible = shown[i] || i === fur.turn;
    s.geometry = !shown[i] ? fur.none : on && !near && i > coat ? fur.few : fur.full;
  });
}
export function addFur(skinned, { shells = 36, length = 0.044, density = 230, lite = false } = {}) {
  const geo = skinned.geometry;
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  const len = Math.max(size.x, size.y, size.z) * length;
  const eye = eyeFrame(skinned);
  const made = [];
  for (let i = 1; i <= shells; i++) {
    const mat = THREE.Material.prototype.clone.call(skinned.material);
    mat.name = `fur-${i}`;
    plain(mat);
    mat.side = THREE.FrontSide; // von hinten gesehen drehte three die Normale um: helle Splitter an Umriss und Falten
    mat.alphaTest = 0; // der Shader entscheidet selbst
    mat.alphaToCoverage = true; // weiche Haarränder über die Kantenglättung, ohne Sortieren (furDetail schaltet um)
    // das Handy zeichnet direkt auf die Seite: deren Deckkraft darf das Fell nicht ändern
    Object.assign(mat, { blending: lite ? THREE.CustomBlending : THREE.NormalBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    furPatch(mat, { layer: i / shells, step: 1 / shells, len, density, key: 'cat-fur', eye }); // ein Programm für alle Schalen: die Schicht ist ein Uniform
    const shell = new THREE.SkinnedMesh(geo, mat);
    shell.bind(skinned.skeleton, skinned.bindMatrix);
    shell.position.copy(skinned.position);
    shell.quaternion.copy(skinned.quaternion);
    shell.scale.copy(skinned.scale);
    shell.frustumCulled = false;
    shell.castShadow = false;
    shell.receiveShadow = true;
    shell.raycast = () => {};
    // aussen zuerst zeichnen: was unter schon gezeichneten Haaren liegt, fällt durch den Tiefentest und wird nicht mehr
    // beleuchtet (die Beleuchtung je Bildpunkt ist das Teure am Fell)
    shell.renderOrder = shells + 1 - i;
    shell.userData.fx = true;
    made.push(shell);
  }
  skinned.parent.add(...made);
  skinned.renderOrder = shells + 1;
  Object.assign(fur, { layers: made, lite, coat: Math.round(shells * 0.44) - 1, shown: [], mode: '', full: geo, few: coarse(geo, 0.034), none: reindex(geo, [0, 0, 0]) });
  CAT_U.uFurCoat.value = (fur.coat + 1) / shells;
  // Körper darunter: gleiche Fellfarbe, etwas dunkler, damit zwischen den Haaren Tiefe entsteht
  plain(skinned.material);
  furPatch(skinned.material, { layer: 0, len, density, key: 'cat-fur', eye });
  skinned.material.color.multiplyScalar(0.7);
  skinned.material.needsUpdate = true;
  return made;
}

// ---------- Schnurrhaare: feine, spitz zulaufende Haare, die wie die Haut am Skelett hängen ----------
// Jedes Haar übernimmt die Knochengewichte des nächstgelegenen Punkts auf der Haut. So sitzt es in jeder
// Animation fest an der Schnauze (auch beim Gähnen und Lecken), statt nur einem einzelnen Knochen zu folgen.
// Dazu bewegt es sich wie ein echtes Tasthaar: an der Wurzel steif, zur Spitze hin biegsam (Auslenkung wächst
// mit dem Quadrat der Länge), federt nach Kopfbewegungen kurz nach, wird je nach Stimmung nach vorn gestellt
// oder angelegt (Drehung um die Wurzel) und zuckt ab und zu.
// Positionen in der Ruhepose des Katzen-Meshes: +z vorn, +y oben, x seitlich.
export function addWhiskers(skinned) {
  const src = skinned.geometry;
  const pos = src.attributes.position;
  const si = src.attributes.skinIndex;
  const sw = src.attributes.skinWeight;
  const v = new THREE.Vector3();
  const nearest = (q) => {
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const d = v.fromBufferAttribute(pos, i).distanceToSquared(q);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const parts = [];
  let seedN = 0;
  // sweep: wie stark das Haar der Stimmung folgt (Schnurrhaare 1, Brauen wenig, Ohrbüschel gar nicht)
  const hair = (from, dir, len, sag, { r = 0.0013, sweep = 1, tint = 1, snap = false } = {}) => {
    const root = nearest(from);
    if (snap) from = new THREE.Vector3().fromBufferAttribute(pos, root); // Wurzel genau auf die Haut setzen
    const end = from.clone().addScaledVector(dir.clone().normalize(), len);
    const mid = from.clone().lerp(end, 0.5).add(V(0, sag * -0.35, 0.02)); // leicht nach vorn und unten gebogen
    end.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(from, mid, end);
    const SEG = 12;
    const RAD = 4;
    const g = new THREE.TubeGeometry(curve, SEG, r, RAD, false);
    const gp = g.attributes.position;
    const n = gp.count;
    const idx = new Uint16Array(n * 4);
    const wgt = new Float32Array(n * 4);
    const aRoot = new Float32Array(n * 3);
    const aHair = new Float32Array(n * 4);
    const col = new Float32Array(n * 3);
    const seed = (seedN++ * 0.6180339) % 1;
    const P = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      // spitz zulaufend: jeder Ring rückt zur Mittellinie
      const t = Math.floor(i / (RAD + 1)) / SEG;
      curve.getPointAt(t, P);
      const k = 1 - 0.85 * t ** 1.4;
      v.fromBufferAttribute(gp, i).sub(P).multiplyScalar(k).add(P);
      gp.setXYZ(i, v.x, v.y, v.z);
      for (let c = 0; c < 4; c++) {
        idx[i * 4 + c] = si.getComponent(root, c);
        wgt[i * 4 + c] = sw.getComponent(root, c);
      }
      aRoot.set([from.x, from.y, from.z], i * 3);
      aHair.set([t, seed, len, sweep], i * 4);
      col.set([tint, tint, tint], i * 3);
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4));
    g.setAttribute('aRoot', new THREE.BufferAttribute(aRoot, 3));
    g.setAttribute('aHair', new THREE.BufferAttribute(aHair, 4));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    parts.push(g);
  };
  for (const s of [-1, 1]) {
    // Schnurrhaarkissen neben der Nase: vier Reihen, fächern nach aussen; die hinteren Haare sind die längsten
    const pad = [[0.03, 0.262, 0.952], [0.036, 0.25, 0.948], [0.03, 0.238, 0.945], [0.04, 0.268, 0.944], [0.043, 0.256, 0.94], [0.038, 0.243, 0.938], [0.046, 0.262, 0.934],
      [0.033, 0.256, 0.95], [0.034, 0.244, 0.946], [0.041, 0.262, 0.942], [0.0405, 0.2495, 0.939]];
    const dirs = [[1, 0.2, 0.12], [1, 0.05, 0.1], [1, -0.12, 0.05], [1, 0.32, 0.0], [1, 0.12, -0.02], [1, -0.05, -0.05], [1, 0.42, -0.1],
      [1, 0.13, 0.16], [1, -0.04, 0.12], [1, 0.22, -0.01], [1, 0.03, -0.04]];
    const lens = [0.19, 0.22, 0.18, 0.21, 0.23, 0.19, 0.16, 0.13, 0.14, 0.17, 0.2];
    pad.forEach((q, i) => hair(V(q[0] * s, q[1], q[2]), V(dirs[i][0] * s, dirs[i][1], dirs[i][2]), lens[i], 0.02 + (i % 3) * 0.008, { r: i < 7 ? 0.0014 : 0.0011 }));
    // Tasthaare über den Augen
    hair(V(0.05 * s, 0.356, 0.925), V(0.35 * s, 1, 0.25), 0.1, -0.01, { r: 0.0011, sweep: 0.3 });
    hair(V(0.06 * s, 0.354, 0.92), V(0.6 * s, 1, 0.1), 0.085, -0.005, { r: 0.0011, sweep: 0.3 });
    // Ohren (Rassemerkmal): «Luchspinsel» an der Spitze und helle Büschel, die aus dem Ohr wachsen.
    // Die Ohrspitze wird im Mesh gesucht: höchster Punkt der jeweiligen Kopfseite.
    let tip = null;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (v.x * s > 0.02 && v.z > 0.5 && (!tip || v.y > tip.y)) tip = v.clone();
    }
    if (tip) {
      for (let k = 0; k < 4; k++) {
        hair(tip.clone().add(V(-s * 0.002 * k, -0.003 * k, 0)), V(s * (0.25 - k * 0.12), 1, -0.15 + k * 0.08), 0.042 - k * 0.006, -0.004, { r: 0.0012, sweep: 0, tint: 0.5, snap: true });
      }
      for (let k = 0; k < 6; k++) {
        const q = tip.clone().add(V(-s * (0.012 + k * 0.006), -0.03 - k * 0.011, 0.012));
        hair(q, V(s * (0.75 - k * 0.07), 0.5 - k * 0.07, 0.55), 0.034 + (k % 2) * 0.008, 0.014, { r: 0.0013, sweep: 0, tint: 0.78, snap: true }); // kurz, gebogen, gedeckt: Büschel, keine zweiten Schnurrhaare
      }
    }
  }
  const geo = mergeGeometries(parts);
  const mat = new THREE.MeshStandardMaterial({ color: '#f6f3ee', roughness: 0.5, emissive: '#b9b4ac', emissiveIntensity: 0.15, vertexColors: true });
  mat.onBeforeCompile = (sh) => {
    for (const k of ['uWhiskLag', 'uWhiskLag2', 'uWhiskSweep', 'uWhiskTime']) sh.uniforms[k] = CAT_U[k];
    dimmable(sh);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', /* glsl */ `attribute vec3 aRoot; attribute vec4 aHair; // aHair = (Lage 0..1, Zufall, Länge, Stimmungs-Anteil)
        uniform vec3 uWhiskLag, uWhiskLag2; uniform float uWhiskSweep, uWhiskTime;
        void main() {`)
      // um die Wurzel drehen (in der Ruhepose, vor dem Skelett): Stimmung, gelegentliches Zucken einer Seite, feines Zittern
      .replace('#include <begin_vertex>', /* glsl */ `
        vec3 transformed = position;
        {
          float side = sign(aRoot.x);
          float pulse = smoothstep(0.94, 1.0, sin(uWhiskTime * 0.83 + side * 1.9));
          float ang = uWhiskSweep + pulse * 0.07 * sin(uWhiskTime * 31.0 + aHair.y * 3.0) + 0.01 * sin(uWhiskTime * 2.3 + aHair.y * 40.0);
          ang *= -side * aHair.w;
          vec3 rel = position - aRoot;
          float ca = cos(ang), sa = sin(ang);
          transformed = aRoot + vec3(rel.x * ca + rel.z * sa, rel.y, rel.z * ca - rel.x * sa);
        }`)
      // biegen (nach dem Skelett, in Weltrichtung): Spitze bleibt hinter der Kopfbewegung zurück und federt nach
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        {
          float ws = length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          vec3 lag = mix(uWhiskLag, uWhiskLag2, aHair.y);      // zwei Federn: die Haare schwingen nicht im Gleichtakt
          float bend = aHair.x * aHair.x * aHair.z * ws * (0.75 + 0.5 * fract(aHair.y * 7.3));
          mvPosition.xyz += (viewMatrix * vec4(lag, 0.0)).xyz * bend;
          gl_Position = projectionMatrix * mvPosition;
        }`);
  };
  mat.customProgramCacheKey = () => 'cat-whiskers';
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.bind(skinned.skeleton, skinned.bindMatrix);
  mesh.position.copy(skinned.position);
  mesh.quaternion.copy(skinned.quaternion);
  mesh.scale.copy(skinned.scale);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.raycast = () => {};
  mesh.userData.fx = true;
  skinned.parent.add(mesh);
  return mesh;
}

// ---------- Haar-Physik: Fell und Schnurrhaare schwingen der Bewegung nach ----------
// Die Katze steht still, nur ihr Skelett bewegt sich. Darum werden drei Punkte auf der Haut pro Bild verfolgt
// (Schnauze, Rücken, Schwanz). An jedem hängt eine gedämpfte Feder: die «Haarspitze» folgt dem Punkt verzögert
// und schwingt leicht über. Der Abstand zwischen beiden geht als Auslenkung in die Shader.
export function makeCatDynamics(skinned) {
  const pos = skinned.geometry.attributes.position;
  const v = new THREE.Vector3();
  const nearest = (x, y, z) => {
    const q = new THREE.Vector3(x, y, z);
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < pos.count; i++) {
      const d = v.fromBufferAttribute(pos, i).distanceToSquared(q);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  };
  const anchors = [nearest(0, 0.26, 0.95), nearest(0, 0.3, 0), nearest(0, 0.1, -0.85)].map((i) => ({ i, p: new THREE.Vector3(), ok: false }));
  // Feder: w = Eigenfrequenz (rad/s), z = Dämpfung (< 1 schwingt über), sens = Auslenkung pro Rückstand,
  // max = grösste Auslenkung (Anteil der Haarlänge), out = Ziel-Uniform
  const spring = (anchor, w, z, sens, max, out) => ({ a: anchors[anchor], w, z, sens, max, out, p: new THREE.Vector3(), vel: new THREE.Vector3() });
  const springs = [
    spring(0, 15, 0.42, 0.55, 0.55, CAT_U.uFurLag.value[0]),
    spring(1, 12, 0.4, 0.9, 0.9, CAT_U.uFurLag.value[1]),
    spring(2, 10, 0.35, 1.0, 1.0, CAT_U.uFurLag.value[2]),
    // Schnurrhaare: steifer als Fell, federn schneller und länger nach; höchstens knapp die halbe Länge ausgelenkt
    spring(0, 20, 0.3, 1.4, 0.45, CAT_U.uWhiskLag.value),
    spring(0, 26, 0.24, 1.6, 0.45, CAT_U.uWhiskLag2.value),
  ];
  const acc = new THREE.Vector3();
  let ref = 0;     // Bezugslänge in der Welt: so weit zurück = volle Auslenkung
  let petT = -1;
  let sweep = 0;
  const SWEEP = { sleep: -0.14, calm: 0, active: 0.24 }; // schlafend leicht angelegt, aktiv nach vorn gestellt
  return {
    stroke() { petT = 0; },
    // swing: wie weit das Fell nachschwingt (im Sprung wenig, sonst zerfällt es in Punkte)
    tick(dt, t, mood = 'calm', swing = 1) {
      CAT_U.uFurTime.value = t;
      CAT_U.uWhiskTime.value = t;
      if (petT >= 0) { petT += dt / 0.95; if (petT >= 1) petT = -1; }
      CAT_U.uFurPet.value = petT;
      sweep += ((SWEEP[mood] ?? 0) - sweep) * (1 - Math.exp(-dt * 3));
      CAT_U.uWhiskSweep.value = sweep;
      if (!ref) {
        skinned.geometry.computeBoundingBox();
        const s = skinned.geometry.boundingBox.getSize(v);
        ref = Math.max(s.x, s.y, s.z) * skinned.getWorldScale(new THREE.Vector3()).x * 0.03;
        if (!ref) return;
      }
      for (const a of anchors) {
        skinned.getVertexPosition(a.i, v).applyMatrix4(skinned.matrixWorld);
        a.jump = !a.ok || v.distanceTo(a.p) > ref * 12; // erster Aufruf oder Sprung (z. B. Layoutwechsel): nicht nachschwingen
        a.p.copy(v);
        a.ok = true;
      }
      const steps = Math.max(1, Math.ceil(dt / 0.008));
      const h = dt / steps;
      for (const sp of springs) {
        if (sp.a.jump) { sp.p.copy(sp.a.p); sp.vel.set(0, 0, 0); }
        for (let k = 0; k < steps; k++) {
          acc.copy(sp.a.p).sub(sp.p).multiplyScalar(sp.w * sp.w).addScaledVector(sp.vel, -2 * sp.z * sp.w);
          sp.vel.addScaledVector(acc, h);
          sp.p.addScaledVector(sp.vel, h);
        }
        sp.out.copy(sp.p).sub(sp.a.p).multiplyScalar(sp.sens / ref).clampLength(0, sp.max * swing);
      }
    },
  };
}

// ---------- Ausblick mit Tiefe ----------
// Das Foto liegt nicht flach in der Fensteröffnung, sondern auf einem gewölbten Gitter hinter der Wand:
// die Dächer unten nah, Horizont und Himmel weit weg. Von der üblichen Kameraposition aus projiziert,
// sieht es dort gleich aus wie flach; bewegt sich die Kamera, verschieben sich nahe Dächer stärker als
// die Skyline und alles zusammen gegenüber dem Fensterrahmen (Parallaxe).
// opening = { cx, y0, y1, halfW, archY, z } in lokalen Koordinaten des Fensters.
export function makeDeepView(tex, opening, eye) {
  const { cx, y0, y1, halfW, archY, z } = opening;
  const oh = y1 - y0;
  // Bezugsfläche in der Fensterebene: so hoch wie die Öffnung plus Rand, Foto im Seitenverhältnis 3:2
  const H = oh * 1.7;
  const W = H * 1.5;
  const cy = y0 + oh * 0.52;
  const shiftX = W * 0.06; // Grossmünster liegt links der Bildmitte → in die Öffnung rücken
  const NX = 24;
  const NY = 16;
  const pos = new Float32Array((NX + 1) * (NY + 1) * 3);
  const uv = [];
  const idx = [];
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const R = new THREE.Vector3();
  // Gitter vom Blickpunkt aus in die Tiefe schieben: unten (Dächer) nah, ab Horizont weit
  const project = (E) => {
    let n = 0;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const u = i / NX;
      const v = j / NY;
      R.set(cx + shiftX + (u - 0.5) * W, cy + (v - 0.5) * H, z);
      const depth = 1.25 + 1.6 * smooth(0.0, 0.62, v);
      R.sub(E).multiplyScalar(depth).add(E);
      pos[n++] = R.x; pos[n++] = R.y; pos[n++] = R.z;
    }
  };
  project(new THREE.Vector3(...eye));
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) uv.push(i / NX, j / NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i;
    idx.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  // Für Trefferbox und Fokus zählt nur die Öffnung, nicht das weit entfernte Gitter
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(cx - halfW, y0, z - 0.01), new THREE.Vector3(cx + halfW, y1, z));
  const view = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false, depthTest: false, depthWrite: false }));
  view.frustumCulled = false;
  view.renderOrder = -2; // zuerst zeichnen: alles andere (Wand, Rahmen, Möbel) übermalt den Ausblick
  view.raycast = () => {};
  view.userData.fx = true;

  // «Siegel»: schreibt nur Tiefe in der Fensteröffnung. Die Wand dahinter fällt dort durch den Tiefentest,
  // so bleibt der Ausblick genau in der Öffnung sichtbar.
  const s = new THREE.Shape();
  s.moveTo(cx - halfW, y0);
  s.lineTo(cx + halfW, y0);
  s.lineTo(cx + halfW, archY);
  s.absarc(cx, archY, halfW, 0, Math.PI, false);
  s.lineTo(cx - halfW, y0);
  const seal = new THREE.Mesh(new THREE.ShapeGeometry(s, 20), new THREE.MeshBasicMaterial({ colorWrite: false }));
  seal.position.z = z;
  seal.renderOrder = -1;
  seal.raycast = () => {};
  seal.userData.fx = true;
  const setEye = (E) => { project(E); geo.attributes.position.needsUpdate = true; };
  return { view, seal, setEye };
}
