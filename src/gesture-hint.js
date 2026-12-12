// Animierter Hinweis neben einem Objekt: zeigt die richtige Geste (antippen, wischen, ziehen).
// anchor() liefert die Bildschirmposition (px) oder null; wird jedes Bild neu abgefragt.
export function createGestureHint() {
  const el = document.createElement('div');
  el.className = 'ghint';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<span class="ghint-track"><span class="ghint-dot"></span></span><span class="ghint-text"></span>';
  document.body.appendChild(el);
  const text = el.querySelector('.ghint-text');
  let anchor = null;
  let key = null;
  return {
    show(id, kind, label, anchorFn) {
      key = id;
      el.dataset.kind = kind;
      text.textContent = label;
      anchor = anchorFn;
    },
    hide() { anchor = null; key = null; el.classList.remove('show'); },
    get key() { return key; },
    update() {
      const p = anchor?.();
      if (!p) { el.classList.remove('show'); return; }
      el.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px) translate(-50%, -50%)`;
      el.classList.add('show');
    },
  };
}
