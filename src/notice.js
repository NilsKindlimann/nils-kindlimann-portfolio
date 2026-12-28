// Mitteilungen über dem Tisch: was auf Nils' iPhone ankommt, ohne dass man es öffnet. Sie stehen unter der Kopfzeile, nicht am
// Bildschirmrand, und heissen «Nils' iPhone»: am echten Handy darf sie niemand für eine eigene SMS halten.
import { createNoticeQueue } from './notice-queue.js';
import { tr } from './i18n.js';
import './notice.css';

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** onOpen(thread): Chat öffnen · onLit(an): Bildschirm des iPhones auf dem Tisch */
export function createNotice({ onOpen, onLit = () => {} }) {
  const box = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'notice-box' }));
  box.setAttribute('role', 'status');
  box.setAttribute('aria-live', 'polite');
  let el = null;
  const queue = createNoticeQueue({
    show(n) {
      box.innerHTML = `<button type="button" class="notice">${n.img ? `<img src="${esc(n.img)}" alt="">` : ''}<span><small><b>${esc(tr('story.ui.iphone'))}</b> ${esc(tr(`story.ui.${n.thread}`))}</small><span class="notice-text">${esc(n.text.replace(/\s*\n\s*/g, ' '))}</span></span>${n.act ? `<span class="notice-act">${esc(n.act)}</span>` : ''}</button>`;
      el = box.firstChild;
      el.addEventListener('click', () => { if (swiped) return; queue.close(); if (n.onAct) n.onAct(); else onOpen(n.thread); });
      document.body.classList.add('has-notice');
      onLit(true, n);
    },
    hide() {
      const old = el;
      el = null;
      old?.classList.add('out');
      if (old) old.inert = true;
      setTimeout(() => old?.remove(), 300);
      document.body.classList.remove('has-notice');
      onLit(false);
    },
  });
  // Wegwischen schliesst nur die Mitteilung
  let from = null;
  let swiped = false;
  box.addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY }; swiped = false; });
  box.addEventListener('pointerup', (e) => {
    if (!from) return;
    const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
    from = null;
    if (Math.abs(dx) > 40 || dy < -24) { swiped = true; queue.close(); }
  });

  // Leiser Hinweis über einem Ding der Geschichte: am Tisch wartet ein Film. Antippen legt das Ding weg.
  let hint = null;
  function setHint(text, onTap) {
    hint?.remove();
    hint = null;
    if (!text) return;
    hint = Object.assign(document.createElement('button'), { type: 'button', className: 'story-hint', textContent: text });
    hint.addEventListener('click', () => { setHint(null); onTap(); });
    box.append(hint);
  }
  return { push: queue.push, get now() { return queue.now; }, tick: queue.tick, clear() { queue.clear(); setHint(null); }, hint: setHint, get hinting() { return !!hint; }, get busy() { return queue.busy; } };
}
