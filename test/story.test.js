// Die laufende Geschichte ohne Browser: Uhr, Haltezeiten, Filme, Zeilen, Neuladen. Den Graphen prüft story-graph.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStory, room, parse, fresh, KEY } from '../src/story.js';
import { NODES, nodeOf, exitFor } from '../src/story-graph.js';
import { STORY } from '../src/story-clock.js';
import { greeting, usual, vanDay } from '../src/story-lines.js';

export const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };
export const DESK = { open: null, story: null, free: true, calm: 99, doorInView: false, leafHeld: false, visible: true };
const inside = (open, story = null) => ({ ...DESK, open, story, free: false, calm: 0 });
const L = inside('phone', 'l');

/** Besucher und Vorführer in einem: lässt die Uhr laufen und spielt fällige Filme in ihrer Länge ab */
function drive(opts = {}) {
  const s = createStory(opts.store ?? null, { now: () => 1000, ...opts, hour: () => opts.hour ?? 14 });
  const o = { s, time: 0, at: DESK, ev: [], left: 0, film: null, end: () => 'end' };
  s.on((m) => {
    o.ev.push({ ...m, time: +o.time.toFixed(2) });
    if (m.type === 'scene' && !m.quiet) { o.film = m.id; o.left = nodeOf(m.id).sec; }
    if (m.type === 'putDown') o.at = DESK;
  });
  const dt = opts.dt ?? 0.05;
  o.run = (sec) => {
    const until = o.time + (typeof sec === 'number' ? sec : 2000);
    while (o.time < until - 1e-6 && !s.done && !(typeof sec === 'function' && sec())) {
      o.time += dt;
      if (o.film) { o.left -= dt; if (o.left <= 1e-6) { const f = o.film; o.film = null; s.sceneDone(f, o.end(f)); } } else s.tick(dt, o.at);
    }
    return o;
  };
  o.to = (node) => o.run(() => s.node === node && !o.film);
  o.of = (type) => o.ev.filter((m) => m.type === type);
  o.when = (id) => o.ev.find((m) => m.type === 'message' && m.id === id)?.time;
  o.has = (id) => s.log.includes(id);
  o.films = () => o.of('scene').map((m) => (m.quiet ? `(${m.id})` : m.id));
  return o;
}
const near = (a, b, tol = 0.35) => assert.ok(Math.abs(a - b) <= tol, `${a} statt ${b}`);

test('wer nichts tut, ist nach fünf Minuten auf der Schwelle', () => {
  const o = drive().run();
  assert.equal(o.s.flags.end, 'across');
  assert.equal(o.s.node, 'threshold');
  near(o.time, 299.5, 1);
  assert.deepEqual(o.films(), ['s1', 'knock', 'ret', 's_across']);
  near(o.ev.find((m) => m.id === 'knock' && m.type === 'scene').time, 139, 1);
});

test('zwölf Mitteilungen in dieser Reihenfolge erzählen die Handlung, mindestens sechs Sekunden auseinander', () => {
  const o = drive().run();
  const plot = o.of('message').filter((m) => m.plot);
  assert.deepEqual(plot.map((m) => m.id), ['l.offer2', 'l.shutdoor', 'l.notmeant', 'mira.gone', 'mira.dots', 'l.year', 'l.off', 'l.wide.yours', 'mira.rattle', 'l.still.er', 'l.open', 'mira.bike']);
  plot.forEach((m, i) => i && assert.ok(m.time - plot[i - 1].time >= STORY.notice - 0.1, `${m.id} nach ${m.time - plot[i - 1].time}`));
});

test('jede Entscheidung führt zu ihrem Schluss', () => {
  for (const [act, end, node, film] of [['doorClosed', 'closed', 'closed', 's_closed'], ['doorOpened', 'opened', 'open', 's4']]) {
    const o = drive().to('door').run(5);
    assert.equal(o.s.act(act), true);
    assert.equal(o.s.act(act), false, 'nur die erste Tat entscheidet');
    o.run();
    assert.deepEqual([o.s.flags.end, o.s.node, o.films().at(-1)], [end, node, film]);
  }
});

test('verkauft wird nur mit Geld draussen und dem Satz an L., das Handy legt sich danach weg', () => {
  const o = drive().to('letter').run(3);
  assert.equal(o.s.act('takeMoney'), false, 'der Umschlag ist noch zu');
  assert.ok(o.s.act('fetchEnvelope') && o.s.act('openEnvelope') && o.s.act('letterDown') && o.s.act('takeMoney'));
  assert.equal(o.s.act('sold'), false, 'Hope ist noch nicht zurück');
  o.to('door').run(1);
  assert.equal(o.s.act('sold'), false, 'L. hat noch nicht geschrieben');
  o.run(6);
  assert.ok(o.s.chips().includes('sold'));
  o.at = L;
  o.run(2);
  assert.equal(o.s.act('sold'), true);
  const sent = o.time;
  o.run();
  near(o.of('putDown')[0].time - sent, STORY.soldDown, 0.1);
  assert.equal(o.s.node, 'sold');
  assert.deepEqual(o.s.log.slice(-3), ['l.thanksOnly', 'l.box', 'mira.bike']);
});

test('Geld auf dem Tisch allein verkauft nie, auch nicht an der Tür', () => {
  const o = drive().to('letter').run(1);
  o.s.act('openEnvelope'); o.s.act('letterDown'); o.s.act('takeMoney');
  o.run();
  assert.equal(o.s.flags.end, 'across');
});

test('als man selbst: der Name bleibt, die Nachricht verschwindet, der Umschlag ist nicht zugeklebt', () => {
  const o = drive().to('offer').run(3);
  o.s.act('reply', { id: 'self' });
  o.to('letter').run(13);
  assert.equal(o.of('unsend')[0].id, 'l.offer2');
  assert.ok(!o.s.thread('l').some((b) => b.id === 'l.offer2'));
  assert.ok(o.has('l.unsealed'));
  o.to('door').run(8);
  o.s.act('doorClosed');
  o.run();
  assert.ok(o.has('l.ear.hope') && o.has('l.van.nils-tomorrow') && !o.has('l.write'));
});
test('… und wer ihn schon geöffnet hat, hört das nicht mehr', () => {
  const o = drive().to('offer');
  o.s.act('reply', { id: 'self' });
  o.to('letter').run(2);
  o.s.act('openEnvelope');
  o.run();
  assert.ok(!o.has('l.unsealed'));
});

test('als Nils: 14 s ab der Frage, die gute Lüge, L. nennt sie «sie»', () => {
  const o = drive().to('offer').run(1);
  o.s.act('reply', { id: 'nils' });
  o.run(() => o.has('l.where'));
  assert.deepEqual(o.s.chips(), ['mat', 'here']);
  const asked = o.time;
  o.run(() => o.has('l.nevermind'));
  near(o.time - asked, 14, 0.1);
  const p = drive().to('offer');
  p.s.act('reply', { id: 'nils' });
  p.run(() => p.has('l.where')).run(3);
  p.s.act('reply', { id: 'mat' });
  p.to('door').run(8);
  assert.ok(p.s.flags.knowsMat && p.has('l.thanks') && !p.has('l.nevermind'));
  p.run();
  assert.ok(p.has('l.still.sie'));
});

test('Uhrzeiten', () => {
  assert.deepEqual([5.9, 6, 17.9, 18, 21.9, 22, 0].map(greeting), ['late', 'day', 'day', 'eve', 'eve', 'late', 'late']);
  assert.deepEqual([12, 18.2, 18.25, 19.4, 19.5, 23, 3].map(usual), ['early', 'early', 'sharp', 'sharp', 'other', 'other', 'other']);
  assert.deepEqual([0, 5.9, 6, 23].map(vanDay), ['today', 'today', 'tomorrow', 'tomorrow']);
});
test('schlägt die Stunde mitten im Gespräch, kommt keine Zeile doppelt', () => {
  let h = 18.2;
  const s = createStory(null, { hour: () => h });
  s.jump('evenings');
  for (let i = 0; i < 120; i++) s.tick(0.05, DESK);
  assert.ok(s.log.includes('mira.usual.early'));
  h = 18.3;
  for (let i = 0; i < 200; i++) s.tick(0.05, DESK);
  assert.equal(s.log.filter((x) => x.startsWith('mira.usual')).length, 1);
});

// ---------- Uhr und Portfolio ----------
test('alles vom Portfolio hält die Uhr an, ohne Grenze und ohne dass etwas passiert', () => {
  for (const at of [inside('monitor'), inside('macbook'), inside('phone'), inside('sketchbook'), inside('phone', 'home'), { ...DESK, visible: false }]) {
    for (const node of ['start', 'offer', 'evenings', 'knock', 'letter', 'halves', 'last', 'ret', 'door', 's_across', 'threshold']) {
      const o = drive();
      o.s.jump(node);
      o.at = at;
      const [t, n, seen] = [o.s.t, o.s.log.length, o.ev.length];
      o.run(300);
      assert.deepEqual([o.s.node, o.s.t, o.s.log.length], [node, t, n], `${node} in ${at.open}/${at.story}`);
      assert.deepEqual(o.ev.slice(seen).filter((m) => ['scene', 'hint', 'message', 'cue'].includes(m.type)), []);
    }
  }
});
test('nach dem Portfolio braucht der Film vier Sekunden Ruhe', () => {
  const p = drive();
  p.run(44.9);
  p.at = inside('monitor'); p.run(20);
  p.at = { ...DESK, calm: 0 };
  let calm = 0;
  while (!p.film && calm < 20) { calm += 0.05; p.at = { ...DESK, calm }; p.run(0.05); }
  near(calm, STORY.calmAfter, 0.2);
});
test('unruhiger Tisch: nach acht Sekunden beginnt der Film trotzdem', () => {
  const o = drive();
  o.s.jump('knock');
  o.at = { ...DESK, calm: 0 };
  o.run(() => !!o.film);
  near(o.time, STORY.restless, 0.2);
});
test('drei geöffnete Dinge führen weiter, der Zettel zählt nicht', () => {
  const o = drive();
  for (const id of ['note', 'monitor', 'monitor', 'lamp']) o.s.act('opened', { id });
  assert.equal(o.s.node, 'start');
  o.s.act('opened', { id: 'phone' });
  assert.equal(o.s.node, 's1');
});
test('Handy ohne Wake Lock: der Anfang dauert 25 s', () => near(drive({ shortStart: () => true }).to('s1').time, 25, 0.1));

test('L.s Chat hält das Angebot offen, höchstens 25 s, dann ist die Schweigezeit um', () => {
  const o = drive().to('offer');
  o.at = L;
  const from = o.time;
  o.run(() => o.s.node !== 'offer');
  near(o.time - from, 40 + STORY.hold - STORY.holdKept, 0.2);
  assert.equal(o.s.flags.who, 'silent');
});
test('jeder denkbare Aufenthalt führt zu einem Schluss, in unter sieben Minuten Geschichte', () => {
  for (const story of ['l', 'mira', 'list', 'find', 'page', 'letter']) {
    const o = drive();
    o.at = inside('x', story);
    o.run(900);
    assert.ok(o.s.done, story);
    assert.ok(o.time < 420, `${story}: ${o.time}`);
  }
});

// ---------- Korrekturen nach Runde drei ----------
test('1 «nicht jetzt»: höchstens zweimal zurück in die Schlange, zählt nicht als Überspringen', () => {
  const o = drive();
  let n = 0;
  o.end = (id) => (id === 's1' && n++ < 5 ? 'later' : 'end');
  o.to('offer');
  assert.deepEqual(o.of('scene').map((m) => m.later), [true, true, false]);
  assert.equal(o.s.state.skips, 0);
});
test('1 nach zwei übersprungenen Filmen kommt nur `ret` ohne Film', () => {
  const o = drive();
  o.end = () => 'skip';
  o.run();
  assert.deepEqual(o.films(), ['s1', 'knock', '(ret)', 's_across']);
  assert.ok(o.has('mira.back'));
});
test('2 die Marke auf «Wo ist?» kommt erst mit Mira; ein Piepsen im Angebot meldet L. erst dann', () => {
  const o = drive().to('offer').run(2);
  assert.equal(o.s.badge, false);
  assert.equal(o.s.act('beep'), true);
  assert.equal(o.s.act('beep'), false);
  o.run(20);
  assert.equal(o.s.node, 'offer', 'nur Antwort oder Zeit beenden die Entscheidung');
  o.to('evenings');
  assert.ok(!o.has('l.beep'));
  assert.equal(o.s.badge, true);
  o.run(5);
  assert.ok(o.has('l.beep'));
  assert.equal(o.s.log.filter((x) => x === 'l.beep').length, 1);
});
test('2 «Wo ist?» offen hält das Angebot auf', () => {
  const o = drive().to('offer');
  o.at = inside('macbook', 'find');
  o.run(20);
  assert.ok(o.s.t < 0.1);
});
test('«Wo ist?»: Miras Punkt kommt vorher an; das Halsband piepst, `knock` 12 s danach', () => {
  const o = drive().to('evenings').run(1);
  o.at = inside('macbook', 'find');
  o.run(1);
  assert.equal(o.s.node, 'tracker');
  assert.deepEqual(o.s.log.slice(-4), ['mira.hi', 'mira.gone', 'mira.usual.early', 'mira.dots']);
  assert.equal(o.s.flags.sawTracker, false, 'erst die Karte');
  o.run(14);
  o.s.act('beep');
  const pressed = o.time;
  o.at = DESK;
  o.run(() => o.has('l.beep'));
  near(o.time - pressed, 4, 0.2);
  o.run(() => o.s.node === 'knock');
  assert.ok(o.time - pressed >= 15.9, `${o.time - pressed}`);
});
test('4 am Homescreen kommt nur ein laufendes Gespräch zu Ende, die Uhr steht', () => {
  const o = drive().to('evenings');
  o.at = inside('phone', 'home');
  o.run(20);
  assert.ok(!o.has('mira.hi'), 'es hatte noch nicht angefangen');
  o.at = DESK; o.run(1);
  o.at = inside('phone', 'home');
  o.run(30);
  assert.ok(o.has('mira.lamp'));
  assert.equal(o.s.node, 'evenings');
  const p = drive().to('evenings').run(1);
  p.at = inside('phone', 'list');
  p.run(20);
  assert.ok(p.has('mira.lamp'), 'in der Liste läuft die Geschichte');
});
test('5 `knock` hinter einem offenen Chat: Hinweis nach 6 s, Handy weg nach 12, der Film läuft', () => {
  const o = drive();
  o.s.jump('knock', { who: 'nils' });
  o.at = L;
  o.to('letter');
  assert.deepEqual(o.films(), ['knock']);
  near(o.of('hint')[0].time, 6, 0.1);
  near(o.of('putDown')[0].time, 12, 0.1);
});
test('andere Filme gelten hinter einem Ding der Geschichte nach 25 s ohne Bild', () => {
  const o = drive();
  o.s.jump('ret');
  o.at = inside('macbook', 'find');
  o.run(() => o.s.node === 'door');
  near(o.time, STORY.sceneWait, 0.2);
  assert.deepEqual(o.films(), ['(ret)']);
});
test('6 der Brief: Rückseite ungesehen dreht er sich, zehn Sekunden erst danach, Luftzug nach sechs', () => {
  const o = drive().to('letter').run(2);
  o.s.act('fetchEnvelope');
  o.at = inside('letter', 'letter');
  o.s.act('openEnvelope');
  assert.equal(o.s.node, 'halves');
  o.run(28);
  assert.ok(o.s.t < 0.1, 'das erste Lesen hält die Uhr an');
  o.s.act('letterDown');
  o.at = DESK;
  assert.equal(o.of('paper').at(-1).turn, true);
  const down = o.time;
  o.run(() => o.s.node === 'last');
  near(o.time - down, 10, 0.1);
  near(o.of('cue').find((m) => m.id === 'pages').time - down, 6, 0.1);
  const p = drive().to('letter');
  p.s.act('openEnvelope'); p.s.act('letterBack'); p.s.act('letterDown');
  assert.equal(p.of('paper').at(-1).turn, false);
});
test('8 Feilschen: die Uhr steht bis zur Antwort plus 4 s, andere Zeilen und Hope warten', () => {
  const o = drive().to('letter');
  for (const a of ['openEnvelope', 'letterDown', 'takeMoney']) assert.ok(o.s.act(a), a);
  assert.ok(o.of('cue').some((m) => m.id === 'phone'));
  o.run(() => o.s.node === 'last').run(2);
  const t = o.s.t;
  assert.ok(o.s.act('haggle'));
  assert.ok(!o.s.act('haggle'), 'nur einmal');
  const sent = o.time;
  o.run(15.5);
  near(o.s.t, t, 0.1);
  near(o.when('l.haggle') - sent, 12, 0.1);
  assert.ok(!o.has('l.off'));
  o.run(4);
  assert.ok(o.has('l.off'));
  const p = drive().to('letter');
  for (const a of ['openEnvelope', 'letterDown', 'takeMoney']) p.s.act(a);
  p.run(() => p.s.node === 'ret' && !p.film);
  p.s.act('haggle');
  const at = p.time;
  p.run(() => !!p.film);
  assert.ok(p.time - at >= 15.9, `${p.time - at}`);
  const q = drive().to('offer');
  q.s.act('reply', { id: 'self' });
  q.to('letter');
  for (const a of ['openEnvelope', 'letterDown', 'takeMoney']) q.s.act(a);
  assert.ok(!q.s.can('haggle'), 'nicht als man selbst');
});
test('9 entschieden ist fertig: nach dem Neuladen gilt der Schluss, L.s Zeilen stehen im Chat', () => {
  const store = memory();
  const o = drive({ store }).to('door').run(8);
  o.s.act('doorOpened');
  const t = createStory(store, { hour: () => 14 });
  assert.ok(t.done && t.next);
  assert.equal(t.node, 'open');
  assert.deepEqual(t.log.slice(-3), ['l.letout', 'l.loose.er', 'mira.bike']);
  assert.deepEqual(t.room(), room(fresh()));
});

// ---------- Entscheidung 2 ----------
test('Seite und Lampe schliessen sich nicht aus und gelten bis Hopes Rückkehr', () => {
  const o = drive().to('letter');
  o.s.act('openEnvelope'); o.s.act('letterDown');
  assert.ok(!o.s.can('sendPage'));
  o.s.act('sawPage');
  assert.equal(o.s.node, 'page');
  assert.ok(o.s.act('sendPage') && o.s.node === 'drawn');
  assert.ok(o.s.act('layLetter') && o.s.act('unlayLetter') && o.s.act('layLetter'));
  o.run(() => o.film === 'ret');
  assert.deepEqual([o.s.flags.toldL, o.s.flags.toldNils, o.s.flags.kept], [true, true, false]);
  assert.ok(!o.s.can('unlayLetter') && !o.s.can('layLetter'));
  assert.ok(o.has('l.knew.you'));
});
test('erst jetzt geschickt: L. schreibt zu Ende, bevor Hope kommt', () => {
  const o = drive().to('letter');
  o.s.act('openEnvelope'); o.s.act('letterDown'); o.s.act('sawPage');
  o.run(() => o.s.node === 'last').run(8);
  assert.ok(o.s.act('sendPage'));
  assert.equal(o.s.node, 'late');
  o.run(() => o.film === 'ret');
  assert.deepEqual(o.s.log.slice(-3), ['l.washing', 'l.yard', 'l.knew.you']);
});
test('an der Tür zuerst gelesen: 20 s bleiben, nichts von Entscheidung 2', () => {
  const o = drive().to('door').run(36);
  o.s.act('openEnvelope');
  assert.equal(o.s.node, 'lateletter');
  o.at = inside('letter', 'letter');
  o.run(50);
  assert.equal(o.s.node, 'lateletter');
  assert.ok(!o.s.can('layLetter') && !o.s.can('sendPage'));
  o.at = DESK;
  o.s.act('letterDown');
  const down = o.time;
  o.run(() => o.s.node === 's_across');
  near(o.time - down, STORY.doorLeft, 0.2);
});
test('das Türblatt in der Hand hält die Uhr an', () => {
  const o = drive().to('door').run(39);
  o.at = { ...DESK, leafHeld: true, doorInView: true };
  o.run(100);
  assert.equal(o.s.node, 'door');
});
test('an der Tür im letzten Knoten gerüttelt: sie ist schon auf der Leiter', () => {
  const o = drive().to('last').run(1);
  o.s.act('doorTried');
  assert.equal(o.s.node, 'ret');
  assert.ok(o.has('l.off'), 'was die Handlung trägt, kommt vorher an');
});

// ---------- Speicher ----------
test('Neuladen an jeder Stelle: gleicher Chat, der Film ist wieder fällig, die Geschichte kommt zum Schluss', () => {
  for (const n of NODES.filter((x) => x.kind !== 'ending' && !['s_closed', 's4', 's_across'].includes(x.id))) {
    const store = memory();
    const a = createStory(store, { hour: () => 14 });
    a.jump(n.id, { who: 'nils' });
    for (let i = 0; i < 60; i++) a.tick(0.05, DESK);
    const [node, log] = [a.node, [...a.log]];
    const o = drive({ store });
    assert.deepEqual([o.s.node, o.s.log], [node, log], n.id);
    o.run();
    assert.ok(o.s.done, n.id);
    assert.equal(new Set(o.s.log).size, o.s.log.length, `${n.id}: doppelte Zeile`);
  }
});
test('kaputt oder fremd = von vorn, die alte Suche wird gelöscht', () => {
  for (const x of ['{', '{"v":2}', '{"v":1,"node":"gibtsnicht","log":[]}', '{"v":1,"node":"door","log":[3]}', 'null']) assert.equal(parse(x).node, 'start');
  const store = memory({ 'nk-quest-v2': '{}' });
  createStory(store);
  assert.ok(!store.m.has('nk-quest-v2'));
  const s = createStory(store);
  s.jump('door');
  s.reset();
  assert.equal(JSON.parse(store.m.get(KEY)).node, 'start');
});

test('das Zimmer folgt aus dem Stand', () => {
  const at = (node, end = null) => { const s = fresh(); s.node = node; s.flags.end = end; return room(s); };
  assert.deepEqual(at('start'), { hope: 'mat', leaf: 'gap', wedge: 'jammed', dot: false, rattles: false });
  assert.equal(at('ret').hope, 'out');
  assert.deepEqual(at('door'), { hope: 'gap', leaf: 'gap', wedge: 'loose', dot: true, rattles: true });
  assert.deepEqual([at('closed', 'closed'), at('open', 'opened'), at('sold', 'sold'), at('threshold', 'across')].map((r) => [r.hope, r.leaf, r.dot]),
    [['door', 'shut', true], ['mat', 'wide', false], ['out', 'gap', false], ['sill', 'side', true]]);
});

test('zufällige Besucher kommen immer an, verkaufen nie aus Versehen und hören nichts doppelt', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const acts = [['reply', { id: 'self' }], ['reply', { id: 'nils' }], ['reply', { id: 'mat' }], ['reply', { id: 'here' }], ['tracker'], ['beep'], ['fetchEnvelope'], ['openEnvelope'], ['letterBack'], ['letterDown'], ['sawPage'], ['sendPage'], ['layLetter'], ['unlayLetter'], ['takeMoney'], ['returnMoney'], ['haggle'], ['sold'], ['doorTried'], ['doorClosed'], ['doorOpened'], ['reply', { id: 'yes' }]];
  const places = [DESK, DESK, DESK, L, inside('phone', 'list'), inside('phone', 'home'), inside('phone', 'mira'), inside('macbook', 'find'), inside('sketchbook', 'page'), inside('letter', 'letter'), inside('monitor'), { ...DESK, doorInView: true }];
  const ends = {};
  for (let k = 0; k < 400; k++) {
    const o = drive({ dt: 0.25, hour: rnd() * 24 });
    o.end = () => pick(['end', 'end', 'skip', 'later']);
    let sold = false;
    for (let i = 0; i < 400 && !o.s.done; i++) {
      if (rnd() < 0.5) o.at = pick(places);
      if (rnd() < 0.35) { const [n, d] = pick(acts); if (o.s.act(n, d) && n === 'sold') sold = true; }
      o.run(rnd() * 6);
    }
    o.at = DESK; o.run();
    assert.ok(o.s.done, `Lauf ${k} steht in ${o.s.node}`);
    assert.equal(o.s.flags.end === 'sold', sold);
    assert.equal(new Set(o.s.log).size, o.s.log.length);
    ends[o.s.flags.end] = (ends[o.s.flags.end] ?? 0) + 1;
  }
  assert.equal(Object.keys(ends).length, 4, JSON.stringify(ends));
});

test('was die Geschichte tut, steht im Graphen', () => {
  assert.equal(exitFor('offer', 'time', () => false).to, 'silent');
  const o = drive();
  const seen = [];
  o.s.on((m) => { if (m.type === 'node') seen.push([m.prev, m.id]); });
  o.run();
  for (const [a, b] of seen) assert.ok(nodeOf(a).exits.some((e) => e.to === b), `${a} > ${b}`);
});

test('nach dem Verkauf: «Ja.» und «Noch nicht.» bleiben im spät geöffneten Chat sechs Sekunden, sonst schreibt L. nach acht', () => {
  const sold = (openAfter, answer) => {
    const o = drive().to('offer').run(3);
    o.s.act('reply', { id: 'self' });
    o.to('letter').run(3);
    o.s.act('openEnvelope'); o.s.act('letterDown'); o.s.act('takeMoney');
    o.to('door').run(8);
    o.at = L; o.run(2);
    assert.equal(o.s.act('sold'), true);
    o.run(() => o.has('l.knows'));
    o.at = DESK;
    if (openAfter != null) { o.run(openAfter); o.at = L; }
    if (answer) { o.run(1); assert.equal(o.s.act('reply', { id: answer }), true); }
    o.run(() => o.has('l.eats'));
    const gap = o.when('l.eats') - o.when('l.knows');
    o.at = DESK; o.run();
    assert.ok(o.has('mira.bike') && o.s.done);
    return gap;
  };
  near(sold(null), 8);
  near(sold(1), 8);
  near(sold(6), 12);
  near(sold(6, 'yes'), 8);
});

test('wer vor der Balkontür steht, hat Zeit: die Uhr wartet 35 Sekunden, danach entscheidet Hope', () => {
  const o = drive().to('door').run(8);
  const t = o.s.t;
  o.at = { ...DESK, doorInView: true };
  o.run(30);
  near(o.s.t, t, 0.2);
  assert.equal(o.s.act('doorClosed'), true);
  const p = drive().to('door').run(8);
  p.at = { ...DESK, doorInView: true };
  p.run();
  assert.equal(p.s.flags.end, 'across');
});

test('zweiter Tab: nach reload gilt der Stand aus dem Speicher', () => {
  const store = memory();
  const a = drive({ store }).to('letter').run(2);
  const b = drive({ store }).to('door').run(3);
  assert.equal(a.s.node, 'letter');
  a.s.reload();
  assert.equal(a.s.node, 'door');
  assert.deepEqual(a.s.log, b.s.log);
});

test('Miras Hinweis zur Tür kommt auch, wenn der Umschlag schon geholt ist', () => {
  const o = drive().to('letter').run(3);
  o.s.act('fetchEnvelope');
  o.to('door').run(18);
  assert.ok(o.has('mira.rattle'));
});

test('Hopes Rückkehr läuft auch, wenn ein Chat offen ist: nach zwölf Sekunden legt sich das Handy weg', () => {
  const o = drive();
  o.s.jump('ret');
  o.at = L;
  o.run(() => o.s.node === 'door');
  near(o.of('putDown')[0].time, 12, 0.1);
  assert.deepEqual(o.films(), ['ret']);
});

test('neu geladen kurz vor Ablauf: an der Tür und beim Angebot bleiben noch 25 Sekunden', () => {
  for (const node of ['offer', 'door']) {
    const store = memory();
    const a = createStory(store, { hour: () => 14 });
    a.jump(node);
    a.state.t = nodeOf(node).sec - 1;
    a.save?.();
    store.setItem(KEY, JSON.stringify(a.state));
    const b = createStory(store, { hour: () => 14 });
    assert.equal(b.node, node);
    near(b.state.t, nodeOf(node).sec - 25, 0.01);
  }
});
