// PLATZHALTER für src/story-scenes.js (Paket 6): die Kamera bleibt, wo sie ist. Balken, Untertitel und Dauer stimmen, und
// «Überspringen» verhält sich schon wie abgemacht: ein Klick ins Bild beendet nie, in der ersten Sekunde heisst er «nicht jetzt».
import { tr } from '../i18n.js';
import '../film.css';

const CAPTIONS = { // [ab Sekunde, Schlüssel, bis Sekunde]
  knock: (v) => [[0.5, 'cap.steps', 3.4], ...(v === 'self' ? [] : [[3.4, v === 'nils' ? 'cap.knock2' : 'cap.knock', 7.6]])],
  s4: (v) => [[1.7, 'cap.plate', 4.6], v === 'sold' ? [10, 'cap.fall', 12.4] : [8.5, 'l.letout', 14]],
};

/** onEnd(id, 'end' | 'skip' | 'later') genau einmal pro Film */
export function createScenes({ onStart = () => {}, onEnd = () => {} }) {
  const el = Object.assign(document.createElement('div'), { className: 'film', hidden: true });
  el.innerHTML = `<div class="film-bar top"></div><div class="film-bar bottom"><p class="film-text" aria-live="polite"></p><button type="button" class="film-skip">${tr('story.ui.skip')}</button></div>`;
  document.body.append(el);
  const button = el.querySelector('button');
  const text = el.querySelector('p');
  let run = null;
  let closing = false; // Balken fahren noch weg: bis dahin keine Mitteilung
  let hideT = 0;
  function end(why) {
    if (!run) return;
    const { id } = run;
    run = null;
    el.classList.remove('on');
    document.body.classList.remove('in-film');
    button.classList.remove('ask');
    closing = true;
    hideT = setTimeout(() => { closing = false; el.hidden = true; document.body.classList.remove('film-ui'); }, 1050);
    onEnd(id, why);
  }
  button.addEventListener('click', (e) => { e.stopPropagation(); end('skip'); });
  el.addEventListener('click', () => {
    if (!run) return;
    if (run.t < 1) { if (run.later) end('later'); return; }
    button.classList.add('ask');
  });
  addEventListener('keydown', (e) => {
    if (!run || e.metaKey || e.ctrlKey || e.altKey) return;
    if ((e.key === 'Escape' || e.key === 'Enter') && !e.repeat) end('skip');
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  return {
    get active() { return !!run || closing; },
    get moving() { return !!run; },
    get id() { return run?.id ?? null; },
    /** later: ein Klick in der ersten Sekunde darf den Film verschieben */
    play({ id, variant = null, max = 9, later = false }) {
      end('end');
      clearTimeout(hideT);
      closing = false;
      run = { id, max, later, t: 0, caps: CAPTIONS[id]?.(variant) ?? [] };
      el.hidden = false;
      text.textContent = '';
      document.body.classList.add('film-ui', 'in-film');
      void el.offsetWidth;
      el.classList.add('on');
      onStart(id);
    },
    /** sofort zu Ende, zählt nicht als Überspringen (Zurück im Browser, Handy gedreht) */
    cut() { end('end'); },
    tick(dt) {
      if (!run) return;
      run.t += dt;
      const cap = run.caps.find(([a, , b]) => run.t >= a && run.t < b);
      const now = cap ? tr(`story.${cap[1]}`) : '';
      if (text.textContent !== now) text.textContent = now;
      if (run.t >= run.max) end('end');
    },
  };
}
