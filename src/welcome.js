// Karte am Anfang: Sprache wählen, am iPhone dazu die Art des Umschauens. Sie liegt über dem Ladebild und nutzt dessen
// Zeit: die 3D-Dateien laden währenddessen weiter (src/boot.js). Wer schon gewählt hat, sieht sie nicht mehr.
import { LIVE } from './i18n.js';
import { known, guess, first, nameOf, setFirst, rememberLang, savedLook, rememberLook } from './lang-choice.js';
import { waiting, relabel } from './loader.js';
import './welcome.css';

const D = window.DeviceOrientationEvent;
// iOS gibt den Bewegungssensor nur nach einem Tipp frei, und das bei jedem Besuch neu. Wer lieber wischt, wird nicht mehr gefragt.
const askLook = typeof D?.requestPermission === 'function' && !matchMedia('(hover: hover)').matches && savedLook() !== 'drag';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Ergebnis der Karte: asked = laufende Anfrage nach dem Bewegungssensor (main.js gibt sie an look-mode.js weiter) */
export const choice = { asked: null };
let left;
/** erfüllt, sobald die Karte weg ist und das Logo wieder in der Mitte steht (vorher darf der Flug nicht messen) */
export const cardGone = new Promise((r) => { left = r; });

const html = () => `
  <form method="dialog">
    <h1 id="wel-title">${first('title')}</h1>
    <fieldset><legend>${first('pick')}</legend>
      <div class="wel-langs">${LIVE.map((c) => `<label lang="${c}"><input type="radio" name="lang" value="${c}"><span>${nameOf(c)}</span></label>`).join('')}</div>
    </fieldset>
    ${askLook ? `<p class="wel-look" data-f="look">${first('look')}</p>
    <div class="wel-go two"><button type="submit" value="gyro" data-f="gyro">${first('gyro')}</button><button type="submit" value="drag" class="quiet" data-f="drag">${first('drag')}</button></div>`
    : `<div class="wel-go"><button type="submit" value="" data-f="enter">${first('enter')}</button></div>`}
    <p class="wel-store" data-f="storage">${first('storage')}</p>
  </form>`;

/** Zeigt die Karte, falls es etwas zu fragen gibt. Gibt die gewählte Sprache zurück; scheitert nie. */
export function welcome() {
  setFirst(guess);
  relabel();
  if (known && !askLook) { left(); return Promise.resolve(known); }
  const box = document.createElement('dialog');
  box.className = 'welcome';
  box.id = 'welcome';
  box.setAttribute('aria-labelledby', 'wel-title');
  box.innerHTML = html();
  document.body.append(box);
  document.body.classList.add('welcoming'); // das Logo macht Platz (welcome.css)
  waiting(true);
  const form = box.querySelector('form');
  form.lang.value = LIVE.includes(guess) ? guess : LIVE[0];
  let picked = !known; // ?lang=xx gilt nur für diesen Besuch, ausser man wählt hier etwas anderes
  form.addEventListener('change', () => {
    picked = true;
    setFirst(form.lang.value);
    relabel();
    box.querySelector('h1').textContent = first('title');
    box.querySelector('legend').textContent = first('pick');
    box.querySelectorAll('[data-f]').forEach((el) => { el.textContent = first(el.dataset.f); });
  });
  // Esc und die Zurück-Geste: es gibt nichts, wohin man zurück könnte. Chrome schliesst beim zweiten Mal trotzdem, dann geht sie wieder auf.
  box.addEventListener('cancel', (e) => e.preventDefault());
  box.addEventListener('close', () => {
    if (box.dataset.gone) return;
    try { box.showModal(); } catch { box.setAttribute('open', ''); }
    form.querySelector('input:checked')?.focus({ preventScroll: true });
  });
  // Direkt im Tipp auf den Knopf, ohne Umweg: sonst fragt iOS nicht
  box.querySelector('[value=gyro]')?.addEventListener('click', () => {
    if (box.dataset.gone) return;
    try { choice.asked = Promise.resolve(D.requestPermission()); } catch (err) { choice.asked = Promise.reject(err); }
    choice.asked.catch(() => {});
  });
  try { box.showModal(); } catch { box.setAttribute('open', ''); }
  form.querySelector('input:checked')?.focus({ preventScroll: true });

  return new Promise((done) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault(); // die Karte blendet zuerst aus
      if (box.dataset.gone) return;
      box.dataset.gone = '1';
      if (askLook && !choice.asked) rememberLook('drag');
      const code = picked ? form.lang.value || guess : known;
      if (picked) rememberLang(code);
      waiting(false);
      document.body.classList.remove('welcoming');
      setTimeout(() => { try { box.close(); } catch { /* war nicht modal */ } box.remove(); }, calm ? 0 : 380);
      setTimeout(left, calm ? 0 : 800); // so lange gleitet das Logo zurück
      done(code);
    });
  });
}
