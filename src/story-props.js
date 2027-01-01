// Kleine Dinge der Geschichte «Nach neun», die fest im Raum stehen: Holzkeil unter der Balkontür, Katzenleiter und
// seitliches Geländer am Balkon, Lichtspalt unter der Wohnungstür, Vorhang im Luftzug, dazu die unsichtbaren
// Trefferflächen für Keil, Wohnungstür und Plattenkamera.
// Keil, Leiter und Geländer benutzen die Materialien der Einrichtung (Eckpunktfarbe, gebackenes Licht als feste Werte):
// kein neuer Shader, und sie stehen im selben Licht wie alles andere.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROOM } from './models/room-size.js';

const { W, FLOOR, BACK, DOOR } = ROOM;
const SLAB = FLOOR + 0.01; // Oberkante der Balkonplatte
const END = DOOR.z - 1.3; // Ende des Balkons zur Fensterwand hin
const FLAT = { x: 2.55, w: 0.85, z: BACK - 0.01 }; // Türblatt der Wohnungstür

/** Farbe und Licht [Lampe Rot, Lampe Grün, Verdeckung, Tag] (0…1, wie gebacken als Wurzel) an jeden Eckpunkt */
export function dress(geo, color, light) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const fill = (v) => Float32Array.from({ length: n * v.length }, (_, i) => v[i % v.length]);
  g.setAttribute('color', new THREE.BufferAttribute(fill([c.r, c.g, c.b]), 3));
  g.setAttribute('_light', new THREE.BufferAttribute(fill(light), 4));
  return g;
}
const box = (w, h, d, x, y, z, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateX(turn).translate(x, y, z);

// Keil: liegt mit der Spitze nach -X, Ursprung = Mitte der Unterseite
const WEDGE = { l: 0.125, h: 0.046, w: 0.042 };
function wedgeGeometry() {
  const { l, h, w } = WEDGE;
  const s = new THREE.Shape([[-l / 2, 0], [l / 2, 0], [l / 2, h], [-l / 2, 0.012]].map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: w - 0.004, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.002, bevelSegments: 1 }).translate(0, 0.0015, -w / 2 + 0.002);
  g.clearGroups();
  return g;
}
// Lagen: [x, z, Drehung um Y, Kippen um die Längsachse]. jammed steckt unter der Kante des Flügels, die Spitze an der Schwelle
const WEDGE_AT = {
  jammed: [-W + 0.0655, DOOR.z + 0.014, -0.12, 0],
  loose: [-W + 0.092, DOOR.z + 0.055, 0.42, 0],
  floor: [-W + 0.34, DOOR.z - 0.27, 0.95, Math.PI / 2], // zur Seite gerutscht, liegt auf der Flanke
};

/** Katzenleiter: ein kurzes Brett liegt auf dem Balkon, am Ende hängt das lange daran und führt nach unten aus dem Bild */
function ladder(material) {
  const len = 2.6;
  const near = 0.46;
  const down = (g) => g.rotateX(-0.72); // das lange Brett
  const parts = [down(box(0.19, 0.018, len, 0, 0, -len / 2)), box(0.19, 0.018, near, 0, 0, near / 2)];
  for (let i = 0; i < 15; i++) parts.push(down(box(0.17, 0.012, 0.022, 0, 0.015, -0.12 - i * 0.165)));
  for (let i = 0; i < 3; i++) parts.push(box(0.17, 0.012, 0.022, 0, 0.015, 0.09 + i * 0.145));
  const tone = ['#7d6a52', '#7d6a52', ...Array.from({ length: 19 }, (_, i) => (i % 3 ? '#8d795f' : '#85715a'))]; // Holz, das draussen grau geworden ist
  const g = mergeGeometries([...parts.map((p, i) => dress(p, tone[i], [0.03, 0.02, 0.9, 0.86])), ...[-0.07, 0.07].map((x) => dress(box(0.018, 0.012, 0.12, x, 0.012, 0), '#2a2826', [0.03, 0.02, 0.8, 0.8]))]);
  const m = new THREE.Mesh(g, material);
  m.name = 'story-ladder';
  m.position.set(-W - 0.44, SLAB + 0.012, END + 0.01);
  return m;
}
/** Seitliches Geländer an beiden Enden; zur Leiter hin bleibt unten ein Durchschlupf für Hope */
function sides(material) {
  const [x0, x1] = [-W - 0.86, -W - 0.29];
  const parts = [];
  for (const z of [END + 0.012, END + 2.588]) {
    const cat = z < DOOR.z;
    for (const y of [0.86, 1.02]) parts.push(box(x1 - x0, 0.022, 0.026, (x0 + x1) / 2, SLAB + y - 0.01, z));
    if (cat) parts.push(box(0.3, 0.018, 0.022, -W - 0.44, SLAB + 0.36, z));
    else parts.push(box(x1 - x0, 0.022, 0.026, (x0 + x1) / 2, SLAB + 0.13, z));
    for (let x = x0 + 0.13; x < x1 + 0.01; x += 0.1465) {
      const over = cat && Math.abs(x + W + 0.44) < 0.14; // über dem Durchschlupf
      const [lo, hi] = over ? [0.36, 0.86] : [0, 0.86];
      parts.push(new THREE.CylinderGeometry(0.007, 0.007, hi - lo, 5).translate(x, SLAB + (lo + hi) / 2 - 0.01, z));
    }
  }
  const m = new THREE.Mesh(mergeGeometries(parts.map((p) => dress(p, '#1c1b1a', [0.03, 0.02, 0.85, 0.75]))), material);
  m.name = 'story-railing';
  return m;
}

// ---------- Lichtspalt unter der Wohnungstür ----------
// Das Türblatt endet am Boden. Ein dunkler, 12 mm hoher Streifen davor ist der Spalt; brennt im Treppenhaus Licht, wird er hell
// und legt einen Schein aufs Parkett. Zwei Schatten (Füsse) stehen im Streifen und laufen im Schein auseinander.
const GAP = 0.012;
const SPILL = 0.62; // so weit reicht der Schein in den Raum
function stairMesh() {
  const { x, w, z } = FLAT;
  const half = w / 2;
  const pos = [];
  const at = [];
  const quad = (a, b) => { // a, b: [x, y, z, Tiefe 0…1 im Raum]; Reihenfolge links unten, rechts unten, rechts oben, links oben
    for (const [p, q] of [[a, -1], [a, 1], [b, 1], [a, -1], [b, 1], [b, -1]]) { pos.push(p[0] + q * p[4], p[1], p[2]); at.push(q * p[4], p[3], p[5]); }
  };
  quad([x, FLOOR + 0.0008, z - 0.0035, 0, half, 0], [x, FLOOR + GAP, z - 0.0035, 0, half, 0]);
  quad([x, FLOOR + 0.0022, z - 0.004, 0, half, 1], [x, FLOOR + 0.0022, z - SPILL, 1, half + 0.25, 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3)); // Abstand von der Mitte, Tiefe, 0 = Spalt / 1 = Schein
  const uni = { uOn: { value: 0 }, uA: { value: new THREE.Vector3(0, 0.05, 0) }, uB: { value: new THREE.Vector3(0, 0.05, 0) }, uCol: { value: new THREE.Color('#ffe3b4') }, uGlow: { value: 1 }, uReach: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    // vormultipliziert: der Spalt deckt, der Schein kommt nur dazu
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec3 aAt; varying vec3 vAt; void main() { vAt = aAt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec3 vAt;
      uniform float uOn, uGlow, uReach; uniform vec3 uA, uB, uCol; // Schatten: Ort, halbe Breite, Stärke
      float foot(vec3 f) {
        float d = vAt.y * ${SPILL.toFixed(2)};
        float x = abs(vAt.x - f.x * (1.0 + d * 0.9)); // Licht kommt von hinten: der Schatten wird vorne breiter und weicher
        float soft = 0.012 + d * 0.16;
        return f.z * (1.0 - smoothstep(f.y - soft * 0.5, f.y + soft, x)) * (1.0 - 0.55 * vAt.y);
      }
      void main() {
        float lit = (1.0 - foot(uA)) * (1.0 - foot(uB));
        float end = 1.0 - smoothstep(${(FLAT.w / 2 - 0.012).toFixed(3)}, ${(FLAT.w / 2).toFixed(3)}, abs(vAt.x));
        if (vAt.z < 0.5) { gl_FragColor = vec4(mix(vec3(0.004, 0.003, 0.002), uCol * 1.5, uOn * (0.012 + 0.988 * lit)) * end, end); }
        else {
          float d = vAt.y * ${SPILL.toFixed(2)};
          float side = 1.0 - smoothstep(${(FLAT.w / 2 - 0.05).toFixed(3)}, ${(FLAT.w / 2 + 0.03).toFixed(3)} + d * 0.35, abs(vAt.x));
          float fall = uGlow * exp(-d * 9.0 / uReach) * (1.0 - smoothstep(0.7, 1.0, vAt.y));
          gl_FragColor = vec4(uCol * vec3(0.34, 0.24, 0.16) * (uOn * lit * side * fall), 0.0);
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.name = 'story-stairlight';
  m.raycast = () => {};
  m.userData.fx = true;
  return { m, uni };
}

/**
 * parts: roomDetail.door (room-detail.js) oder null · door: createDoor(...) · calm(): Bewegung reduzieren
 * play(name, { at, level }): Geräusch · on: { flatDoor() } Tippen auf die Wohnungstür (holt den Umschlag)
 */
export function createProps({ scene, parts = null, door, calm = () => false, play = () => {}, on = {} }) {
  const root = new THREE.Group();
  root.name = 'story-props';
  scene.add(root);
  const mat = (name) => parts?.room.getObjectByName(`room-static-${name}`)?.material ?? null;
  const plain = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }); // nur ohne Einrichtung

  // ---------- Keil ----------
  const wedge = new THREE.Mesh(dress(wedgeGeometry(), '#b48d5c', [0.27, 0.18, 0.86, 0.62]), mat('walnut-furniture') ?? plain());
  wedge.name = 'story-wedge';
  root.add(wedge);
  root.add(ladder(mat('walnut-furniture') ?? plain()), sides(mat('iron-railing') ?? plain()));
  const lie = [...WEDGE_AT.jammed];
  let creak = 0;
  const M = new THREE.Matrix4();
  const wedgeShade = parts?.blob();
  function placeWedge() {
    const [x, z, turn, tip] = lie;
    const up = Math.sin(tip) * (WEDGE.w / 2); // auf der Flanke liegt er halb so breit wie hoch über dem Boden
    wedge.rotation.set(tip, turn, 0, 'YXZ');
    wedge.position.set(x + creak * 0.0012, FLOOR + 0.0005 + up, z);
    wedgeShade?.(M.makeRotationY(turn).setPosition(x, FLOOR + 0.0045, z + Math.sin(tip) * 0.018), WEDGE.l / 2, 0.018, 0.025, 0.7);
  }
  placeWedge();

  // ---------- Schatten unter dem Flügel: nur, soweit er schon über dem Parkett steht ----------
  const leafShade = parts?.blob();
  const p = [new THREE.Vector3(), new THREE.Vector3()];
  function shadeLeaf() {
    if (!leafShade) return;
    const over = THREE.MathUtils.clamp((door.angle - 12) / 25, 0, 1);
    door.onLeaf(0.16, 0, p[0]);
    door.onLeaf(1, 0, p[1]);
    const turn = Math.atan2(-(p[1].z - p[0].z), p[1].x - p[0].x);
    M.makeRotationY(turn).setPosition((p[0].x + p[1].x) / 2, FLOOR + 0.0045, (p[0].z + p[1].z) / 2 - 0.02 * over);
    leafShade(M, p[0].distanceTo(p[1]) / 2, 0.02, 0.075, 0.62 * over);
  }

  // ---------- Vorhang ----------
  const air = parts?.draught;
  let lag = 0;
  let lagV = 0;
  function breathe(dt) {
    if (!air) return;
    const still = calm();
    const open = THREE.MathUtils.clamp(door.angle / 10, 0, 1) * 0.016 + THREE.MathUtils.clamp((door.angle - 10) / 70, 0, 1) * 0.02;
    air.uDraught.value += ((still ? 0 : open) - air.uDraught.value) * (1 - Math.exp(-dt * 1.2));
    if (!still) air.uDraughtT.value += dt;
    lagV += (-lag * 9 - lagV * 1.9) * dt;
    lag += lagV * dt;
    air.uDraughtLag.value = still ? 0 : lag;
  }

  // ---------- Treppenhaus ----------
  const { m: strip, uni } = stairMesh();
  root.add(strip);
  let lamp = 0;
  const feet = [uni.uA, uni.uB].map((u) => ({ u, to: null }));
  const stair = {
    /** Licht im Treppenhaus: geht mit einem Klick an und aus, ohne Überblenden */
    light(yes) { if (!!lamp === yes) return; lamp = yes ? 1 : 0; uni.uOn.value = lamp; play('stairswitch', { at: strip.position, level: 1 }); },
    get on() { return !!lamp; },
    /** Schein auf dem Parkett: Stärke und Reichweite, 1 = vom Tisch aus gesehen (im Film ist das Zimmer dunkler) */
    glow(k = 1, reach = 1) { uni.uGlow.value = k; uni.uReach.value = reach; },
    /** Zwei Schatten im Spalt: { x, w } in m (x von der Türmitte, positiv = im Bild links; w = halbe Breite) oder null = weg */
    shadows(a = null, b = null, snap = false) {
      [a, b].forEach((s, i) => {
        const f = feet[i];
        if (s && f.u.value.z < 0.02) f.u.value.set(s.x + (s.from ?? 0), s.w ?? 0.05, f.u.value.z); // neuer Fuss kommt von der Seite herein
        f.to = s;
        if (snap) f.u.value.set(s?.x ?? f.u.value.x, s?.w ?? 0.05, s ? 1 : 0);
      });
    },
  };
  function walk(dt) {
    for (const { u: { value: q }, to } of feet) {
      const k = 1 - Math.exp(-dt * 5);
      if (to) { q.x += (to.x - q.x) * k; q.y += ((to.w ?? 0.05) - q.y) * k; }
      q.z += ((to ? 1 : 0) - q.z) * (1 - Math.exp(-dt * 9));
    }
  }

  const at = {
    wedge: () => new THREE.Vector3(wedge.position.x, FLOOR + 0.03, wedge.position.z),
    flat: new THREE.Vector3(FLAT.x, FLOOR + 1.0, FLAT.z),
    camera: new THREE.Vector3(3.5, FLOOR + 1.28, -0.07),
  };
  const taps = [
    { id: 'wedge', at: at.wedge, radius: 0.09, label: null, enabled: () => true, onTap() {
      creak = 1; // knarrt und gibt einen Millimeter nach; lose klopft er nur einmal aufs Parkett
      play(door.wedge === 'jammed' ? 'creak' : 'wedge', { at: at.wedge(), level: 0.7 });
    }, drag: null, button: null },
    { id: 'flat-door', at: () => at.flat, radius: 0.55, label: null, enabled: () => true, onTap: () => on.flatDoor?.(), drag: null, button: null },
    { id: 'plate-camera', at: () => at.camera, radius: 0.24, label: null, enabled: () => true, onTap: () => play('clockwork', { at: at.camera, level: 1 }), drag: null, button: null },
  ];

  let was = null;
  return {
    root, taps, stair,
    curtain: {
      /** schwingt einmal aus und beruhigt sich (S1) */
      swing(level = 1) { lagV += 0.28 * level; },
    },
    tick(dt) {
      // Keil folgt der Tür: rutscht beim Aufstossen vor dem Flügel weg, sonst gleitet er kurz in seine neue Lage
      const to = WEDGE_AT[door.wedge];
      const k = was === null || calm() ? 1 : 1 - Math.exp(-dt * 7);
      if (was !== door.wedge || creak > 0 || Math.abs(to[0] - lie[0]) + Math.abs(to[3] - lie[3]) > 1e-4) {
        was = door.wedge;
        to.forEach((x, i) => { lie[i] += (x - lie[i]) * k; });
        creak = Math.max(0, creak - dt * 3);
        placeWedge();
      }
      shadeLeaf();
      breathe(dt);
      if (lamp || feet.some((f) => f.to || f.u.value.z > 0.01)) walk(dt);
    },
  };
}
