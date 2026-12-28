// Handy-Blick: zwei Modi.
//  'gyro' – der Blick folgt der echten Drehung des Handys, voll 360° (wie ein 360°-Video).
//  'drag' – Blick mit dem Finger ziehen (Inhalt folgt dem Finger), ebenfalls 360°.
// onLook(yaw, pitch) bekommt Winkel in rad relativ zur Übersichts-Richtung
// (yaw positiv = nach links, pitch positiv = nach unten; gleiche Konvention wie THREE.Spherical).
import * as THREE from 'three';

// Ausrichtung des Geräts → Blickrichtung der Rückkamera (Formel wie früher DeviceOrientationControls)
const euler = new THREE.Euler();
const q = new THREE.Quaternion();
const qBack = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // Kamera schaut aus der Rückseite
const qScreen = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1);
export function deviceForward(alpha, beta, gamma, screenAngle) {
  const D = THREE.MathUtils.DEG2RAD;
  euler.set(beta * D, alpha * D, -gamma * D, 'YXZ');
  q.setFromEuler(euler).multiply(qBack).multiply(qScreen.setFromAxisAngle(Z, -screenAngle * D));
  return new THREE.Vector3(0, 0, -1).applyQuaternion(q);
}

// veto(x, y): beim Drücken liegt dort etwas zum Ziehen (der Flügel der Balkontür), der Blick bleibt stehen
export function createLookMode({ canvas, onLook, onMode, active, onDragged, veto = () => false }) {
  let mode = 'gyro';
  let yaw = 0;
  let pitch = 0;
  // Gyro
  let gyroBase = null; // Richtung beim Start des Gyro-Modus (damit der Blick beim Umschalten nicht springt)
  let lastHeading = null;
  let heading = 0; // aufsummiert, ohne Sprung bei ±180°
  let gotData = false;
  // Ziehen
  let drag = null;
  let vel = { x: 0, y: 0 };

  const emit = () => onLook(yaw, pitch);
  // Geführter Blick (Quest): gleitet zu einem Ziel und danach dorthin zurück, wo der Besucher hingeschaut hat.
  // { yaw, pitch, home, back, v, turned }; ziehen oder das Handy deutlich drehen beendet ihn sofort.
  let glide = null;
  const GLIDE_W = 5; // Eigenfrequenz der (kritisch gedämpften) Feder
  function glideStep(dt) {
    const to = glide.back ? glide.home : glide;
    const step = (x, goal, axis) => {
      const h = Math.min(dt, 0.05);
      const a = (goal - x) * GLIDE_W * GLIDE_W - 2 * GLIDE_W * glide.v[axis];
      glide.v[axis] += a * h;
      return glide.v[axis] * h;
    };
    const dy = step(yaw, to.yaw, 'x');
    const dp = step(pitch, to.pitch, 'y');
    shift(dy, dp); // sonst springt der Blick beim nächsten Sensorwert zurück
    emit();
    if (glide.back && Math.abs(to.yaw - yaw) + Math.abs(to.pitch - pitch) < 0.002) glide = null;
  }
  // Drehen und dort bleiben (Knopf «Balkontür»): { from, to, t, T, done }. Gilt in beiden Modi; ein Fingerzug beendet es
  let turn = null;
  const shift = (dy, dp) => {
    yaw += dy;
    pitch += dp;
    if (gyroBase) { gyroBase.heading -= dy; gyroBase.phi -= dp; } // der Sensor zählt ab hier weiter
  };
  function endTurn(ok) { const t = turn; turn = null; t?.done(ok); }
  function turnStep(dt) {
    const s0 = turn.t / turn.T;
    turn.t = Math.min(turn.T, turn.t + dt);
    const s1 = turn.t / turn.T;
    const f = (s) => s * s * s * (10 - 15 * s + 6 * s * s);
    const k = f(s1) - f(s0);
    shift(turn.dy * k, turn.dp * k);
    emit();
    if (s1 >= 1) endTurn(true);
  }
  const clampPitch = (p) => THREE.MathUtils.clamp(p, -1.1, 1.1);

  function onOrient(e) {
    if (e.alpha == null || e.beta == null || e.gamma == null) return;
    gotData = true;
    if (mode !== 'gyro' || !active()) { lastHeading = null; return; }
    const angle = screen.orientation?.angle ?? window.orientation ?? 0;
    const f = deviceForward(e.alpha, e.beta, e.gamma, angle);
    const h = Math.atan2(f.x, f.z);
    if (lastHeading != null) {
      let d = h - lastHeading;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      heading += d;
      if (glide && Math.abs(glide.turned += d) > 0.3) glide = null; // Besucher schaut selbst weiter
    }
    lastHeading = h;
    const phi = Math.acos(THREE.MathUtils.clamp(f.y, -1, 1));
    if (!gyroBase) gyroBase = { heading: heading - yaw, phi: phi - pitch };
    yaw = heading - gyroBase.heading;
    pitch = clampPitch(phi - gyroBase.phi);
    emit();
  }
  window.addEventListener('deviceorientation', onOrient);

  // iOS fragt nach dem Bewegungssensor nur aus einer Geste heraus (Antippen). Andere Geräte brauchen keine Erlaubnis.
  const D = window.DeviceOrientationEvent;
  const needsPermission = !!D && typeof D.requestPermission === 'function';
  let granted = !needsPermission;
  function watchForData() {
    // Kein Sensor (Desktop-Browser, alte Geräte): nach kurzer Zeit auf Ziehen umstellen
    setTimeout(() => { if (!gotData && mode === 'gyro') setMode('drag'); }, 2000);
  }
  // asked: Anfrage, die schon läuft (die Karte am Anfang stellt sie direkt im Tipp, src/welcome.js)
  async function request(asked) {
    let r = 'granted';
    if (needsPermission) {
      try { r = await (asked ?? D.requestPermission.call(D)); } catch { r = 'denied'; }
    }
    granted = r === 'granted';
    if (granted) watchForData();
    else setMode('drag');
    return r;
  }
  if (!needsPermission) watchForData();

  function setMode(m) {
    if (m === mode) return;
    mode = m;
    glide = null;
    endTurn(false);
    gyroBase = null; // beim Wechsel zu Gyro: aktuelle Blickrichtung bleibt
    lastHeading = null;
    vel = { x: 0, y: 0 };
    if (m === 'gyro' && !granted) request(); // Umschalter angetippt: das ist eine Geste, iOS darf fragen
    onMode(mode);
  }

  // Ziehen mit dem Finger (nur Modus 'drag', nur Übersicht)
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'drag' || !active() || !e.isPrimary || veto(e.clientX, e.clientY)) return;
    drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
    vel = { x: 0, y: 0 };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    const now = performance.now();
    const step = Math.max(0.008, (now - drag.t) / 1000);
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.t = now;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 6) { glide = null; endTurn(false); } // der Finger gewinnt, der Blick bleibt, wo er gerade ist
    const k = 0.0055; // rad pro Pixel
    yaw += dx * k; // Finger nach rechts = Inhalt nach rechts = Blick dreht nach links
    pitch = clampPitch(pitch - dy * k);
    vel = { x: (dx * k) / step, y: (-dy * k) / step };
    emit();
  });
  const end = () => {
    if (drag?.moved > 6) onDragged?.();
    if (drag && matchMedia('(prefers-reduced-motion: reduce)').matches) vel = { x: 0, y: 0 }; // kein Nachlauf
    drag = null;
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  return {
    get mode() { return mode; },
    /** Blick wird gerade geführt (oder gleitet zurück) */
    get gliding() { return !!glide || !!turn; },
    get yaw() { return yaw; },
    /** der Finger zieht gerade */
    get dragging() { return !!drag; },
    get needsPermission() { return needsPermission && !granted; },
    setMode,
    request,
    sync: emit, // nach einem Layoutwechsel: der Drehstuhl benutzt denselben Weg zur Kamera
    // Blick wieder nach vorn; Gyro nimmt die aktuelle Haltung als neue Mitte
    reset() { glide = null; endTurn(false); yaw = 0; pitch = 0; gyroBase = null; vel = { x: 0, y: 0 }; emit(); },
    /**
     * Blick zu {yaw, pitch} gleiten lassen; null = zurück. begin startet eine neue Fahrt,
     * ohne begin wird nur eine laufende nachgeführt (hat der Besucher sie beendet, bleibt sie beendet).
     */
    glideTo(goal, begin = false) {
      if (!goal) { if (glide) glide.back = true; return; }
      if (!glide && (!begin || drag || !active())) return;
      glide ??= { home: { yaw, pitch }, v: { x: 0, y: 0 }, turned: 0 };
      vel = { x: 0, y: 0 };
      glide.back = false;
      glide.yaw = goal.yaw + Math.round((yaw - goal.yaw) / (Math.PI * 2)) * Math.PI * 2; // kürzester Weg
      glide.pitch = clampPitch(goal.pitch);
    },
    /** Blick zu { yaw, pitch } drehen und dort lassen, sec = 0 springt. → Promise: true = angekommen, false = der Besucher hat übernommen */
    turnTo(goal, sec = 1.3) {
      if (!active()) return Promise.resolve(false);
      glide = drag = null;
      endTurn(false);
      vel = { x: 0, y: 0 };
      const dy = goal.yaw - yaw - Math.round((goal.yaw - yaw) / (Math.PI * 2)) * Math.PI * 2;
      const dp = clampPitch(goal.pitch) - pitch;
      if (sec <= 0) { shift(dy, dp); emit(); return Promise.resolve(true); }
      return new Promise((done) => { turn = { dy, dp, t: 0, T: sec, done }; });
    },
    // jedes Bild: Schwung nach dem Loslassen
    update(dt) {
      if (turn && active()) turnStep(dt);
      else if (glide && active()) glideStep(dt);
      if (mode !== 'drag' || drag || !active()) return;
      if (Math.abs(vel.x) + Math.abs(vel.y) < 0.02) return;
      yaw += vel.x * dt;
      pitch = clampPitch(pitch + vel.y * dt);
      const f = Math.exp(-dt * 4);
      vel = { x: vel.x * f, y: vel.y * f };
      emit();
    },
  };
}
