// Lokale Vorschau der Blender-Szene (public/preview/scene.glb aus blender/web-prep.py). Nicht Teil der Website.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap; // weiche Schatten
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#16100c');
scene.fog = new THREE.FogExp2('#16100c', 0.11); // Tiefe: der Raum verliert sich nach hinten
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.12; // nur für Spiegelungen auf Metall/Glas, kein Grundlicht

// Stimmung «Abend in Zürich»: dunkler warmer Raum, die Lampe ist das Hauptlicht,
// kühles Dämmerlicht vom Fenster, bläulicher Schein vom Bildschirm
RectAreaLightUniformsLib.init();
scene.add(new THREE.HemisphereLight('#6d6488', '#2a1b12', 0.32));

const dusk = new THREE.DirectionalLight('#ff9c62', 0.9); // tiefe Abendsonne durchs Fenster
dusk.position.set(-1.2, 1.3, -2.6);
dusk.target.position.set(0.1, 0, 0);
dusk.castShadow = true;
dusk.shadow.mapSize.set(2048, 2048);
dusk.shadow.radius = 5;
dusk.shadow.blurSamples = 16;
Object.assign(dusk.shadow.camera, { left: -1.5, right: 1.5, top: 1.2, bottom: -1.2, near: 0.5, far: 6 });
dusk.shadow.bias = -0.0005;
scene.add(dusk, dusk.target);

const windowGlow = new THREE.RectAreaLight('#9fb0e6', 2.2, 0.8, 1.1); // Himmel vor dem Fenster
windowGlow.position.set(-0.585, 0.55, -0.8);
windowGlow.lookAt(-0.4, 0.1, 0.4);
scene.add(windowGlow);

const lamp = new THREE.PointLight('#ffae5c', 2.6, 3, 2);
lamp.position.set(-0.254, 0.15, -0.39);
lamp.castShadow = true;
lamp.shadow.mapSize.set(1024, 1024);
lamp.shadow.radius = 6;
lamp.shadow.blurSamples = 16;
lamp.shadow.bias = -0.002;
scene.add(lamp);

const screenGlow = new THREE.RectAreaLight('#8fb0ff', 1.6, 0.6, 0.34); // Bildschirm strahlt auf Tastatur und Tisch
screenGlow.position.set(0.32, 0.3, -0.25);
screenGlow.lookAt(0.32, 0.05, 0.6);
scene.add(screenGlow);

// Kamera wie auf der Website (Desktop-Blick); im Hochformat gleiche Breite, also mehr Höhe
const camera = new THREE.PerspectiveCamera(63.2, innerWidth / innerHeight, 0.01, 40);
camera.position.set(0, 0.76, 1.02);
const H_FOV = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(63.2) / 2) * (16 / 9));
function fit() {
  const a = innerWidth / innerHeight;
  camera.aspect = a;
  camera.fov = a < 16 / 9 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(Math.min(H_FOV, 2.2) / 2) / a)) : 63.2;
  camera.fov = Math.min(camera.fov, 100);
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
fit();
addEventListener('resize', fit);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.2, -0.2);
controls.enableDamping = true;
controls.minDistance = 0.3;
controls.maxDistance = 2.2;
controls.maxPolarAngle = 1.45;
controls.update();

const mixer = { m: null, actions: {}, cur: null };
const pick = [];
new GLTFLoader().load(
  '/preview/scene.glb',
  (gltf) => {
    const root = gltf.scene;
    // Materialien, die ohne Backen im Web falsch aussehen (wird in Phase 2 durch gebackene Texturen ersetzt)
    const chrome = (m) => { m.map = m.metalnessMap = m.roughnessMap = null; m.color.set('#d4d6d8'); m.metalness = 1; m.roughness = 0.3; };
    const FIX = {
      'Bookcase wood': (m) => { m.roughnessMap = null; m.roughness = 0.75; },
      needle: (m) => { m.color.set('#3f5a2c'); m.roughness = 0.85; },
      'cat fur ': (m) => { m.transparent = false; m.alphaTest = 0.45; m.depthWrite = true; m.side = THREE.DoubleSide; },
      'cat body': (m) => { m.transparent = false; m.depthWrite = true; },
      // USM-Chrom steckt in Blender in einer Node-Gruppe, Backen gibt Schwarz
      'Barres métal.001_baked': (m) => chrome(m),
      'Poignée_baked': (m) => chrome(m),
      'Serrure_baked': (m) => chrome(m),
    };
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = true;
      // Raumhülle und Vorhang werfen keine Schatten (sonst harte Kanten quer über den Tisch)
      let p = o, shell = false;
      while (p) { if (/^(room|wall|floor|Curtain|Rideau|Plane\.004|window)/i.test(p.name)) shell = true; p = p.parent; }
      o.castShadow = !shell;
      for (const m of [o.material].flat()) {
        (FIX[m.name] ?? (m.name.startsWith('needle') ? FIX.needle : null))?.(m);
        if (m.aoMap) m.aoMapIntensity = 1;
        m.needsUpdate = true;
      }
    });
    scene.add(root);
    // Katze: Animationen
    if (gltf.animations.length) {
      mixer.m = new THREE.AnimationMixer(root);
      for (const clip of gltf.animations) mixer.actions[clip.name] = mixer.m.clipAction(clip);
      root.traverse((o) => o.isSkinnedMesh && pick.push(o));
      play(/seated/i);
      setInterval(() => { if (!busy) play(Math.random() < 0.5 ? /sleeping/i : /seated/i); }, 14000);
    }
    document.getElementById('load').remove();
    console.log('[preview] Animationen:', gltf.animations.map((a) => a.name));
  },
  (e) => { if (e.total) document.getElementById('pct').textContent = `${Math.round((e.loaded / e.total) * 100)} %`; },
  (err) => { document.getElementById('load').textContent = 'Szene konnte nicht laden: ' + err.message; },
);

let busy = false;
function play(re, once = false) {
  const name = Object.keys(mixer.actions).find((n) => re.test(n));
  if (!name) return;
  const next = mixer.actions[name];
  next.reset();
  next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat);
  next.clampWhenFinished = once;
  next.play();
  if (mixer.cur && mixer.cur !== next) mixer.cur.crossFadeTo(next, 0.6, false);
  mixer.cur = next;
  return next;
}

// Katze antippen: putzt sich oder gähnt, dann wieder sitzen
const ray = new THREE.Raycaster();
let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || busy) return;
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  const hit = pick.length && ray.intersectObjects(pick, false)[0];
  if (!hit) return;
  busy = true;
  const a = play(Math.random() < 0.5 ? /licking/i : /yawning/i, true);
  setTimeout(() => { busy = false; play(/seated/i); }, Math.min(6000, (a?.getClip().duration ?? 4) * 1000));
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  mixer.m?.update(clock.getDelta());
  controls.update();
  renderer.render(scene, camera);
});
window.__preview = { scene, camera, controls, renderer };
