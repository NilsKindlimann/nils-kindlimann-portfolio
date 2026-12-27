// Szene: Raum, Tisch und alle Objekte. Die Platzierung macht layout.js.
import * as THREE from 'three';
import { createObject, createDesk, INTERACTIVE_IDS, DECO_IDS } from './objects.js';
import { createRoom } from './models/room.js';
import { shellGeometry } from './models/room-shell.js';
import { wallMaterial, floorMaterial, WALL_TILE, FLOOR_TILE } from './models/surfaces.js';

export function buildScene(scene, models = {}, { lite = false } = {}) {
  // Flächen in Raumgrösse (models/room-shell.js); Seitenwände, Rückwand und Decke: models/room.js
  const floor = new THREE.Mesh(shellGeometry('floor', FLOOR_TILE, Math.PI / 4), floorMaterial('#7c6450', lite)); // Eiche, Fischgrät
  floor.name = 'floor';
  floor.material.name ||= 'room-oak-floor';
  floor.receiveShadow = true;

  const wall = new THREE.Mesh(shellGeometry('front', WALL_TILE), wallMaterial('#dcc3a6')); // Fensterwand: warmes Beige (Concept A)
  wall.name = 'wall';
  wall.receiveShadow = true;

  const desk = createDesk(models.desk);
  scene.add(floor, wall, desk, createRoom()); // Raum rundherum für den 360°-Blick am Handy

  const objects = {};
  for (const id of [...INTERACTIVE_IDS, ...DECO_IDS]) {
    objects[id] = createObject(id, models[id]);
    scene.add(objects[id]);
  }
  const interactive = INTERACTIVE_IDS.map((id) => objects[id]);

  return { objects, interactive, desk, wall, lampLight: objects.lamp.getObjectByName('light') };
}
