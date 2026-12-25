// Quest «Wo ist Hope?» in der Szene: Hope verschwindet ins Bücherregal, leuchtende Pfoten auf dem Tisch,
// Miauen aus dem Regal, und am Schluss springt sie zurück auf ihre Matte.
// Die Logik (Stufen) liegt in quest.js; hier nur, was man sieht und hört.
import * as THREE from 'three';
import './hope-trail.css';

const PAW_COLOR = '#9dff7a'; // Katzenminze leuchtet grünlich
const SPOT_SCALE = 0.72; // im Regal etwas kleiner, damit sie zwischen die Bretter passt

function pawTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  const blob = (cx, cy, rx, ry) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fill(); };
  blob(32, 40, 13, 11); // Ballen
  blob(18, 24, 5, 6.5);
  blob(27, 17, 5, 7);
  blob(37, 17, 5, 7);
  blob(46, 24, 5, 6.5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Miauen, synthetisch (kein Audiofile): Tonhöhe hoch und wieder runter, durch einen «Mund»-Filter */
function meow() {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)();
    const t = A.currentTime;
    const o = A.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520, t);
    o.frequency.linearRampToValueAtTime(900, t + 0.18);
    o.frequency.linearRampToValueAtTime(640, t + 0.55);
    const f = A.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 3;
    f.frequency.setValueAtTime(900, t);
    f.frequency.linearRampToValueAtTime(1700, t + 0.2);
    f.frequency.linearRampToValueAtTime(800, t + 0.6);
    const g = A.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.06);
    g.gain.linearRampToValueAtTime(0.22, t + 0.4);
    g.gain.linearRampToValueAtTime(0, t + 0.65);
    o.connect(f).connect(g).connect(A.destination);
    o.start(t);
    o.stop(t + 0.7);
    o.onended = () => A.close();
  } catch { /* kein Audio */ }
}

export function createHopeTrail({ scene, camera, objects, isMobile = () => false }) {
  const cat = objects.cat;
  const body = cat.children[0]; // Hope selbst; die Matte (decor-mat) und die Trefferbox bleiben liegen
  const proxy = cat.children.find((c) => c.userData.hitProxy);
  const mat = cat.getObjectByName('decor-mat');
  const home = { p: body.position.clone(), q: body.quaternion.clone(), s: body.scale.clone() };
  const noRay = () => {};
  const rays = new Map([proxy, mat].filter(Boolean).map((m) => [m, m.raycast]));

  // Trefferbox für Hope im Regal (Grösse aus ihrer Bounding Box in der Ruhelage)
  cat.updateMatrixWorld(true);
  const restBox = new THREE.Box3().setFromObject(body);
  const restSize = restBox.getSize(new THREE.Vector3());
  const spotProxy = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false }));
  spotProxy.userData.hitProxy = true;
  spotProxy.raycast = noRay;
  cat.add(spotProxy);

  // ---------- Versteck im Regal: neben den Büchern auf demselben Brett ----------
  const v = new THREE.Vector3();
  function hideout() {
    const books = scene.getObjectByName('decor-books'); // fehlt in der gecodeten Ersatzszene (?alt)
    const shelf = objects.shelf ? new THREE.Box3().setFromObject(objects.shelf) : null;
    if (!shelf || shelf.isEmpty()) return null;
    const b = books ? new THREE.Box3().setFromObject(books) : shelf;
    const len = Math.max(restSize.x, restSize.z) * SPOT_SCALE; // Hope liegt längs zum Brett
    if (isMobile()) {
      // Handy: man sieht das Regal von der Stirnseite, die Seitenwand verdeckt die Bretter (und oben drauf ist ausserhalb
      // des Kamerabilds) → Hope liegt rechts auf dem Tisch, direkt vor dem Regal, neben der Lampe
      return { p: new THREE.Vector3(shelf.min.x - 0.27, cat.position.y, -0.06), yaw: Math.PI };
    }
    // Desktop: Regal an der Rückwand, Hope liegt rechts neben den Büchern auf demselben Brett und schaut in den Raum
    const y = books ? b.min.y : Math.min(shelf.max.y - 0.4, 0.5);
    return { p: new THREE.Vector3(b.max.x + 0.04 + len / 2, y, (b.min.z + b.max.z) / 2), yaw: -Math.PI / 2 };
  }
  const worldQ = new THREE.Quaternion();
  function placeAt({ p, yaw }) {
    cat.updateMatrixWorld(true);
    body.position.copy(cat.worldToLocal(p.clone()));
    cat.getWorldQuaternion(worldQ);
    body.quaternion.copy(worldQ.invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)));
    body.scale.copy(home.s).multiplyScalar(SPOT_SCALE);
    body.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(body);
    box.getCenter(v);
    spotProxy.position.copy(cat.worldToLocal(v.clone()));
    const s = box.getSize(new THREE.Vector3()).divideScalar(cat.scale.x);
    spotProxy.scale.set(s.x + 0.03, s.y + 0.02, s.z + 0.03);
  }

  let state = 'home'; // home | hidden | jumping
  let jump = null;
  function setHidden(hidden) {
    for (const [m, r] of rays) m.raycast = hidden ? noRay : r; // Matte und alte Box antippen = nichts
    spotProxy.raycast = hidden ? THREE.Mesh.prototype.raycast : noRay;
  }
  function hide() {
    const h = hideout();
    if (!h) return false;
    placeAt(h);
    setHidden(true);
    state = 'hidden';
    return true;
  }
  function goHome(animate = true) {
    setHidden(false);
    if (!animate || state !== 'hidden') {
      body.position.copy(home.p);
      body.quaternion.copy(home.q);
      body.scale.copy(home.s);
      state = 'home';
      return;
    }
    jump = { t: 0, from: { p: body.position.clone(), q: body.quaternion.clone(), s: body.scale.clone() } };
    state = 'jumping';
  }

  // ---------- Ist ein Punkt gerade im Bild? ----------
  /** Hope darf nur verschwinden, wenn weder ihre Matte noch das Versteck zu sehen ist */
  // Mittelpunkt im Bild (mit etwas Rand)? Ein Zipfel am Bildrand fällt niemandem auf.
  const onScreen = (p) => {
    const n = p.clone().project(camera);
    return n.z < 1 && Math.abs(n.x) < 1.2 && Math.abs(n.y) < 1.2;
  };
  function canVanish() {
    cat.updateMatrixWorld(true);
    camera.updateMatrixWorld();
    const h = hideout();
    if (!h) return false; // kein Regal: Hope bleibt, die Quest startet nicht
    return !onScreen(center()) && !onScreen(h.p.clone().add(new THREE.Vector3(0, 0.08, 0)));
  }

  // ---------- Leuchtende Pfoten von der Matte zu den Skizzenbüchern ----------
  const paws = new THREE.Group();
  paws.name = 'hope-paws';
  paws.visible = false;
  scene.add(paws);
  const pawMat = new THREE.MeshBasicMaterial({ map: pawTexture(), color: PAW_COLOR, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 });
  const pawGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  function buildPaws() {
    paws.clear();
    cat.updateMatrixWorld(true);
    objects.sketchbook.updateMatrixWorld(true);
    const a = new THREE.Box3().setFromObject(mat ?? cat).getCenter(new THREE.Vector3());
    const sb = objects.sketchbook.position.clone();
    const y = Math.max(0.003, (mat ? new THREE.Box3().setFromObject(mat).max.y : 0) + 0.002);
    const dir = sb.clone().sub(a).setY(0);
    const dist = dir.length();
    dir.normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const step = 0.075 * Math.max(0.7, objects.cat.scale.x);
    const n = Math.max(6, Math.floor((dist - 0.12) / step));
    for (let i = 1; i <= n; i++) {
      const p = a.clone().addScaledVector(dir, i * step).addScaledVector(side, (i % 2 ? 1 : -1) * step * 0.28 + Math.sin(i * 0.7) * 0.02);
      const m = new THREE.Mesh(pawGeo, pawMat);
      m.position.set(p.x, y, p.z);
      m.rotation.y = Math.atan2(-dir.x, -dir.z) + (i % 2 ? 0.15 : -0.15);
      m.scale.setScalar(step * 0.62);
      m.renderOrder = 2;
      paws.add(m);
    }
  }
  let pawsWanted = false;
  function showPaws(on) {
    if (on && !pawsWanted) buildPaws();
    pawsWanted = on;
    if (on) paws.visible = true;
  }

  // ---------- «Miau!» über dem Versteck (zeigt am Rand, wohin, wenn das Regal nicht im Bild ist) ----------
  const bubble = document.createElement('div');
  bubble.className = 'hope-bubble';
  bubble.setAttribute('aria-hidden', 'true');
  bubble.hidden = true;
  document.body.append(bubble);
  let bubbleT = 0;
  function ping() {
    meow();
    bubbleT = 2.8;
    bubble.hidden = false;
  }
  function placeBubble() {
    const src = state === 'home' ? new THREE.Box3().setFromObject(body) : new THREE.Box3().setFromObject(body);
    const top = src.getCenter(new THREE.Vector3());
    top.y = src.max.y + 0.04;
    const ndc = top.project(camera);
    const behind = ndc.z > 1;
    let x = ndc.x;
    let y = ndc.y;
    const off = behind || Math.abs(x) > 0.92 || Math.abs(y) > 0.9;
    if (behind) { x = -x; y = -y; }
    const k = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.82, 1);
    if (off) { x /= k; y /= k; }
    bubble.textContent = off ? (x > 0 ? 'Miau! →' : '← Miau!') : 'Miau!';
    bubble.style.transform = `translate(${((x + 1) / 2) * innerWidth}px, ${((1 - y) / 2) * innerHeight}px) translate(-50%, -100%)`;
  }

  // ---------- pro Bild ----------
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  function tick(dt) {
    // Pfoten blenden weich ein und aus
    const target = pawsWanted ? 1 : 0;
    pawMat.opacity += (target * 0.85 - pawMat.opacity) * Math.min(1, dt * 3);
    if (!pawsWanted && pawMat.opacity < 0.01) paws.visible = false;
    if (jump) {
      jump.t = Math.min(1, jump.t + dt / 1.3);
      const k = ease(jump.t);
      body.position.lerpVectors(jump.from.p, home.p, k);
      body.position.y += Math.sin(Math.PI * k) * 0.35 / cat.scale.x; // Bogen: Sprung vom Regal
      body.quaternion.slerpQuaternions(jump.from.q, home.q, k);
      body.scale.lerpVectors(jump.from.s, home.s, k);
      if (jump.t >= 1) { jump = null; state = 'home'; }
    }
    if (bubbleT > 0) {
      bubbleT -= dt;
      placeBubble();
      if (bubbleT <= 0) bubble.hidden = true;
    }
  }

  /** Mittelpunkt von Hope in Weltkoordinaten (für «Ist sie auf dem Foto?») */
  const center = () => new THREE.Box3().setFromObject(body).getCenter(new THREE.Vector3());

  return {
    get state() { return state; },
    hide,
    goHome,
    canVanish,
    showPaws,
    ping,
    center,
    tick,
    /** nach einem Layoutwechsel (Desktop ↔ Handy): Versteck und Pfoten neu berechnen */
    relayout() {
      const h = state === 'hidden' && hideout();
      if (h) placeAt(h);
      if (pawsWanted) buildPaws();
    },
  };
}
