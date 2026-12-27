// Teile innerhalb eines zusammengefassten Meshes einzeln bewegen (Tasten, Blätter, Lampenknopf):
// Die Blender-Modelle sind pro Gegenstand EIN Mesh. Jeder Eckpunkt bekommt darum eine Teil-Nummer,
// und der Vertex-Shader verschiebt ihn. Verschiebungen werden in Metern im Objekt-Raum angegeben.
import * as THREE from 'three';
import { patchShader } from './shader-patch.js';

/** Eckpunkte des Meshes im Koordinatensystem von «root» (Meter) */
export function pointsIn(mesh, root) {
  root.updateWorldMatrix(true, false);
  mesh.updateWorldMatrix(true, false);
  const m = root.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
  const pos = mesh.geometry.attributes.position;
  const pts = Array.from({ length: pos.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m));
  return { pts, inv: new THREE.Matrix3().setFromMatrix4(m).invert() };
}

/** Zusammenhängende Teile (über gemeinsame Punkte und Dreiecke): Liste von { idx, box } */
export function islands(mesh, pts) {
  const par = Int32Array.from(pts, (_, i) => i);
  const find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
  const seen = new Map();
  pts.forEach((p, i) => {
    const k = `${Math.round(p.x * 1e5)},${Math.round(p.y * 1e5)},${Math.round(p.z * 1e5)}`;
    if (seen.has(k)) par[find(i)] = find(seen.get(k)); else seen.set(k, i);
  });
  const ix = mesh.geometry.index;
  for (let i = 0; ix && i < ix.count; i += 3) {
    const a = find(ix.getX(i));
    par[find(ix.getX(i + 1))] = a;
    par[find(ix.getX(i + 2))] = a;
  }
  const out = new Map();
  pts.forEach((p, i) => {
    const r = find(i);
    if (!out.has(r)) out.set(r, { idx: [], box: new THREE.Box3() });
    const o = out.get(r);
    o.idx.push(i);
    o.box.expandByPoint(p);
  });
  return [...out.values()];
}

/**
 * Material des Meshes erweitern. part = Float32Array mit 2 Werten je Eckpunkt (Nummer, Gewicht).
 * move: GLSL, setzt «vec3 off» (Meter, Objekt-Raum) aus aPart; glow: GLSL, darf totalEmissiveRadiance erhöhen (vPart).
 */
export function patchParts(mesh, { part, inv, uniforms, head = '', move = '', glow = '', key }) {
  mesh.geometry.setAttribute('aPart', new THREE.BufferAttribute(part, 2));
  const m = mesh.material = mesh.material.clone();
  return patchShader(m, key, (sh) => { // hängt sich an, was finish.js schon eingebaut hat, bleibt erhalten
    Object.assign(sh.uniforms, uniforms, { uPartInv: { value: inv } });
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', `attribute vec2 aPart; uniform mat3 uPartInv; varying vec2 vPart; ${head}\nvoid main() {`)
      .replace('#include <begin_vertex>', `vec3 transformed = position; vPart = aPart;\n{ vec3 off = vec3(0.0); ${move}\n transformed += uPartInv * off; }`);
    if (glow) {
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', `varying vec2 vPart; ${head}\nvoid main() {`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`);
    }
  });
}
