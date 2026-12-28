// Kleine Regie für die Filme von «Nach neun» (src/story-scenes.js). Ein Film ist ein Objekt:
//   { id, max, later, out, *run(s), finish(warum), drop() }
// run zeigt nur (Kamera, Geräusche, Bewegungen) und gibt mit «yield» an, wie lange gewartet wird: eine Zahl in
// Sekunden oder eine Funktion, die true liefert (s.until(t): bis zur Sekunde t des Films). finish stellt her, was nicht
// schon aus dem Stand der Geschichte folgt, und läuft genau einmal, ob zu Ende geschaut oder übersprungen: danach ist
// immer alles gleich. drop räumt auf, wenn der Besucher «nicht jetzt» sagt. Die Zeit kommt aus tick(dt), nicht aus
// setTimeout (testbar, und ein versteckter Tab stört nicht).
//
// In run steht zur Verfügung:
//   s.shot(von, bis, sek, { travel })  Kamerafahrt, danach bleibt das Bild stehen. Ansicht = { pos, target, fov }
//   s.follow(fn, { travel })           Kamera jedes Bild neu: fn(zeit, dt) → Ansicht
//   s.each(fn)                         etwas jedes Bild tun (bis zum Ende des Films)
//   s.say(text, { head })              Untertitel; mit head steht er als Nachricht da; '' = weg
//   s.reduced                          «Bewegung reduzieren»: stille Bilder, weich überblendet, statt einer Fahrt
//
// Es gibt keinen Schnitt: film-camera.js fährt aus der Ansicht des Besuchers in die erste Einstellung, von dort in
// die nächste und am Ende zurück auf die Übersicht, die im Hintergrund weiterlebt (Maus, Wischen, Gyro, gedrehter Stuhl).
import { createTrack, toVec, nearTurn } from './film-camera.js';

export const FILM_MAX = 9; // Sekunden samt Rückfahrt, wenn der Film nichts anderes sagt (`knock` und `s4`: 14)
export const TRAVEL = { in: 1.7, next: 1.7, out: 1.6, skip: 0.6 }; // Dauer der Fahrten
export const ASK = 1; // Sekunde: davor heisst ein Klick ins Bild «nicht jetzt», danach hebt er den Knopf hervor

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
 * onStart(film) · onEnd(film, 'end' | 'skip' | 'later'): Endzustand steht, die Kamera fährt noch zurück · onFree(): Kamera wieder frei
 * say(text, kopf): Untertitel · fade(): «Bewegung reduzieren», das jetzige Bild festhalten und ausblenden
 */
export function createDirector({ live, view = () => {}, boxes = () => [], reduced = () => false, onStart = () => {}, onEnd = () => {}, onFree = () => {}, fade = () => {}, say = () => {} } = {}) {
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
    say('');
    try { if (why === 'later') r.scene.drop?.(); else r.scene.finish?.(why); } catch (e) { console.error('[szene]', e); }
    aim(live, why !== 'end' ? TRAVEL.skip : r.scene.out ?? TRAVEL.out, pace ?? undefined);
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
    if (run && run.t >= run.max) end('end');
  }
  const safe = (dt) => { try { step(dt); } catch (e) { console.error('[szene]', e); end('end'); } }; // ein kaputter Film hält die Geschichte nie auf und zählt nicht als übersprungen

  return {
    /** Szene läuft (Bedienung gesperrt, Endzustand steht noch aus) */
    get active() { return !!run; },
    /** Kamera gehört noch dem Film (auch während der Rückfahrt) */
    get moving() { return track.on; },
    get id() { return run?.scene.id ?? null; },
    get time() { return run?.t ?? 0; },
    play(scene) {
      end('end'); // läuft noch einer, wird er zuerst sauber beendet
      const r = { scene, t: 0, wait: 0, each: [], shots: 0, max: (scene.max ?? FILM_MAX) - (reduced() ? 0 : scene.out ?? TRAVEL.out) };
      if (!track.on) { watch(0); track.start(live(), pace); track.go(live, 0.001); }
      try { solid = boxes(); } catch { solid = []; }
      const cam = (fn, { travel } = {}) => {
        if (run !== r) return;
        let t = 0;
        aim((dt) => fn(t += dt, dt), travel ?? (r.shots ? TRAVEL.next : TRAVEL.in));
        r.shots++;
      };
      r.steps = scene.run({
        reduced: reduced(),
        shot: (a, b = a, sec = 1, o) => cam((t) => (reduced() ? b : mixView(a, b, ease(Math.min(1, t / sec)))), o),
        follow: cam,
        each: (fn) => r.each.push(fn),
        until: (t) => () => r.t >= t - 1e-6,
        say: (text = '', { head } = {}) => { if (run === r) say(text, head); },
        get t() { return r.t; },
      });
      run = r;
      onStart(scene);
      safe(0);
    },
    skip() { end('skip'); },
    /** «nicht jetzt»: kein Endzustand, der Film kommt später noch einmal */
    later() { if (run?.scene.later) end('later'); },
    get canLater() { return !!run?.scene.later; },
    /** sofort zu Ende, ohne Rückfahrt (Handy gedreht, Zurück im Browser). Zählt nicht als Überspringen */
    cut() { end('end'); if (track.on) free(); },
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

/**
 * Schwarze Balken, Untertitel und «Überspringen». Liegt über allem und fängt Klicks und Tasten ab.
 * Nur der Knopf, Escape und Enter beenden den Film. Ein Klick ins Bild hebt den Knopf hervor (onLater entscheidet, ob er
 * in der ersten Sekunde stattdessen «nicht jetzt» heisst: true = ja). Ganz am Anfang zählt auch der Knopf noch als Bild:
 * dort lag eben noch die Leiste mit «Zuziehen».
 */
export function createLetterbox({ label, onSkip, onLater = () => false }) {
  const el = document.createElement('div');
  el.className = 'film';
  el.hidden = true;
  el.innerHTML = '<div class="film-bar top"></div><div class="film-bar bottom"><p class="film-text" aria-live="polite"></p><button type="button" class="film-skip"></button></div>';
  document.body.append(el);
  const button = el.querySelector('button');
  const text = el.querySelector('.film-text');
  button.textContent = label;
  let before = null; // Fokus vor dem Film
  let hideT = 0;
  let since = 0;
  let asked = Infinity;
  const on = () => el.classList.contains('on');
  function ask() {
    if (button.classList.contains('ask')) return;
    asked = performance.now();
    button.classList.add('ask');
  }
  el.addEventListener('click', (e) => {
    if (!on()) return;
    const now = performance.now();
    const ready = button.classList.contains('ask') ? now - asked > 300 /* Doppeltipp */ : now - since > (e.pointerType === 'touch' ? 1200 : 350); // ein Klick genau auf den Knopf ist Absicht
    if (e.target === button && (ready || e.detail === 0 /* Vorleseprogramm */)) { onSkip(); return; }
    if (!onLater()) ask();
  });
  addEventListener('keydown', (e) => {
    if (!on()) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return; // Browser-Tasten bleiben
    if ((e.key === 'Escape' || e.key === 'Enter') && !e.repeat) onSkip();
    else if (e.key === 'Tab') ask();
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  el.addEventListener('wheel', (e) => e.preventDefault(), { passive: false });
  return {
    get open() { return on(); },
    /** Balken noch zu sehen (sie fahren nach dem Film weg) */
    get busy() { return !el.hidden; },
    show() {
      clearTimeout(hideT);
      since = performance.now();
      before = document.activeElement;
      el.hidden = false;
      button.classList.remove('ask');
      el.classList.remove('fast', 'hold');
      document.body.classList.add('film-ui'); // Balken und Bedienung blenden mit der Kamera
      this.say('');
      void el.offsetWidth; // Übergang ab dem ersten Bild
      el.classList.add('on');
      document.body.classList.add('in-film');
      button.focus({ preventScroll: true });
    },
    /** Untertitel; head: als Nachricht mit Absender */
    say(line = '', head = '') {
      const key = `${head}|${line}`;
      if (text.dataset.key === key) return;
      text.dataset.key = key;
      text.classList.toggle('bubble', !!head);
      text.textContent = line;
      if (head) text.prepend(Object.assign(document.createElement('b'), { textContent: head }));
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
