// Gebackene Blender-Szene (public/models/desk-scene.glb) in einzelne Objekte zerlegen.
//
// Die Szene kommt aus blender/web-prep.py (Texturen + Selbstverschattung gebacken). Hier wird jeder
// Gegenstand herausgelöst und so normalisiert, wie objects.js es erwartet (Ursprung Mitte Unterseite,
// keine Drehung um Y). Die Blender-Position wird zum Desktop-Layout.
//
// Geräte mit Bildschirm (Monitor, MacBook, Handy) behalten ihre gecodete Logik: das gecodete Modell
// bleibt als unsichtbarer Träger, nur sein Bildschirm (Canvas, Klicks, HTML-Overlay) wird auf den
// Bildschirm des Blender-Modells gesetzt. Fehlt die Datei, bleibt alles gecodet.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { livelyWindow } from './window-life.js';
import { makeSteam, addFur, addWhiskers, makeCatDynamics, makeDeepView } from './scene-fx.js';
import { makeCatLife } from './cat-life.js';

const base = import.meta.env.BASE_URL;

// id → Knoten in der Blender-Szene
const NODES = {
  monitor: ['empty_display_pro'],
  keyboard: ['empty_magic_keyboard'],
  mouse: ['empty_magic_mouse'],
  macbook: ['Apple MacBook Pro 14 M4'],
  phone: ['Iphone 17 Pro Max'],
  lamp: ['Bell Portable Moss Table Lamp'],
  mug: ['Speckled Ceramic Mug - Sub-D PBR Ready'],
  plant: ['Modern USM Bedside table', 'Snake Plant | Potted Indoor Plant'],
  shelf: ['Antique Bookcase'],
  cat: ['White Cat Animated AAA'], // sitzt direkt auf der Schneidematte (models/room-decor.js)
  window: ['window.001', 'Curtain Parametric'],
  desk: ['1920s Wooden Office Desk'],
};

// Materialien, die das Backen nicht richtig trifft (Werte aus der Vorschau abgestimmt)
const FIX = {
  'cat fur ': (m) => { m.transparent = false; m.alphaTest = 0.45; m.depthWrite = true; m.side = THREE.DoubleSide; },
  'cat body': (m) => { m.transparent = false; m.depthWrite = true; m.alphaTest = 0.5; }, // Schnurrhaare sind Karten mit Alpha
  'Bookcase wood': (m) => { m.roughnessMap = null; m.roughness = 0.72; m.metalness = 0; }, // Rauheits-Map ist fast spiegelnd
  'Snake Plant | Potted Indoor Plant_baked': (m) => { m.metalnessMap = null; m.metalness = 0; m.roughnessMap = null; m.roughness = 0.7; },
  needle: (m) => { m.color?.set('#4c6a3a'); m.roughness = 0.9; },
  'Barres métal.001_baked': (m) => { m.color.set('#c9ccd1'); m.metalness = 1; m.roughness = 0.28; },
  'Poignée_baked': (m) => { m.color.set('#c9ccd1'); m.metalness = 1; m.roughness = 0.3; },
  'Serrure_baked': (m) => { m.color.set('#b0b3b8'); m.metalness = 1; m.roughness = 0.35; },
};

// GLTFLoader ersetzt Leerzeichen und Punkte in Namen
const byName = (root, n) => root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n));

const yawOf = (q) => new THREE.Euler().setFromQuaternion(q, 'YXZ').y;

// Knoten aus der Szene lösen: Drehung um Y und Lage wandern in den Layout-Eintrag,
// das Modell selbst steht danach mit Mitte Unterseite im Ursprung.
function extract(roots) {
  const pos = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  roots[0].matrixWorld.decompose(pos, q, s);
  const yaw = yawOf(q);
  const unyaw = new THREE.Matrix4().makeRotationY(-yaw).multiply(new THREE.Matrix4().makeTranslation(-pos.x, -pos.y, -pos.z));
  const holder = new THREE.Group();
  for (const r of roots) {
    const m = unyaw.clone().multiply(r.matrixWorld);
    r.removeFromParent();
    m.decompose(r.position, r.quaternion, r.scale);
    holder.add(r);
  }
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(holder);
  const c = new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
  for (const r of roots) r.position.sub(c);
  const model = new THREE.Group();
  model.add(holder);
  // Welt-Position der Mitte Unterseite = pos + R(yaw)·c
  const p = c.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(pos);
  return { model, layout: { p: [p.x, p.y, p.z], r: yaw }, size: box.getSize(new THREE.Vector3()) };
}

// Gecodetes Modell als unsichtbaren Träger behalten; nur «keep»-Meshes bleiben sichtbar.
function hideCoded(coded, keep) {
  coded.traverse((m) => {
    if (m.isMesh && !keep.includes(m)) {
      m.visible = false;
      m.raycast = () => {};
    }
  });
}

// Fläche finden, auf der der Bildschirm liegt: Strahl von vorne auf das Modell
function surfaceZ(model, x, y) {
  model.updateMatrixWorld(true);
  const rc = new THREE.Raycaster(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));
  const hit = rc.intersectObject(model, true)[0];
  return hit ? hit.point.z : null;
}

const ADOPT = {
  // Monitor: Bildschirm auf die Front des Studio Displays setzen
  monitor(coded, model, size) {
    const screen = coded.getObjectByName('screen');
    hideCoded(coded, [screen]);
    // Masse des Studio Display (Gehäuse 62.3 × 36.2 cm, Bild 59.67 × 33.57 cm, Rand rundum gleich):
    // Bildbreite = 95.8 % der Gehäusebreite, Bildmitte = Gehäusemitte
    const w = size.x * (59.67 / 62.3);
    const k = w / 0.965;
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const cy = box.max.y - (size.x * (36.2 / 62.3)) / 2;
    const z = surfaceZ(model, 0, cy) ?? box.max.z;
    screen.scale.setScalar(k);
    screen.position.set(0, cy, z + 0.0004); // knapp vor dem Glas, sonst verschiebt sich das Bild beim Schwenken
    coded.userData.focusBox = () => {
      screen.updateWorldMatrix(true, false);
      const center = screen.getWorldPosition(new THREE.Vector3());
      const sc = screen.getWorldScale(new THREE.Vector3()).x;
      return { center, size: new THREE.Vector3(1.0 * sc, 0.6 * sc, 0.05), fill: 0.74 };
    };
    coded.add(model);
    return coded;
  },
  // MacBook: Deckel des Blender-Modells in den gecodeten Deckel hängen, damit er weiter aufklappt
  macbook(coded, model) {
    const screen = coded.getObjectByName('screen');
    const lid = screen.parent;
    hideCoded(coded, [screen]);
    const scr = byName(model, 'Screan');
    if (scr) {
      // Scharnier = Unterkante Mitte des Blender-Deckels (aus der Bounding Box: die Kompression
      // verschiebt Knoten-Ursprünge, darum nicht den Ursprung verwenden)
      model.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(scr);
      const hinge = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2);
      const rel = new THREE.Matrix4().makeTranslation(-hinge.x, -hinge.y, -hinge.z).multiply(scr.matrixWorld);
      scr.removeFromParent();
      rel.decompose(scr.position, scr.quaternion, scr.scale);
      const holder = new THREE.Group();
      holder.rotation.x = -Math.PI / 2; // Blender: Deckel steht (+Y), gecodet: liegt nach -Z
      holder.add(scr);
      lid.add(holder);
      // Unterteil so verschieben, dass die Scharniere übereinander liegen
      model.position.copy(lid.position).sub(hinge);
      // Blender (x, y, z) → Deckel (x, z, -y)
      // Bildfläche des Modells (in Blender am Material «SCREAN IMAGE» gemessen), als Anteil des Deckels:
      // Breite 98.7 %, Höhe 92.6 %, Unterkante 6.5 % über dem Scharnier, Glas 60 % der Deckeldicke hinter der Vorderkante
      const h = bb.max.y - bb.min.y;
      const sw = bb.max.x - bb.min.x;
      const d = bb.max.z - bb.min.z;
      screen.scale.set((sw * 0.9872) / 0.316, (h * 0.9259) / 0.207, 1);
      screen.position.set(0, bb.max.z - d * 0.585 - hinge.z, -h * (0.0651 + 0.9259 / 2));
    }
    coded.add(model);
    return coded;
  },
  // Fenster: Blender-Rahmen und -Vorhang; die gecodete Logik (Wetterbild, Vorhang auf/zu) bleibt
  window(coded, model) {
    hideCoded(coded, []);
    const tex = coded.getObjectByName('screen').material.map;
    model.scale.multiplyScalar(0.86); // etwas kleiner, damit der Rundbogen in der Übersicht ganz im Bild ist
    model.updateMatrixWorld(true);
    const frame = byName(model, 'window.001');
    const fb = new THREE.Box3().setFromObject(frame);
    // Vorhang mittig vors Fenster: in der Blender-Datei hängt er ein paar Zentimeter versetzt
    const rail = byName(model, 'Curtain Parametric');
    if (rail) {
      const cb = new THREE.Box3().setFromObject(rail);
      const wp = rail.getWorldPosition(new THREE.Vector3());
      wp.x += (fb.min.x + fb.max.x) / 2 - (cb.min.x + cb.max.x) / 2;
      rail.position.copy(rail.parent.worldToLocal(wp));
      rail.updateMatrixWorld(true);
    }
    const W = fb.max.x - fb.min.x;
    const H = fb.max.y - fb.min.y;
    // Öffnung im Rahmen (in Blender gemessen, als Anteil der Aussenmasse): Rechteck mit Rundbogen
    const halfW = W * 0.338;
    const archY = fb.min.y + H * 0.71;
    const opening = { cx: (fb.min.x + fb.max.x) / 2, y0: fb.min.y + H * 0.068, y1: archY + halfW, halfW, archY, z: fb.min.z + 0.006 };
    const { view, seal, setEye } = makeDeepView(tex, opening, [0.6, 0.8, 1.9]);
    coded.add(view, seal, model);
    coded.userData.setEye = setEye;
    coded.userData.opening = opening;

    // Vorhang: beide Stoffbahnen zur Aussenkante hin zusammenschieben (Falten rücken zusammen und werden tiefer)
    const panels = [byName(model, 'Rideau'), byName(model, 'Plane.004')].filter(Boolean)
      .map((m) => { model.attach(m); return m; })
      .map((m) => ({ m, box: new THREE.Box3().setFromObject(m) }))
      .sort((a, b) => a.box.min.x - b.box.min.x);
    panels.forEach((c, i) => {
      const side = i === 0 ? -1 : 1;
      c.m.updateMatrix();
      c.m0 = c.m.matrix.clone();
      c.m.matrixAutoUpdate = false;
      c.pivot = new THREE.Vector3(side < 0 ? c.box.min.x : c.box.max.x, 0, (c.box.min.z + c.box.max.z) / 2);
      c.m.userData.curtain = side;
      c.m.traverse((o) => { if (o.isMesh) o.userData.curtain = side; });
    });
    const T = new THREE.Matrix4();
    const S = new THREE.Matrix4();
    const apply = (open) => {
      for (const c of panels) {
        S.makeScale(1 - open * 0.74, 1, 1 + open * 1.2);
        c.m.matrix.makeTranslation(c.pivot.x, 0, c.pivot.z).multiply(S).multiply(T.makeTranslation(-c.pivot.x, 0, -c.pivot.z)).multiply(c.m0);
        c.m.matrixWorldNeedsUpdate = true;
      }
    };
    const setCoded = coded.userData.setCurtain;
    coded.userData.setCurtain = (a) => { setCoded(a); apply(coded.userData.getCurtain()); };
    const grab = [];
    for (const c of panels) c.m.traverse((o) => { if (o.isMesh) grab.push(o); });
    if (grab.length) coded.userData.curtains = grab;
    apply(coded.userData.getCurtain());
    livelyWindow(coded, { view, opening, tex, panels: panels.map((c, i) => ({ m: c.m, side: i === 0 ? -1 : 1 })) });
    return coded;
  },
  // Handy: Blender-Handy in die gecodete Kipp-Gruppe, damit es sich beim Antippen weiter aufrichtet
  phone(coded, model) {
    const screen = coded.getObjectByName('screen');
    const tilt = screen.parent;
    hideCoded(coded, [screen]);
    const glass = byName(model, 'Touch Panel') ?? byName(model, 'Screen');
    model.updateMatrixWorld(true);
    const gb = glass ? new THREE.Box3().setFromObject(glass) : new THREE.Box3().setFromObject(model);
    const gc = gb.getCenter(new THREE.Vector3());
    model.position.set(-gc.x, screen.position.y - gb.max.y - 0.0004, -gc.z);
    tilt.add(model);
    // Bildfläche = Material «Touch screen» im Glas: 96.05 % der Breite, 98.14 % der Höhe
    const gs = gb.getSize(new THREE.Vector3());
    screen.scale.set((gs.x * 0.9605) / 0.0695, (gs.z * 0.9814) / 0.1506, 1);
    const frame = byName(model, 'Cube');
    if (frame) { const fs = new THREE.Box3().setFromObject(frame).getSize(new THREE.Vector3()); coded.userData.addBezel(fs.x, fs.z); }
    return coded;
  },
};

// Katze: Blender-Katze mit vier Animationen. Sitzt, schläft ab und zu ein, leckt/gähnt beim Antippen.
function catHooks(model, clips) {
  const mixer = new THREE.AnimationMixer(model);
  const find = (re) => clips.find((c) => re.test(c.name));
  const act = (re, once) => {
    const c = find(re);
    if (!c) return null;
    const a = mixer.clipAction(c);
    if (once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    return a;
  };
  // Sprunghaltung (hope-trail.js): es gibt keine Sprung-Animation, darum werden nach der Animation einzelne Knochen
  // um die Querachse gedreht: Vorderbeine nach vorn, Hinterbeine nach hinten gestreckt, Kopf schaut geradeaus
  const LEAP = [['ORG-spine004', -0.18], ['ORG-spine006', -0.35], ['DEF-upper_armL', -1.15], ['DEF-upper_armR', -1.0], ['DEF-thighL', 1.35], ['DEF-thighR', 1.2]]
    .map(([name, a]) => ({ b: model.getObjectByName(name), a, q: new THREE.Quaternion() })).filter((x) => x.b);
  let leap = 0;
  let posed = false;
  const side = new THREE.Vector3();
  const pq = new THREE.Quaternion();
  const turn = new THREE.Quaternion();
  function unpose() { if (posed) for (const x of LEAP) x.b.quaternion.copy(x.q); posed = false; }
  function poseLeap() {
    if (leap < 0.01) return;
    side.set(1, 0, 0).applyQuaternion(model.getWorldQuaternion(pq));
    for (const x of LEAP) {
      x.q.copy(x.b.quaternion);
      x.b.parent.getWorldQuaternion(pq);
      turn.setFromAxisAngle(side, x.a * leap).multiply(pq);
      x.b.quaternion.premultiply(turn).premultiply(pq.invert());
    }
    posed = true;
  }
  const seated = act(/Idle seated/i) ?? act(/seated/i);
  const sleeping = act(/sleeping/i);
  const tricks = [act(/licking/i, true), act(/yawning/i, true)].filter(Boolean);
  let current = seated;
  current?.play();
  const go = (a, fade = 0.6) => {
    if (!a || a === current) return;
    a.reset().play();
    current?.crossFadeTo(a, fade, false);
    current = a;
  };
  let timer = 0;
  let trickN = 0;
  // Sperre: solange eine Antipp-Animation läuft (plus Überblenden zurück), zählt kein weiteres Streicheln
  let lock = 0;
  let onPet = null;
  mixer.addEventListener('finished', () => { go(seated, 0.5); timer = 0; lock = 0.5; });
  return {
    // true = angenommen, false = Katze ist noch beschäftigt
    pet() {
      if (lock > 0) return false;
      const a = tricks[trickN % tricks.length];
      if (a) {
        trickN++;
        lock = a.getClip().duration + 0.6; // Reserve, falls «finished» ausbleibt
        go(a, 0.35);
      } else lock = 1.5;
      timer = 0;
      onPet?.();
      return true;
    },
    tick(dt) {
      unpose();
      mixer.update(dt);
      poseLeap();
      timer += dt;
      lock = Math.max(0, lock - dt);
      // ohne Zutun: nach einer Weile einschlafen, später wieder aufsetzen
      if (current === seated && timer > 16) { go(sleeping, 1.2); timer = 0; }
      else if (current === sleeping && timer > 22) { go(seated, 1.2); timer = 0; }
    },
    /** aufwachen (vor einem Sprung, hope-trail.js) */
    wake() { if (current === sleeping) go(seated, 0.35); timer = 0; },
    /** 0 = sitzt, 1 = gestreckt im Sprung */
    setLeap(k) { leap = k; },
    leap: () => leap,
    // Stimmung für die Schnurrhaare: schläft, sitzt ruhig, oder gerade aktiv (putzt sich, gähnt)
    mood: () => (current === sleeping ? 'sleep' : current === seated ? 'calm' : 'active'),
    onPet(fn) { onPet = fn; },
    setDark() {},
  };
}

/**
 * Lädt die Blender-Szene. Ergebnis: { models, layout, adopt, deskSize } oder null.
 * models[id] = normalisiertes Modell, layout[id] = Desktop-Platz aus Blender.
 */
export async function loadBlenderScene({ lite = false, onStatus = () => {}, onProgress } = {}) {
  // lite = Handy/Tablet: kleinere Texturen (≈ 160 statt 700 MB Grafikspeicher), sonst bricht iOS Safari ab
  const file = lite ? 'models/desk-scene-mobile.glb' : 'models/desk-scene.glb';
  let gltf;
  try {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    gltf = await loader.loadAsync(`${base}${file}`, onProgress);
    onStatus(`Blender-Szene geladen: ${file}`);
  } catch (err) {
    console.warn('[blender] Szene nicht geladen, bleibe beim gecodeten Modell', err);
    onStatus(`Blender-Szene NICHT geladen (${file}): ${err?.message ?? err}`);
    return null;
  }
  const root = gltf.scene;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      (FIX[m.name] ?? (m.name.startsWith('needle') ? FIX.needle : null))?.(m);
      if (m.map) m.map.anisotropy = lite ? 1 : 4;
      // Echtes Glas (Transmission) lässt three.js die ganze Szene ein zweites Mal zeichnen: halbe Bildrate
      // für zwei Handy-Scheiben und Kameralinsen. Ein dünner, spiegelnder Film sieht fast gleich aus.
      if (m.transmission > 0) { m.transmission = 0; m.transparent = true; m.opacity = 0.18; m.depthWrite = false; m.roughness = Math.min(m.roughness, 0.08); }
    }
  });
  // Dünne Nadeln und Haare: keine Schatten (spart viel, sieht gleich aus)
  byName(root, 'bonsai-needles')?.traverse((o) => { o.castShadow = false; });

  const models = {};
  const layout = {};
  const sizes = {};
  for (const [id, names] of Object.entries(NODES)) {
    const nodes = names.map((n) => byName(root, n)).filter(Boolean);
    if (!nodes.length) continue;
    const { model, layout: l, size } = extract(nodes);
    models[id] = model;
    layout[id] = l;
    sizes[id] = size;
  }
  if (layout.cat) layout.cat.p[1] = 0; // in der Datei sass die Katze noch auf dem gefalteten Hoodie
  if (models.cat) {
    const hooks = catHooks(models.cat, gltf.animations);
    const body = [];
    models.cat.traverse((o) => { if (o.isSkinnedMesh) { o.frustumCulled = false; body.push(o); } });
    for (const b of body) if (b.material.name === 'cat body') { // nicht auf die Haar-Karten
      // ?fur=0…36 zum Testen der Leistung (0 = ohne Fell)
      const q = new URLSearchParams(location.search);
      const shells = q.has('fur') ? Math.max(0, Math.min(36, +q.get('fur') || 0)) : lite ? 14 : 36;
      if (shells > 0) addFur(b, { shells });
      addWhiskers(b);
      // Fell und Schnurrhaare schwingen der Bewegung nach; beim Streicheln läuft eine Welle über den Rücken
      const dyn = makeCatDynamics(b);
      const tick = hooks.tick;
      const life = makeCatLife(b); // Blick, Blinzeln, Atem, Ohren, Schwanzspitze
      hooks.tick = (dt, t) => { tick(dt); life.apply(dt, t, hooks.mood()); dyn.tick(dt, t, hooks.mood(), 1 - 0.75 * hooks.leap()); };
      hooks.lookAt = life.lookAt;
      hooks.setDark = life.setDark;
      hooks.onPet(dyn.stroke);
    }
    Object.assign(models.cat.userData, hooks);
  }
  if (models.mug) {
    const steam = makeSteam();
    steam.position.y = sizes.mug.y * 0.86;
    models.mug.add(steam);
    models.mug.userData.tick = (dt, t) => steam.userData.tick(t);
  }
  if (models.lamp) {
    const light = new THREE.PointLight('#ffb866', 1.2, 3, 1.6);
    light.position.set(0, sizes.lamp.y * 0.72, 0);
    light.castShadow = !lite; // Punktlicht-Schatten = 6 Schattenkarten, am Handy zu teuer
    light.shadow.mapSize.set(512, 512);
    light.shadow.bias = -0.003;
    light.shadow.radius = 4;
    light.name = 'light';
    models.lamp.add(light);
    models.lamp.traverse((o) => { if (o.isMesh) o.castShadow = false; }); // Licht sitzt im Schirm
  }
  for (const id of Object.keys(ADOPT)) {
    if (!models[id]) continue;
    const model = models[id];
    const size = sizes[id];
    // gecodetes Modell bleibt die Wurzel (seine Hooks rechnen mit g.parent = Objekt-Gruppe)
    model.userData.adopt = (coded) => ADOPT[id](coded, model, size);
  }
  // Was nicht gebraucht wird (z. B. der Hoodie), gibt seinen Speicher frei: am Handy zählt jede Textur
  const texturesOf = (m) => Object.values(m).filter((v) => v?.isTexture);
  const used = new Set();
  for (const model of Object.values(models)) model.traverse((o) => { if (o.isMesh) for (const m of [o.material].flat()) for (const t of texturesOf(m)) used.add(t.source); });
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const m of [o.material].flat()) {
      for (const t of texturesOf(m)) if (!used.has(t.source)) { t.dispose(); t.source.data?.close?.(); }
      m.dispose();
    }
  });
  return { models, layout, deskSize: sizes.desk };
}
