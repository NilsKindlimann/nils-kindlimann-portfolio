// Was an der gebackenen Einrichtung (room-decor.js) auf der Website noch lebt: gebackenes Licht anschliessen,
// Bilder einsetzen, Aussicht hinter der Fenstertür, Lichtschein um die Lampen, drehende Schallplatte.
// Gebaut wird die Einrichtung in blender/room/furniture.mjs. Alle Bilder sind Nils' eigene (scripts/room-prints.mjs).
import * as THREE from 'three';
import { ROOM } from './room-size.js';
import { ROOM_LAMPS, ROOM_U, roomLit } from './room-light.js';
import { cutLeaf, HINGE, LEAF_W } from './room-leaf.js';
import { patchShader } from './shader-patch.js';

const { W, FLOOR, BACK, DOOR } = ROOM;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Aussicht: gerade Fläche, die rechts (zur Fensterwand hin) in einem Bogen bis an die Hauswand weiterläuft.
// Durch die offene Tür sieht man schräg den Balkon entlang, dort wäre sonst das Bild zu Ende.
function outsideGeometry(w, h) {
  const R = 2.2;
  const N = 10;
  const pts = [[-w / 2, 0, 0], ...Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * (Math.PI / 2); return [w / 2 + R * Math.sin(a), R * (1 - Math.cos(a)), 1 + (R * a) / w]; })];
  const geo = new THREE.PlaneGeometry(1, 1, pts.length - 1, 3);
  const rows = [[h / 2 + 2.5, 1 + 2.5 / h], [h / 2, 1], [-h / 2, 0], [-h / 2 - 2.5, -2.5 / h]]; // oben noch ein Stück Himmel, gespiegelt: vom Boden aus schaut man steil hinauf, vom Balkon steil hinunter
  const { position: p, uv } = geo.attributes;
  pts.forEach(([x, z, u], i) => { rows.forEach(([y, t], r) => { const j = i + r * pts.length; p.setXYZ(j, x, y, z); uv.setXY(j, u, t); }); });
  return geo;
}

/** contacts: Liste [Matrix, halbeBreite, halbeTiefe, Weichheit, Deckkraft] für createContacts (contact-shadows.js) */
export function createRoomProps({ room, view }) {
  const g = new THREE.Group();
  g.name = 'room-props';

  // ---------- Materialien der Einrichtung ----------
  const prints = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}wall/room-prints.webp`);
  prints.colorSpace = THREE.SRGBColorSpace;
  prints.anisotropy = 4;
  room.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.name === 'room-paper-prints') m.map = prints;
    roomLit(m, { from: o.geometry.attributes.aLight ? 'map' : 'vertex', glow: m.name.startsWith('room-opal') ? 1 : 0 });
  });

  // ---------- Balkontür: ein Flügel bewegt sich (src/story-door.js), jeder hat seine eigene Scheibe ----------
  const leaf = cutLeaf(room);
  let out = null;
  if (view) {
    out = new THREE.Mesh(outsideGeometry(7.8, 5.2), new THREE.MeshBasicMaterial({ map: view, toneMapped: false, fog: false }));
    view.wrapS = view.wrapT = THREE.MirroredRepeatWrapping; // hinter dem Bildrand spiegelt es sich
    out.name = 'room-view';
    // weit draussen und nach rechts gerückt: in der Tür steht das Limmatquartier, nicht noch einmal das Grossmünster
    out.position.set(-W - 2.4, FLOOR + 1.5, DOOR.z + 1.15);
    out.rotation.y = Math.PI / 2;
    g.add(out);
    const glass = new THREE.MeshStandardMaterial({ name: 'room-glass-door', color: '#0c0f12', roughness: 0.06, transparent: true, opacity: 0.12, depthWrite: false });
    const pane = new THREE.PlaneGeometry(LEAF_W - 0.1, DOOR.h - 0.7);
    for (const s of leaf ? [1, -1] : [0]) { // ohne Einrichtung gibt es keinen Flügel, dann eine Scheibe über die ganze Breite
      const m = new THREE.Mesh(s ? pane : new THREE.PlaneGeometry(DOOR.w, DOOR.h - 0.7), glass);
      m.name = 'room-glass-door';
      m.raycast = () => {};
      m.rotation.y = Math.PI / 2;
      m.position.set(-W - 0.13, FLOOR + 0.7 + (DOOR.h - 0.7) / 2, DOOR.z + (s * DOOR.w) / 4);
      if (s === 1) { m.position.sub(HINGE); leaf.leaf.add(m); } else g.add(m);
    }
  }

  // ---------- Vorhang der Balkontür: bewegt sich im Zug, am Saum und an der Kante zur Öffnung am meisten ----------
  const draught = { uDraught: { value: 0 }, uDraughtT: { value: 0 }, uDraughtLag: { value: 0 } };
  const curtain = room.getObjectByName('room-static-linen-curtains')?.material;
  if (curtain) patchShader(curtain, 'draught', (sh) => {
    Object.assign(sh.uniforms, draught);
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'uniform float uDraught, uDraughtT, uDraughtLag;\nvoid main() {')
      .replace('#include <project_vertex>', /* glsl */ `#include <project_vertex>
        {
          vec3 w = (modelMatrix * vec4(transformed, 1.0)).xyz;
          float hem = clamp((${(FLOOR + 2.7).toFixed(2)} - w.y) / 2.6, 0.0, 1.0);
          float edge = 1.0 - smoothstep(0.75, 1.45, abs(w.z - ${DOOR.z.toFixed(2)})); // zur Öffnung hin
          float side = sign(w.z - ${DOOR.z.toFixed(2)});
          float a = sin(uDraughtT * 0.9 + w.z * 5.0 + hem * 1.8) * 0.6 + sin(uDraughtT * 1.6 + w.z * 9.0 + side) * 0.4;
          float k = hem * hem * (0.25 + 0.75 * edge);
          vec3 o = vec3((0.55 + 0.45 * a) * uDraught + uDraughtLag, 0.0, side * (0.3 * a * uDraught - 0.25 * uDraughtLag)) * k;
          mvPosition.xyz += (viewMatrix * vec4(o, 0.0)).xyz;
          gl_Position = projectionMatrix * mvPosition;
        }`);
  });

  // ---------- Lichtschein um die Lampen: ein Gitter aus Flächen, die immer zur Kamera schauen ----------
  // (keine Punkte: die verschwinden auf manchen Handys, sobald ihre Mitte aus dem Bild ist)
  const halos = ROOM_LAMPS.filter((l) => l.halo);
  const quad = new THREE.PlaneGeometry(1, 1);
  const hg = new THREE.InstancedBufferGeometry();
  hg.index = quad.index;
  hg.setAttribute('position', quad.attributes.position);
  hg.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(halos.flatMap((h) => [...h.at, h.halo])), 4)); // Ort, Grösse
  hg.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(halos.flatMap((h) => new THREE.Color(h.color).toArray())), 3));
  hg.instanceCount = halos.length;
  const glowDots = new THREE.Mesh(hg, new THREE.ShaderMaterial({
    uniforms: { uRoomK: ROOM_U.uRoomK },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `attribute vec4 aAt; attribute vec3 aCol; varying vec3 vC; varying vec2 vP;
      void main() { vC = aCol; vP = position.xy * 2.0; vec4 mv = modelViewMatrix * vec4(aAt.xyz, 1.0);
        mv.xyz *= 1.0 - 0.2 / length(mv.xyz); // vor den Schirm, sonst schneidet er die Fläche
        mv.xy += position.xy * aAt.w; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `uniform float uRoomK; varying vec3 vC; varying vec2 vP;
      void main() { float d = length(vP); float a = max(0.0, exp(-d * d * 5.0) - 0.0067);
        gl_FragColor = vec4(vC * a * uRoomK * 0.16, 1.0); }`,
  }));
  glowDots.frustumCulled = false;
  glowDots.userData.fx = true;
  glowDots.renderOrder = 3;
  g.add(glowDots);
  g.traverse((m) => { if (m.isMesh) m.raycast = () => {}; });

  const tree = room.getObjectByName('room-cattree');
  const record = room.getObjectByName('room-record');
  let turning = 0;
  return {
    group: g,
    leaf, // Balkontür: { leaf, handle, meshes } oder null
    /** Platte dreht sich, solange Musik läuft; der Teller läuft an und aus */
    spin(on, dt) { turning += ((on ? 1 : 0) - turning) * (1 - Math.exp(-dt * 2.4)); if (record && turning > 0.002 && !calm.matches) record.rotation.y -= dt * 3.49 * turning; }, // 33⅓ Umdrehungen pro Minute
    draught, // Vorhang: Stärke (m am Saum), Zeit, Ausschlag
    /** Helligkeit der Aussicht: 1 = wie immer */
    outside(k) { out?.material.color.setScalar(k); },
    contacts: [
      [new THREE.Matrix4().setPosition(0.94, FLOOR + 0.006, 0.02), 0.23, 0.2, 0.1, 0.7], // Kratzbaum: nicht im gebackenen Licht
      [new THREE.Matrix4().setPosition(0.08, FLOOR + 0.702, BACK - 0.26), 0.21, 0.165, 0.03, 0.5], // Plattenspieler
    ],
    /** level: 0 = Lampen aus … 1 = Abend; mobile: Handy-Layout (nur dort steht Hopes Kratzbaum) */
    update(dt, level, mobile) {
      glowDots.visible = level > 0.02;
      if (tree) tree.visible = mobile;
    },
  };
}
