// Kleine Effekte für die Blender-Szene: Dampf über der Tasse, Fell für die Katze,
// Ausblick mit Tiefe hinter dem Fenster.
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

// ---------- Dampf: zwei gekreuzte Flächen mit aufsteigenden Schlieren ----------
export function makeSteam(width = 0.1, height = 0.22) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.42 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        // Fläche dreht sich immer zur Kamera (um die Hochachse), oben schwingt der Dampf seitlich aus
        vec4 mv = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0);
        float sx = length(modelViewMatrix[0].xyz);
        mv.x += (position.x + sin(uTime * 0.7 + uv.y * 5.0) * 0.012 * uv.y * uv.y) * sx;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime, uOpacity;
      ${NOISE}
      void main() {
        vec2 uv = vUv;
        float wob = (fbm(vec2(uv.y * 3.0 - uTime * 0.25, 3.0)) - 0.5) * 0.35 * uv.y;
        float x = (uv.x - 0.5 + wob) * 2.0;
        float n = fbm(vec2(uv.x * 3.0 + wob * 2.0, uv.y * 2.4 - uTime * 0.32));
        float body = 1.0 - smoothstep(0.1, 1.0, abs(x) * (2.2 - uv.y * 1.5)); // unten schmal (Tasse), oben breiter
        float fade = smoothstep(0.0, 0.12, uv.y) * (1.0 - smoothstep(0.35, 1.0, uv.y));
        float a = body * fade * smoothstep(0.25, 0.7, n) * uOpacity;
        gl_FragColor = vec4(vec3(1.0, 0.98, 0.95), a);
      }`,
  });
  const g = new THREE.Group();
  for (const r of [0]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    m.position.y = height / 2;
    m.rotation.y = r;
    m.raycast = () => {};
    m.userData.fx = true;
    g.add(m);
  }
  g.userData.tick = (t) => { mat.uniforms.uTime.value = t; };
  return g;
}

// ---------- Fell: langes Fell wie bei einer Norwegischen Waldkatze ----------
// Schalen über dem Körper (shell fur), die dem Skelett folgen. Jede Schale ist dasselbe Mesh, entlang der
// Normalen nach aussen geschoben; ein Rauschmuster lässt nur einzelne Haare stehen.
// Länge und Farbe hängen vom Ort am Körper ab (Ruhepose: +z Kopf, −z Schwanz, +y oben):
// Halskrause und Schwanz lang, Gesicht und Pfoten kurz; Rücken getigert, Brust, Bauch und Pfoten weiss.
const FUR_COMMON = /* glsl */ `
  uniform vec3 uEyeC, uEyeA, uEyeB;
  uniform vec2 uEyeSize;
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
    l = mix(l, 1.5, smoothstep(0.2, 0.42, p.z) * (1.0 - smoothstep(0.62, 0.74, p.z)) * (1.0 - smoothstep(0.1, 0.34, p.y))); // Halskrause, Brust
    // Kopf: rundum flauschig, Wangen als Mähne, nur um Augen, Nase und Maul kurz
    float ax = abs(p.x);
    float hd = smoothstep(0.64, 0.74, p.z);
    l = mix(l, 0.5, hd);
    l = mix(l, 0.95, hd * smoothstep(0.07, 0.11, ax) * (1.0 - smoothstep(0.3, 0.36, p.y)));            // Wangen
    l = mix(l, 0.32, hd * smoothstep(0.34, 0.38, p.y) * smoothstep(0.86, 0.92, p.z));                // Stirn
    l = mix(l, 0.3, smoothstep(0.41, 0.45, p.y) * step(0.5, p.z));                                   // Ohren
    // Gesichtsmaske kurz, sonst verwischt die Zeichnung bei schrägem Blick
    l = mix(l, 0.15, smoothstep(0.86, 0.9, p.z) * (1.0 - smoothstep(0.1, 0.125, ax)) * smoothstep(0.27, 0.29, p.y) * (1.0 - smoothstep(0.4, 0.43, p.y)));
    float eyeD = length(vec2(ax, p.y) - EYE_CENTER);
    l = mix(l, 0.06, (1.0 - smoothstep(0.036, 0.07, eyeD)) * smoothstep(0.86, 0.9, p.z));             // um die Augen
    l = mix(l, 0.14, smoothstep(0.9, 0.95, p.z) * (1.0 - smoothstep(0.035, 0.07, ax)) * (1.0 - smoothstep(0.3, 0.35, p.y))); // Nase, Maul
    l = mix(l, 0.65, 1.0 - smoothstep(-0.3, -0.12, p.y));            // Beine
    l = mix(l, 0.15, 1.0 - smoothstep(-0.46, -0.36, p.y));           // Pfoten
    l = mix(l, 1.25, 1.0 - smoothstep(-0.72, -0.56, p.z));           // Schwanz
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
    float upper = 0.92 - 0.8 * n.x * n.x;
    float lower = -0.96 + 0.85 * n.x * n.x;
    float open = smoothstep(0.0, 0.12, upper - n.y) * smoothstep(0.0, 0.12, n.y - lower);
    vec3 lid = vec3(0.06, 0.04, 0.04);                        // dunkler Lidrand («Kajal»)
    // runde Iris, oben und unten leicht von den Lidern angeschnitten
    float d = length(q) / (R * 1.12);
    float ang = atan(q.y, q.x);
    float rays = furNoise(vec2(ang * 9.0, d * 3.0)) * 0.5 + furNoise(vec2(ang * 23.0, 1.7)) * 0.5;
    vec3 iris = mix(vec3(0.46, 0.60, 0.78), vec3(0.24, 0.38, 0.62), smoothstep(0.3, 0.95, d));
    iris *= 0.8 + 0.34 * rays;
    iris = mix(iris, vec3(0.10, 0.08, 0.10), smoothstep(0.84, 1.0, d));       // dunkler Irisrand
    vec3 col = mix(iris, vec3(0.2, 0.2, 0.24), smoothstep(1.0, 1.1, d));      // Augenwinkel dunkel, kaum Augenweiss
    // Pupille
    float pu = length(q) / (R * 0.46); // rund und gross, wie auf den Fotos
    col = mix(vec3(0.05, 0.028, 0.02), col, smoothstep(0.85, 1.1, pu));
    // Schatten unter dem Oberlid
    col *= mix(0.4, 1.0, smoothstep(0.0, 0.5, upper - n.y));
    // Glanzpunkte, auf beiden Augen auf derselben Seite (Fensterlicht)
    col = mix(col, vec3(1.0), (1.0 - smoothstep(0.0022, 0.0038, length(q / R - vec2(-0.34 * s, 0.34)) * 0.019)) * 0.95);
    col = mix(col, vec3(1.0), (1.0 - smoothstep(0.001, 0.002, length(q / R - vec2(0.26 * s, -0.3)) * 0.019)) * 0.5);
    return mix(lid, col, open);
  }
`;
// Material so ändern, dass es die Fellfarbe trägt; layer > 0 macht daraus eine Fellschale.
function furPatch(mat, { layer, len, density, key, eye }) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uEyeC = { value: eye.c };
    sh.uniforms.uEyeA = { value: eye.a };
    sh.uniforms.uEyeB = { value: eye.b };
    sh.uniforms.uEyeSize = { value: eye.size };
    sh.uniforms.uLayer = { value: layer };
    sh.uniforms.uLen = { value: len };
    sh.uniforms.uDensity = { value: density };
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', /* glsl */ `uniform float uLayer, uLen;
        varying vec3 vBind; varying vec3 vBindN; varying float vFurL;
        ${FUR_COMMON}
        void main() {`)
      .replace('#include <begin_vertex>', /* glsl */ `
        vBind = position; vBindN = normalize(normal); vFurL = furLength(position);
        vec3 transformed = position + vBindN * uLen * uLayer * vFurL;`)
      // lange Haare hängen nach unten: äussere Schichten sinken stärker ab (nach dem Skelett, in Weltrichtung)
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        {
          float ws = length((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          float droop = uLen * ws * vFurL * uLayer * uLayer * 0.5 * smoothstep(0.45, 1.0, vFurL)
            * (1.0 - 0.85 * smoothstep(0.64, 0.74, position.z)); // am Kopf kaum hängen lassen, sonst verdeckt das Fell die Augen
          mvPosition.xyz += (viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz * droop;
          gl_Position = projectionMatrix * mvPosition;
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', /* glsl */ `uniform float uLayer, uDensity;
        varying vec3 vBind; varying vec3 vBindN; varying float vFurL;
        float furEye;
        vec3 furEyeColor;
        ${FUR_COMMON}
        void main() {`)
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
          if (!skin) diffuseColor.rgb *= furColor(vBind, vBindN);
          // Augen: Texel sind im Original schwarz und halb durchsichtig → blaue Iris, deckend
          // (die Originaltextur hat in der Augenmitte einen grauen Fleck, daher die Schwelle nahe der Mitte höher)
          float eyeNear = length((vec2(abs(vBind.x), vBind.y) - EYE_CENTER) * vec2(1.15, 1.0));
          if (uLayer == 0.0 && lum < (eyeNear < 0.016 ? 0.7 : 0.3) && vBind.z > 0.85 && abs(vBind.x) > 0.03 && abs(vBind.x) < 0.1 && vBind.y > 0.29 && vBind.y < 0.345) {
            diffuseColor = vec4(eyeColor(vBind, diffuseColor.rgb), 1.0);
            furEye = 1.0;
          }
          if (uLayer > 0.0) {
            if (skin) discard;
            vec2 cell = vMapUv * uDensity;
            vec2 id = floor(cell);
            float h = furHash(id);                       // Länge dieses Haars
            // Haare stehen in Büscheln: Mitte je Zelle leicht verschoben, Büschel unterschiedlich dicht
            vec2 c = fract(cell) - 0.5 - (vec2(furHash(id + 1.3), furHash(id + 2.1)) - 0.5) * 0.5;
            float r = length(c) * 2.0;
            float clump = 0.75 + 0.5 * furNoise(vMapUv * uDensity * 0.12);
            if (sqrt(h) * clump < uLayer * 0.95 || r > 1.3 - uLayer * 0.75) discard;
            // unten dunkler (Eigenschatten), Spitzen heller, jedes Haar leicht anders
            diffuseColor.rgb *= mix(0.42, 1.1, uLayer) * (0.8 + 0.4 * furHash(id + 3.7));
          }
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

export function addFur(skinned, { shells = 24, length = 0.034, density = 230 } = {}) {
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
    furPatch(mat, { layer: i / shells, len, density, key: `fur-${i}-${shells}`, eye });
    const shell = new THREE.SkinnedMesh(geo, mat);
    shell.bind(skinned.skeleton, skinned.bindMatrix);
    shell.position.copy(skinned.position);
    shell.quaternion.copy(skinned.quaternion);
    shell.scale.copy(skinned.scale);
    shell.frustumCulled = false;
    shell.castShadow = false;
    shell.receiveShadow = true;
    shell.raycast = () => {};
    shell.userData.fx = true;
    made.push(shell);
  }
  skinned.parent.add(...made);
  // Körper darunter: gleiche Fellfarbe, etwas dunkler, damit zwischen den Haaren Tiefe entsteht
  plain(skinned.material);
  furPatch(skinned.material, { layer: 0, len, density, key: 'fur-body', eye });
  skinned.material.color.multiplyScalar(0.7);
  skinned.material.needsUpdate = true;
  return made;
}

// ---------- Schnurrhaare: feine helle Röhren, die wie die Haut am Skelett hängen ----------
// Jedes Haar übernimmt die Knochengewichte des nächstgelegenen Punkts auf der Haut. So sitzt es in jeder
// Animation fest an der Schnauze (auch beim Gähnen und Lecken), statt nur einem einzelnen Knochen zu folgen.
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
  const hair = (from, dir, len, sag, r = 0.0013) => {
    const end = from.clone().addScaledVector(dir.clone().normalize(), len);
    const mid = from.clone().lerp(end, 0.5).add(V(0, sag * -0.35, 0.02)); // leicht nach vorn und unten gebogen
    end.y -= sag;
    const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, mid, end), 10, r, 4, false);
    const n = g.attributes.position.count;
    const root = nearest(from);
    const idx = new Uint16Array(n * 4);
    const wgt = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) {
      idx[i * 4 + k] = si.getComponent(root, k);
      wgt[i * 4 + k] = sw.getComponent(root, k);
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4));
    g.deleteAttribute('uv');
    parts.push(g);
  };
  for (const s of [-1, 1]) {
    // Schnurrhaarkissen neben der Nase: mehrere Reihen, fächern nach aussen
    const pad = [[0.03, 0.262, 0.952], [0.036, 0.25, 0.948], [0.03, 0.238, 0.945], [0.04, 0.268, 0.944], [0.043, 0.256, 0.94], [0.038, 0.243, 0.938], [0.046, 0.262, 0.934]];
    const dirs = [[1, 0.2, 0.12], [1, 0.05, 0.1], [1, -0.12, 0.05], [1, 0.32, 0.0], [1, 0.12, -0.02], [1, -0.05, -0.05], [1, 0.42, -0.1]];
    const lens = [0.19, 0.22, 0.18, 0.21, 0.23, 0.19, 0.16];
    pad.forEach((q, i) => hair(V(q[0] * s, q[1], q[2]), V(dirs[i][0] * s, dirs[i][1], dirs[i][2]), lens[i], 0.02 + (i % 3) * 0.008));
    // Tasthaare über den Augen
    hair(V(0.05 * s, 0.356, 0.925), V(0.35 * s, 1, 0.25), 0.1, -0.01, 0.0011);
    hair(V(0.06 * s, 0.354, 0.92), V(0.6 * s, 1, 0.1), 0.085, -0.005, 0.0011);
  }
  const geo = mergeGeometries(parts);
  const mat = new THREE.MeshStandardMaterial({ color: '#f6f3ee', roughness: 0.5, emissive: '#b9b4ac', emissiveIntensity: 0.15 });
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
