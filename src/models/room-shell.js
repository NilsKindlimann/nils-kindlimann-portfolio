// Flächen des Raums: Boden, Decke und vier Wände (links mit der Öffnung für die Fenstertür).
// Jede Fläche hat uv in Metern und aLight = Platz in der gebackenen Lichtkarte.
// Die Website (room.js, scene.js) und blender/room/build.mjs bauen damit genau dieselben Flächen.
import * as THREE from 'three';
import { ROOM, lightUV } from './room-size.js';

const { W, FRONT, BACK, FLOOR, CEIL, DOOR } = ROOM;
const D = BACK - FRONT;
const H = CEIL - FLOOR;
const CZ = (FRONT + BACK) / 2;
const CY = (FLOOR + CEIL) / 2;

const FACES = {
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

/** face: floor, ceiling, front, back, left, right. tile = Grösse der Textur in m, turn = Drehung der Textur */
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
    const [a, b] = { floor: [x, -z], ceiling: [x, z], front: [x, y], back: [-x, y], left: [-z, y], right: [z, y] }[face];
    uv.setXY(i, a * c - b * s, a * s + b * c);
  }
  g.setAttribute('aLight', new THREE.BufferAttribute(light, 2));
  return g;
}
