// Skizzenbuch: Zeiger → Seite. Waagrechtes Ziehen hält die Seite unter dem Finger, loslassen blättert oder lässt sie
// zurückfallen. Senkrechtes Wischen und Tippen bleiben bei main.js.
// active(): Buch in der Nahansicht · turn(fn): Blättern mit Leiste und Quest nachführen · onDragged(): kein Klick auslösen
export function createPageDrag({ canvas, camera, book, active, turn, onDragged }) {
  let p = null;
  let claimed = false; // bleibt bis zum nächsten Antippen stehen, damit main.js die Geste nicht nochmals wertet
  book.setCamera(camera);
  const ndc = (e) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2];

  canvas.addEventListener('pointerdown', (e) => {
    if (p) return; // zweiter Finger
    claimed = false;
    if (e.button || !active()) return;
    p = { id: e.pointerId, x: e.clientX, y: e.clientY, trail: [] };
    book.press(...ndc(e));
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!p || p.dead || e.pointerId !== p.id) return;
    if (!claimed) {
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      if (Math.hypot(dx, dy) < 6) return;
      if (Math.abs(dx) < Math.abs(dy)) { p.dead = true; book.letGo(); return; } // senkrecht
      claimed = true;
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'var(--cur-grab, grabbing)';
      book.dragStart(Math.sign(-dx));
    }
    // Schwung aus den letzten 80 ms
    const now = performance.now();
    p.trail.push({ x: e.clientX, t: now });
    while (p.trail.length > 2 && now - p.trail[0].t > 80) p.trail.shift();
    book.dragMove(...ndc(e));
  });
  function speed() {
    const a = p.trail[0];
    const b = p.trail.at(-1);
    if (!b || performance.now() - b.t > 70 || b.t - a.t < 4) return 0; // vor dem Loslassen stillgehalten
    return (((b.x - a.x) / (b.t - a.t)) * 2000) / innerWidth; // Bildbreiten (NDC) pro Sekunde
  }
  const end = (cancelled) => (e) => {
    if (!p || e.pointerId !== p.id) return;
    if (claimed) {
      const commit = cancelled || p.dead ? book.letGo() : book.release(speed());
      if (commit) turn(commit);
      canvas.style.cursor = '';
      onDragged();
    } else book.letGo();
    p = null;
  };
  canvas.addEventListener('pointerup', end(false));
  canvas.addEventListener('pointercancel', end(true));
  return {
    get claimed() { return claimed; },
    get busy() { return claimed && !!p; },
    drop() { if (p) p.dead = true; canvas.style.cursor = ''; book.letGo(); }, // Nahansicht verlassen
  };
}
