// Kleine Effekte für die Blender-Szene: Dampf über der Tasse, Fell für die Katze,
// Ausblick mit Tiefe hinter dem Fenster.
import * as THREE from 'three';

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

// ---------- Fell: Schalen über dem Körper (shell fur), bewegen sich mit dem Skelett ----------
// Jede Schale ist dasselbe Mesh, entlang der Normalen etwas nach aussen geschoben; ein Rauschmuster
// lässt nur einzelne «Haare» stehen, die nach aussen dünner werden.
export function addFur(skinned, { shells = 14, length = 0.011, density = 300 } = {}) {
  const geo = skinned.geometry;
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  const len = Math.max(size.x, size.y, size.z) * length;
  const made = [];
  for (let i = 1; i <= shells; i++) {
    const layer = i / shells;
    const mat = skinned.material.clone();
    mat.name = `fur-${i}`;
    mat.roughness = 1;
    mat.metalness = 0;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uLayer = { value: layer };
      sh.uniforms.uLen = { value: len };
      sh.uniforms.uDensity = { value: density };
      sh.vertexShader = sh.vertexShader.replace(
        '#include <begin_vertex>',
        /* glsl */ `vec3 transformed = position + normalize(normal) * uLen * uLayer;`,
      ).replace('void main() {', 'uniform float uLayer, uLen;\nvoid main() {');
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', /* glsl */ `uniform float uLayer, uDensity;
          float furHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main() {`)
        .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
          {
            // nur helles Fell bekommt Haare: Augen, Nase und Ohr-Inneres bleiben glatt
            float lum = dot(diffuseColor.rgb, vec3(0.333));
            float sat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
            if (lum < 0.45 || sat > 0.16) discard;
            vec2 cell = vMapUv * uDensity;
            float h = furHash(floor(cell));           // Länge dieses Haars
            float r = length(fract(cell) - 0.5) * 2.0; // Abstand zur Haarmitte
            if (h < uLayer || r > 1.15 - uLayer) discard;
            // unten dunkler (Eigenschatten), dazu jedes Haar leicht anders hell
            diffuseColor.rgb *= mix(0.5, 1.08, uLayer) * (0.9 + 0.2 * furHash(floor(cell) + 3.7));
          }`);
    };
    mat.customProgramCacheKey = () => `fur-${i}-${shells}`;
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
  // Körper darunter leicht abdunkeln, damit zwischen den Haaren Tiefe entsteht
  skinned.material.color.multiplyScalar(0.62);
  return made;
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
