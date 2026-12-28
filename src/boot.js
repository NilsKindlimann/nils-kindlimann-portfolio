// Start der Seite: 3D-Dateien anfordern, Sprache klären (Karte oder gemerkte Wahl), diese Sprache laden und erst dann
// main.js. So steht beim Aufbau der Szene jeder Text fest, auch der auf den gemalten Bildschirmen, und die Zeit auf der
// Karte ist Ladezeit.
import './loader.js';
import { useLang, tr } from './i18n.js';
import { known, guess, setFirst } from './lang-choice.js';
import { welcome } from './welcome.js';

// Texte aus index.html: data-t = Inhalt, data-t-aria = aria-label, data-t-hint = placeholder
function fillPage(code) {
  document.documentElement.lang = code;
  document.title = tr('page.title');
  document.querySelector('meta[name=description]').content = tr('page.description');
  for (const [attr, set] of [
    ['data-t', (el, v) => { el.textContent = v; }],
    ['data-t-aria', (el, v) => el.setAttribute('aria-label', v)],
    ['data-t-hint', (el, v) => el.setAttribute('placeholder', v)],
  ]) document.querySelectorAll(`[${attr}]`).forEach((el) => set(el, tr(`page.${el.getAttribute(attr)}`)));
}
function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

const wantsList = new URLSearchParams(location.search).has('liste');
if (wantsList || !hasWebGL()) {
  // Ansicht ohne 3D: nichts zu laden, darum keine Karte; die Sprache lässt sich oben auf der Seite wechseln
  setFirst(known ?? guess);
  fillPage(await useLang(known ?? guess));
  (await import('./list-view.js')).showList(wantsList ? tr('page.whyList') : tr('page.whyNoWebgl'));
} else {
  import('./scene-files.js').catch(() => {}); // Downloads laufen ab hier, unabhängig von der Karte; Fehler meldet main.js
  fillPage(await useLang(await welcome()));
  await import('./main.js');
}
