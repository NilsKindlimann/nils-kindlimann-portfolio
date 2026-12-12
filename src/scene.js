// Szene: Raum, Tisch und alle Objekte. Die Platzierung macht layout.js.
import * as THREE from 'three';
import { createObject, createDesk, INTERACTIVE_IDS, DECO_IDS } from './objects.js';

export function buildScene(scene, models = {}) {
  const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), mat('#2a2421'));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.75;
  floor.receiveShadow = true;

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), mat('#3a332e'));
  wall.position.set(0, 2, -0.9);
  wall.receiveShadow = true;

  const desk = createDesk();
  scene.add(floor, wall, desk);

  const objects = {};
  for (const id of [...INTERACTIVE_IDS, ...DECO_IDS]) {
    objects[id] = createObject(id, models[id]);
    scene.add(objects[id]);
  }
  const interactive = INTERACTIVE_IDS.map((id) => objects[id]);

  return { objects, interactive, desk, wall, lampLight: objects.lamp.getObjectByName('light') };
}
