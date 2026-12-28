// «Nach neun»: steht einmal, ganz am Schluss, vier Sekunden am unteren Rand. Die sichtbare Seite des Verschlusses, der in der Ecke zufällt.
import { STORY } from './story-clock.js';
import { tr } from './i18n.js';

export function createTitle() {
  let el = null;
  let left = 0;
  return {
    show() {
      el ??= document.body.appendChild(Object.assign(document.createElement('p'), { className: 'story-title', role: 'status' }));
      el.textContent = tr('story.ui.titel');
      void el.offsetWidth; // Übergang ab dem ersten Bild
      el.classList.add('on');
      document.body.classList.add('has-title');
      left = STORY.title;
    },
    hide() { left = 0; el?.classList.remove('on'); document.body.classList.remove('has-title'); },
    tick(dt) { if (left > 0 && (left -= dt) <= 0) this.hide(); },
  };
}
