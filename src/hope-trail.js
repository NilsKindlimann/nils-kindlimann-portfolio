// Quest «Wo ist Hope?» in der Szene: Hope verschwindet, im Dunkeln glänzen zwei Augen, leuchtende Pfoten laufen
// über den Tisch, ein Leckerli lockt sie ins Regal hervor, und am Schluss springt sie zurück auf ihre Matte.
// Die Logik (Stufen) liegt in quest.js; hier nur, was man sieht und hört. Teile:
//   hope-paws.js (Spur) · hope-den.js (Augen im Dunkeln) · hope-clues.js (Dinge zum Antippen) · hope-sound.js
import * as THREE from 'three';
import './hope-trail.css';
import { createPaws } from './hope-paws.js';
import { createDen } from './hope-den.js';
import { createClues, spring } from './hope-clues.js';
import { meow, purr, rattle, thump, tink } from './hope-sound.js';
import { CAT_U } from './models/scene-fx.js';
import { DONE } from './quest.js';

const SPOT_SCALE = 0.72; // im Regal etwas kleiner, damit sie zwischen die Bretter passt
const PHOTO_KEY = 'nk-hope-photo'; // Sofortbild als Andenken { img, at }, nur auf diesem Gerät
const NUDGE_EVERY = 24; // aktive Sekunden bis zum nächsten stillen Hinweis in der Szene

/**
 * toast(text) · isFocused(): Nahansicht offen · isDark(): Lampe aus · eye(): Blickpunkt der Übersicht
 * portrait(): { url, x, y, r } Bild der Szene mit Hope (Ersatz, falls kein Foto gespeichert ist) · onHome(): Hope ist gelandet
 * covered(x, y): dort ist ein normales Objekt zu sehen (es gewinnt gegen eine Spur, die nur knapp daneben liegt)
 * gaze(punkt | null, begin): Handy, Blick zu einem Punkt gleiten lassen bzw. zurück
 */
export function createHopeTrail({ scene, camera, objects, quest, isMobile = () => false, toast, isFocused, isDark, eye, portrait, onHome, covered = () => false, gaze = () => {} }) {
  const cat = objects.cat;
  const body = cat.children[0]; // Hope selbst; die Matte (decor-mat) und die Trefferbox bleiben liegen
  const proxy = cat.children.find((c) => c.userData.hitProxy);
  const mat = cat.getObjectByName('decor-mat');
  const home = { p: body.position.clone(), q: body.quaternion.clone(), s: body.scale.clone() };
  const noRay = () => {};
  const rays = new Map([proxy, mat].filter(Boolean).map((m) => [m, m.raycast]));
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => mq.matches;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // Trefferbox für Hope im Regal (Grösse aus ihrer Bounding Box in der Ruhelage)
  cat.updateMatrixWorld(true);
  const restBox = new THREE.Box3().setFromObject(body);
  const restSize = restBox.getSize(new THREE.Vector3());
  const spotProxy = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ visible: false }));
  spotProxy.userData.hitProxy = true;
  spotProxy.raycast = noRay;
  cat.add(spotProxy);

  // ---------- Oberste Fläche an einer Stelle des Tisches (Tisch, Tastatur, Zettel, Buch …) ----------
  const downRay = new THREE.Raycaster();
  function height(x, z) {
    let y = 0;
    if (mat) {
      const b = new THREE.Box3().setFromObject(mat);
      if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) y = b.max.y;
    }
    downRay.set(V(x, 0.16, z), V(0, -1, 0));
    const on = [scene.getObjectByName('desk'), objects.keyboard, objects.mouse, objects.notes, objects.sketchbook, objects.card].filter((o) => o?.visible);
    const hit = downRay.intersectObjects(on, true).find(({ object: o }) => {
      if (o.userData.hitProxy || o.isSprite) return false;
      for (let m = o; m; m = m.parent) if (!m.visible) return false;
      return true;
    });
    return Math.max(y, hit && hit.point.y > -0.05 ? hit.point.y : 0);
  }

  // ---------- Fundort: im Regal neben den Büchern. Dorthin kommt sie für ein Leckerli ----------
  const v = new THREE.Vector3();
  const w = new THREE.Vector3();
  function hideout() {
    const books = scene.getObjectByName('decor-books'); // fehlt in der gecodeten Ersatzszene (?alt)
    const shelf = objects.shelf ? new THREE.Box3().setFromObject(objects.shelf) : null;
    if (!shelf || shelf.isEmpty()) return null;
    const b = books ? new THREE.Box3().setFromObject(books) : shelf;
    const len = Math.max(restSize.x, restSize.z) * SPOT_SCALE; // Hope liegt längs zum Brett
    if (isMobile()) {
      // Handy: man sieht das Regal von der Stirnseite, die Seitenwand verdeckt die Bretter (und oben drauf ist ausserhalb
      // des Kamerabilds) → Hope sitzt rechts auf dem Tisch vor dem Regal. Vorher lauert sie im Spalt hinter der Tischkante.
      const p = V(shelf.min.x - 0.27, 0, 0.13);
      p.y = height(p.x, p.z);
      return { p, yaw: -Math.PI / 2, den: V(shelf.min.x - 0.09, 0.05, 0.1), treat: V(p.x - 0.13, p.y + 0.001, p.z + 0.09) };
    }
    // Desktop: Regal an der Rückwand, Hope liegt rechts neben den Büchern auf demselben Brett und schaut in den Raum
    const y = books ? b.min.y : Math.min(shelf.max.y - 0.4, 0.5);
    const p = V(b.max.x + 0.04 + len / 2, y, (b.min.z + b.max.z) / 2);
    // im Fach nebenan ist es stockdunkel: dort sitzt sie, bis etwas Gutes lockt
    return { p, yaw: -Math.PI / 2, den: V(p.x + 0.4, y + 0.13, p.z), treat: V(p.x - 0.09, y + 0.001, b.max.z + 0.005) };
  }
  const worldQ = new THREE.Quaternion();
  const UP = V(0, 1, 0);
  const squash = spring(0, 260, 15); // Stauchen beim Ducken und Landen, Strecken im Flug
  const PIVOT = V(0, restSize.y * 0.42, 0); // im Sprung dreht sie sich um die Körpermitte, nicht um die Pfoten
  const tiltQ = new THREE.Quaternion();
  const X = V(1, 0, 0);
  const pose = { tilt: 0, p: V(0, 0, 0), q: new THREE.Quaternion(), k: 1 }; // Welt-Position, Drehung relativ zur Gruppe, Grösse
  function localYaw(yaw) {
    cat.updateMatrixWorld(true);
    cat.getWorldQuaternion(worldQ);
    return worldQ.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
  }
  function applyPose() {
    body.position.copy(cat.worldToLocal(v.copy(pose.p)));
    body.quaternion.copy(pose.q);
    if (pose.tilt) {
      tiltQ.setFromAxisAngle(X, pose.tilt);
      body.position.add(v.copy(PIVOT).sub(w.copy(PIVOT).applyQuaternion(tiltQ)).applyQuaternion(pose.q).multiplyScalar(pose.k / cat.scale.x));
      body.quaternion.multiply(tiltQ);
    }
    const q = squash.x;
    body.scale.copy(home.s).multiply(v.set(1 - q * 0.45, 1 + q, 1 - q * 0.45)).multiplyScalar(pose.k);
  }
  const homePose = () => { cat.updateMatrixWorld(true); return { p: cat.localToWorld(home.p.clone()), q: home.q.clone(), k: 1 }; };
  const spotPose = (h) => ({ p: h.p.clone(), q: localYaw(h.yaw), k: SPOT_SCALE });
  // unsichtbare Trefferbox auf Hope bzw. auf ihre Augen legen
  function coverSpot(c, size) {
    spotProxy.position.copy(cat.worldToLocal(v.copy(c)));
    spotProxy.scale.copy(size).divideScalar(cat.scale.x);
  }

  // Das Fell ist länger, als das Regalbrett dick ist: ein unsichtbarer Block unter dem Brett (schreibt nur Tiefe)
  // verdeckt die Haare, die sonst darunter herausschauen. Hope wird dafür nach ihm gezeichnet.
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.32), new THREE.MeshBasicMaterial({ colorWrite: false }));
  board.renderOrder = 0.5;
  board.raycast = noRay;
  board.visible = false;
  scene.add(board);
  body.traverse((m) => { if (m.isMesh && !m.material.transparent && m.renderOrder === 0) m.renderOrder = 1; }); // das Fell hat schon eine eigene Folge

  // Aus dem dunklen Fach springt sie als schwarzer Umriss und wird im Flug hell (k = 0 schwarz … 1 normal)
  const shade = (k) => { CAT_U.uCatDim.value = k; };

  const den = createDen({ scene, camera, reduced });
  let state = 'home'; // home | hidden | jumping
  let shy = false; // versteckt und nur als Augenpaar zu sehen
  function setHidden(hidden) {
    for (const [m, r] of rays) m.raycast = hidden ? noRay : r; // Matte und alte Box antippen = nichts
    spotProxy.raycast = hidden ? THREE.Mesh.prototype.raycast : noRay;
  }
  /** Hope versteckt sich: scheu im Dunkeln oder (nach dem Leckerli) sichtbar am Fundort */
  function hide() {
    const h = hideout();
    if (!h) return false;
    hops = null;
    stretch(0);
    shade(1);
    warmGoal = 0;
    shy = !quest.lured;
    Object.assign(pose, spotPose(h));
    squash.set(0);
    applyPose();
    body.visible = !shy;
    board.visible = !shy && !isMobile();
    board.position.copy(h.p).add(v.set(0, -0.041, 0));
    den.place(h.den);
    den.show(shy);
    if (shy) coverSpot(h.den, V(0.2, 0.18, 0.1));
    else {
      const b = new THREE.Box3().setFromObject(body);
      coverSpot(b.getCenter(V(0, 0, 0)), b.getSize(V(0, 0, 0)).addScalar(0.02));
    }
    setHidden(true);
    state = 'hidden';
    return true;
  }

  // ---------- Springen: ducken, Bogen, landen. Ein Weg kann mehrere Sprünge haben ----------
  let hops = null; // { list, i, phase, t, from, done }
  // Haltung im Sprung: k = Strecken der Beine, tilt = Körper nach vorn gekippt (rad)
  function stretch(k, tilt = 0) { cat.userData.setLeap?.(k); pose.tilt = tilt; }
  function leap(list, done) {
    hops = { list, i: 0, phase: 'crouch', t: 0, from: { p: pose.p.clone(), q: pose.q.clone(), k: pose.k }, done };
  }
  const smooth = (x) => x * x * (3 - 2 * x);
  function updateHops(dt) {
    squash.tick(dt);
    if (hops) {
      const { list, from } = hops;
      const to = list[hops.i];
      hops.t += dt;
      if (hops.phase === 'crouch' && to.wait > 0) { to.wait -= dt; hops.t = 0; } else if (hops.phase === 'crouch') {
        squash.to = -0.2;
        to.dir ??= localYaw(Math.atan2(to.p.x - from.p.x, to.p.z - from.p.z)); // in Sprungrichtung drehen
        const k = smooth(Math.min(1, hops.t / 0.34));
        pose.q.slerpQuaternions(from.q, to.dir, k * (to.turn ?? 0.8));
        if (hops.t >= 0.4) { hops.phase = 'air'; hops.t = 0; hops.q = pose.q.clone(); to.start?.(); squash.to = 0.1; squash.v = 3; }
      } else if (hops.phase === 'air') {
        const T = to.T ?? 0.62;
        const k = Math.min(1, hops.t / T);
        pose.p.lerpVectors(from.p, to.p, k);
        pose.p.y += 4 * k * (1 - k) * to.h; // Wurfparabel
        pose.p.z += Math.sin(Math.PI * k) * (to.out ?? 0); // um eine Kante herum
        pose.k = from.k + (to.k - from.k) * k;
        if (to.dawn) shade(smooth(Math.min(1, k / to.dawn)));
        // Nase hoch beim Absprung, waagrecht im Scheitel, vor der Landung wieder aufrecht
        const air = smooth(Math.min(1, k / 0.22)) * smooth(Math.min(1, (1 - k) / 0.3));
        stretch(air, air * (0.62 - 0.4 * Math.cos(Math.PI * k)));
        pose.q.slerpQuaternions(hops.q, to.q ?? hops.q, smooth(k));
        if (k > 0.75) squash.to = 0;
        if (k >= 1) {
          stretch(0);
          squash.to = 0;
          squash.v = -3.4;
          thump();
          to.land?.();
          if (!hops) return; // die Landung hat schon alles hingestellt
          hops.phase = 'rest';
          hops.t = 0;
        }
      } else if (hops.t >= (to.rest ?? 0.16)) {
        hops.i++;
        if (hops.i >= list.length) { const { done } = hops; hops = null; done?.(); } else Object.assign(hops, { phase: 'crouch', t: 0, from: { p: pose.p.clone(), q: pose.q.clone(), k: pose.k } });
      }
      applyPose();
    } else if (Math.abs(squash.x) > 0.001 || Math.abs(squash.v) > 0.01) applyPose();
  }

  /** Leckerli liegt da: Augen gross, dann springt sie aus dem Dunkeln an den Fundort und frisst */
  function comeOut() {
    const h = hideout();
    if (state !== 'hidden' || !shy || !h) return;
    den.perk(1.2);
    cat.userData.wake?.();
    clearTimeout(outT);
    outT = setTimeout(() => {
      if (state !== 'hidden' || !shy || !quest.lured) return;
      shy = false;
      const land = () => {
        hide(); // Trefferbox und Lage am Fundort
        squash.v = -3.4;
        clues.eat(2.4);
        gazeBack(3.6);
        petBody();
        say('Miau!', 2);
        meow();
      };
      if (reduced()) { land(); return; }
      // Das Gesicht taucht ab, während sie sich (unsichtbar) duckt; erst der Absprung zeigt sie:
      // am Handy von unten hinter der Tischkante hervor, am Desktop aus dem Schwarz des Fachs
      const m = isMobile();
      den.show(false);
      pose.p.copy(h.den);
      pose.p.y = h.p.y - (m ? 0.3 : 0);
      pose.k = SPOT_SCALE;
      leap([{ ...spotPose(h), h: m ? 0.24 : 0.07, out: m ? 0 : 0.26, T: m ? 0.66 : 0.6, turn: 1, dawn: m ? 0 : 0.6, start: () => { shade(m ? 1 : 0); body.visible = true; }, land }]);
    }, reduced() ? 300 : 1300);
  }
  let outT = 0;
  // geführter Blick endet nach ein paar Sekunden von selbst
  let gazeT = 0;
  const gazeBack = (sec) => { clearTimeout(gazeT); gazeT = setTimeout(() => gaze(null), sec * 1000); };
  const petBody = () => body.children.length && cat.userData.showOff?.();

  function goHome(animate = true) {
    if (animate && state === 'jumping') return; // ist schon unterwegs
    clearTimeout(outT);
    setHidden(false);
    den.show(false);
    shade(1);
    body.visible = true;
    board.visible = false;
    shy = false;
    const end = homePose();
    if (!animate || state !== 'hidden' || reduced()) {
      hops = null;
      stretch(0);
      warmGoal = 0;
      squash.set(0);
      body.position.copy(home.p);
      body.quaternion.copy(home.q);
      body.scale.copy(home.s);
      const was = state;
      state = 'home';
      if (animate && was === 'hidden') { gaze(center(), true); arrive(); } else gaze(null);
      return;
    }
    state = 'jumping';
    cat.userData.wake?.();
    paws.homeward();
    warmGoal = 1;
    const list = [];
    // zuerst auf die freie Stelle in der Tischmitte. Handy: erst gleitet der Blick zu ihr, dann springt sie
    const mid = isMobile() ? V(0.05, 0, 0.13) : V(0.03, 0, 0.1);
    mid.y = height(mid.x, mid.z);
    list.push({ p: mid, k: 0.94, h: 0.16, T: isMobile() ? 0.62 : 0.72, rest: 0.1, wait: isMobile() ? 0.9 : 0 });
    clearTimeout(gazeT);
    gaze(center(), true);
    list.push({ ...end, h: isMobile() ? 0.2 : 0.24, T: 0.66, rest: 0.1, land: () => { clues.show(clues.tin, false, true); clues.show(clues.matHair, false, true); } });
    leap(list, () => { state = 'home'; arrive(); });
  }
  // Ankunft: warmes Licht, Schnurren, danach entwickelt sich das Sofortbild am Fundort
  let warm = 0;
  let warmGoal = 0;
  let photoIn = 0;
  function arrive() {
    purr(5.5);
    navigator.vibrate?.([30, 60, 30, 60, 30, 60, 30]);
    say('prrrrr', 4.2);
    warmGoal = 1;
    setTimeout(() => { warmGoal = 0; }, 5200);
    photoIn = isMobile() ? 5 : 2.6; // Handy: erst Hope, dann zeigt der Blick kurz auf das Bild
    gazeBack(7.6);
    onHome?.();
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
    return !onScreen(center()) && !onScreen(h.den);
  }

  // ---------- Leuchtende Pfoten ----------
  const paws = createPaws({ scene, camera, reduced });
  function buildPaws() {
    scene.updateMatrixWorld(true);
    const c = cat.position;
    const b = objects.sketchbook.position;
    const at = (x, z) => V(x, 0, z);
    const k = objects.keyboard;
    const step = 0.066 * Math.max(0.8, cat.scale.x);
    const shelf = hideout();
    const trails = k?.visible && !isMobile()
      ? [
        // zwischen MacBook und iPhone durch, quer über die Tastatur, am Stift vorbei auf das oberste Buch
        [at(c.x + 0.12, c.z + 0.1), at(c.x + 0.36, c.z + 0.06), at(-0.24, 0.0), at(k.position.x - 0.24, k.position.z + 0.06), at(k.position.x, k.position.z + 0.015), at(k.position.x + 0.2, k.position.z + 0.05), at(b.x - 0.13, b.z - 0.14), at(b.x - 0.02, b.z + 0.0)],
        [at(b.x + 0.12, b.z - 0.16), at(0.96, -0.02), at(0.99, -0.24), at(shelf ? shelf.p.x : 0.97, -0.46)],
      ]
      : [
        [at(c.x + 0.06, c.z - 0.06), at(c.x + 0.2, c.z - 0.1), at(b.x - 0.2, b.z + 0.03), at(b.x - 0.02, b.z + 0.02)],
        [at(b.x + 0.12, b.z + 0.13), at(b.x + 0.21, b.z + 0.12), at(b.x + 0.33, b.z + 0.03)],
      ];
    paws.build(trails.map((pts) => ({ pts, step })), height);
  }
  let pawsWanted = false;
  let built = false;
  function showPaws(on) {
    if (on && !built) { buildPaws(); built = true; }
    if (on !== pawsWanted) paws.show(on);
    pawsWanted = on;
  }

  // ---------- «Miau!» über dem Versteck (zeigt am Rand, wohin, wenn das Regal nicht im Bild ist) ----------
  const bubble = document.createElement('div');
  bubble.className = 'hope-bubble';
  bubble.setAttribute('aria-hidden', 'true');
  bubble.hidden = true;
  document.body.append(bubble);
  let bubbleT = 0;
  let bubbleText = 'Miau!';
  function say(text, sec = 2.8) {
    bubbleText = text;
    bubbleT = sec;
    bubble.hidden = isFocused(); // in der Nahansicht wäre sie im Weg
  }
  function ping() {
    meow();
    den.perk();
    say('Miau!');
    bubble.hidden = false;
  }
  function placeBubble() {
    const src = new THREE.Box3().setFromObject(body);
    const top = shy ? den.group.position.clone() : src.getCenter(new THREE.Vector3());
    top.y = shy ? top.y + 0.09 : src.max.y + 0.04;
    const ndc = top.project(camera);
    const behind = ndc.z > 1;
    let x = ndc.x;
    let y = ndc.y;
    const off = behind || Math.abs(x) > 0.92 || Math.abs(y) > 0.9;
    if (behind) { x = -x; y = -y; }
    const k = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.82, 1);
    if (off) { x /= k; y /= k; }
    bubble.textContent = off ? (x > 0 ? `${bubbleText} →` : `← ${bubbleText}`) : bubbleText;
    const half = bubble.offsetWidth / 2 + 8; // nie über den Bildrand
    const px = Math.max(half, Math.min(innerWidth - half, ((x + 1) / 2) * innerWidth));
    bubble.style.transform = `translate(${px}px, ${((1 - y) / 2) * innerHeight}px) translate(-50%, -100%)`;
  }

  // ---------- Dinge zum Antippen ----------
  const clues = createClues({ scene, camera, objects, reduced, height });
  function placeClues() {
    scene.updateMatrixWorld(true);
    const c = cat.position;
    const m = isMobile();
    const put = (it, x, z, yaw = 0, dy = 0) => clues.place(it, V(x, height(x, z) + dy, z), yaw);
    put(clues.tin, c.x + (m ? 0.05 : -0.01), c.z + (m ? 0.0 : -0.04), 0.25);
    put(clues.matHair, c.x + (m ? 0.03 : 0.05), c.z + (m ? 0.09 : 0.08), 0.8, 0.0012);
    const k = m ? objects.macbook : objects.keyboard;
    const kp = m ? k.localToWorld(V(0.03, 0, 0.0)) : k.position.clone().add(V(-0.05, 0, 0.01));
    clues.place(clues.hair, V(kp.x, m ? topOf(k, kp) : height(kp.x, kp.z) + 0.0015, kp.z), 0.3);
    if (clues.pen) {
      clues.pen.yaw = m ? -0.5 : -0.55;
      const n = objects.notes.position;
      const [x, z] = m ? [n.x + 0.13, n.z + 0.13] : [n.x + 0.16, n.z - 0.03];
      put(clues.pen, x, z, 0, 0.0043);
    }
    const b = objects.sketchbook.position;
    if (m) put(clues.tag, b.x - 0.09, b.z + 0.17, 0.25);
    else put(clues.tag, b.x - 0.19, b.z + 0.1, 0.2);
    const h = hideout();
    if (h) clues.place(clues.photo, h.p.clone().add(m ? V(0.06, 0, 0) : V(-0.02, 0, 0.03)), m ? -0.5 : -0.32, -0.16);
  }
  // MacBook-Tastatur: Oberkante des Unterteils (die Matte des Blender-Modells ist nicht im Tisch-Strahl)
  function topOf(o, p) {
    downRay.set(V(p.x, 0.1, p.z), V(0, -1, 0));
    const hit = downRay.intersectObject(o, true).find((x) => !x.object.userData.hitProxy && x.object.visible);
    return (hit ? hit.point.y : 0.016) + 0.0015;
  }

  // Tastatur: dieselben Dinge als Knöpfe, sichtbar nur mit Fokus
  const keys = document.createElement('div');
  keys.className = 'hope-keys';
  document.body.append(keys);
  const buttons = [clues.pen, clues.tin, clues.tag, clues.photo].filter(Boolean).map((it) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = it.label;
    b.hidden = true;
    b.addEventListener('click', () => (clues.lifted === it.id ? clues.putBack() : use(it)));
    keys.append(b);
    return { b, it };
  });

  function use(it) {
    if (it === clues.pen) {
      quest.emit('find', { id: 'pen' });
      clues.setPen('cup');
      toast('🖊️ Umgeworfen! Da ist jemand vorbeigehuscht.');
    } else if (it === clues.hair || it === clues.matHair) {
      if (it === clues.hair) quest.emit('find', { id: 'hair' });
      clues.blow(it);
      toast(it === clues.hair ? '🐈 Katzenhaare auf der Tastatur. Hier ist sie durch.' : '🐈 Die Matte ist noch warm.');
    } else if (it === clues.tin) {
      quest.emit('find', { id: 'tin' });
      rattle();
      const r = quest.emit('treat');
      if (r === 'ok') return; // weiter in onQuest ('lured')
      clues.shake();
      if (shy) { den.perk(2.2); setTimeout(() => { if (shy) meow(true); }, 700); }
      toast(quest.lured ? '🐟 Sie hat schon eines bekommen.' : '🐟 Leckerli! Hat da gerade jemand die Ohren gespitzt?');
    } else {
      if (it === clues.tag) { quest.emit('find', { id: 'tag' }); tink(); }
      clues.pickUp(it);
    }
  }

  // ---------- Andenken: das Foto für Mira als Sofortbild ----------
  let saved = null;
  try { const p = JSON.parse(localStorage.getItem(PHOTO_KEY)); if (typeof p?.img === 'string' && p.img.startsWith('data:image/')) saved = p; } catch { /* privat oder kaputt */ }
  const loadImg = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  /** Ausschnitt um Hope (x, y, r in Bildpixeln) speichern */
  async function keepPhoto({ url, x, y, r }) {
    try {
      const img = await loadImg(url);
      const s = Math.min(r * 2, img.width, img.height);
      const c = document.createElement('canvas');
      c.width = c.height = 300;
      const cl = (a, max) => Math.max(0, Math.min(max, a));
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, cl(x - s / 2, img.width - s), cl(y - s / 2, img.height - s), s, s, 0, 0, 300, 300);
      develop(ctx);
      saved = { img: c.toDataURL('image/jpeg', 0.82), at: Date.now() };
      try { localStorage.setItem(PHOTO_KEY, JSON.stringify(saved)); } catch { /* voll: bleibt bis zum Neuladen */ }
      await drawPhoto();
    } catch { /* ohne Bild bleibt der Rahmen leer */ }
  }
  /** Tonwerte spreizen (nachts ist das Regal fast schwarz) und leicht wärmer, wie ein Sofortbild */
  function develop(ctx) {
    const d = ctx.getImageData(0, 0, 300, 300);
    const a = d.data;
    const hist = new Uint32Array(256);
    for (let i = 0; i < a.length; i += 4) hist[(a[i] * 3 + a[i + 1] * 6 + a[i + 2]) / 10 | 0]++;
    const at = (q) => { let n = 0; for (let v = 0; v < 256; v++) if ((n += hist[v]) >= q * 90000) return v; return 255; };
    const lo = at(0.03) * 0.8;
    const gain = Math.min(2.4, 225 / Math.max(1, at(0.985) - lo));
    for (let i = 0; i < a.length; i += 4) {
      a[i] = (a[i] - lo) * gain * 1.03 + 10;
      a[i + 1] = (a[i + 1] - lo) * gain + 7;
      a[i + 2] = (a[i + 2] - lo) * gain * 0.95 + 9;
    }
    ctx.putImageData(d, 0, 0);
  }
  async function drawPhoto() { if (saved) clues.drawPhoto(await loadImg(saved.img), saved.at); }
  async function showPhoto(instant) {
    if (!saved) { const p = portrait?.(); if (p) await keepPhoto(p); } else await drawPhoto().catch(() => {});
    if (quest.stage !== DONE) return;
    clues.show(clues.photo, true, instant);
    gaze(clues.photo.rest.p); // nur, wenn der Blick noch geführt wird
  }

  // ---------- Stufen → was auf dem Tisch liegt ----------
  let penWait = false; // Stift fällt erst um, wenn man wieder am Tisch ist
  let tagWait = false;
  function syncClues(reason) {
    const st = quest.stage;
    const on = st >= 1 && st < DONE;
    const still = reason === 'restore' || reason === 'debug';
    paws.setTrail(st >= 3 ? 1 : 0);
    if (!on) paws.clear();
    if (on || state !== 'jumping') { // beim Rücksprung verschwinden Dose und Haare erst unter Hope
      clues.show(clues.tin, on, true);
      clues.show(clues.matHair, on, true);
    }
    clues.show(clues.hair, on && !quest.found('hair'), true);
    const lying = on && !quest.found('pen');
    if (still || !lying) clues.setPen(lying ? 'lying' : 'cup', still);
    penWait = lying && !still;
    const wantTag = st === 3 || st === 4;
    tagWait = wantTag && !still;
    if (!tagWait) clues.show(clues.tag, wantTag, still);
    if (st !== DONE) { clues.show(clues.photo, false, true); photoIn = 0; }
    if (st === 0) { // zurückgesetzt: auch das Andenken ist weg
      saved = null;
      try { localStorage.removeItem(PHOTO_KEY); } catch { /* privat */ }
    }
    if (st === DONE && still) photoIn = 1.2;
    if (!quest.lured) clues.hideTreat();
    nudgeAt = NUDGE_EVERY;
  }
  let nudgeAt = NUDGE_EVERY;
  quest.on((m) => {
    if (m.type === 'stage') syncClues(m.reason);
    if (m.type === 'lured') {
      nudgeAt = NUDGE_EVERY;
      const h = hideout();
      if (!h || state !== 'hidden') return;
      if (isFocused()) { shy = true; clues.hideTreat(); comeOut(); } else { clearTimeout(gazeT); gaze(h.treat, true); clues.throwTreat(h.treat, comeOut); }
    }
  });

  // Wer länger festhängt, bekommt zuerst ein stilles Zeichen vom richtigen Gegenstand (Miras Tipps kommen später)
  let flicker = 0;
  function nudge() {
    const st = quest.stage;
    if (st === 1) flicker = reduced() ? 0 : 0.9; // die Lampe flackert kurz
    if (st === 2) paws.beckon();
    if (st === 3) { clues.glint(); if (!reduced()) tink(); }
    if (st === 4) { if (quest.lured) ping(); else { clues.shake(); den.perk(); } }
  }

  // ---------- pro Bild ----------
  const pointer = new THREE.Vector2();
  let mouse = false;
  addEventListener('pointermove', (e) => {
    mouse = e.pointerType === 'mouse';
    if (mouse) pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  }, { passive: true });
  let time = 0;
  let hovered = null;
  function tick(dt) {
    time += dt;
    const away = isFocused();
    const eyes = mouse && !away ? pointer : null;
    paws.tick(away ? 0 : dt, { pointer: eyes, aspect: camera.aspect });
    updateHops(dt);
    if (hops) { const h = hops.list[hops.i]; gaze(v.copy(hops.phase === 'crouch' ? pose.p : h.p).setY(h.p.y + 0.12)); } // Blick folgt ihr
    den.tick(dt, { pointer: eyes, dark: isDark() || quest.stage === 4, lit: isMobile() && !isDark(), eye: away ? eye() : camera.position });
    if (away) {
      if (clues.lifted) clues.putBack();
      // Gästebuch offen: der Stift wird gebraucht
      if (clues.pen?.on && away === 'notes') { quest.emit('find', { id: 'pen' }); clues.setPen('cup', true); }
    } else {
      if (penWait) { penWait = false; clues.setPen('lying'); }
      if (tagWait) { tagWait = false; clues.show(clues.tag, true); clues.glint(); tink(); } // rutscht aus dem Buch
      if (photoIn > 0 && (photoIn -= dt) <= 0) showPhoto(false);
      if (quest.stage >= 1 && quest.stage < DONE && quest.inStage > nudgeAt) { nudgeAt = quest.inStage + NUDGE_EVERY; nudge(); }
    }
    clues.tick(dt, time);
    flicker = Math.max(0, flicker - dt);
    warm += (warmGoal - warm) * (1 - Math.exp(-dt * 1.8));
    if (Math.abs(warmGoal - warm) < 0.004) warm = warmGoal;
    for (const { b, it } of buttons) if (b.hidden !== !(it.on && !away)) b.hidden = !(it.on && !away);
    if (bubbleT > 0) {
      bubbleT -= dt;
      if (bubbleT <= 0) bubble.hidden = true;
      else if (!bubble.hidden) placeBubble();
    }
  }

  /** Mittelpunkt von Hope in Weltkoordinaten (für «Ist sie auf dem Foto?») */
  const center = () => (shy ? den.group.position.clone() : new THREE.Box3().setFromObject(body).getCenter(new THREE.Vector3()));

  /** Spur unter dem Finger. Liegt dort ein Objekt, muss die Spur selbst getroffen sein */
  function clueAt(x, y, tol) {
    const it = clues.hit(x, y, tol);
    return it && covered(x, y) ? clues.hit(x, y, 0) : it;
  }

  return {
    get state() { return state; },
    /** nur die Augen sind zu sehen */
    get shy() { return state === 'hidden' && shy; },
    hide,
    goHome,
    canVanish,
    showPaws,
    ping,
    center,
    tick,
    keepPhoto,
    clues,
    paws,
    /** Faktor für die Schreibtischlampe: warmes Aufleuchten am Schluss, kurzes Flackern als Hinweis */
    get lamp() { return (1 + warm * 0.55) * (flicker > 0 && Math.sin(flicker * 41) + Math.sin(flicker * 23) > 0.5 ? 0.35 : 1); },
    clueAt,
    /** Klick in der Übersicht. true = war für die Quest */
    tap(x, y, tol = 0) {
      if (clues.lifted) { clues.putBack(); return true; }
      const it = clueAt(x, y, tol);
      if (it) use(it);
      return !!it;
    },
    putBack: clues.putBack,
    get holding() { return !!clues.lifted; },
    /** Beschriftung des Dings unter der Maus oder null */
    hover(x, y) {
      if (clues.lifted) return ''; // etwas in der Hand: dahinter wird nichts hervorgehoben
      const it = clueAt(x, y, 6);
      if (it && it !== hovered && it.hop && !reduced()) it.hop.v = 1;
      hovered = it;
      return it?.label ?? null;
    },
    /** nach einem Layoutwechsel (Desktop ↔ Handy): Versteck und Pfoten neu berechnen */
    relayout() {
      if (state === 'hidden') { hide(); clues.hideTreat(); }
      else if (state === 'jumping') { // mitten im Rücksprung: sie ist einfach da, der Schluss gilt trotzdem
        clues.show(clues.tin, false, true);
        clues.show(clues.matHair, false, true);
        goHome(false);
        arrive();
      }
      placeClues();
      if (built) buildPaws();
    },
  };
}
