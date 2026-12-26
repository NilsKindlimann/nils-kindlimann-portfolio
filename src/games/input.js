// Eingaben für die Arcade. Hört vor allen anderen (capture auf window) und behält, was dem laufenden Spiel gehört:
// Pfeiltasten wechseln dann kein Objekt, Wischen führt nicht zurück zum Tisch. Escape bleibt immer beim Portfolio.
// Nur stopPropagation: die Zähler für «Besucher ist aktiv» hören selbst mit capture zu und laufen weiter.
import * as THREE from 'three';
import { PW, PH } from './ui.js';

export function createArcadeInput({ canvas, camera, monitor, enabled, onUse }) {
  const arcade = monitor.userData.arcade;
  const screen = monitor.getObjectByName('screen');
  const rect = monitor.userData.pageRect;
  const ray = new THREE.Raycaster();
  const v2 = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const inv = new THREE.Matrix4();
  const hit = new THREE.Vector3();
  let own = null; // Zeiger, der gerade dem Spiel gehört
  let eatClick = false;
  const active = () => enabled() && arcade.live;

  // Bildschirmpixel → Koordinaten der Spielfläche, auch neben dem Bildschirm (Ziehen über den Rand hinaus)
  function toPage(e) {
    ray.setFromCamera(v2.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
    ray.ray.applyMatrix4(inv.copy(screen.matrixWorld).invert());
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    return { x: ((hit.x + rect.half) / (rect.half * 2)) * PW, y: ((rect.top - hit.y) / (rect.top - rect.bottom)) * PH };
  }
  const px = (e) => ({ x: e.clientX, y: e.clientY });
  const on = (t, fn) => addEventListener(t, fn, true);

  on('keydown', (e) => {
    if (!active() || e.metaKey || e.ctrlKey || e.altKey || e.key === 'Escape' || document.querySelector('dialog[open]')) return;
    if (e.target.closest?.('input, textarea')) return;
    // Knopf der Leiste mit der Tastatur bedienen geht weiter, solange kein Spiel läuft
    if (!arcade.running && (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button, a, [role="button"]')) return;
    if (!arcade.key(e.key, e.repeat)) return;
    onUse?.();
    e.preventDefault();
    e.stopPropagation();
  });
  on('keyup', (e) => { if (e.key === ' ' && active() && arcade.running) e.preventDefault(); });

  on('pointerdown', (e) => {
    if (own && e.target === canvas) { e.stopPropagation(); return; } // zweiter Finger
    eatClick = false;
    if (e.target !== canvas) { if (active()) arcade.pause(); return; } // Leiste, Wetter, Info: Spiel wartet
    if (!active() || !arcade.down(toPage(e), px(e))) return;
    own = { id: e.pointerId, touch: e.pointerType !== 'mouse' };
    eatClick = true;
    onUse?.();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
    e.stopPropagation();
  });
  on('pointermove', (e) => {
    if (own?.id !== e.pointerId) return;
    arcade.move(toPage(e), px(e));
    if (own.touch) e.stopPropagation(); // sonst schwankt die Kamera mit dem Finger
  });
  const end = (e) => {
    if (own?.id !== e.pointerId) return;
    const { touch } = own;
    own = null;
    arcade.up(e.type === 'pointerup' ? toPage(e) : null, px(e), touch && e.type === 'pointerup');
    e.stopPropagation();
  };
  on('pointerup', end);
  on('pointercancel', end);
  on('click', (e) => {
    if (!eatClick || e.target !== canvas) return;
    eatClick = false;
    e.stopPropagation();
  });
}
