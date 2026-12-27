// Kleine Regie für Zwischenszenen. Eine Szene ist ein Objekt:
//   { id, caption, *run(s), finish() }
// run zeigt nur (Kamera, Geräusche, Bewegungen) und gibt mit «yield» an, wie lange gewartet wird: eine Zahl in
// Sekunden oder eine Funktion, die true liefert. finish stellt den Endzustand her und ist die einzige Stelle, die
// etwas bleibend verändert. Ob zu Ende geschaut oder übersprungen: finish läuft genau einmal, also ist danach
// immer alles gleich. Die Zeit kommt aus tick(dt), nicht aus setTimeout (testbar, und ein versteckter Tab stört nicht).
//
// In run steht zur Verfügung:
//   s.shot(von, bis, sek)  Kamerafahrt, danach bleibt das Bild stehen. Ansicht = { pos: [x,y,z], target: [x,y,z], fov }
//   s.follow(fn)           Kamera jedes Bild neu: fn(zeit, dt) → Ansicht
//   s.each(fn)             etwas jedes Bild tun (bis zum Ende der Szene)
//   s.reduced              «Bewegung reduzieren»: shot zeigt dann sofort das Schlussbild

const MAX = 6; // Sekunden, länger dauert keine Szene

const ease = (x) => x * x * (3 - 2 * x); // sanft an- und ausrollen
const mix = (a, b, k) => a + (b - a) * k;
export const mixView = (a, b, k) => ({
  pos: a.pos.map((v, i) => mix(v, b.pos[i], k)),
  target: a.target.map((v, i) => mix(v, b.target[i], k)),
  fov: mix(a.fov, b.fov, k),
});
/** Funktion, die nur beim ersten Aufruf etwas tut (für Dinge, die in run und in finish stehen) */
export const once = (fn) => { let done = false; return (...a) => { if (done) return undefined; done = true; return fn(...a); }; };

/** view(ansicht): Kamera setzen · onStart(szene) · onEnd(szene, 'end' | 'skip', letzteAnsicht) */
export function createDirector({ view = () => {}, reduced = () => false, onStart = () => {}, onEnd = () => {} } = {}) {
  let run = null;

  function end(why) {
    const r = run;
    if (!r) return;
    run = null; // zuerst, damit finish keine zweite Runde auslösen kann
    try { r.scene.finish?.(); } catch (e) { console.error('[szene]', e); }
    onEnd(r.scene, why, r.view);
  }
  function show(v) { if (v) { run.view = v; view(v); } }
  function step(dt) {
    run.t += dt;
    run.each.forEach((fn) => fn(dt));
    if (run?.cam) { run.camT += dt; show(run.cam(run.camT, dt)); }
    if (!run) return;
    if (typeof run.wait === 'number') run.wait -= dt;
    while (run && (typeof run.wait === 'function' ? run.wait() : run.wait <= 1e-6)) {
      const r = run.steps.next();
      if (r.done) return end('end');
      run.wait = typeof r.value === 'number' ? (typeof run.wait === 'number' ? run.wait : 0) + r.value : r.value ?? 0;
    }
    if (run && run.t >= MAX) end('end');
  }
  const safe = (dt) => { try { step(dt); } catch (e) { console.error('[szene]', e); end('skip'); } }; // eine kaputte Szene hält die Quest nie auf

  return {
    get active() { return !!run; },
    get id() { return run?.scene.id ?? null; },
    get time() { return run?.t ?? 0; },
    play(scene) {
      end('skip'); // läuft noch eine, wird sie zuerst sauber beendet
      const r = { scene, t: 0, wait: 0, each: [], cam: null, camT: 0, view: null };
      const cam = (fn) => { r.cam = fn; r.camT = 0; if (run === r) show(fn(0, 0)); };
      r.steps = scene.run({
        reduced: reduced(),
        shot: (a, b = a, sec = 1) => cam((t) => (reduced() ? b : mixView(a, b, ease(Math.min(1, t / sec))))),
        follow: cam,
        each: (fn) => r.each.push(fn),
      });
      run = r;
      onStart(scene);
      safe(0);
    },
    skip() { end('skip'); },
    tick(dt) { if (run) safe(dt); },
  };
}

/** Schwarze Balken, Untertitel und «Überspringen». Liegt über allem und fängt Klicks und Tasten ab */
export function createLetterbox({ onSkip }) {
  const el = document.createElement('div');
  el.className = 'film';
  el.hidden = true;
  el.innerHTML = '<div class="film-bar top"></div><div class="film-bar bottom"><p class="film-text" aria-live="polite"></p><button type="button" class="film-skip">Überspringen</button></div>';
  document.body.append(el);
  const button = el.querySelector('button');
  let before = null; // Fokus vor der Szene
  let hideT = 0;
  let since = 0;
  const skip = () => { if (performance.now() - since > 250) onSkip(); }; // der Klick, der die Szene ausgelöst hat, zählt nicht
  el.addEventListener('click', skip);
  addEventListener('keydown', (e) => {
    if (!el.classList.contains('on')) return;
    if (['Escape', 'Enter', ' '].includes(e.key) && !e.repeat) skip();
    if (e.metaKey || e.ctrlKey || e.altKey) return; // Browser-Tasten bleiben
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  el.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  return {
    open(text = '') {
      clearTimeout(hideT);
      since = performance.now();
      before = document.activeElement;
      el.hidden = false;
      el.querySelector('.film-text').textContent = text;
      void el.offsetWidth; // Übergang ab dem ersten Bild
      el.classList.add('on');
      document.body.classList.add('in-film');
      button.focus({ preventScroll: true });
    },
    close() {
      el.classList.remove('on');
      document.body.classList.remove('in-film');
      button.blur();
      if (before?.isConnected && before !== document.body && before.checkVisibility?.()) before.focus({ preventScroll: true });
      hideT = setTimeout(() => { el.hidden = true; }, 450);
    },
  };
}
