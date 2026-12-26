// Szene: Raum, Tisch und alle Objekte. Die Platzierung macht layout.js.
import * as THREE from 'three';
import { createObject, createDesk, INTERACTIVE_IDS, DECO_IDS } from './objects.js';
import { createRoom } from './models/room.js';
import { wallMaterial, floorMaterial, metricUV, skirting, DETAIL, WALL_TILE, FLOOR_TILE } from './models/surfaces.js';

export function buildScene(scene, models = {}, { lite = false } = {}) {
  const floor = new THREE.Mesh(metricUV(new THREE.PlaneGeometry(20, 20), 20, 20, FLOOR_TILE, Math.PI / 4), floorMaterial('#6e4b35', lite)); // Boden: dunkles warmes Holz, Fischgrät
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.75;
  floor.receiveShadow = true;

  const wall = new THREE.Mesh(metricUV(new THREE.PlaneGeometry(20, 8), 20, 8, WALL_TILE), wallMaterial('#dcc3a6')); // Wand: warmes Beige (Concept A)
  wall.position.set(0, 2, -0.9);
  wall.receiveShadow = true;

  if (DETAIL) { // Sockelleiste an der Fensterwand
    const skirt = skirting(6.8, new THREE.MeshStandardMaterial({ color: '#c4a888', roughness: 0.6 }));
    skirt.position.set(0, -0.75, -0.9);
    skirt.receiveShadow = true;
    skirt.raycast = () => {};
    scene.add(skirt);
  }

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
