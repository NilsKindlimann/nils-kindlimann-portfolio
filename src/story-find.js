// Was man in den Möbeln findet, gross: das Impfbüchlein und die Filzmaus. Eine Karte über dem Zimmer, ohne 3D.
import { tr } from './i18n.js';
import './find.css';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MOUSE = `<svg viewBox="0 0 240 130" aria-hidden="true"><path d="M52 92C20 96 12 74 30 66c14-6 20 8 8 12" fill="none" stroke="#5a5450" stroke-width="5" stroke-linecap="round"/><path d="M48 96C44 58 84 34 130 38c40 4 66 26 80 48 4 8-2 14-12 14H62c-8 0-13 1-14-4z" fill="#77726c"/><path d="M62 100h136" stroke="#5a5450" stroke-width="3" stroke-dasharray="7 6"/><circle cx="152" cy="42" r="17" fill="#8b857e"/><circle cx="153" cy="44" r="10" fill="#b5988e"/><circle cx="184" cy="74" r="4" fill="#26221f"/><path d="M212 84l16-5M212 89l17 3" stroke="#3b3632" stroke-width="2" stroke-linecap="round"/><circle cx="101" cy="62" r="15" fill="#f2c521"/><path d="M90 55a15 15 0 0 1 9-7" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/></svg>`;
const PAGE = {
  pass: () => `<h2>${esc(tr('story.find.pass'))}</h2><table>${tr('story.weights').map(([m, kg, note]) => `<tr><th scope="row">${esc(m)}</th><td>${esc(kg)}</td><td class="hand">${esc(note)}</td></tr>`).join('')}</table><p class="hand">${esc(tr('story.find.scale'))}</p>`,
  mouse: () => `${MOUSE}<p>${esc(tr('story.find.mouse'))}</p>`,
};

export function createFind() {
  const el = document.body.appendChild(document.createElement('dialog'));
  el.className = 'find';
  let view = null;
  el.addEventListener('close', () => { view = null; });
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('button')) el.close(); });
  return {
    get view() { return view; },
    show(id) {
      el.dataset.find = id;
      el.innerHTML = `<div class="find-card">${PAGE[id]()}</div><button type="button">${esc(tr('story.ui.zuruecklegen'))}</button>`;
      if (!el.open) el.showModal();
      view = `find-${id}`;
    },
    close() { if (el.open) el.close(); },
  };
}
