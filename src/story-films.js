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
        yield s.until(2.45); // sie holt länger aus; am Boden ist sie wie bisher kurz nach 4.2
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
      show(1); // liegt im Dunkeln
      yield s.until(11.9);
      step(0.2, 0.25);
      yield () => false;
    },
    finish() { end(); paper.envelope.slide(1); },
    drop() { end(); paper.envelope.slide(0); },
  };
}

// Pfoten unterwegs: jede hörbar aufgesetzte Pfote kommt aus dem Gang selbst, darum passen Bild und Ton immer
// [von, bis]: nur in dieser Zeit des Films hörbar
const pads = (s, { hope, sound }, more = {}, [from, to] = [0, Infinity]) => (m) => {
  if (s.reduced || s.t < from || s.t > to) return; // reduziert kommen alle Marken auf einmal
  if (m.type === 'step') sound.play('paw', { at: hope.center(), level: m.on === 'stone' ? 0.45 : 0.7, on: m.on });
  if (m.type === 'land') sound.play('land', { at: hope.center(), level: 0.8 });
  more[m.type]?.(m);
};
/** Krallen auf den Sprossen der Holzleiter: herauf werden sie lauter, hinunter leiser */
const ladder = (sound, from, up, n = 7, gap = 0.17) => Array.from({ length: n }, (_, i) => {
  const k = up ? (i + 1) / n : 1 - i / n;
  return [from + i * gap, () => sound.play('claw', { at: [-5.35, -0.8 - (1 - k) * 1.8, -0.1 - (1 - k) * 1.6], level: 0.15 + 0.6 * k })];
});

/**
 * S3 «Gelber Punkt». Danach weiss man: für L. gehört sie schon zu den Dingen, die mitkommen.
 * Erst der leere Spalt, dann eine Pfote auf dem Stein. Zuletzt nur noch die Marke mit dem Punkt.
 */
function ret(stage) {
  const { hope, door, sound, portrait } = stage;
  const A = lens(portrait(), [[-3.52, -0.6, 0.72], [-4.7, -0.52, 1.13], 36], [[-3.5, -0.56, 0.7], [-4.7, -0.5, 1.06], 52]);
  const A2 = { ...A, pos: A.pos.map((v, i) => v + (A.target[i] - v) * 0.06) };
  const B = lens(portrait(), [[-3.96, -0.53, 0.84], [-4.4, -0.534, 0.965], 27], [[-3.98, -0.53, 0.85], [-4.4, -0.55, 0.965], 40]);
  const B2 = { ...B, pos: B.pos.map((v, i) => v + (B.target[i] - v) * 0.1) };
  const past = [-2.6, -0.2, 0.9]; // an der Kamera vorbei ins Zimmer
  const loose = () => door.set({ leaf: 'gap', wedge: 'loose' });
  return {
    out: 2.3, // der weiteste Weg zurück
    * run(s) {
      hope.place('out');
      hope.dot(true);
      door.set({ leaf: 'gap', wedge: 'jammed' });
      if (s.reduced) { // drei stille Bilder: der Spalt, sie sitzt da, der Punkt
        s.shot(A);
        yield s.until(2.4);
        loose();
        hope.place('gap');
        s.shot(A);
        yield s.until(4.6);
        s.shot(B);
        yield () => false;
      }
      cues(s, ladder(sound, 0.35, true));
      s.shot(A, A2, 4.2, { travel: 2.15 });
      let sat = false;
      hope.walk('in', {
        speed: 0.8,
        onMark: pads(s, stage, {
          leaf() { loose(); door.rattle(0.8); sound.play('wedge', { at: [-4.75, -0.73, 1.25], level: 0.9 }); sound.play('cloth', { at: [-4.7, -0.5, 1.4], level: 0.3 }); },
        }),
        done() { sat = true; hope.look(past); sound.play('tag', { at: hope.tagAt(), level: 0.8 }); },
      });
      yield s.until(3.8);
      s.shot(B, B2, 3, { travel: 1.45 });
      yield () => sat && s.t > 6;
      door.rattle(0.35);
      yield () => false;
    },
    finish() { hope.look(null); },
    drop() { hope.look(null); },
  };
}

/**
 * S4 «Der Spalt». Danach weiss man: beide Enden sind lange dasselbe Bild. Der Unterschied ist, ob drüben jemand eine Tür aufmacht.
 * Eine einzige Einstellung. Von 4.6 bis 8.5 ist niemand im Bild, und nichts ist zu hören ausser der Stadt.
 */
function s4(stage, v) {
  const { hope, door, sound, shade, portrait, line } = stage;
  const open = v !== 'sold';
  const at = lens(portrait(), [[-3.34, -0.5, 0.71], [-4.9, -0.42, 1.4], 40], [[-3.34, -0.48, 0.7], [-4.9, -0.34, 1.37], 54]);
  const plate = [-34, 0.5, 9]; // im Haus gegenüber
  return {
    out: 1.95,
    * run(s) {
      door.set(open ? { leaf: 'wide', wedge: 'floor' } : { leaf: 'gap', wedge: 'loose' });
      door.hush(15); // in der leeren Tür klappert nichts
      hope.place('gap');
      hope.dot(true);
      s.shot(at, at, 1, { travel: 2 });
      yield s.until(1.7);
      s.say(line('cap.plate'));
      sound.play('spoon', { at: plate, level: 0.8 });
      hope.hear(plate, 1.4);
      yield s.until(2.05);
      sound.play('spoon', { at: plate, level: 0.65 });
      yield s.until(s.reduced ? 3.6 : 2.3);
      hope.walk('out', { wide: open, speed: open ? 0.78 : 0.9, onMark: pads(s, stage, {}, [0, 4.1]) });
      if (!s.reduced) cues(s, ladder(sound, 3.95, false, 5, 0.14));
      if (s.reduced) s.shot(at); // das leere Bild blendet weich herein
      yield s.until(4.6);
      s.say('');
      yield s.until(6);
      shade(0.42, 0.62, 3.6); // einmal, langsam: Zeit ist vergangen, und nichts wurde geschnitten
      if (!open) {
        yield s.until(11.5);
        s.say(line('cap.fall'));
        sound.play('fardoor', { at: plate, level: 0.8 });
        yield s.until(13.8);
        s.say('');
        yield () => false;
      }
      yield s.until(9.6);
      hope.dot(false);
      if (!s.reduced) { // zu sehen und zu hören ist sie erst nach neun
        cues(s, ladder(sound, 10.75, true, 4, 0.13));
        hope.walk('desk', { wide: true, speed: 0.82, onMark: pads(s, stage, {}, [11.1, Infinity]) });
      }
      yield s.until(10.5);
      s.say(line('l.letout'), { head: line('ui.l') });
      if (s.reduced) {
        yield s.until(12.2);
        hope.place('gap');
        s.shot(at);
      }
      yield () => false;
    },
    finish(why) { if (why !== 'end' || !hope.moving) hope.place(open ? 'mat' : 'out'); },
    drop() { hope.place('gap'); },
  };
}

/**
 * S5 «Lack». Danach weiss man: die Tür bedeutet auf jeder Seite etwas anderes.
 * Ein einziges Bild: oben die ganze Stadt, unten lackiertes Holz, und Hope davor, genau dort, wo der Spalt war.
 */
function closed({ hope, door, sound, portrait }) {
  const at = lens(portrait(), [[-2.72, -0.26, 1.3], [-4.8, -0.27, 1.15], 40], [[-2.35, -0.2, 1.22], [-4.8, -0.16, 1.2], 45]);
  const joint = [-4.93, -0.62, 1.25];
  const out = [-20, 0, 4];
  return {
    * run(s) {
      door.set({ leaf: 'shut', wedge: 'floor' });
      hope.place('gap');
      hope.dot(true);
      sound.city(0);
      s.shot(at);
      hope.walk('door', { done() { hope.look(joint); } });
      yield s.until(3.1);
      hope.look([-4.93, -0.3, 1.25]); // an der Fuge hinauf
      yield s.until(4);
      hope.hear(out, 1.4); // ein Ohr sucht ein Geräusch, das nicht mehr kommt
      hope.look(null);
      yield s.until(5.3);
      if (!s.reduced) hope.clip('wash', { from: 0.6, speed: 0.9, fade: 0.6 });
      yield () => false;
    },
    finish() { hope.look(null); },
    drop() { hope.look(null); },
  };
}

/**
 * S6 «Schwelle». Danach weiss man: sie hatte ihre eigene Antwort.
 * Bodenhöhe, von der Seite, die Kamera rührt sich nicht. Der Wind drückt den Flügel auf, er kommt zurück und bleibt an ihrer Hüfte liegen.
 */
function across(stage) {
  const { hope, door, sound, portrait } = stage;
  const at = lens(portrait(), [[-4.25, -0.55, 0.72], [-4.8, -0.6, 1.48], 34], [[-3.98, -0.54, 0.4], [-4.8, -0.5, 1.43], 50]);
  const leaf = [-4.7, -0.3, 1.5];
  return {
    out: 2.4,
    * run(s) {
      door.set({ leaf: 'gap', wedge: 'loose' });
      hope.place('gap');
      hope.dot(true);
      if (s.reduced) hope.place('sill');
      s.shot(at, at, 1, { travel: 2.35 });
      if (s.reduced) yield () => false;
      let down = false;
      sound.play('rattle', { at: leaf, level: 0.8 });
      hope.walk('sill', { speed: 0.56, onMark: pads(s, stage), done() { down = true; door.set({ leaf: 'side', wedge: 'loose' }); } }); // er lehnt an ihr und klappert nicht mehr
      yield () => down;
      sound.play('breath', { at: hope.center(), level: 0.7 });
      yield () => false;
    },
    finish() { if (hope.at !== 'sill' || hope.moving) hope.place('sill'); },
    drop() { hope.place('gap'); },
  };
}

export const FILMS = { s1, knock, ret, s4, s_closed: closed, s_across: across };
