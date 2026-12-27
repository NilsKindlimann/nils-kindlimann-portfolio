// Die fünf Zwischenszenen der Quest «Wo ist Hope?» (Ablauf: docs/quest-roadmap.md, Regie: cutscene.js).
// Hier steht, wann eine Szene kommt, was die Kamera zeigt und welcher Zustand danach gilt.
// Alle Bilder werden aus den Orten der Dinge berechnet, damit sie auch am Handy und nach dem Umräumen stimmen.
import { createDirector, createLetterbox, mixView, once } from './cutscene.js';
import { smooth, clamp, mix } from './hope-moves.js';
import { DONE } from './quest.js';
import { meow } from './hope-sound.js';

const arr = (p) => [p.x, p.y, p.z];
const add = (a, b) => a.map((v, i) => v + b[i]);
const mix3 = (a, b, k) => a.map((v, i) => mix(v, b[i], k));

/** Freie Sicht von a nach b? Kästen { min, max }, r = Rand */
export function sees(a, b, boxes, r = 0.03) {
  for (let i = 0; i <= 24; i++) {
    const p = mix3(a, b, (i / 24) * 0.86); // kurz vor dem Ziel aufhören: dort darf etwas stehen
    if (boxes.some((o) => p.every((v, k) => v > o.min[k] - r && v < o.max[k] + r))) return false;
  }
  return true;
}
/** Kameraplatz rund um ein Ziel: erst die Wunschrichtung (rad, 0 = von vorn), dann immer weiter daneben, bis nichts davor steht */
export function vantage(target, { yaw = 0, dist, height }, boxes) {
  const at = (a) => add(target, [Math.sin(a) * dist, height, Math.cos(a) * dist]);
  for (const d of [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.85, -0.85]) if (sees(at(yaw + d), target, boxes)) return at(yaw + d);
  return at(yaw);
}

/**
 * hope: hope-trail.js · portrait(): Hochformat · camera(ansicht): Kamera setzen · begin()/end(id): Bedienung ruhen lassen / zurück zum Tisch
 * focus(): offene Nahansicht oder '' · leave(): zurück zum Tisch · busy(): Kamera fliegt noch oder etwas ist in der Hand
 * notice(): Miras Nachricht auf dem iPhone · light(an) · tell(text): kurzer Hinweis oben · pop(art, { at }): Comic-Zeichen (fx-pop.js, freiwillig)
 */
export function createHopeScenes({ hope, quest, objects, portrait, reduced, camera, begin, end, focus, leave, busy, notice, light, tell, pop = () => {} }) {
  const box = createLetterbox({ onSkip: () => film.skip() });
  const film = createDirector({
    view: camera,
    reduced,
    onStart: (s) => { begin(); box.open(s.caption); },
    onEnd: (s, why, view) => { box.close(); end(view); if (s.next) tell(s.next); },
  });
  const fov = (wide, tall) => (portrait() ? tall : wide);
  const at = (o) => arr(o.getWorldPosition(hope.pose.p.clone()));
  // Position ruhig nachführen, statt jede Bewegung mitzumachen
  const lag = (from, speed) => { let p = [...from]; return (to, dt) => (p = mix3(p, to, 1 - Math.exp(-dt * speed))); };

  // ---------- 1 «Weg!» ----------
  const gone = () => {
    const say = once(notice); // die rote 1 am Handy folgt dem Stand der Quest (main.js)
    return {
      id: 1,
      caption: 'Wo ist Hope?',
      next: '📱 Mira hat dir geschrieben. Schau aufs iPhone.',
      * run(s) {
        const { boxes } = hope.obstacles();
        const mat = arr(hope.places().mat);
        const look = add(mat, [0, 0.02, 0]);
        const near = vantage(look, { yaw: 0.55, dist: 0.42, height: 0.24 }, boxes);
        const a = add(look, near.map((v, i) => (v - look[i]) * 1.75));
        s.shot({ pos: a, target: add(look, [0.05, 0.05, 0]), fov: fov(40, 54) }, { pos: near, target: look, fov: fov(34, 48) }, 2.7);
        yield 2.5;
        const phone = at(objects.phone);
        const top = vantage(phone, { yaw: 0.25, dist: 0.3, height: 0.27 }, boxes);
        s.shot({ pos: add(top, [0.05, 0.05, 0.07]), target: phone, fov: fov(34, 46) }, { pos: top, target: phone, fov: fov(32, 44) }, 2.2);
        yield 0.45;
        say();
        yield 1.7;
      },
      finish: say,
    };
  };

  // ---------- 2 «Die Spur» ----------
  const trail = () => ({
    id: 2,
    caption: 'Pfoten. Sie leuchten!',
    next: '🐾 Die Spur endet bei den Skizzenbüchern. Blätter mal rein.',
    * run(s) {
      const path = hope.paws.prints.filter((p) => p.trail === 0).map((p) => p.p);
      if (path.length < 4) return;
      hope.paws.lightTo(0);
      const on = (k) => { const x = clamp(k) * (path.length - 1); const i = Math.min(path.length - 2, Math.floor(x)); return mix3(path[i], path[i + 1], x - i); };
      const T = 3.7;
      const book = add(at(objects.sketchbook), [0, 0.05, 0]);
      const tall = portrait();
      // Kamera schwebt tief hinter der Spur her und hebt sich am Ziel über die Bücher
      const eyeAt = (k) => add(on(k), [mix(-0.3, -0.12, k) * (tall ? 0.6 : 1), mix(0.26, 0.36, k), mix(0.36, 0.44, k)]);
      const aimAt = (k) => mix3(on(Math.min(1, k + 0.14)), book, smooth((k - 0.75) / 0.25));
      const eye = lag(eyeAt(0), 5);
      const aim = lag(aimAt(0), 5);
      if (s.reduced) { hope.paws.lightTo(1); s.shot({ pos: eyeAt(1), target: book, fov: fov(40, 56) }); yield 2; return; }
      s.follow((t, dt) => {
        const k = smooth(t / T) * 0.5 + clamp(t / T) * 0.5;
        hope.paws.lightTo(Math.min(1, k * 1.12 + 0.04));
        return { pos: eye(eyeAt(k), dt), target: aim(aimAt(k), dt), fov: fov(42, 56) };
      });
      yield T;
      hope.paws.lightTo(1);
      yield 1.1;
    },
    finish: () => hope.paws.lightTo(1),
  });

  // ---------- 3 «Zwei Augen» ----------
  const eyes = () => ({
    id: 3,
    caption: 'Da ist doch jemand …',
    next: '👀 Da sitzt sie! Die rote Leckerli-Dose steht auf ihrer Matte.',
    * run(s) {
      const { den } = hope.places();
      if (!den || !hope.shy) return;
      const d = arr(den);
      hope.den.show(false, true);
      const [far, near] = portrait()
        ? [add(d, [-0.72, 0.148, 0.62]), add(d, [-0.44, 0.033, 0.36])] // tief: die Tischkante verdeckt, wo sie auftaucht
        : [add(d, [-0.95, 0.05, 1.5]), add(d, [-0.1, 0.02, 0.72])];
      s.shot({ pos: far, target: add(d, portrait() ? [-0.2, 0, -0.1] : [-0.5, -0.15, 0]), fov: fov(44, 58) }, { pos: near, target: add(d, [0, portrait() ? 0.025 : 0, 0]), fov: fov(30, 40) }, 4.2);
      yield s.reduced ? 0.6 : 2.3;
      hope.den.show(true);
      s.each(() => hope.look(near)); // am Handy ist sie selbst zu sehen und schaut her
      meow(true);
      yield 1.1;
      hope.den.perk(1.4);
      yield 1.3;
    },
    finish: () => { if (hope.shy) hope.den.show(true); },
  });

  // ---------- 4 «Hervor» ----------
  const out = () => {
    const greet = once(() => { hope.say('Miau!', 2.4); meow(); });
    return {
      id: 4,
      caption: 'Ein Leckerli wirkt immer',
      next: '📸 Da ist sie! Mach mit der Kamera im iPhone ein Foto für Mira.',
      * run(s) {
        const { spot, den, treat } = hope.places();
        if (!spot) return;
        const [p, d, t] = [arr(spot), arr(den), arr(treat)];
        const tall = portrait();
        const face = add(p, [-0.03, 0.12, 0]);
        // Schlussbild: von vorn auf Hope, etwas von der Seite, zu der sie schaut
        const last = tall ? { pos: add(face, [-0.42, 0.1, 0.36]), target: face, fov: 46 } : { pos: add(face, [-0.27, 0.03, 0.62]), target: face, fov: 30 };
        const catEye = () => { if (hope.state === 'hidden') hope.look(last.pos); };
        s.each(catEye);
        if (s.reduced) { hope.comeOut(); s.shot(last); greet(); yield 2.2; return; }
        // Das Leckerli fliegt herein, daneben gehen zwei Augen weit auf
        let there = false;
        hope.clues.throwTreat(treat, () => { there = true; });
        const wait = tall
          ? { pos: add(mix3(t, d, 0.5), [-0.5, 0.2, 0.46]), target: mix3(t, d, 0.5), fov: 48 }
          : { pos: add(d, [-0.06, 0.02, 0.66]), target: add(mix3(t, d, 0.62), [0, 0.01, 0]), fov: 38 };
        s.shot({ ...wait, pos: add(wait.pos, [0, 0.02, 0.08]) }, wait, 1.4);
        yield () => there;
        hope.den.perk(1);
        yield 0.55;
        // Kamera zieht an der Regalwand vorbei; dahinter läuft Hope schon
        let up = false;
        const T = hope.emerge(() => { hope.comeOut(true); up = true; });
        s.follow((x) => mixView(wait, last, smooth(x / (T * 0.8))));
        yield () => up;
        greet();
        yield 1.1;
      },
      finish: () => { hope.comeOut(); greet(); },
    };
  };

  // ---------- 5 «Heimkehr» ----------
  const home = () => {
    const arrive = once(() => hope.arrive()); // Schnurren und Herz: main.js
    return {
      id: 5,
      caption: 'Ab nach Hause',
      * run(s) {
        const { boxes } = hope.obstacles();
        light(true);
        const { spot, mat } = hope.places();
        const m = add(arr(mat), [0, 0.1, 0]);
        const tall = portrait();
        const pos = vantage(m, { yaw: 0.6, dist: tall ? 0.86 : 0.8, height: 0.27 }, boxes);
        const last = { pos, target: add(m, [0, 0.015, 0]), fov: fov(34, 46) };
        if (s.reduced || !spot) { hope.goHome(); hope.rest(); arrive(); s.shot(last); yield 2.4; return; }
        const p = arr(spot);
        const first = tall ? { pos: add(p, [-0.5, 0.3, 0.75]), target: add(p, [0, 0.1, 0]), fov: 56 } : { pos: [mix(p[0], m[0], 0.35), p[1] + 0.22, 0.85], target: add(p, [0, 0.1, 0]), fov: 38 };
        let landed = false;
        hope.leapHome({ onLand: () => pop('puff', { at: hope.pose.p.clone() }), done: () => { hope.goHome(); hope.rest(); arrive(); landed = true; } });
        const aim = lag(first.target, 11);
        const ride = lag([0], 3);
        const span = Math.hypot(p[0] - m[0], p[2] - m[2]);
        s.follow((t, dt) => {
          // je näher Hope der Matte kommt, desto näher rückt die Kamera
          const h = arr(hope.center());
          const [k] = ride([1 - clamp(Math.hypot(h[0] - m[0], h[2] - m[2]) / span)], dt);
          const v = mixView(first, last, smooth(k));
          return { ...v, pos: add(v.pos, [0, Math.sin(Math.PI * smooth(k)) * 0.14, Math.sin(Math.PI * smooth(k)) * 0.24]), target: aim(landed ? m : h, dt) };
        });
        yield () => landed;
        yield 1.25;
      },
      finish: () => { light(true); hope.goHome(); hope.rest(); arrive(); },
    };
  };
  const SCENES = { 1: gone, 2: trail, 3: eyes, 4: out, 5: home };

  // ---------- Wann kommt welche Szene? ----------
  // Vorgemerkt, bis der Besucher am Tisch ist. after: so viele Sekunden nach dem Ereignis verlässt die Szene die
  // offene Nahansicht selbst (nur, wenn es noch dieselbe ist). null = warten, bis er von allein zurückkommt.
  let trial = 0; // ?cut=…: wartet, bis der Tisch frei ist
  let next = null; // { n, from, after, wait, t }
  const queue = (n, { after = null, wait = 0 } = {}) => { next = { n, from: focus(), after, wait, t: 0 }; };
  function play(n) {
    next = null;
    film.play(SCENES[n]());
  }
  quest.on((m) => {
    if (m.type === 'lured') {
      next = null;
      if (focus()) hope.comeOut(); // niemand schaut hin
      else play(4);
      return;
    }
    if (m.type !== 'stage') return;
    if (film.active) film.skip();
    next = null;
    if (['restore', 'debug', 'reset'].includes(m.reason)) return; // Szenen laufen einmal, nicht beim Laden
    if (m.stage === 1) queue(1, { wait: 0.5 });
    if (m.stage === 2 && m.reason === 'lamp') queue(2, { after: 0.9, wait: 0.35 });
    if (m.stage === 4) queue(3, m.reason === 'locate' ? { after: 2.2 } : { wait: 0.5 });
    if (m.stage === DONE) queue(5, { after: 5 }); // erst Miras Antwort lesen
  });

  /** Entwicklung: ?cut=1…5 stellt den Moment davor her und löst die Szene über das echte Ereignis aus */
  function rehearse(n) {
    quest.jump({ 1: 1, 2: 1, 3: 3, 4: 4, 5: 4 }[n] ?? 0);
    if (n === 1) play(1);
    if (n === 2) { light(false); quest.emit('lamp', { on: false }); }
    if (n === 3) quest.emit('locate', { text: 'HOPE-2511' });
    if (n === 4) quest.emit('treat');
    if (n === 5) { quest.emit('treat'); film.skip(); quest.emit('photo', { hope: true }); }
  }

  return {
    get active() { return film.active; },
    get id() { return film.id; }, // laufende Szene oder null
    /** Szene 1 oder 5 ist vorgemerkt: der Tisch zeigt noch den alten Stand */
    get pending() { return next?.n ?? 0; },
    drop() { next = null; },
    skip: film.skip,
    play,
    /** jedes Bild, nach allen anderen Bewegungen */
    tick(dt) {
      if (film.active) return film.tick(dt);
      if (trial && !focus() && !busy()) { const n = trial; trial = 0; rehearse(n); }
      if (!next) return undefined;
      const open = focus();
      next.t += dt;
      if (open) {
        if (next.n === 1 && open === 'phone') { notice(); next = null; return undefined; } // liest Miras Nachricht schon
        if (next.after !== null && open === next.from && next.t > next.after && !busy()) leave();
        else if (open !== next.from) next.from = ''; // Besucher schaut etwas anderes an: nicht stören
        return undefined;
      }
      if (busy()) return undefined;
      if ((next.wait -= dt) <= 0) play(next.n);
      return undefined;
    },
    preview(n) { trial = n; },
  };
}
