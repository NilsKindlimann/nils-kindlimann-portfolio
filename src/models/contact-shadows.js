// Kontaktschatten: weiche dunkle Flecken dort, wo Gegenstände Tisch, Wand, Boden oder Regalbrett berühren.
// Alle Flecken eines Satzes sind ein InstancedMesh (ein Zeichenaufruf, keine Textur, keine Schattenkarte).
// Form: Abstand zu einem Rechteck mit runden Ecken, nach aussen weich auslaufend.
import * as THREE from 'three';

const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); // liegt flach, +Y ist oben

const mat = () => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: 0, // kein Faktor: bei flachem Blick würde er den Schatten über dünne Dinge (Karte) heben
  polygonOffsetUnits: -2,
  vertexShader: /* glsl */ `
    attribute vec4 aSize; // halbe Breite, halbe Tiefe, Weichheit, Deckkraft
    varying vec2 vP;
    varying vec4 vSize;
    void main() {
      vSize = aSize;
      vP = position.xz * 2.0 * (aSize.xy + aSize.z);
      vec4 p = instanceMatrix * vec4(vP.x, 0.0, vP.y, 1.0);
      gl_Position = projectionMatrix * modelViewMatrix * p;
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vP;
    varying vec4 vSize;
    void main() {
      float r = min(min(vSize.x, vSize.y), vSize.z);
      vec2 q = abs(vP) - vSize.xy + r;
      float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      float k = 1.0 - clamp(d / vSize.z, 0.0, 1.0);
      gl_FragColor = vec4(0.02, 0.013, 0.01, vSize.w * k * k * (0.6 + 0.4 * k));
    }`,
});

/** max = grösste Anzahl Flecken. set(i, Matrix, halbeBreite, halbeTiefe, Weichheit, Deckkraft) */
export function createContacts(max) {
  const g = geo.clone();
  const size = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  g.setAttribute('aSize', size);
  const mesh = new THREE.InstancedMesh(g, mat(), max);
  mesh.name = 'contact-shadows';
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.boundingBox = new THREE.Box3(); // leer: Box3.setFromObject (Hopes Versteck, Fokus) soll Schatten nicht mitmessen
  mesh.castShadow = mesh.receiveShadow = false;
  mesh.raycast = () => {};
  mesh.userData.fx = true;
  mesh.renderOrder = -0.5; // vor allem anderen Durchsichtigen
  return {
    mesh,
    set(i, m, hw, hd, soft, op) {
      mesh.setMatrixAt(i, m);
      size.setXYZW(i, hw, hd, soft, op);
      mesh.count = Math.max(mesh.count, i + 1);
      mesh.instanceMatrix.needsUpdate = true;
      size.needsUpdate = true;
    },
    fade(i, op) { if (size.getW(i) !== op) { size.setW(i, op); size.needsUpdate = true; } },
  };
}
