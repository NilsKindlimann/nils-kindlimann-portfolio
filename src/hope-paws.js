// Leuchtende Pfoten (Katzenminze) über echte Flächen: Matte, Tisch, Tastatur, bis aufs Skizzenbuch.
// Ein Abdruck geht an, wenn man hinschaut (Maus oder Bildmitte am Handy); wer nur wartet, sieht sie der Reihe nach.
// Zwei Spuren: 0 = Matte → Skizzenbücher (Stufe 1–2), 1 = Skizzenbücher → Regal (ab Stufe 3). Ein Zeichenaufruf.
import * as THREE from 'three';

const GREEN = new THREE.Color('#9dff7a');
const GOLD = new THREE.Color('#ffc46b');
const MAX = 48;

function pawTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.scale(2, 2);
  x.fillStyle = '#fff';
  x.shadowColor = '#fff';
  x.shadowBlur = 7; // weicher Schein um den Abdruck
  const blob = (cx, cy, rx, ry, a = 0) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, a, 0, Math.PI * 2); x.fill(); };
  // Ballen: vorne gewölbt, hinten drei kleine Lappen
  blob(32, 39, 10.5, 8);
  blob(25, 44, 5.5, 5);
  blob(39, 44, 5.5, 5);
  blob(17.5, 28, 4.2, 6, -0.5);
  blob(26.5, 19.5, 4.4, 6.6, -0.15);
  blob(37.5, 19.5, 4.4, 6.6, 0.15);
  blob(46.5, 28, 4.2, 6, 0.5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function createPaws({ scene, camera, reduced }) {
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    // additiv: die Helligkeit jedes Abdrucks steckt in seiner Farbe
    new THREE.MeshBasicMaterial({ map: pawTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    MAX,
  );
  mesh.name = 'hope-paws';
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  mesh.renderOrder = 2;
  mesh.count = 0;
  mesh.visible = false;
  scene.add(mesh);

  let prints = []; // { p, trail, lit, glow, pulse, seen }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  const v = new THREE.Vector3();

  /** trails: je { pts: [Vector3 …], step }, height(x, z) = Höhe der obersten Fläche an dieser Stelle */
  function build(trails, height) {
    const old = prints;
    prints = [];
    trails.forEach(({ pts, step }, trail) => {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      const n = Math.max(3, Math.round(curve.getLength() / step));
      for (let i = 0; i <= n && prints.length < MAX; i++) {
        const p = curve.getPointAt(i / n);
        const t = curve.getTangentAt(i / n);
        const side = i % 2 ? 1 : -1;
        p.x += -t.z * side * step * 0.24;
        p.z += t.x * side * step * 0.24;
        p.y = height(p.x, p.z) + 0.0016;
        const was = old[prints.length];
        prints.push({ p, trail, i, n, yaw: Math.atan2(-t.x, -t.z) + side * -0.12, size: step * 0.6, lit: was?.trail === trail ? was.lit : false, glow: 0, pulse: 0 });
      }
    });
    mesh.count = prints.length;
  }

  let want = 0; // 0 = aus, 1 = Spur an
  let level = 0;
  let trail = 0;
  let walkT = 0;
  let gold = 0;
  let led = false; // die Zwischenszene bestimmt, welcher Abdruck angeht
  const gaze = new THREE.Vector2(9, 9);
  /** Schaut man mit der Maus (NDC) auf einen Abdruck? ohne Maus zählt die Bildmitte */
  function tick(dt, { pointer, aspect }) {
    level += ((want || gold > 0 ? 1 : 0) - level) * (1 - Math.exp(-dt * 3));
    mesh.visible = level > 0.01;
    if (!mesh.visible) return;
    if (pointer) gaze.copy(pointer); else gaze.set(0, -0.3);
    const R = pointer ? 0.2 : 0.42; // Blickradius in halben Bildhöhen
    if (want && !led) {
      // Schrittmacher: ohne Zutun geht alle 0.7 s der nächste Abdruck an, die ersten drei sofort
      walkT += dt;
      const next = prints.find((x) => x.trail === trail && !x.lit);
      if (next && (reduced() || walkT > (next.i < 4 ? 0.22 : 0.7))) { step(next); walkT = 0; }
    }
    prints.forEach((x, k) => {
      if (want && !led && !x.lit && x.trail === trail) {
        v.copy(x.p).project(camera);
        if (v.z < 1 && Math.hypot((v.x - gaze.x) * aspect, v.y - gaze.y) < R) step(x);
      }
      // aktive Spur hell, die alte bleibt als blasse Erinnerung
      const goal = x.lit ? (x.trail === trail ? 0.62 : 0.14) : 0;
      x.glow += (goal - x.glow) * (1 - Math.exp(-dt * 4));
      x.pulse *= Math.exp(-dt * 2.6);
      const g = gold > 0 ? THREE.MathUtils.clamp(gold * 1.5 - 0.5 * Math.abs(k / prints.length - gold) * 6, 0, 1) : 0;
      c.copy(GREEN).lerp(GOLD, gold > 0 ? 1 : 0).multiplyScalar(((gold > 0 ? g * 0.8 : x.glow) + x.pulse) * level);
      mesh.setColorAt(k, c);
      m4.compose(x.p, q.setFromAxisAngle(up, x.yaw), s.setScalar(x.size * (1 + x.pulse * 0.35)));
      mesh.setMatrixAt(k, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (gold > 0) gold = Math.max(0, gold - dt / 2.6);
  }
  function step(x) {
    x.lit = true;
    if (!reduced()) x.pulse = 0.9; // beim Auftreten kurz heller und grösser, dann ruhig
  }

  return {
    build,
    tick,
    show(on) { want = on ? 1 : 0; if (on) walkT = 0; },
    /** Szene «Die Spur»: 0 = alles dunkel, dazwischen leuchtet der Anfang der Spur, 1 = ganz (danach gilt wieder die Automatik) */
    lightTo(k) {
      led = k < 1;
      for (const x of prints) if (x.trail === 0) { if (k <= 0) { x.lit = false; x.glow = 0; } else if (!x.lit && x.i / x.n <= k) step(x); }
    },
    /** 0 = zu den Skizzenbüchern, 1 = weiter zum Regal */
    setTrail(n) {
      trail = n;
      for (const x of prints) if (x.trail < n) x.lit = true;
    },
    clear() { for (const x of prints) { x.lit = false; x.glow = 0; } gold = 0; led = false; },
    /** stiller Hinweis: die letzten Abdrücke vor dem Ziel leuchten nacheinander auf */
    beckon() {
      const own = prints.filter((x) => x.trail === trail);
      own.slice(-4).forEach((x, i) => setTimeout(() => { x.lit = true; x.pulse = 0.9; }, i * 170));
    },
    /** Schluss: eine goldene Welle läuft den Weg zurück zur Matte */
    homeward() { if (!reduced()) gold = 1; },
    get prints() { return prints.map(({ trail: t, lit, p }) => ({ trail: t, lit, p: p.toArray() })); },
  };
}
