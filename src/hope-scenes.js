// Die fünf Zwischenszenen der Quest «Wo ist Hope?» (Ablauf: docs/quest-roadmap.md, Regie: cutscene.js).
// Hier steht, wann eine Szene kommt, was die Kamera zeigt und welcher Zustand danach gilt.
// Alle Bilder werden aus den Orten der Dinge berechnet, damit sie auch am Handy und nach dem Umräumen stimmen.
import { createDirector, createLetterbox, mixView, once } from './cutscene.js';
import { createCalm } from './story-clock.js';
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

// Eine Szene ist fällig, aber der Besucher schaut gerade etwas an: ein leiser Hinweis dort, die Szene folgt am Tisch
const BACK = {
  1: '🐾 Moment, war Hope nicht eben noch da? Zurück zum Tisch',
  2: '🐾 Im Dunkeln leuchtet etwas auf dem Tisch. Zurück zum Tisch',
  3: '👀 Am Regal bewegt sich etwas. Zurück zum Tisch',
  4: '🐟 Da raschelt es am Regal. Zurück zum Tisch',
  5: '🧡 Hope will nach Hause. Zurück zum Tisch',
};
const BACK_AFTER = 5; // Sekunden: erst die Belohnung in Ruhe ansehen

/**
 * hope: hope-trail.js · portrait(): Hochformat · live(): Ansicht der Übersicht · camera(ansicht): Kamera setzen
 * begin() / end(): Bedienung ruht, das Bild gehört dem Film / Kamera liegt wieder auf der Übersicht · fade(): Überblendung
 * state(): was gerade läuft (Felder: BLOCKERS in story-clock.js), focus = offene Nahansicht
 * notice(): Miras Nachricht auf dem iPhone · light(an) · tell(text): kurzer Hinweis oben · pop(art, { at }): Comic-Zeichen (fx-pop.js, freiwillig)
 */
export function createHopeScenes({ hope, quest, objects, portrait, reduced, live, camera, begin, end, fade, state, notice, light, tell, pop = () => {} }) {
  const box = createLetterbox({ onSkip: () => film.skip() });
  const film = createDirector({
    live,
    view: camera,
    // Lichterkette, Wände und Ähnliches sind als Kasten viel grösser, als sie im Weg stehen
    boxes: () => hope.obstacles(true).boxes.filter((b) => b.max.reduce((n, v, i) => n * (v - b.min[i]), 1) < 1.2),
    reduced,
    fade,
    onStart: (s) => { begin(); box.open(s.caption); },
    onEnd: (s, why) => { box.close(why === 'skip'); if (s.next) tell(s.next); },
    onFree: end,
  });
  const fov = (wide, tall) => (portrait() ? tall : wide);
  const at = (o) => arr(o.getWorldPosition(hope.pose.p.clone()));
  // Ruhig nachführen, statt jede Bewegung mitzumachen: kritisch gedämpfte Feder, auch das Tempo springt nie
  const lag = (from, w) => {
    const p = [...from];
    const v = p.map(() => 0);
    return (to, dt) => {
      for (let left = dt; left > 1e-6; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        p.forEach((x, i) => { v[i] += ((to[i] - x) * w * w - 2 * w * v[i]) * h; p[i] += v[i] * h; });
      }
      return [...p];
    };
  };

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
        // Ist Hope noch da, springt sie jetzt vor den Augen des Besuchers davon
        if (s.reduced) hope.slipped();
        s.shot({ pos: a, target: add(look, [0.02, 0.05, 0]), fov: fov(42, 56) }, { pos: near, target: look, fov: fov(36, 50) }, 3);
        yield 2.9;
        const phone = at(objects.phone);
        const top = vantage(phone, { yaw: 0.25, dist: 0.3, height: 0.27 }, boxes);
        s.shot({ pos: add(top, [0.04, 0.04, 0.05]), target: phone, fov: fov(36, 48) }, { pos: top, target: phone, fov: fov(34, 46) }, 2.8);
        yield 1.45; // das Handy brummt, wenn die Kamera fast da ist
        say();
        yield 1.4;
      },
      finish: () => { hope.slipped(); say(); },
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
      const eye = lag(eyeAt(0), 8);
      const aim = lag(aimAt(0), 8);
      if (s.reduced) { hope.paws.lightTo(1); s.shot({ pos: eyeAt(1), target: book, fov: fov(40, 56) }); yield 2; return; }
      s.follow((time, dt) => {
        const t = Math.max(0, time - 0.9); // erst losfliegen, dann wandert das Leuchten los
        const k = smooth(t / T);
        hope.paws.lightTo(Math.min(1, k * 1.12 + 0.04));
        return { pos: eye(eyeAt(k), dt), target: aim(aimAt(k), dt), fov: fov(42, 56) };
      });
      yield T + 0.9;
      hope.paws.lightTo(1);
      yield 0.7;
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
      s.shot({ pos: far, target: add(d, portrait() ? [-0.2, 0, -0.1] : [-0.5, -0.15, 0]), fov: fov(44, 58) }, { pos: near, target: add(d, [0, portrait() ? 0.025 : 0, 0]), fov: fov(30, 40) }, 4.4);
      yield s.reduced ? 0.6 : 2.7;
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
  const out = (thrown = true) => {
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
        let there = !thrown; // von selbst: sie überlegt nur kurz
        const wait = tall
          ? { pos: add(mix3(t, d, 0.5), [-0.5, 0.2, 0.46]), target: mix3(t, d, 0.5), fov: 48 }
          : { pos: add(d, [-0.06, 0.02, 0.66]), target: add(mix3(t, d, 0.62), [0, 0.01, 0]), fov: 38 };
        s.shot({ ...wait, pos: add(wait.pos, [0, 0.02, 0.08]) }, wait, 1.8);
        yield 0.8;
        if (thrown) hope.clues.throwTreat(treat, () => { there = true; }); // im Flug kommt die Kamera an
        else hope.den.perk(1.6);
        yield () => there;
        if (!thrown) yield 1;
        hope.den.perk(1);
        yield 0.55;
        // Kamera zieht an der Regalwand vorbei; dahinter läuft Hope schon
        let up = false;
        const T = hope.emerge(() => { hope.comeOut(thrown); up = true; });
        s.follow((x) => mixView(wait, last, smooth(x / Math.max(1.5, T))));
        yield () => up;
        greet();
        yield 1.2;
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
        let off = false;
        const go = () => { off = true; hope.leapHome({ onLand: () => pop('puff', { at: hope.pose.p.clone() }), done: () => { hope.goHome(); hope.rest(); arrive(); landed = true; } }); };
        const aim = lag(first.target, 9);
        const ride = lag([0], 5);
        const span = Math.hypot(p[0] - m[0], p[2] - m[2]);
        s.follow((t, dt) => {
          // je näher Hope der Matte kommt, desto näher rückt die Kamera
          const h = off ? arr(hope.center()) : first.target;
          const [k] = ride([1 - clamp(Math.hypot(h[0] - m[0], h[2] - m[2]) / span)], dt);
          const v = mixView(first, last, smooth(k));
          return { ...v, pos: add(v.pos, [0, Math.sin(Math.PI * smooth(k)) * 0.14, Math.sin(Math.PI * smooth(k)) * 0.24]), target: aim(landed ? m : h, dt) };
        });
        yield 0.9; // die Kamera ist unterwegs zu ihr
        go();
        yield () => landed;
        yield 1;
      },
      finish: () => { light(true); hope.goHome(); hope.rest(); arrive(); },
    };
  };
  const SCENES = { 1: gone, 2: trail, 3: eyes, 4: out, 5: home };

  // ---------- Wann kommt welche Szene? ----------
  // Vorgemerkt ist immer höchstens eine, die neuste. Sie wartet, bis der Tisch frei und einen Moment ruhig ist
  // (deskFree und createCalm in story-clock.js). Niemand wird aus einer Nahansicht geholt.
  const calm = createCalm();
  let trial = 0; // ?cut=…: wartet, bis der Tisch frei ist
  let next = null; // { n, wait, back, make }
  const queue = (n, { wait = 0, make = SCENES[n] } = {}) => { next = { n, wait, make, back: 0 }; };
  function play(n, make = SCENES[n]) {
    next = null;
    film.play(make());
  }
  quest.on((m) => {
    if (m.type === 'lured') return queue(4, { make: () => out(m.reason === 'treat') });
    if (m.type !== 'stage') return undefined;
    if (film.active) film.skip();
    next = null;
    if (['restore', 'debug', 'reset'].includes(m.reason)) return undefined; // Szenen laufen einmal, nicht beim Laden
    if (m.stage === 1) queue(1);
    if (m.stage === 2) queue(2, { wait: 0.4 });
    if (m.stage === 4) queue(3);
    if (m.stage === DONE) queue(5);
    return undefined;
  });

  /** Entwicklung: ?cut=1…5 stellt den Moment davor her und löst die Szene über das echte Ereignis aus */
  function rehearse(n) {
    quest.jump({ 1: 1, 2: 1, 3: 3, 4: 4, 5: 4 }[n] ?? 0);
    if (n === 1) play(1);
    if (n === 2) { light(false); quest.emit('lamp', { on: false }); }
    if (n === 3) quest.emit('locate', { text: 'HOPE-2511' });
    if (n === 4) quest.emit('treat');
    if (n === 5) { quest.emit('treat'); hope.comeOut(); quest.emit('photo', { hope: true }); }
  }

  return {
    get active() { return film.active; },
    get id() { return film.id; }, // laufende Szene oder null
    /** Kamera gehört noch dem Film (auch auf der Rückfahrt) */
    get moving() { return film.moving; },
    /** Der Tisch ist frei und ruhig: hier darf etwas beginnen */
    get calm() { return calm.ok; },
    /** vorgemerkte Szene oder 0 */
    get pending() { return next?.n ?? 0; },
    drop() { next = null; },
    skip: film.skip,
    cut: film.cut,
    play,
    /** jedes Bild, gleich nachdem sich die Übersicht bewegt hat */
    tick(dt) {
      film.tick(dt);
      const now = state();
      const ok = calm.tick(dt, { ...now, film: film.moving });
      if (trial && ok) { const n = trial; trial = 0; rehearse(n); return; }
      if (!next) return;
      if (now.focus) {
        if (now.focus === 'phone' && next.n === 1) { notice(); next = null; return; } // liest Miras Nachricht schon
        if (now.focus === 'phone' && next.n === 4) { hope.comeOut(); next = null; return; } // fotografiert sie gleich
        if (next.back < BACK_AFTER && (next.back += dt) >= BACK_AFTER) tell(BACK[next.n]);
        return;
      }
      if (ok && next.n === 2 && !hope.dark) { next = null; return; } // Lampe wieder an: ohne Dunkelheit keine Spur
      if (ok && (next.wait -= dt) <= 0) play(next.n, next.make);
    },
    preview(n) { trial = n; },
  };
}
