// Schattenkarten nur neu zeichnen, wenn sich etwas bewegt hat. Vorher liefen sie jedes Bild: die Tischlampe allein sind
// sechs Durchgänge. Hope atmet immer, das genügt mit 12 Bildern pro Sekunde; springt sie, zählt jedes Bild.
export function createShadowCare({ scene, lights, cat }) {
  const casters = [];
  scene.traverse((o) => { if (o.isMesh && o.castShadow) casters.push(o); });
  const seen = new Float64Array(casters.length * 6);
  const catAt = new Float64Array(3);
  let rest = 0;
  for (const l of lights) { l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; }
  const redraw = () => { for (const l of lights) if (l.intensity > 0.002) l.shadow.needsUpdate = true; };
  const was = lights.map(() => false);
  return {
    redraw,
    update(dt) {
      let moved = false;
      casters.forEach((o, n) => {
        const e = o.matrixWorld.elements;
        const i = n * 6;
        let on = o.visible;
        for (let p = o.parent; on && p; p = p.parent) on = p.visible;
        // Ort plus drei Werte der Drehung/Grösse genügen
        const v = [e[12], e[13], e[14], e[0] + e[5] * 1.7, e[2] + e[9] * 1.3, on ? 1 : 0];
        for (let k = 0; k < 6; k++) if (Math.abs(seen[i + k] - v[k]) > 2e-5) { seen[i + k] = v[k]; if (!o.isSkinnedMesh) moved = true; }
      });
      if (cat) {
        const e = cat.matrixWorld.elements;
        for (let k = 0; k < 3; k++) if (Math.abs(catAt[k] - e[12 + k]) > 2e-5) { catAt[k] = e[12 + k]; moved = true; }
      }
      lights.forEach((l, i) => { const on = l.intensity > 0.002; if (on && !was[i]) moved = true; was[i] = on; }); // gerade angegangen
      rest += dt;
      if (moved || rest > 0.083) { rest = 0; redraw(); }
    },
  };
}

// Breiter Halbschatten: three.js tastet 5 Punkte ab, für ein Fenster als Lichtquelle braucht es mehr und einen grösseren
// Radius (shadow.radius). Je Bildpunkt anders gedreht; mit 12 Punkten bleibt davon kein sichtbares Korn.
import { ShaderChunk } from 'three';

export function softenShadows() {
  const tap = /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/;
  if (!tap.test(ShaderChunk.shadowmap_pars_fragment)) console.warn('[schatten] three.js hat den Shader geändert, weiche Schatten bleiben beim Standard');
  ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment.replace(tap, `shadow = 0.0;
    for ( int i = 0; i < 12; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 12, phi ) * radius, shadowCoord.z ) );
    shadow /= 12.0;`);
}
