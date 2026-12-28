// Kamera: Übersicht je Layout und Fahrten zu Objekten.
// Nahansichten werden aus der Bounding Box des Objekts berechnet – passen also auch nach Umplatzieren oder Modell-Tausch.
import * as THREE from 'three';
import { LAYOUTS, layoutName } from './layout.js';
import { focusInfo } from './objects.js';
import { toVec, toView, nearTurn } from './film-camera.js';
import { seatWeight, seatFov, wrap, SWIVEL } from './swivel.js';

export const isMobileLayout = () => layoutName() === 'mobile';

export function overview() {
  const o = LAYOUTS[layoutName()].overview;
  return { pos: new THREE.Vector3(...o.pos), target: new THREE.Vector3(...o.target), fov: o.lens ? lensFov(o.lens) : o.fov, pov: !!o.pov };
}

// Brennweite → vertikales Sichtfeld, wie PerspectiveCamera.setFocalLength (35-mm-Film, Breite füllt das Bild)
function lensFov(mm) {
  const aspect = window.innerWidth / window.innerHeight;
  const filmH = 35 / Math.max(aspect, 1);
  return THREE.MathUtils.radToDeg(2 * Math.atan(filmH / (2 * mm)));
}

// Flache Objekte von schräg oben, stehende von vorne. Abstand so, dass das Objekt etwa die Hälfte des Bildes füllt.
const FLAT = ['phone', 'card', 'sketchbook'];

export function closeup(obj) {
  // Objekte, die sich beim Fokus bewegen (Handy, Skizzenbuch), geben ihr Ziel selbst an
  const mobile = isMobileLayout();
  const fb = obj.userData.focusBox?.(mobile);
  const info = fb ?? focusInfo(obj);
  const { size } = info;
  const id = obj.userData.id;
  // Visitenkarte schwebt im Fokus 6.5 cm über dem Tisch (main.js, updateCard): dorthin zielen
  const center = id === 'card' ? info.center.clone().setY(info.center.y + 0.065 * obj.scale.y) : info.center;
  const flat = !fb && FLAT.includes(id);
  const fov = mobile ? 52 : 42;
  const extent = Math.max(size.x, size.z * (flat ? 1 : 0.5), size.y);
  const fill = fb?.fill ?? (id === 'card' ? (mobile ? 0.46 : 0.52) : flat ? (mobile ? 0.42 : 0.4) : (mobile ? 0.62 : 0.55));
  let dist = extent / fill / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
  if (fb) {
    // Angehobene Objekte: so weit weg, dass Höhe UND Breite in den freien Bildbereich passen
    const tanH = 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const aspect = window.innerWidth / window.innerHeight;
    // wFill: Anteil der Bildbreite (Handy), z. B. 1 = Kante an Kante
    dist = Math.max(size.y / (mobile ? fb.hFill ?? 0.7 : fill) / tanH, size.x / ((mobile ? fb.wFill ?? 0.92 : 0.8) * aspect) / tanH);
  } else if (mobile) dist *= 1.25; // Hochformat: Breite ist der Engpass
  dist = Math.max(dist, fb ? 0.16 : id === 'card' ? 0.24 : 0.28); // angehobene Objekte (Handy) dürfen näher, damit das iOS lesbar gross ist

  const target = center.clone();
  // normal: Kamera genau gerade vor die Fläche (z. B. MacBook-Bildschirm am Handy)
  if (fb?.normal) return { pos: center.clone().addScaledVector(fb.normal, dist), target, fov };
  const pos = flat
    ? new THREE.Vector3(center.x, center.y + dist * 0.9, center.z + dist * 0.45)
    : new THREE.Vector3(center.x, center.y + dist * 0.22, center.z + dist);
  // Objekt steht in der Bildmitte; nur ein wenig Platz für die schmale Leiste unten
  target.y -= dist * 0.04;
  return { pos, target, fov };
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createRig(camera) {
  let cam = camera; // während einer Zwischenszene ein Stellvertreter: die Übersicht lebt weiter, das Bild gehört dem Film
  const target = new THREE.Vector3();
  let anim = null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  function set(view) {
    anim?.resolve();
    anim = null;
    cam.position.copy(view.pos);
    target.copy(view.target);
    cam.fov = view.fov;
    cam.updateProjectionMatrix();
    cam.lookAt(target);
    rest = view;
    front.pos.copy(cam.position);
    front.target.copy(target);
  }

  // delay: Sekunden warten, bevor die Bewegung beginnt (Kamera bleibt so lange stehen) · curve: Verlauf 0…1
  function fly(view, duration = 1.1, delay = 0, curve = ease) {
    shift.set(0, 0, 0); // Hover-Versatz verwerfen, Flüge starten und enden ohne Gleiten
    freeCur.yaw = 0; // freier Blick startet nach dem Flug weich aus der Grundrichtung
    freeCur.pitch = 0;
    if (reduced.matches) { set(view); return Promise.resolve(); }
    anim?.resolve();
    return new Promise((resolve) => {
      anim = {
        t: -delay / duration, duration, resolve, curve,
        fromPos: cam.position.clone(), fromTarget: target.clone(), fromFov: cam.fov,
        view, turn: null,
      };
      // Stark abgewandter Blick (Handy, 360°): Winkel drehen, auf dem kurzen Weg. Sonst zöge der Blickpunkt durch die Kamera
      const [a, b] = [{ pos: cam.position.toArray(), target: target.toArray(), fov: 0 }, { pos: view.pos.toArray(), target: view.target.toArray(), fov: 0 }].map(toVec);
      a[3] = nearTurn(a[3], b[3]);
      const far = Math.abs(a[3] - b[3]);
      if (far > 1) anim.turn = { a, b };
      if (far > 1 && !isMobileLayout()) { // aus dem Drehstuhl: mehr Zeit und ein ruhigerer Verlauf, sonst reisst es den Raum herum
        anim.duration = Math.max(duration, 0.8 + 0.4 * far);
        anim.t = -delay / anim.duration;
        anim.curve = (t) => t * t * t * (10 - 15 * t + 6 * t * t);
      }
    });
  }

  const parallax = new THREE.Vector2();
  const orb = new THREE.Spherical();
  const ORBIT_YAW = THREE.MathUtils.degToRad(11); // Maus ganz links/rechts
  const ORBIT_PITCH = THREE.MathUtils.degToRad(5); // Maus ganz oben/unten
  function setParallax(x, y) { parallax.set(x, y); }
  const POV_YAW = THREE.MathUtils.degToRad(18); // Handy-Ansicht: so weit dreht der Blick zur Seite
  const POV_PITCH = THREE.MathUtils.degToRad(16); // und hoch/runter (tiefer Blick: hoch zum Regal, runter auf den Tisch)
  // Übersicht: angehovertes Objekt langsam in die Bildmitte nehmen (null = zurück zur Tischmitte)
  let look = null;
  const TRUCK = 0.45; // wie weit die Kamera zum Objekt gleitet (1 = Objekt genau in der Mitte)
  const TURN = 0.15; // zusätzlicher Schwenk des Blicks, klein halten
  const shift = new THREE.Vector3();
  const shiftGoal = new THREE.Vector3();
  function setLook(point) { look = point ? point.clone() : null; }
  // Freier Blick (Handy: look-mode.js, Desktop: Drehstuhl in chair.js): yaw/pitch (rad) relativ zur Übersichts-Richtung, yaw ohne Grenze (360°)
  let free = null;
  const freeCur = { yaw: 0, pitch: 0 };
  function setFree(yaw, pitch, snap = false) { free = yaw == null ? null : { yaw, pitch }; if (snap && free) Object.assign(freeCur, free); }

  // Drehstuhl (Desktop): Die Tischansicht samt Maus-Orbit und Hover lebt in front weiter. Abgewandt gleitet die Kamera
  // von dort an den Augenpunkt im Stuhl. Bei Gier 0 und Nick 0 ist das Bild exakt die Tischansicht.
  const front = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  let seat = null; // Augenpunkt, null = am Ort der Übersicht drehen
  const SEAT_SWAY = THREE.MathUtils.degToRad(1.5); // Maus: im Stuhl nur ein Hauch
  function swivel(sway) {
    const { yaw, pitch } = freeCur;
    const w = seatWeight(yaw);
    const fov = rest ? rest.fov + (seatFov(cam.aspect) - rest.fov) * w : cam.fov;
    if (Math.abs(fov - cam.fov) > 1e-9) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.copy(front.pos);
    target.copy(front.target);
    if (!yaw && !pitch) return;
    if (seat) cam.position.lerp(seat, w);
    orb.setFromVector3(target.sub(cam.position));
    orb.theta += yaw - sway.x * SEAT_SWAY * w;
    orb.phi = THREE.MathUtils.clamp(orb.phi + (SWIVEL.phi - orb.phi) * w + pitch - sway.y * SEAT_SWAY * w, 0.35, 2.6);
    target.setFromSpherical(orb).add(cam.position);
  }

  let rest = null; // Ansicht, auf der die Kamera zuletzt gelandet ist
  const SWAY_YAW = THREE.MathUtils.degToRad(2.5); // Nahansicht am Handy: nur ein Hauch Bewegung
  const SWAY_PITCH = THREE.MathUtils.degToRad(1.5);

  function update(dt, idle, sway = false) {
    if (anim) {
      anim.t = Math.min(1, anim.t + dt / anim.duration);
      const k = anim.curve(Math.max(0, anim.t));
      cam.position.lerpVectors(anim.fromPos, anim.view.pos, k);
      if (anim.view.arc) cam.position.addScaledVector(anim.view.arc, 4 * k * (1 - k)); // Bogen statt gerader Linie
      if (anim.turn && k < 1) {
        const { a, b } = anim.turn;
        target.fromArray(toView([...cam.position.toArray(), a[3] + (b[3] - a[3]) * k, a[4] + (b[4] - a[4]) * k, 0]).target);
      } else target.lerpVectors(anim.fromTarget, anim.view.target, k);
      cam.fov = anim.fromFov + (anim.view.fov - anim.fromFov) * k;
      cam.updateProjectionMatrix();
      front.pos.copy(cam.position);
      front.target.copy(target);
      if (anim.t >= 1) { rest = anim.view; const r = anim.resolve; anim = null; r(); }
    } else if (!idle && sway && rest && !reduced.matches) {
      // Nahansicht am Handy: Blick schwankt leicht mit der Neigung, Text bleibt lesbar
      const fwd = rest.target.clone().sub(rest.pos);
      const d = fwd.length();
      const right = new THREE.Vector3().crossVectors(fwd, cam.up).normalize();
      const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
      const goal = rest.target.clone()
        .addScaledVector(right, parallax.x * d * Math.tan(SWAY_YAW))
        .addScaledVector(up, -parallax.y * d * Math.tan(SWAY_PITCH));
      target.lerp(goal, 1 - Math.exp(-dt * 3));
    } else if (idle && reduced.matches) {
      const base = overview();
      if (free) { // Bewegung reduzieren: das Bild steht, nur die eigene Hand dreht es (ohne Nachlauf)
        freeCur.yaw = free.yaw;
        freeCur.pitch = free.pitch;
        if (base.pov) { // Handy: Finger oder Haltung des Geräts
          orb.setFromVector3(base.target.clone().sub(base.pos));
          orb.theta += free.yaw;
          orb.phi = THREE.MathUtils.clamp(orb.phi + free.pitch, 0.35, 2.6);
          orb.radius = 1;
          target.setFromSpherical(orb).add(cam.position);
        } else swivel({ x: 0, y: 0 });
      }
    } else if (idle) {
      // Übersicht: Kamera kreist mit der Maus um den Tisch (Orbit statt nur Verschieben)
      const base = overview();
      if (base.pov && free) {
        // Handy, freier Blick (Gyro 360° oder Wischen): Winkel weich nachführen, dann Blickpunkt direkt setzen.
        // Den Punkt selbst zu glätten würde bei schnellen 180°-Drehungen durch die Kamera schneiden.
        orb.setFromVector3(base.target.clone().sub(base.pos));
        const k = 1 - Math.exp(-dt * 8);
        freeCur.yaw += (free.yaw - freeCur.yaw) * k;
        freeCur.pitch += (free.pitch - freeCur.pitch) * k;
        orb.theta += freeCur.yaw;
        orb.phi = THREE.MathUtils.clamp(orb.phi + freeCur.pitch, 0.35, 2.6);
        orb.radius = 1;
        cam.position.lerp(base.pos, 1 - Math.exp(-dt * 2.2));
        target.copy(cam.position).add(new THREE.Vector3().setFromSpherical(orb));
        cam.lookAt(target);
        return;
      }
      if (base.pov) {
        // Handy: Augenhöhe am Tisch. Neigen dreht den Blick (wie 360°-Video), die Kamera bleibt sitzen
        // und lehnt sich nur leicht mit.
        orb.setFromVector3(base.target.clone().sub(base.pos));
        orb.theta -= parallax.x * POV_YAW;
        orb.phi = THREE.MathUtils.clamp(orb.phi + parallax.y * POV_PITCH, 0.9, 2.1);
        const lean = new THREE.Vector3(parallax.x * 0.04, 0, 0);
        cam.position.lerp(base.pos.clone().add(lean), 1 - Math.exp(-dt * 2.2));
        const goalTarget = new THREE.Vector3().setFromSpherical(orb).add(base.pos);
        target.lerp(goalTarget, 1 - Math.exp(-dt * 3));
        cam.lookAt(target);
        return;
      }
      if (free) { // kürzester Weg: der Stuhl zählt nur von -180° bis 180°
        const k = 1 - Math.exp(-dt * 14);
        const d = [wrap(free.yaw - freeCur.yaw), free.pitch - freeCur.pitch];
        const near = Math.abs(d[0]) + Math.abs(d[1]) < 1e-5;
        freeCur.yaw = near ? free.yaw : wrap(freeCur.yaw + d[0] * k);
        freeCur.pitch = near ? free.pitch : freeCur.pitch + d[1] * k;
      }
      const facing = 1 - seatWeight(freeCur.yaw);
      orb.setFromVector3(base.pos.clone().sub(base.target));
      orb.theta += parallax.x * ORBIT_YAW;
      orb.phi = THREE.MathUtils.clamp(orb.phi - parallax.y * ORBIT_PITCH, 0.35, 1.45);
      // Bei Hover: Kamera gleitet seitlich zum Objekt (Kamera und Blickpunkt gleich weit), statt sich
      // zu drehen. Nur ein Hauch Schwenk, damit es lebendig wirkt. Weich über einen eigenen Dämpfer.
      shiftGoal.set(0, 0, 0);
      if (look) shiftGoal.subVectors(look, base.target).setY(0).multiplyScalar(TRUCK * facing); // abgewandt gleitet nichts
      shift.lerp(shiftGoal, 1 - Math.exp(-dt * 1.6));
      const goal = new THREE.Vector3().setFromSpherical(orb).add(base.target).add(shift);
      front.pos.lerp(goal, 1 - Math.exp(-dt * 2.2));
      const goalTarget = base.target.clone().addScaledVector(shift, 1 + TURN);
      front.target.lerp(goalTarget, 1 - Math.exp(-dt * 2.2));
      swivel(parallax);
    }
    cam.lookAt(target);
  }

  return {
    set, fly, update, setParallax, setLook, setFree,
    get busy() { return !!anim; },
    /** so weit (rad) hinkt der Blick dem Drehstuhl noch nach */
    get lag() { return anim || !free ? 0 : Math.abs(wrap(free.yaw - freeCur.yaw)) + Math.abs(free.pitch - freeCur.pitch); },
    setSeat(p) { seat = p ? p.clone() : null; },
    /** Ansicht des Besuchers (auch während eines Films) */
    view: () => ({ pos: cam.position.toArray(), target: target.toArray(), fov: cam.fov }),
    /** true: ab jetzt bewegt sich nur noch der Stellvertreter · false: die Kamera liegt wieder genau auf der Übersicht */
    lend(on) {
      if (on === (cam !== camera)) return;
      const to = on ? camera.clone(false) : camera;
      to.position.copy(cam.position);
      to.quaternion.copy(cam.quaternion);
      to.fov = cam.fov;
      to.updateProjectionMatrix();
      cam = to;
    },
  };
}
