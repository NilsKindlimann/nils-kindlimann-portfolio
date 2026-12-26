// Leben am Fenster: der Vorhang bewegt sich im leisen Luftzug und schwingt nach dem Ziehen nach,
// in der Stadt flackern einzelne Lichter, und bei Regen laufen Tropfen über die Scheibe (Schnee sammelt sich am Rand).
// Alles in den Shadern: keine neuen Texturen ausser einer kleinen Lichtermaske, keine zusätzlichen Canvas-Uploads.
import * as THREE from 'three';

const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Material anpassen, ohne dass der Eingriff beim Klonen (Hover) verloren geht
function patch(mat, key, fn) {
  mat.onBeforeCompile = fn;
  mat.customProgramCacheKey = () => key;
  mat.clone = function () {
    const c = THREE.Material.prototype.clone.call(this);
    patch(c, key, fn);
    return c;
  };
}

// ---------- Vorhang ----------
// Verschiebung in Weltrichtung nach dem Skelett/der Matrix: oben an der Stange fest, unten am meisten.
function swayCurtain(mat, side, uni) {
  patch(mat, `curtain-${side}`, (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', `uniform float uSwayT, uSwayAmp, uSwayLag;\nvoid main() {`)
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        {
          vec4 w = modelMatrix * vec4(transformed, 1.0);
          float k = clamp((0.92 - w.y) / 0.9, 0.0, 1.0);
          float t = uSwayT;
          float a = sin(t * 0.62 + w.x * 5.0 + k * 1.6) * 0.6 + sin(t * 1.07 + w.x * 11.0 + ${side.toFixed(1)}) * 0.4;
          vec3 o = vec3(a * 0.35, 0.0, 0.5 + 0.5 * a) * uSwayAmp * k * k;
          o.x += uSwayLag * ${(-side).toFixed(1)} * k * k;
          mvPosition.xyz += (viewMatrix * vec4(o, 0.0)).xyz;
          gl_Position = projectionMatrix * mvPosition;
        }`);
  });
  mat.needsUpdate = true;
}

// ---------- Lichtermaske: einzelne warme Punkte im Nachtfoto finden ----------
// Nur kleine, einzeln stehende Lichter (Fenster, Laternen). Grosse beleuchtete Flächen wie das Grossmünster bleiben ruhig.
const MW = 192;
const MH = 128;
export function lightMask(img, draw) {
  const c = document.createElement('canvas');
  c.width = MW;
  c.height = MH;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  draw(ctx, img, MW, MH);
  const px = ctx.getImageData(0, 0, MW, MH).data;
  const lum = (x, y) => { const i = (Math.min(MH - 1, Math.max(0, y)) * MW + Math.min(MW - 1, Math.max(0, x))) * 4; return px[i] * 0.4 + px[i + 1] * 0.45 + px[i + 2] * 0.15; };
  const out = new Uint8Array(MW * MH * 4);
  const found = [];
  for (let y = 4; y < MH - 4; y++) for (let x = 4; x < MW - 4; x++) {
    const l = lum(x, y);
    const i = (y * MW + x) * 4;
    if (l < 105 || px[i] < px[i + 2] * 1.25) continue;
    let ring = 0;
    for (let k = 0; k < 12; k++) ring += lum(Math.round(x + Math.cos(k / 1.91) * 4), Math.round(y + Math.sin(k / 1.91) * 4));
    if (l > (ring / 12) * 1.9 && !found.some((f) => Math.hypot(f.x - x, f.y - y) < 5)) found.push({ x, y, l });
  }
  found.sort((a, b) => b.l - a.l);
  found.slice(0, 40).forEach((f, n) => {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const i = ((MH - 1 - (f.y + dy)) * MW + f.x + dx) * 4; // Texturen stehen Kopf
      out[i] = Math.max(out[i], Math.round(255 * Math.max(0, 1 - Math.hypot(dx, dy) / 2.6)));
      out[i + 1] = (n * 97) % 256; // Zufallsphase
    }
  });
  const t = new THREE.DataTexture(out, MW, MH);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Uniforms, die sich Ausblick und Scheibe teilen (window.js füllt sie) */
export function windowUniforms() {
  return {
    uLights: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) },
    uLifeT: { value: 0 },
    uNight: { value: 0 },
    uRain: { value: 0 },
    uSnow: { value: 0 },
  };
}

function twinkle(mat, uni) {
  patch(mat, 'city-lights', (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform sampler2D uLights; uniform float uLifeT, uNight;\nvoid main() {')
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
        {
          vec4 l = texture2D(uLights, vMapUv);
          float ph = floor(l.g * 255.0 + 0.5);
          float s = fract(ph * 0.6180339);
          // die meisten flimmern nur leicht (Luft), jedes vierte geht für eine Weile aus
          float shimmer = 0.16 * sin(uLifeT * (2.0 + s * 3.0) + ph) * sin(uLifeT * 1.3 + ph * 1.7);
          float off = step(0.72, s) * smoothstep(0.25, 0.32, sin(uLifeT * (0.1 + s * 0.09) + ph));
          diffuseColor.rgb *= 1.0 + l.r * uNight * (shimmer + 0.12 - 0.72 * off);
        }`);
  });
  mat.needsUpdate = true;
}

// ---------- Scheibe ----------
function makeGlass(opening, tex, uni) {
  const { cx, y0, y1, halfW, z } = opening;
  const w = halfW * 2;
  const h = y1 - y0;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
    uniforms: { ...uni, tView: { value: tex }, uAspect: { value: h / w } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D tView;
      uniform float uAspect, uLifeT, uRain, uSnow, uNight;
      float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n1(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y);
      }
      // Ein Raster Tropfen: xy = Neigung der Tropfenoberfläche, z = Deckung
      vec3 still(vec2 p, float dens) {
        vec2 id = floor(p), f = fract(p) - 0.5;
        float a = h1(id), b = h1(id + 7.7);
        vec2 c = (vec2(a, b) - 0.5) * 0.6;
        float life = fract(b * 9.0 + uLifeT * 0.03);
        float r = (0.08 + 0.2 * a * a) * smoothstep(0.0, 0.1, life) * (1.0 - smoothstep(0.8, 1.0, life)) * step(1.0 - dens, h1(id + 3.1));
        vec2 q = (f - c) / max(r, 0.001);
        float d = length(q);
        return vec3(q, 1.0 - smoothstep(0.75, 1.0, d));
      }
      // laufende Tropfen: gleiten ruckweise nach unten und ziehen eine dünne Spur
      vec3 run(vec2 p) {
        vec2 g = vec2(9.0, 1.6);
        float col = floor(p.x * g.x);
        float s = h1(vec2(col, 4.0));
        float t = uLifeT * (0.05 + 0.07 * s) + s * 11.0;
        t += 0.09 * sin(t * 9.0);                      // stockt und rutscht
        float y = p.y * g.y + t;
        float row = floor(y);
        float on = step(0.45, h1(vec2(col, row)));
        vec2 f = vec2(fract(p.x * g.x) - 0.5, fract(y) - 0.18);
        float wob = (n1(vec2(p.y * 14.0, col)) - 0.5) * 0.35;
        f.x -= wob + (s - 0.5) * 0.3;
        vec2 q = vec2(f.x / g.x, f.y / g.y) / 0.0125;
        q.y *= f.y > 0.0 ? 0.62 : 1.0;
        float head = (1.0 - smoothstep(0.75, 1.0, length(q))) * on;
        float trail = (1.0 - smoothstep(0.2, 0.5, abs(q.x))) * smoothstep(0.0, 0.05, f.y) * (1.0 - smoothstep(0.1, 0.7, f.y)) * on * 0.45;
        return head > trail ? vec3(q, head) : vec3(q.x * 1.6, 0.0, trail);
      }
      void main() {
        vec2 p = vec2(vUv.x, vUv.y * uAspect);
        vec3 col = vec3(0.0);
        float a = 0.0;
        if (uRain > 0.01) {
          vec3 d = still(p * 34.0, 0.55 * uRain);
          vec3 d2 = still(p * 17.0 + 5.3, 0.35 * uRain);
          vec3 d3 = run(p); d3.z *= uRain;
          if (d2.z > d.z) d = d2;
          if (d3.z > d.z) d = d3;
          // Tropfen sind kleine Linsen: der Ausblick steht darin auf dem Kopf
          vec2 uv = vec2(0.44, 0.5) + (vUv - 0.5) * vec2(0.32, 0.6) - d.xy * vec2(0.1, 0.16);
          col = texture2D(tView, uv).rgb;
          float rim = smoothstep(0.45, 1.0, length(d.xy));
          col *= 1.12 - 0.5 * rim * smoothstep(-0.2, 0.8, d.y);
          col += (1.0 - smoothstep(0.1, 0.32, length(d.xy - vec2(-0.35, 0.4)))) * mix(0.5, 0.22, uNight);
          a = d.z * 0.85;
        }
        if (uSnow > 0.01) {
          // Schnee sammelt sich am unteren Rand, in den Ecken höher; darüber ein Hauch Beschlag
          float e = abs(vUv.x - 0.5) * 2.0;
          float top = 0.018 + 0.03 * e * e * e + 0.012 * n1(vec2(vUv.x * 16.0, 2.0)) + 0.004 * n1(vec2(vUv.x * 70.0, 5.0));
          float s = 1.0 - smoothstep(top - 0.006, top + 0.003, vUv.y);
          float mist = (1.0 - smoothstep(0.0, 0.26 + 0.1 * e, vUv.y)) * 0.2 * (0.6 + 0.4 * n1(p * 30.0));
          vec3 snow = mix(vec3(0.93, 0.95, 0.98), vec3(0.27, 0.31, 0.42), uNight) * (0.86 + 0.14 * smoothstep(0.0, top, vUv.y));
          col = mix(snow * 0.9, snow, s);
          a = max(s * 0.96, mist) * uSnow;
        }
        if (a < 0.004) discard;
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`,
  }));
  m.position.set(cx, (y0 + y1) / 2, z + 0.012);
  m.name = 'window-glass';
  m.visible = false;
  m.renderOrder = -0.4;
  m.raycast = () => {};
  m.userData.fx = true;
  return m;
}

/**
 * Bringt Vorhang, Ausblick und Scheibe des Blender-Fensters zum Leben.
 * coded = gecodetes Fenster (Träger der Logik), view = Ausblick aus makeDeepView, panels = [{ m, side }]
 */
export function livelyWindow(coded, { view, opening, tex, panels }) {
  const uni = coded.userData.life;
  if (!uni) return;
  twinkle(view.material, uni);
  const glass = makeGlass(opening, tex, uni);
  coded.add(glass);
  const sway = { uSwayT: { value: 0 }, uSwayAmp: { value: 0.009 }, uSwayLag: { value: 0 } };
  for (const { m, side } of panels) m.traverse((o) => { if (o.isMesh) swayCurtain(o.material, side, sway); });

  // Nachschwingen: gedämpfte Feder, angestossen von der Bewegung des Vorhangs
  let last = coded.userData.getCurtain();
  let x = 0;
  let v = 0;
  const update = coded.userData.update;
  coded.userData.update = (dt) => {
    update(dt);
    glass.visible = uni.uRain.value > 0.01 || uni.uSnow.value > 0.01;
    if (calm.matches) { sway.uSwayAmp.value = 0; sway.uSwayLag.value = 0; return; }
    sway.uSwayT.value += dt;
    const open = coded.userData.getCurtain();
    v += (open - last) * 0.9;
    last = open;
    v += (-46 * x - 3.4 * v) * dt;
    x += v * dt;
    sway.uSwayLag.value = Math.max(-0.07, Math.min(0.07, x * 0.6));
  };
}
