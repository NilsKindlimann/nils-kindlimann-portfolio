// Bild und Ablauf der sechs Filme von «Nach neun», ohne DOM und darum testbar (test/story-films.test.js).
// Jeder Film ist eine Funktion (bühne, fassung) → { run, finish, drop } für cutscene.js. Die Bühne reicht story-scenes.js herein.
const ease = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
/** Ansichten je Bildformat: quer und hoch sind zwei verschiedene Bilder */
const lens = (portrait, wide, tall) => { const [pos, target, fov] = portrait ? tall : wide; return { pos, target, fov }; };

const add = (a, b) => a.map((v, i) => v + b[i]);
/** Geräusche nacheinander: [[Sekunde, fn], …], aufgerufen über s.each */
const cues = (s, list) => { const left = [...list]; s.each(() => { while (left.length && s.t >= left[0][0]) left.shift()[1](); }); };
// Die Balkontür schräg von der Fensterwand her: nur von hier aus sieht man, dass sie eine Handbreit offen steht
const GAP = [[[-3.1, 0.5, 0.1], [-4.83, -0.38, 1.35], 30], [[-3.1, 0.5, 0.1], [-4.83, -0.3, 1.3], 36]];

/**
 * S1 «Sie kennt den Weg». Danach weiss man: sie läuft nicht weg. Sie hat etwas vor. Wohin, bleibt offen.
 * Sie gähnt, streckt sich, geht. Die Kamera wartet eine halbe Sekunde zu lang vor der leeren Matte und findet dann die Tür.
 */
function s1({ hope, props, sound, portrait }) {
  const { p, k } = hope.homePose();
  const mat = [p.x, 0, p.z];
  const at = lens(portrait(),
    [add(mat, [0.47 * k, 0.12, 0.53 * k]), add(mat, [-0.02, 0.115 * k, 0]), 36],
    [add(mat, [0.065 * k, 0.2, 0.79 * k]), add(mat, [0.02, 0.165 * k, 0]), 46]);
  const near = { ...at, pos: at.pos.map((v, i) => v + (at.target[i] - v) * 0.05) };
  const gap = lens(portrait(), ...GAP);
  const paw = (x, z, level, on = 'wood') => () => sound.play('paw', { at: [x, -0.73, z], level, on });
  const walk = []; // unter dem Bild vorbei zur Tür, immer schneller, dann über Stein und Holz die Leiter hinunter
  for (let i = 0, t = 4.15; i < 9; i++, t += 0.17 - i * 0.007) walk.push([t, paw(-1.3 - i * 0.4, 0.3 + i * 0.09, 0.8 - i * 0.03)]);
  walk.push([5.75, paw(-4.9, 1.3, 0.6, 'stone')], [5.95, paw(-5.1, 1.3, 0.5, 'stone')]);
  for (let i = 0; i < 6; i++) walk.push([6.25 + i * 0.16, () => sound.play('claw', { at: [-5.3, -0.9 - i * 0.3, -0.2 - i * 0.3], level: 0.6 - i * 0.09 })]);
  const end = () => { sound.city(0); hope.look(); };
  return {
    out: 1.8,
    * run(s) {
      hope.place('mat');
      cues(s, walk);
      s.shot(at, near, 4);
      if (s.reduced) {
        yield s.until(2.6);
        hope.place('out');
        s.shot(at);
        yield s.until(4.4);
      } else {
        yield s.until(0.5);
        hope.clip('yawn', { from: 1.7, speed: 1.3, fade: 0.5 });
        yield s.until(2.75);
        hope.walk('leap', { onMark: (m) => { if (m.type === 'land') { sound.play('land', { at: [-1.3, -0.74, 0.2], level: 0.9 }); } } });
        yield s.until(4.4); // so lange war sie schon weg
      }
      sound.city(0.35);
      s.shot(gap, gap, 1, { travel: 1.85 });
      yield s.until(5.75);
      props.curtain.swing(1);
      yield () => false;
    },
    finish: end,
    drop() { end(); hope.place('mat'); },
  };
}

/**
 * S2 «Unter der Tür». Danach weiss man: L. ist kein Text. L. steht drei Meter weiter und zögert.
 * Eine Einstellung, die kaum merklich näher kommt. Alles geschieht in einem zwölf Millimeter hohen Spalt.
 */
function knock({ paper, stair, sound, shade, portrait, line }, v) {
  const at = portrait();
  const A = lens(at, [[2.0, -0.5, 3.06], [2.5, -0.75, 4.12], 34], [[2.46, -0.16, 2.9], [2.54, -0.74, 4.02], 46]);
  const B = lens(at, [[2.06, -0.52, 3.17], [2.5, -0.755, 4.1], 27.5], [[2.47, -0.2, 3.0], [2.54, -0.745, 4.03], 46]);
  const door = [2.55, -0.72, 4.2];
  const feet = { a: { x: 0.1, w: 0.042 }, b: { x: -0.085, w: 0.04 } }; // im Bild links und rechts
  const step = (k, level, up) => sound.play('stair', { at: [door[0], door[1] - (1 - k) * 2.4, door[2] + 0.6 + (1 - k) * 2.5], level, up });
  const end = () => { stair.light(false); stair.shadows(null, null, true); stair.glow(); };
  return {
    out: 2, // ein weiter Weg zurück: um das halbe Zimmer herum
    * run(s) {
      paper.envelope.slide(0);
      stair.shadows(null, null, true);
      stair.glow(3, 1.35);
      shade(0.1, 0.3, 1.9);
      const steps = [0.6, 1.15, 1.7, 2.2, 2.7]; // kommen näher
      s.each(() => { while (steps.length && s.t >= steps[0]) { steps.shift(); const k = 1 - steps.length / 5; step(k, 0.25 + 0.6 * k, true); } });
      let k = 0;
      const show = (q) => { k = q; paper.envelope.slide(k, stair.on ? 1 : 0); }; // zweiter Wert: das Licht aus dem Spalt liegt darauf
      const slide = (from, to, sec) => { const t0 = s.t; return () => { show(from + (to - from) * ease((s.t - t0) / sec)); return s.t - t0 >= sec; }; };
      if (s.reduced) s.shot(B); else s.shot(A, B, 11.5, { travel: 2.2 });
      yield s.until(0.5);
      s.say(line('cap.steps'));
      yield s.until(1.95);
      stair.light(true); // ein leerer heller Spalt, eine Sekunde lang
      yield s.until(2.85);
      stair.shadows({ ...feet.a, from: 0.2 }, null, s.reduced);
      yield s.until(3.2);
      stair.shadows(feet.a, { ...feet.b, from: 0.14 }, s.reduced);
      yield s.until(3.6);
      s.say('');
      if (v === 'self') { // kein Klopfen: jemand geht in die Hocke
        yield s.until(5.3);
        sound.play('cloth', { at: door, level: 0.8 });
        stair.shadows(feet.a, { x: -0.07, w: 0.1 });
        yield s.until(7.2);
      } else {
        yield s.until(4.15);
        s.say(line(v === 'nils' ? 'cap.knock2' : 'cap.knock'));
        sound.play('knock', { at: [door[0], 0.4, door[2]], level: v === 'nils' ? 1 : 0.65 });
        if (v === 'nils') { yield s.until(4.55); sound.play('knock', { at: [door[0], 0.4, door[2]], level: 0.9 }); }
        yield s.until(5.9);
        stair.shadows({ x: 0.112, w: 0.036 }, { x: -0.075, w: 0.047 }); // Gewicht auf das andere Bein
        yield s.until(6.5);
        s.say('');
        yield s.until(6.7);
        sound.play('cloth', { at: door, level: 0.5 });
        stair.shadows({ x: 0.105, w: 0.04 }, { x: -0.06, w: 0.095 });
        yield s.until(7.2);
      }
      sound.play('paper', { at: door, level: 0.8 });
      if (s.reduced) show(0.5); else yield slide(0, 0.5, 0.55);
      yield s.until(8.45); // als hielte ihn noch jemand
      sound.play('paper', { at: door, level: 1 });
      if (s.reduced) show(1); else yield slide(0.5, 1, 0.6);
      yield s.until(9.4);
      stair.shadows(feet.a, feet.b); // steht wieder auf. Und bleibt
      yield s.until(10.95);
      stair.shadows(feet.a, null);
      step(0.95, 0.75);
      yield s.until(11.3);
      stair.shadows(null, null);
      step(0.8, 0.6);
      yield s.until(11.65);
      step(0.5, 0.4);
      stair.shadows(null, null, true);
      stair.light(false);
      show(1);
      yield s.until(11.9);
      step(0.2, 0.25);
      yield () => false;
    },
    finish() { end(); paper.envelope.slide(1); },
    drop() { end(); paper.envelope.slide(0); },
  };
}

/** Noch nicht gedreht: die Kamera bleibt beim Besucher, Untertitel und Dauer stimmen */
const still = (caps = () => []) => (stage, v) => ({
  * run(s) {
    for (const [from, id, to] of caps(v)) {
      yield s.until(from);
      s.say(stage.line(id));
      yield s.until(to);
      s.say('');
    }
    yield () => false; // bis zur Grenze des Films
  },
});

export const FILMS = {
  s1,
  knock,
  ret: still(),
  s4: still((v) => [[1.7, 'cap.plate', 4.6], ...(v === 'sold' ? [[10, 'cap.fall', 12.4]] : [])]),
  s_closed: still(),
  s_across: still(),
};
