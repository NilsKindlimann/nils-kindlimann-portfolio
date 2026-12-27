// Was an der gebackenen Einrichtung (room-decor.js) auf der Website noch lebt: gebackenes Licht anschliessen,
// Bilder einsetzen, Aussicht hinter der Fenstertür, Lichtschein um die Lampen, drehende Schallplatte.
// Gebaut wird die Einrichtung in blender/room/furniture.mjs. Alle Bilder sind Nils' eigene (scripts/room-prints.mjs).
import * as THREE from 'three';
import { ROOM } from './room-size.js';
import { ROOM_LAMPS, ROOM_U, roomLit } from './room-light.js';

const { W, FLOOR, BACK, DOOR } = ROOM;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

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

  // ---------- Aussicht hinter der Fenstertür: dasselbe Bild wie im Fenster (Wetter, Tageszeit), anderer Ausschnitt ----------
  if (view) {
    const h = 5.2;
    const w = h * 1.5;
    const geo = new THREE.PlaneGeometry(w, h);
    const out = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: view, toneMapped: false, fog: false }));
    out.name = 'room-view';
    // weit draussen und nach rechts gerückt: in der Tür steht das Limmatquartier, nicht noch einmal das Grossmünster
    out.position.set(-W - 2.4, FLOOR + 1.5, DOOR.z + 1.15);
    out.rotation.y = Math.PI / 2;
    g.add(out);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.h - 0.7), new THREE.MeshStandardMaterial({ name: 'room-glass-door', color: '#0c0f12', roughness: 0.06, transparent: true, opacity: 0.12, depthWrite: false }));
    glass.position.set(-W - 0.13, FLOOR + 0.7 + (DOOR.h - 0.7) / 2, DOOR.z);
    glass.rotation.y = Math.PI / 2;
    g.add(glass);
  }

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
  return {
    group: g,
    contacts: [
      [new THREE.Matrix4().setPosition(0.94, FLOOR + 0.006, 0.02), 0.23, 0.2, 0.1, 0.7], // Kratzbaum: nicht im gebackenen Licht
      [new THREE.Matrix4().setPosition(0.08, FLOOR + 0.702, BACK - 0.26), 0.21, 0.165, 0.03, 0.5], // Plattenspieler
    ],
    /** level: 0 = Lampen aus … 1 = Abend; mobile: Handy-Layout (nur dort steht Hopes Kratzbaum) */
    update(dt, level, mobile) {
      glowDots.visible = level > 0.02;
      if (tree) tree.visible = mobile;
      if (record && !calm.matches) record.rotation.y -= dt * 3.49; // 33⅓ Umdrehungen pro Minute
    },
  };
}
