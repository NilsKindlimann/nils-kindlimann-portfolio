// Farbstimmung am Desktop: läuft im ohnehin nötigen letzten Durchgang mit (OutputPass), kostet also keinen weiteren.
// Leichte Vignette, Schatten einen Hauch kühler und Lichter wärmer, dazu feines Rauschen gegen Streifen in dunklen Verläufen.
import { DETAIL } from './models/surfaces.js';

export function gradeOutput(pass) {
  if (!DETAIL) return { update() {} };
  const uAmount = { value: 1 };
  pass.uniforms.uAmount = uAmount;
  const src = pass.material.fragmentShader;
  const end = src.lastIndexOf('}');
  pass.material.fragmentShader = src.slice(0, end).replace('void main() {', 'uniform float uAmount;\nvoid main() {') + /* glsl */ `
      {
        vec3 c = gl_FragColor.rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(c, c * mix(vec3(0.985, 1.0, 1.025), vec3(1.012, 1.0, 0.985), smoothstep(0.05, 0.6, l)), uAmount);
        vec2 q = (vUv - vec2(0.5, 0.52)) * vec2(1.0, 0.85);
        c *= 1.0 - uAmount * 0.34 * smoothstep(0.4, 0.8, length(q));
        c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
        gl_FragColor.rgb = c;
      }
    }`;
  return {
    // in der Nahansicht fast aus: Bildschirme und Skizzen zeigen ihre echten Farben
    update(dt, focused) { uAmount.value += ((focused ? 0.15 : 1) - uAmount.value) * (1 - Math.exp(-dt * 4)); },
  };
}
