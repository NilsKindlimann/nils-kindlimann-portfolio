// Animierter Hinweis neben einem Objekt: zeigt die richtige Geste (antippen, wischen, ziehen).
// anchor() liefert die Bildschirmposition (px) oder null; wird jedes Bild neu abgefragt.
//
// Am Touchscreen ist derselbe Punkt auch ein «Blob», der dem Finger folgt: er zieht leicht nach,
// streckt sich in Wischrichtung und gleitet nach dem Loslassen zurück zum Hinweis. So ist es immer
// derselbe Punkt, der eine Geste vormacht und der dem eigenen Finger folgt.
export function createGestureHint() {
  const el = document.createElement('div');
  el.className = 'ghint';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<span class="ghint-track"><span class="ghint-dot"></span></span><span class="ghint-text"></span>';
  document.body.appendChild(el);
  const text = el.querySelector('.ghint-text');
  const dot = el.querySelector('.ghint-dot');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let anchor = null;
  let key = null;
  let finger = null; // { id, x, y } solange ein Finger aufliegt
  let pos = null; // geglättete Position; null = unsichtbar, beim nächsten Zeigen direkt hinspringen
  let drop = 0; // unter dem Punkt steht der (am Finger unsichtbare) Text: um so viel tiefer, damit der Punkt am Finger mittig sitzt
  let last = performance.now();
  let lastSeen = 0;

  const down = (e) => {
    if (e.pointerType === 'mouse' || finger) return;
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const move = (e) => {
    if (finger?.id !== e.pointerId) return;
    finger.x = e.clientX;
    finger.y = e.clientY;
  };
  const up = (e) => { if (!e || finger?.id === e.pointerId) finger = null; };
  // capture + passive: bekommt jede Berührung mit, hält aber nichts auf
  const opt = { capture: true, passive: true };
  addEventListener('pointerdown', down, opt);
  addEventListener('pointermove', move, opt);
  addEventListener('pointerup', up, opt);
  addEventListener('pointercancel', up, opt);
  addEventListener('blur', () => up()); // Berührung landete in einer eingebetteten Seite: nicht hängen bleiben

  return {
    // label leer = stiller Hinweis: nur der Punkt macht die Geste vor
    show(id, kind, label, anchorFn) {
      key = id;
      el.dataset.kind = kind;
      text.textContent = label;
      text.hidden = !label;
      anchor = anchorFn;
    },
    hide() { anchor = null; key = null; },
    get key() { return key; },
    get touching() { return !!finger; },
    update() {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const target = finger ?? anchor?.() ?? null;
      el.classList.toggle('touch', !!finger);
      if (!target) {
        el.classList.remove('show');
        if (pos && now - lastSeen > 450) pos = null; // ausgeblendet: nächstes Mal ohne Anflug
        dot.style.transform = '';
        return;
      }
      lastSeen = now;
      const under = finger ? (el.offsetHeight - dot.parentElement.offsetHeight) / 2 : 0;
      if (!pos) { pos = { x: target.x, y: target.y }; drop = under; }
      // Finger: zügig, aber sichtbar nachziehend. Zurück zum Hinweis: gemächlich gleiten.
      const k = calm ? 1 : 1 - Math.exp(-dt * (finger ? 16 : 5.5));
      const dx = (target.x - pos.x) * k;
      const dy = (target.y - pos.y) * k;
      pos.x += dx;
      pos.y += dy;
      drop += (under - drop) * k;
      el.style.transform = `translate(${pos.x.toFixed(1)}px, ${(pos.y + drop).toFixed(1)}px) translate(-50%, -50%)`;
      if (finger && !calm) {
        // in Bewegungsrichtung strecken (Tropfenform), quer dazu etwas schmaler
        const v = Math.hypot(dx, dy) / Math.max(dt, 0.001); // px/s
        const s = Math.min(0.9, v / 1400);
        dot.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(3)}rad) scale(${(1 + s).toFixed(3)}, ${(1 - s * 0.35).toFixed(3)})`;
      } else dot.style.transform = '';
      el.classList.add('show');
    },
  };
}
