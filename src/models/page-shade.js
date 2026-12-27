// Schattierung der Skizzenbuch-Seiten: Bund, Blattkante, Biegung und der weiche Schatten einer fliegenden Seite.
// Hängt sich in das normale Material ein. main.js klont die Materialien beim Start (Hover) und verliert dabei
// onBeforeCompile, darum prüft shade() bei jedem Öffnen nach und hängt es wieder an.
import * as THREE from 'three';

// pro Buch: bis zu zwei fliegende Seiten. uFlap = Kanten bei z oben/unten (x innen, x aussen)
export const shadeUniforms = () => ({
  uFlap: { value: [new THREE.Vector4(), new THREE.Vector4()] },
  uFlapS: { value: [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -1)] }, // Stärke, Höhe, Blatt
});

// side: 0 Vorderseite, 1 Rückseite, 2 Deckel innen; id = Blatt; toBook: Matrix in den Raum des Rückens
export function shade(mesh, U, { R, H, side, id = -2, toBook = new THREE.Matrix4() }) {
  mesh.userData.shade ??= Object.assign((s) => {
    Object.assign(s.uniforms, U, { uPage: { value: new THREE.Vector4(R, H, side, id) }, uToBook: { value: toBook } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uToBook;\nvarying vec3 vBk;\nvarying vec2 vPg;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBk = (uToBook * vec4(position, 1.0)).xyz; vPg = uv;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        uniform vec4 uPage; uniform vec4 uFlap[2]; uniform vec3 uFlapS[2];
        varying vec3 vBk; varying vec2 vPg;`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        {
          float s = uPage.z > 1.5 ? abs(vBk.x) : (uPage.z > 0.5 ? 1.0 - vPg.x : vPg.x) * uPage.x; // Abstand vom Rücken
          float sh = 1.0 - 0.34 * exp(-s / 0.005) - 0.16 * exp(-s / 0.024); // Bund
          sh *= 1.0 - 0.1 * smoothstep(uPage.x - 0.0022, uPage.x, s); // Blattkante
          sh *= mix(0.5, 1.0, smoothstep(0.15, 0.97, abs(normal.z))); // Biegung: steile Stellen dunkler
          float low = 1.0 - smoothstep(0.016, 0.034, vBk.y); // nur was unten liegt, bekommt Schatten
          for (int i = 0; i < 2; i++) {
            if (uPage.z > 0.5 && abs(uPage.w - uFlapS[i].z) < 0.5) continue; // nicht auf sich selbst
            float k = vBk.z / uPage.y + 0.5;
            float a = mix(uFlap[i].x, uFlap[i].y, k), b = mix(uFlap[i].z, uFlap[i].w, k);
            float soft = 0.006 + uFlapS[i].y * 0.55;
            float in1 = smoothstep(a - soft * 1.3, a + soft * 0.35, vBk.x), in2 = 1.0 - smoothstep(b - soft * 0.3, b + soft * 1.7, vBk.x);
            sh *= 1.0 - uFlapS[i].x * in1 * in2 * low;
          }
          diffuseColor.rgb *= sh;
          totalEmissiveRadiance *= sh;
        }`);
  }, { toBook });
  if (mesh.material.onBeforeCompile === mesh.userData.shade) return;
  mesh.material.onBeforeCompile = mesh.userData.shade;
  mesh.material.needsUpdate = true;
}
