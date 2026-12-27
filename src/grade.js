// Farbstimmung am Desktop: läuft im ohnehin nötigen letzten Durchgang mit (OutputPass), kostet also keinen weiteren.
// Setzt zusammen, was post-fx.js aus der Tiefe gerechnet hat (Verschattung, Licht im Dunst), verwischt in Kamerafahrten
// und stimmt am Schluss die Farben ab: Schatten einen Hauch kühler, Lichter wärmer, sauberes Schwarz, Vignette, feines Korn.
import * as THREE from 'three';
import { DETAIL } from './models/surfaces.js';

export function gradeOutput(pass, { camera, fx } = {}) {
  if (!DETAIL) return { update() {}, uniforms: {} };
  const u = {
    uAmount: { value: 1 }, uVignette: { value: 1 }, uTime: { value: 0 },
    tFx: { value: fx?.target.texture ?? null }, tZ: { value: null }, uZ: { value: new THREE.Vector2() }, uFxPx: { value: new THREE.Vector2() },
    uAoK: { value: 0 }, uLampHaze: { value: new THREE.Color(0) }, uBeamHaze: { value: new THREE.Color(0) },
    uBlur: { value: 0 }, uTan: { value: new THREE.Vector2() }, uCamW: { value: new THREE.Matrix4() }, uWas: { value: new THREE.Matrix4() },
  };
  Object.assign(pass.uniforms, u);
  const src = pass.material.fragmentShader;
  const end = src.lastIndexOf('}');
  pass.material.fragmentShader = src.slice(0, end)
    .replace('void main() {', /* glsl */ `
      uniform float uAmount, uVignette, uTime, uAoK, uBlur;
      uniform sampler2D tFx, tZ; uniform vec2 uFxPx, uTan, uZ; uniform vec3 uLampHaze, uBeamHaze; uniform mat4 uCamW, uWas;
      float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      vec4 look() {
        vec4 c = texture2D(tDiffuse, vUv);
        vec4 mid = vec4(0.0, 0.0, 0.0, uZ.y / (texture2D(tZ, vUv).r * 2.0 - 1.0 + uZ.x)); // Tiefe in voller Auflösung: scharfe Kanten
        if (uBlur > 0.0) { // nur Kamera: wo war dieser Punkt im letzten Bild?
          vec4 w = uCamW * vec4((vUv * 2.0 - 1.0) * uTan * mid.a, -mid.a, 1.0);
          vec4 q = uWas * w;
          vec2 v = (vUv - (q.xy / q.w * 0.5 + 0.5)) * uBlur;
          v *= min(1.0, 0.011 / max(length(v), 1e-5));
          float j = ign(gl_FragCoord.xy) - 0.5;
          for (int i = 1; i < 8; i++) c += texture2D(tDiffuse, vUv - v * ((float(i) + j) / 8.0 - 0.5));
          c /= 8.0;
        }
        if (uAoK + uLampHaze.r + uBeamHaze.r + uBeamHaze.b > 0.0) {
          vec3 s = vec3(0.0); float n = 0.0;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { // glätten, aber nicht über Kanten
            vec4 t = texture2D(tFx, vUv + vec2(x, y) * uFxPx);
            float w = 1.0 / (0.02 + abs(t.a - mid.a) * 8.0 / max(mid.a, 0.05));
            s += t.rgb * w; n += w;
          }
          s /= n;
          float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
          c.rgb *= mix(1.0, s.r, uAoK * (1.0 - 0.6 * smoothstep(0.25, 1.0, l))); // direktes helles Licht bleibt
          c.rgb += uLampHaze * s.g + uBeamHaze * s.b;
        }
        return c;
      }
      void main() {`)
    .replace(/gl_FragColor\s*=\s*texture2D\(\s*tDiffuse,\s*vUv\s*\);/, 'gl_FragColor = look();') + /* glsl */ `
      {
        vec3 c = gl_FragColor.rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(c, c * mix(vec3(0.97, 1.0, 1.04), vec3(1.022, 1.0, 0.972), smoothstep(0.04, 0.6, l)), uAmount);
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.05 * uAmount); // etwas mehr Kontrast, Schwarz bleibt Schwarz
        vec2 q = (vUv - vec2(0.5, 0.52)) * vec2(1.0, 0.85);
        c *= 1.0 - uAmount * uVignette * 0.3 * smoothstep(0.34, 0.82, length(q));
        float g = ign(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5;
        c += g / 255.0 + g * 0.012 * uAmount * (1.0 - l); // gegen Streifen, dazu ein Hauch Korn in den Schatten
        gl_FragColor.rgb = c;
      }
    }`;
  if (fx) fx.depthOut = u.tZ; // Tiefe dieses Bildes: die beiden Puffer wechseln sich ab
  const vp = new THREE.Matrix4();
  let calm = 0;
  return {
    uniforms: u,
    // in der Nahansicht fast aus: Bildschirme und Skizzen zeigen ihre echten Farben
    update(dt, focused, { blur = 0 } = {}) {
      u.uAmount.value += ((focused ? 0.15 : 1) - u.uAmount.value) * (1 - Math.exp(-dt * 4));
      u.uTime.value += dt;
      if (!fx) return;
      u.uZ.value.set(camera.projectionMatrix.elements[10], camera.projectionMatrix.elements[14]);
      u.uFxPx.value.set(1 / fx.target.width, 1 / fx.target.height);
      camera.updateMatrixWorld();
      u.uTan.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]);
      u.uCamW.value.copy(camera.matrixWorld);
      vp.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
      calm += (blur - calm) * (1 - Math.exp(-dt * 10));
      // Verschluss 1/140 s, unabhängig von der Bildrate
      u.uBlur.value = calm > 0.02 && dt > 0 ? calm * Math.min(1, 0.007 / dt) : 0;
      if (this.was) u.uWas.value.copy(this.was); else this.was = new THREE.Matrix4();
      this.was.copy(vp);
      if (!this.old) { this.old = true; u.uWas.value.copy(vp); }
    },
  };
}
