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
//   s.reduced              «Bewegung reduzieren»: stille Bilder, weich überblendet, statt einer Fahrt
//
// Es gibt keinen Schnitt: film-camera.js fährt aus der Ansicht des Besuchers in die erste Einstellung, von dort in
// die nächste und am Ende zurück auf die Übersicht, die im Hintergrund weiterlebt (Maus, Wischen, Gyro).
import { createTrack, toVec, nearTurn } from './film-camera.js';
import { tr } from './i18n.js';

export const RUN_MAX = 7.4; // Sekunden, länger läuft keine Szene (mit der Rückfahrt höchstens 9)
export const TRAVEL = { in: 1.7, next: 1.7, out: 1.6, skip: 0.6 }; // Dauer der Fahrten

const ease = (x) => x * x * (3 - 2 * x); // sanft an- und ausrollen
const mix = (a, b, k) => a + (b - a) * k;
export const mixView = (a, b, k) => ({
  pos: a.pos.map((v, i) => mix(v, b.pos[i], k)),
  target: a.target.map((v, i) => mix(v, b.target[i], k)),
  fov: mix(a.fov, b.fov, k),
});
/** Funktion, die nur beim ersten Aufruf etwas tut (für Dinge, die in run und in finish stehen) */
export const once = (fn) => { let done = false; return (...a) => { if (done) return undefined; done = true; return fn(...a); }; };

/**
 * live(): Ansicht der Übersicht, jedes Bild neu · view(ansicht): Kamera setzen · boxes(): Möbel, denen die Fahrt ausweicht
 * onStart(szene) · onEnd(szene, 'end' | 'skip'): Endzustand steht, die Kamera fährt noch zurück · onFree(): Kamera wieder frei
 * fade(): «Bewegung reduzieren», das jetzige Bild festhalten und ausblenden
 */
export function createDirector({ live, view = () => {}, boxes = () => [], reduced = () => false, onStart = () => {}, onEnd = () => {}, onFree = () => {}, fade = () => {} } = {}) {
  let run = null;
  let solid = [];
  const track = createTrack();
  let seen = null; // Übersicht im letzten Bild und ihr Tempo
  let pace = null;
  const watch = (dt) => {
    const v = toVec(live());
    if (seen) v[3] = nearTurn(v[3], seen[3]);
    if (seen && dt > 0) pace = v.map((x, i) => (x - seen[i]) / dt);
    seen = v;
  };
  function free() { track.stop(); onFree(); }
  function aim(fn, sec, v) {
    if (reduced()) { fade(); track.jump(fn); } else track.go(fn, sec, { v, boxes: solid });
  }
  function end(why) {
    const r = run;
    if (!r) return;
    run = null; // zuerst, damit finish keine zweite Runde auslösen kann
    try { r.scene.finish?.(); } catch (e) { console.error('[szene]', e); }
    aim(live, why === 'skip' ? TRAVEL.skip : TRAVEL.out, pace ?? undefined);
    onEnd(r.scene, why);
  }
  function step(dt) {
    run.t += dt;
    run.each.forEach((fn) => fn(dt));
    if (typeof run.wait === 'number') run.wait -= dt;
    while (run && (typeof run.wait === 'function' ? run.wait() : run.wait <= 1e-6)) {
      const r = run.steps.next();
      if (r.done) return end('end');
      run.wait = typeof r.value === 'number' ? (typeof run.wait === 'number' ? run.wait : 0) + r.value : r.value ?? 0;
    }
    if (run && run.t >= RUN_MAX) end('end');
  }
  const safe = (dt) => { try { step(dt); } catch (e) { console.error('[szene]', e); end('skip'); } }; // eine kaputte Szene hält die Quest nie auf

  return {
    /** Szene läuft (Bedienung gesperrt, Endzustand steht noch aus) */
    get active() { return !!run; },
    /** Kamera gehört noch dem Film (auch während der Rückfahrt) */
    get moving() { return track.on; },
    get id() { return run?.scene.id ?? null; },
    get time() { return run?.t ?? 0; },
    play(scene) {
      end('skip'); // läuft noch eine, wird sie zuerst sauber beendet
      const r = { scene, t: 0, wait: 0, each: [], shots: 0 };
      if (!track.on) { watch(0); track.start(live(), pace); track.go(live, 0.001); }
      try { solid = boxes(); } catch { solid = []; }
      const cam = (fn) => {
        if (run !== r) return;
        let t = 0;
        aim((dt) => fn(t += dt, dt), r.shots++ ? TRAVEL.next : TRAVEL.in);
      };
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
    /** sofort zu Ende, ohne Rückfahrt (das Handy wurde gedreht, die alte Ansicht gibt es nicht mehr) */
    cut() { end('skip'); if (track.on) free(); },
    /** jedes Bild, nachdem sich die Übersicht bewegt hat */
    tick(dt) {
      watch(dt); // auch ohne Szene: ihr Tempo ist der Anfang der nächsten Fahrt
      if (!track.on) return;
      if (run) safe(dt);
      view(track.tick(dt));
      if (!run && track.landed) free();
    },
  };
}

/** Schwarze Balken, Untertitel und «Überspringen». Liegt über allem und fängt Klicks und Tasten ab */
export function createLetterbox({ onSkip }) {
  const el = document.createElement('div');
  el.className = 'film';
  el.hidden = true;
  el.innerHTML = `<div class="film-bar top"></div><div class="film-bar bottom"><p class="film-text" aria-live="polite"></p><button type="button" class="film-skip">${tr('desk.skip')}</button></div>`;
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
      el.classList.remove('fast', 'hold');
      document.body.classList.add('film-ui'); // Balken und Bedienung blenden mit der Kamera
      el.querySelector('.film-text').textContent = text;
      void el.offsetWidth; // Übergang ab dem ersten Bild
      el.classList.add('on');
      document.body.classList.add('in-film');
      button.focus({ preventScroll: true });
    },
    /** fast: übersprungen. Dann fängt die Fläche noch kurz Klicks ab, ein Doppelklick soll nichts öffnen */
    close(fast = false) {
      el.classList.toggle('fast', fast);
      el.classList.toggle('hold', fast);
      setTimeout(() => el.classList.remove('hold'), 450);
      el.classList.remove('on');
      document.body.classList.remove('in-film');
      button.blur();
      if (before?.isConnected && before !== document.body && before.checkVisibility?.()) before.focus({ preventScroll: true });
      hideT = setTimeout(() => { el.hidden = true; document.body.classList.remove('film-ui'); }, 1050);
    },
  };
}
