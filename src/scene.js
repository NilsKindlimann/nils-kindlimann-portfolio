// Greybox-Szene (M1): Schreibtisch und Gegenstände aus Grundformen.
// Jeder klickbare Gegenstand ist eine Group mit userData.id. In M2 werden die Groups durch glTF-Modelle ersetzt.
import * as THREE from 'three';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
const box = (w, h, d, m) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

export function buildScene(scene) {
  const interactive = [];
  const add = (id, group, focus) => {
    group.userData = { id, focus };
    scene.add(group);
    interactive.push(group);
    return group;
  };

  // Raum + Tisch
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), mat('#2a2421'));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.75;
  floor.receiveShadow = true;
  scene.add(floor);

  const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), mat('#3a332e'));
  wall.position.set(0, 2, -0.9);
  wall.receiveShadow = true;
  scene.add(wall);

  const desk = box(2.6, 0.05, 1.2, mat('#8a6a4f', { roughness: 0.6 }));
  desk.position.y = -0.025;
  scene.add(desk);
  for (const [x, z] of [[-1.2, -0.5], [1.2, -0.5], [-1.2, 0.5], [1.2, 0.5]]) {
    const leg = box(0.06, 0.7, 0.06, mat('#5c4634'));
    leg.position.set(x, -0.4, z);
    scene.add(leg);
  }

  // Monitor → Arbeiten
  {
    const g = new THREE.Group();
    const frame = box(1.0, 0.58, 0.04, mat('#1d1d1f'));
    frame.position.y = 0.52;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.52), mat('#3d7bd9', { emissive: '#1c3f74', emissiveIntensity: 0.6 }));
    screen.position.set(0, 0.52, 0.021);
    screen.name = 'screen';
    const neck = box(0.05, 0.25, 0.05, mat('#2b2b2e'));
    neck.position.y = 0.13;
    const foot = box(0.28, 0.02, 0.18, mat('#2b2b2e'));
    foot.position.y = 0.01;
    g.add(frame, screen, neck, foot);
    g.position.set(0.35, 0, -0.32);
    add('monitor', g, new THREE.Vector3(0.35, 0.52, -0.3));
  }

  // MacBook → Skills & CV
  {
    const g = new THREE.Group();
    const base = box(0.34, 0.015, 0.24, mat('#b9bcc2', { metalness: 0.4 }));
    base.position.y = 0.008;
    const lid = new THREE.Group();
    const lidBox = box(0.34, 0.012, 0.24, mat('#b9bcc2', { metalness: 0.4 }));
    lidBox.position.z = -0.12;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.2), mat('#e8e2d6', { emissive: '#6e665a', emissiveIntensity: 0.5 }));
    screen.rotation.x = -Math.PI / 2;
    screen.position.set(0, 0.0065, -0.12);
    screen.rotation.y = 0;
    lid.add(lidBox, screen);
    lid.position.set(0, 0.015, -0.12);
    lid.rotation.x = Math.PI / 2 - 0.25; // aufgeklappt
    g.add(base, lid);
    g.position.set(-0.6, 0, -0.05);
    g.rotation.y = 0.35;
    add('macbook', g, new THREE.Vector3(-0.6, 0.13, -0.12));
  }

  // Smartphone → Kontakt
  {
    const g = new THREE.Group();
    const body = box(0.075, 0.009, 0.155, mat('#202024'));
    body.position.y = 0.005;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.145), mat('#e05a47', { emissive: '#7a2a1e', emissiveIntensity: 0.6 }));
    screen.rotation.x = -Math.PI / 2;
    screen.position.y = 0.0101;
    g.add(body, screen);
    g.position.set(-0.72, 0, 0.36);
    g.rotation.y = -0.4;
    add('phone', g, new THREE.Vector3(-0.72, 0.01, 0.36));
  }

  // Skizzenbücher → Galerie
  {
    const g = new THREE.Group();
    const colors = ['#2f4858', '#a23b2a', '#e2c290'];
    colors.forEach((c, i) => {
      const b = box(0.24 - i * 0.02, 0.025, 0.32 - i * 0.02, mat(c));
      b.position.y = 0.0125 + i * 0.026;
      b.rotation.y = (i - 1) * 0.12;
      g.add(b);
    });
    g.position.set(0.95, 0, 0.3);
    g.rotation.y = -0.3;
    add('sketchbook', g, new THREE.Vector3(0.95, 0.06, 0.3));
  }

  // Visitenkarte → Über mich
  {
    const g = new THREE.Group();
    const card = box(0.085, 0.003, 0.055, mat('#f4efe6'));
    card.position.y = 0.0015;
    card.name = 'card';
    g.add(card);
    g.position.set(0.22, 0, 0.22);
    g.rotation.y = 0.2;
    add('card', g, new THREE.Vector3(0.22, 0, 0.22));
  }

  // Pilz-Lampe → Licht an/aus
  const lampLight = new THREE.PointLight('#ffb866', 1.2, 3, 1.6);
  {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.16, 16), mat('#efe6d8'));
    stem.position.y = 0.08;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f0c080', { emissive: '#ffb866', emissiveIntensity: 0.8 }));
    cap.position.y = 0.15;
    cap.name = 'cap';
    lampLight.position.set(0, 0.18, 0);
    lampLight.castShadow = true;
    lampLight.shadow.mapSize.set(512, 512);
    g.add(stem, cap, lampLight);
    g.position.set(-0.12, 0, 0.36);
    add('lamp', g, new THREE.Vector3(-0.12, 0.12, 0.36));
  }

  // Deko (nicht klickbar): Pflanze, Maus, Tasse
  {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 16), mat('#c8744f'));
    pot.position.set(-1.05, 0.05, -0.25);
    const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), mat('#4f7a4a', { flatShading: true }));
    leaves.position.set(-1.05, 0.2, -0.25);
    const mouse = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.05, 4, 8), mat('#2b2b2e'));
    mouse.rotation.x = Math.PI / 2;
    mouse.scale.y = 0.5;
    mouse.position.set(0.62, 0.015, 0.2);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 16), mat('#e9e2d4'));
    mug.position.set(-0.98, 0.045, 0.28);
    for (const m of [pot, leaves, mouse, mug]) { m.castShadow = true; scene.add(m); }
  }

  return { interactive, lampLight };
}
