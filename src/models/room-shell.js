// Flächen des Raums: Boden, Decke, Teppich und vier Wände (links mit der Öffnung für die Fenstertür).
// Jede Fläche hat uv in Metern und aLight = Platz in der gebackenen Lichtkarte.
// Die Website (room.js, scene.js) und blender/room/build.mjs bauen damit genau dieselben Flächen.
import * as THREE from 'three';
import { ROOM, lightUV } from './room-size.js';

const { W, FRONT, BACK, FLOOR, CEIL, DOOR, RUG } = ROOM;
const D = BACK - FRONT;
const H = CEIL - FLOOR;
const CZ = (FRONT + BACK) / 2;
const CY = (FLOOR + CEIL) / 2;

// Teppich: ineinanderliegende Rahmen [Abstand vom Rand, Farbe], innen eine Fläche. Farbe pro Eckpunkt
const BANDS = [[0, '#b5a68e'], [0.1, '#6f5b45'], [0.112, '#b5a68e'], [0.14, '#6f5b45'], [0.152, '#b5a68e']];
function rug() {
  const pos = [];
  const col = [];
  const quad = (x0, x1, z0, z1, color) => {
    const c = new THREE.Color(color);
    for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z1], [x1, z0], [x0, z0]]) { pos.push(RUG.x + x, FLOOR + RUG.h, RUG.z + z); col.push(c.r, c.g, c.b); }
  };
  BANDS.forEach(([o, color], i) => {
    const [w, d] = [RUG.w / 2 - o, RUG.d / 2 - o];
    if (!BANDS[i + 1]) { quad(-w, w, -d, d, color); return; }
    const t = BANDS[i + 1][0] - o;
    quad(-w, w, -d, -d + t, color); quad(-w, w, d - t, d, color);
    quad(-w, -w + t, -d + t, d - t, color); quad(w - t, w, -d + t, d - t, color);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(pos.slice(0, pos.length / 3).map((_, i) => i));
  return g;
}

const FACES = {
  rug,
  floor: () => new THREE.PlaneGeometry(W * 2, D).rotateX(-Math.PI / 2).translate(0, FLOOR, CZ),
  ceiling: () => new THREE.PlaneGeometry(W * 2, D).rotateX(Math.PI / 2).translate(0, CEIL, CZ),
  front: () => new THREE.PlaneGeometry(W * 2, H).translate(0, CY, FRONT),
  back: () => new THREE.PlaneGeometry(W * 2, H).rotateY(Math.PI).translate(0, CY, BACK),
  right: () => new THREE.PlaneGeometry(D, H).rotateY(-Math.PI / 2).translate(W, CY, CZ),
  left: () => {
    const s = new THREE.Shape([[FRONT, FLOOR], [BACK, FLOOR], [BACK, CEIL], [FRONT, CEIL]].map(([z, y]) => new THREE.Vector2(-z, y)));
    const [a, b, top] = [DOOR.z - DOOR.w / 2, DOOR.z + DOOR.w / 2, FLOOR + DOOR.h];
    s.holes.push(new THREE.Path([[a, FLOOR + 0.001], [b, FLOOR + 0.001], [b, top], [a, top]].map(([z, y]) => new THREE.Vector2(-z, y))));
    return new THREE.ShapeGeometry(s).rotateY(Math.PI / 2).translate(-W, 0, 0);
  },
};

/** face: floor, ceiling, front, back, left, right, rug. tile = Grösse der Textur in m, turn = Drehung der Textur */
export function shellGeometry(face, tile = 1, turn = 0) {
  const g = FACES[face]();
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const light = new Float32Array(p.count * 2);
  const c = Math.cos(turn) / tile;
  const s = Math.sin(turn) / tile;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    light.set(lightUV(face, x, y, z), i * 2);
    // Meter auf der Fläche, u läuft vom Zimmer aus gesehen nach rechts
    const [a, b] = { floor: [x, -z], rug: [x, -z], ceiling: [x, z], front: [x, y], back: [-x, y], left: [-z, y], right: [z, y] }[face];
    uv.setXY(i, a * c - b * s, a * s + b * c);
  }
  g.setAttribute('aLight', new THREE.BufferAttribute(light, 2));
  return g;
}
