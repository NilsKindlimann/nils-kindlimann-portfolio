// Was beim Start unsichtbar oder ausserhalb des Bildes ist (Möbel hinter dem Stuhl, Pfoten, Augen, Hinweise, Anhänger, Dose …), bekäme Shader und Texturen erst beim ersten
// Auftritt: genau dann stockt das Bild. Darum nach der Startfahrt im Hintergrund vorbereiten, pro Bild ein Stück.
import { Color } from 'three';

const frame = () => new Promise((r) => requestAnimationFrame(r));

/** Alle Shader der Szene gleichzeitig übersetzen lassen, ohne die Seite anzuhalten. Nach spätestens max Sekunden geht es weiter. */
export function compileScene({ renderer, scene, camera, target = null, max = 25 }) {
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  const done = renderer.compileAsync(scene, camera).catch((err) => console.warn('[shader]', err));
  renderer.setRenderTarget(was);
  return Promise.race([done, new Promise((r) => setTimeout(r, max * 1000))]);
}

/** Das erste Zeichnen kostet die Grafikkarte noch einmal Zeit je Material: hinter dem Ladebildschirm portionsweise erledigen */
export async function drawInSteps({ scene, draw, size = 6 }) {
  const groups = new Map(); // Material → Objekte
  scene.traverse((o) => { if (o.material) { const m = [o.material].flat()[0]; groups.set(m, [...(groups.get(m) ?? []), o]); } });
  const all = [...groups.values()];
  const masks = new Map(all.flat().map((o) => [o, o.layers.mask]));
  let t = performance.now();
  for (let i = 0; i < all.length; i += size) {
    const now = new Set(all.slice(i, i + size).flat());
    for (const o of masks.keys()) if (!now.has(o)) o.layers.mask = 0;
    try { draw(); } finally { masks.forEach((mask, o) => { o.layers.mask = mask; }); }
    if (performance.now() - t > 40) { await frame(); t = performance.now(); } // schon Bekanntes geht in einem Zug
  }
}

/** root = nur dieses Objekt (sonst die ganze Szene) · target = Ziel, in das die Szene sonst gezeichnet wird (Desktop: Puffer des composer). Davon hängt der Shader ab. */
export async function warmUp({ renderer, scene, camera, target = null, root: only = null, lite = false }) {
  const roots = [];
  const find = (o) => { if (!o.visible) roots.push(o); else o.children.forEach(find); };
  if (only) roots.push(only); else find(scene);
  if (!only) roots.push(...scene.children); // Sichtbares ausserhalb des Bildes (hinter dem Stuhl) wurde auch noch nie gezeichnet
  const textures = new Set();
  // Pfoten bekommen ihre Farbe je Abdruck erst beim ersten Zeigen und bräuchten dann einen anderen Shader
  scene.traverse((o) => { if (o.name === 'hope-paws' && !o.instanceColor) o.setColorAt(0, new Color(0)); });
  for (const root of roots) {
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    const ready = renderer.compileAsync(root, camera, scene).catch(() => {});
    renderer.setRenderTarget(was);
    if (lite && !root.visible) { await ready; await frame(); continue; } // Handy: Speicher erst belegen, wenn es wirklich erscheint
    (lite ? root.traverseVisible : root.traverse).call(root, (o) => {
      for (const m of [o.material].flat()) for (const k in m) if (m[k]?.isTexture && !m[k].isRenderTargetTexture && !m[k].isVideoTexture && m[k].image && m[k].version) textures.add(m[k]);
    });
    await ready;
    await frame();
  }
  for (const t of textures) { renderer.initTexture(t); await frame(); }
}
