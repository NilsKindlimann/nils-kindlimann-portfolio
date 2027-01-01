// Feine Struktur für alle Oberflächen aus einer einzigen Textur: ein Stapel kachelnder Schichten (Holz, Leder, Leinen,
// Putz …) aus echten, gescannten Materialien (public/pbr, gepackt mit blender/pbr/tiles.py). Bis sie geladen sind, steht
// eine auf der Grafikkarte gerechnete Näherung darin. Je Bildpunkt: rg = Neigung (Normalen),
// b = Rauheit, a = Helligkeit (alles um 0.5). Aufgetragen in Metern im Objekt-Raum, ohne UVs: gleiche Körnung auf jedem
// Gegenstand, und nichts verrutscht, wenn sich etwas bewegt. In der Ferne mitteln die Mipmaps alles weg (kein Flimmern).
import { bitmap } from './pbr-maps.js';
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { patchShader } from './shader-patch.js';
import { SURF } from './props-kit.js';

// Reihenfolge = Schicht im Stapel; Kachelgrösse in Metern und Höhe des Reliefs beim Rechnen
export const LAYERS = ['wood', 'leather', 'linen', 'plaster', 'brushed', 'speckle', 'paper', 'pile', 'marble'];
const TILE = { wood: 0.62, leather: 0.17, linen: 0.3, plaster: 1.1, brushed: 0.3, speckle: 0.42, paper: 0.3, pile: 0.6, marble: 1.2 };
const size = (layer, lite) => TILE[layer] * (lite && layer === 'leather' ? 0.5 : 1); // Handy: halbe Auflösung, darum halb so gross: die Narbung bleibt scharf

const ROWS = Object.values(SURF);
let LITE = false; // gesetzt von bakeDetail

const BAKE = /* glsl */ `
  uniform int uKind;
  varying vec2 vUv;
  float h21(vec2 p) { uvec2 q = uvec2(ivec2(floor(p * 4.0))) * uvec2(1597334677u, 3812015801u); uint n = (q.x ^ q.y) * 1597334677u; n ^= n >> 15; return float((n * 2246822519u) >> 8) / 16777216.0; }
  vec2 h22(vec2 p) { float n = h21(p); return vec2(n, h21(p + n + 3.7)); }
  // Rauschen mit Periode n: kachelt an den Rändern
  float vn(vec2 p, vec2 n) {
    vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 a = mod(i, n), b = mod(i + 1.0, n);
    return mix(mix(h21(a), h21(vec2(b.x, a.y)), f.x), mix(h21(vec2(a.x, b.y)), h21(b), f.x), f.y);
  }
  float fb(vec2 uv, vec2 n) { return vn(uv * n, n) * 0.5 + vn(uv * n * 2.0 + 0.5, n * 2.0) * 0.3 + vn(uv * n * 4.0, n * 4.0) * 0.2; }
  // Abstand zu den zwei nächsten Zellpunkten (Ledernarben)
  vec2 cells(vec2 uv, float n) {
    vec2 p = uv * n, i = floor(p), f = fract(p); vec2 d = vec2(9.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y); vec2 r = g + 0.15 + 0.7 * h22(mod(i + g, n)) - f; float l = length(r);
      if (l < d.x) d = vec2(l, d.x); else if (l < d.y) d.y = l;
    }
    return d;
  }
  // x = Höhe (0…1), y = Rauheit, z = Helligkeit
  vec3 surf(vec2 uv) {
    if (uKind == 0) { // Holz: Jahrringe laufen längs (u), dazu feine Poren
      float warp = fb(uv, vec2(2.0, 5.0));
      float ring = vn(vec2(uv.x * 2.0, uv.y * 14.0 + warp * 4.0), vec2(2.0, 14.0));
      float fine = vn(uv * vec2(5.0, 90.0), vec2(5.0, 90.0));
      float pore = smoothstep(0.66, 0.9, vn(uv * vec2(14.0, 128.0) + 3.0, vec2(14.0, 128.0)));
      float t = 0.55 * ring + 0.45 * fine;
      return vec3(0.55 + 0.25 * fine - 0.5 * pore, 0.5 + 0.22 * (fine - 0.5) + 0.3 * pore, 0.5 + 0.75 * (t - 0.5) - 0.28 * pore);
    }
    if (uKind == 1) { // Leder: unregelmässige Narben, dazwischen feine Furchen
      vec2 w = uv + 0.012 * vec2(fb(uv, vec2(7.0)), fb(uv + 0.37, vec2(7.0)));
      vec2 c = cells(w, 26.0); float edge = smoothstep(0.02, 0.34, c.y - c.x);
      return vec3(edge * 0.75 + 0.18 * vn(uv * 90.0, vec2(90.0)), 0.5 + 0.35 * (0.6 - edge), 0.5 + 0.22 * (edge - 0.7));
    }
    if (uKind == 2) { // Leinen: Kette und Schuss, einzelne Fäden dicker
      vec2 n = vec2(22.0); vec2 p = uv * n; vec2 i = floor(p), f = fract(p) - 0.5;
      float over = mod(i.x + i.y, 2.0);
      float tx = 0.7 + 0.3 * vn(vec2(uv.y * 8.0, i.x + 0.5), vec2(8.0, 22.0)), ty = 0.7 + 0.3 * vn(vec2(uv.x * 8.0, i.y + 0.5) + 4.0, vec2(8.0, 22.0));
      float a = tx * sqrt(max(0.0, 1.0 - f.x * f.x * 4.4)) * (over > 0.5 ? 1.0 - 1.6 * f.y * f.y : 0.55 + 1.2 * f.y * f.y);
      float b = ty * sqrt(max(0.0, 1.0 - f.y * f.y * 4.4)) * (over < 0.5 ? 1.0 - 1.6 * f.x * f.x : 0.55 + 1.2 * f.x * f.x);
      float h = max(a, b); return vec3(h, 0.55, 0.5 + 0.5 * (h - 0.72) + 0.12 * (vn(uv * 44.0, vec2(44.0)) - 0.5));
    }
    if (uKind == 3) { // Putz: gerollt, weich, mit grossen Wolken
      float s = fb(uv, vec2(34.0)); float b = fb(uv, vec2(3.0));
      return vec3(0.75 * s + 0.25 * vn(uv * 120.0, vec2(120.0)), 0.5 + 0.2 * (b - 0.5), 0.5 + 0.22 * (b - 0.5) + 0.08 * (s - 0.5));
    }
    if (uKind == 4) { // gebürstetes Metall: Schliff längs
      float a = vn(uv * vec2(3.0, 128.0), vec2(3.0, 128.0)), b = vn(uv * vec2(7.0, 64.0) + 2.0, vec2(7.0, 64.0));
      float s = 0.6 * a + 0.4 * b; return vec3(s, 0.5 + 0.7 * (s - 0.5) + 0.25 * (fb(uv, vec2(3.0)) - 0.5), 0.5 + 0.1 * (s - 0.5));
    }
    if (uKind == 5) { // Glasur, Kunststoff: fast glatt, Sprenkel, leichte Fingerspuren in der Rauheit
      float s = smoothstep(0.78, 0.9, vn(uv * 60.0, vec2(60.0))); float b = fb(uv, vec2(5.0));
      return vec3(0.6 * b + 0.12 * vn(uv * 110.0, vec2(110.0)), 0.5 + 0.55 * (b - 0.5), 0.5 - 0.22 * s + 0.08 * (b - 0.5));
    }
    if (uKind == 6) { // Papier: Fasern
      float a = fb(uv, vec2(40.0)); return vec3(a, 0.5, 0.5 + 0.12 * (a - 0.5) + 0.08 * (fb(uv, vec2(4.0)) - 0.5));
    }
    if (uKind == 7) { // Flor: Teppich, Samt, Filz
      float a = vn(uv * 64.0, vec2(64.0)), b = fb(uv, vec2(9.0)); return vec3(0.7 * a + 0.3 * b, 0.55, 0.5 + 0.5 * (a - 0.5) + 0.3 * (b - 0.5));
    }
    // Marmor: Adern, poliert
    float w = fb(uv, vec2(3.0)) + 0.5 * fb(uv + 0.3, vec2(7.0));
    float v = 1.0 - smoothstep(0.0, 0.09, abs(fract(uv.x * 2.0 + uv.y + w * 1.6) - 0.5) * (0.5 + fb(uv, vec2(5.0))));
    float v2 = 1.0 - smoothstep(0.0, 0.05, abs(fract(uv.x - uv.y * 2.0 + w * 2.3) - 0.5));
    return vec3(0.5, 0.5 + 0.15 * v, 0.56 - 0.5 * v - 0.2 * v2 + 0.12 * (fb(uv, vec2(4.0)) - 0.5));
  }
  void main() {
    const float e = 1.0 / 256.0;
    vec3 s = surf(vUv);
    float relief = uKind == 2 || uKind == 1 ? 1.5 : uKind == 8 ? 0.0 : 2.2;
    float dx = (surf(vUv + vec2(e, 0.0)).x - surf(vUv - vec2(e, 0.0)).x) * relief;
    float dy = (surf(vUv + vec2(0.0, e)).x - surf(vUv - vec2(0.0, e)).x) * relief;
    vec2 n = -vec2(dx, dy) / sqrt(1.0 + dx * dx + dy * dy);
    gl_FragColor = vec4(n * 0.5 + 0.5, s.y, s.z);
  }`;

const shared = { tDetail: { value: null }, uDetailK: { value: 1 } };
// Umgebungslicht: Aufnahme des Zimmers (mal gain) plus ein gleichmässiger Anteil, den mehrfaches Zurückwerfen bringt
export const AMBIENT = { uAmbGain: { value: 1.4 }, uAmbFill: { value: new THREE.Color(0) }, uEnvK: { value: 1 }, uAmbRoom: { value: 0.5 } };

/** Stapel rechnen (einmal, wenige Millisekunden). lite = halbe Auflösung */
export function bakeDetail(renderer, { lite = false } = {}) {
  LITE = !!lite;
  const S = lite ? 256 : 512;
  const rt = new THREE.WebGLArrayRenderTarget(S, S, LAYERS.length, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: lite ? 2 : 8 });
  const mat = new THREE.ShaderMaterial({ uniforms: { uKind: { value: 0 } }, fragmentShader: BAKE, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', depthTest: false, depthWrite: false, toneMapped: false });
  const quad = new FullScreenQuad(mat);
  const prev = renderer.getRenderTarget();
  LAYERS.forEach((_, i) => { mat.uniforms.uKind.value = i; renderer.setRenderTarget(rt, i); quad.render(renderer); });
  renderer.setRenderTarget(prev);
  quad.dispose();
  mat.dispose();
  shared.tDetail.value = rt.texture;
  target = rt;
}
let target = null;
// Ein Blatt (vier graue Felder: Neigung x, y | Rauheit, Helligkeit) in eine Schicht des Stapels legen
const UNPACK = /* glsl */ `
  uniform sampler2D tSheet; uniform int uS;
  float at(ivec2 p) { return texelFetch(tSheet, p, 0).r; }
  void main() {
    ivec2 p = ivec2(int(gl_FragCoord.x), uS - 1 - int(gl_FragCoord.y));
    gl_FragColor = vec4(at(p), at(p + ivec2(uS, 0)), at(p + ivec2(0, uS)), at(p + uS));
  }`;
/** Gescannte Schichten laden und einsetzen, eine nach der andern. Was fehlt, bleibt gerechnet */
export async function loadScans(renderer, wait = () => Promise.resolve()) {
  if (!target) return;
  const S = target.width;
  const tex = new THREE.Texture();
  Object.assign(tex, { flipY: false, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const mat = new THREE.ShaderMaterial({ uniforms: { tSheet: { value: tex }, uS: { value: S } }, fragmentShader: UNPACK, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', depthTest: false, depthWrite: false, toneMapped: false });
  const quad = new FullScreenQuad(mat);
  const sheets = LAYERS.map((name) => bitmap(`${import.meta.env.BASE_URL}pbr/${name}-${S}.webp`));
  sheets.forEach((p) => p.catch(() => {}));
  for (let i = 0; i < LAYERS.length; i++) {
    try {
      tex.image = await sheets[i];
      await wait();
      tex.needsUpdate = true;
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(target, i);
      quad.render(renderer);
      renderer.setRenderTarget(prev);
      tex.image.close();
    } catch (e) { console.warn(`[pbr] ${LAYERS[i]} fehlt`, e); }
  }
  tex.dispose();
  quad.dispose();
  mat.dispose();
}
export const setDetail = (on) => { shared.uDetailK.value = on ? 1 : 0; };

// Licht hinter dünnen Dingen (Vorhang, Blätter): Richtung zur Sonne, Farbe; Ort und Farbe der Tischlampe
export const THROUGH = {
  uSunTo: { value: new THREE.Vector3(0, 0, -1) }, uSunCol: { value: new THREE.Color(0) },
  uLampAtW: { value: new THREE.Vector3() }, uLampColW: { value: new THREE.Color(0) },
};

/**
 * layer = Name aus LAYERS · bump, rough, tone = Stärke · turn = Maserung um 90° drehen · leather = die Einlage der
 * Tischplatte bekommt Leder statt Holz (beides ist ein einziges Material) · thin = Anteil Licht, der hindurchscheint
 * byUv = UVs in Metern statt Projektion: die Maserung läuft mit dem Brett (Raummöbel aus blender/room/kit.mjs)
 * mixed = Oberfläche je Eckpunkt (Attribut aSurf → Tabelle SURF in props-kit.js), für Kleinteile
 * ao = gebackene Verschattung dunkelt auch direktes Licht etwas ab · ambient = Anteil Umgebungslicht,
 * -1 = Raum mit gebackenem Licht (uAmbRoom, folgt in look.js dem Licht)
 */
export function addDetail(mat, { layer, bump = 0.5, rough = 0.3, tone = 0.4, tile, turn = false, leather = false, thin = 0, ambient = 1, mixed = false, byUv = false }, lite = LITE) {
  const u = {
    uDet: { value: new THREE.Vector4(mixed ? 0 : LAYERS.indexOf(layer), mixed ? 1 : 1 / (tile ?? size(layer, lite)), bump * (lite ? 0.6 : 1), rough * (lite ? 0.6 : 1)) },
    uDet2: { value: new THREE.Vector4(tone, turn ? 1 : 0, thin, ambient) },
  };
  const flags = `${lite ? 'l' : ''}${leather ? 'L' : ''}${thin ? 't' : ''}${mixed ? 'm' : ''}${byUv ? 'u' : ''}`;
  const vec = (f) => `vec4[${ROWS.length}](${ROWS.map((s) => `vec4(${f(s).map((x) => (+x).toFixed(4)).join(', ')})`).join(', ')})`; // Tabelle als Konstante
  return patchShader(mat, `detail-${flags}`, (sh) => {
    Object.assign(sh.uniforms, u, shared, AMBIENT, thin ? THROUGH : null);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', `varying vec3 vDetP; varying vec3 vDetN;${mixed ? ' attribute float aSurf; flat varying int vSurf;' : ''}${byUv ? ' varying vec2 vDetUv;' : ''}${leather ? ' varying vec2 vDetL;' : ''}${thin ? ' varying vec3 vDetW; varying vec3 vDetWN;' : ''}\nvoid main() {`)
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        {
          mat4 dm = modelMatrix;
          #ifdef USE_INSTANCING
            dm = dm * instanceMatrix;
          #endif
          vec3 ds = vec3(length(dm[0].xyz), length(dm[1].xyz), length(dm[2].xyz));
          vDetP = position * ds; // Meter
          ${mixed ? 'vSurf = int(aSurf + 0.5);' : ''}${byUv ? 'vDetUv = uv;' : ''}
          ${leather ? 'vDetL = position.xz;' : ''}
          vDetN = normal / max(ds, vec3(1e-5));
          #ifdef USE_INSTANCING
            vDetP += instanceMatrix[3].xyz; // jede Kopie bekommt eine andere Stelle
          #endif
          ${thin ? 'vDetW = (dm * vec4(transformed, 1.0)).xyz; vDetWN = mat3(dm) * objectNormal;' : ''}
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', /* glsl */ `
        varying vec3 vDetP; varying vec3 vDetN;${leather ? ' varying vec2 vDetL;' : ''}
        uniform highp sampler2DArray tDetail;
        uniform float uDetailK, uAmbGain, uEnvK, uAmbRoom; uniform vec3 uAmbFill; uniform vec4 uDet, uDet2;
        uniform mat3 normalMatrix;
        ${thin ? 'varying vec3 vDetW; varying vec3 vDetWN; uniform vec3 uSunTo, uSunCol, uLampAtW, uLampColW;' : ''}
        vec3 detN; float detR; ${byUv ? 'varying vec2 vDetUv;' : ''}
        ${mixed ? `flat varying int vSurf; vec2 detBase;
        const vec4 SURF_A[${ROWS.length}] = ${vec(([l, t, b, r]) => [LAYERS.indexOf(l), 1 / t, b, r])};
        const vec4 SURF_B[${ROWS.length}] = ${vec(([, , , , tone, r, m, q]) => [tone, r, m, q])};` : ''}
        // Projektion entlang der Achsen; auf dem Handy nur die stärkste, sonst weich überblendet
        void detailAt(float kind, float scale, inout vec4 diffuseColor) {
          vec3 n = normalize(vDetN), a = abs(n), p = vDetP * scale, dx = dFdx(p), dy = dFdy(p);
          vec3 w = ${lite ? 'step(a.yzx, a) * step(a.zxy, a)' : 'pow(a, vec3(6.0))'}; w /= max(w.x + w.y + w.z, 1e-4);
          vec4 sum = vec4(0.0); detN = vec3(0.0);
          ${mixed ? 'vec4 sa = SURF_A[vSurf], sb = SURF_B[vSurf]; bool t = sb.w > 0.5; float kBump = sa.z * uDet.z, kRough = sa.w * uDet.w, kTone = sb.x * uDet2.x;' : 'bool t = uDet2.y > 0.5; float kBump = uDet.z, kRough = uDet.w, kTone = uDet2.x;'}
          #define DET(W, U, V, DUX, DUY, DVX, DVY, AX, AY) if (W > 0.06) { vec4 s = (t ? textureGrad(tDetail, vec3(V, U, kind), vec2(DVX, DUX), vec2(DVY, DUY)) : textureGrad(tDetail, vec3(U, V, kind), vec2(DUX, DVX), vec2(DUY, DVY))) - 0.5; sum += s * W; vec2 q = t ? s.yx : s.xy; detN += (AX * q.x + AY * q.y) * W; }
          DET(w.x, p.z, p.y, dx.z, dy.z, dx.y, dy.y, vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0))
          DET(w.y, p.x, p.z, dx.x, dy.x, dx.z, dy.z, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0))
          DET(w.z, p.x, p.y, dx.x, dy.x, dx.y, dy.y, vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0))
          detN *= 2.0 * kBump * uDetailK; detR = sum.b * kRough * uDetailK;
          diffuseColor.rgb *= max(0.0, 1.0 + sum.a * kTone * uDetailK);
        }
        ${byUv ? /* glsl */ `void detailUv(inout vec4 diffuseColor) {
          vec4 s = texture(tDetail, vec3(vDetUv * uDet.y, uDet.x)) - 0.5;
          vec3 n = normalize(vDetN), q0 = dFdx(vDetP), q1 = dFdy(vDetP);
          vec2 a = dFdx(vDetUv), b = dFdy(vDetUv);
          vec3 u = cross(q1, n) * a.x + cross(n, q0) * b.x, v = cross(q1, n) * a.y + cross(n, q0) * b.y;
          float l = max(dot(u, u), dot(v, v));
          detN = (u * s.x + v * s.y) * (l > 0.0 ? inversesqrt(l) : 0.0) * 2.0 * uDet.z * uDetailK;
          detR = s.b * uDet.w * uDetailK;
          diffuseColor.rgb *= max(0.0, 1.0 + s.a * uDet2.x * uDetailK);
        }` : ''}
        void main() {`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        ${leather ? `{
          // Einlage der Tischplatte: Rechteck in Koordinaten des Modells (Handy und Desktop strecken den Tisch verschieden)
          bool hide = abs(vDetL.x) < 0.87 && abs(vDetL.y) < 0.335 && normalize(vDetN).y > 0.8;
          detailAt(hide ? ${LAYERS.indexOf('leather')}.0 : uDet.x, hide ? ${(1 / size('leather', lite)).toFixed(3)} : uDet.y, diffuseColor);
          if (hide) {
            detN *= ${lite ? "9.0" : "3.0"}; // die Narbung darf deutlicher sein als die Maserung des Holzes
            #ifndef USE_ROUGHNESSMAP // ohne echte Karte: abgegriffene, stumpfere Stellen, weich und viel grösser als die Narben
              detR += (textureLod(tDetail, vec3(vDetP.xz * 1.3, ${LAYERS.indexOf('speckle')}.0), ${lite ? '3.0' : '4.0'}).b - 0.5) * 0.5 * uDetailK;
            #endif
          }
        }` : mixed ? `{
          detailAt(SURF_A[vSurf].x, SURF_A[vSurf].y, diffuseColor);
          // Gebrauch: grosse, weiche Flecken heller, dunkler, stumpfer. Jedes Ding liegt an einer andern Stelle und altert anders
          float age = textureLod(tDetail, vec3(vDetP.xy * 1.9 + vDetP.z * 1.3, ${LAYERS.indexOf('speckle')}.0), ${lite ? '3.0' : '4.0'}).b - 0.5;
          diffuseColor.rgb *= 1.0 + age * 0.9 * uDetailK; detR += age * 0.5 * uDetailK; detBase = SURF_B[vSurf].yz;
        }` : byUv ? 'detailUv(diffuseColor);' : 'detailAt(uDet.x, uDet.y, diffuseColor);'}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>${mixed ? '\n metalnessFactor = detBase.y;' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(${mixed ? 'detBase.x' : 'roughnessFactor'} + detR, 0.06, 1.0);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + normalMatrix * detN * faceDirection);')
      // Umgebung spiegelt voll, hellt aber nur gedämpft auf: das Grundlicht kommt schon von hemi und fill
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
          iblIrradiance = (mix(vec3(dot(iblIrradiance, vec3(0.2126, 0.7152, 0.0722))), iblIrradiance, 0.55) * uAmbGain * uEnvK + uAmbFill * (0.8 + 0.2 * normal.y)) * (uDet2.w < 0.0 ? uAmbRoom : uDet2.w);
          radiance *= uEnvK;
        #endif`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        #ifdef USE_AOMAP
          reflectedLight.directDiffuse *= mix(1.0, ambientOcclusion, 0.6);
          reflectedLight.directSpecular *= ambientOcclusion;
        #endif
        ${thin ? `{
          vec3 wn = normalize(vDetWN) * faceDirection;
          vec3 l = uLampAtW - vDetW; float d2 = dot(l, l) + 0.02;
          vec3 back = uSunCol * max(0.0, dot(-wn, uSunTo) * 0.7 + 0.3) + uLampColW * max(0.0, dot(-wn, l) / sqrt(d2)) / d2;
          reflectedLight.directDiffuse += diffuseColor.rgb * diffuseColor.rgb * back * uDet2.z; // Farbe zweimal: Licht geht durch den Stoff
        }` : ''}`);
  });
}
