// Geht jeden Weg durch den Graphen der Geschichte ab (früher ein eigenes Skript zum Drehbuch, jetzt am laufenden Graphen).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NODES, nodeOf, allows, exitFor, windowOf } from '../src/story-graph.js';
import { STORY } from '../src/story-clock.js';

const ok = (e, f) => allows(e, (k) => f.has(k));
const add = (f, e) => new Set([...f, ...e.sets]);
const cost = (n) => n.sec + (n.kind === 'scene' ? STORY.calm : 0); // vor jedem Film 1.5 s Ruhe
const ENDINGS = ['closed', 'open', 'sold', 'threshold'];

const states = new Map(); // «knoten|merkmale» → Merkmale
for (const q = [['start', new Set()]]; q.length;) {
  const [i, f] = q.pop();
  const k = `${i}|${[...f].sort()}`;
  if (states.has(k)) continue;
  states.set(k, f);
  for (const e of nodeOf(i).exits) if (ok(e, f)) q.push([e.to, add(f, e)]);
}
const at = (id) => [...states].filter(([k]) => k.startsWith(`${id}|`)).map(([, f]) => f);

test('26 Knoten, jeder erreichbar, jeder mit genau einem Weg für die Uhr', () => {
  assert.equal(NODES.length, 26);
  assert.equal(new Set(NODES.map((n) => n.id)).size, 26);
  assert.equal(NODES[0].id, 'start');
  assert.equal(states.size, 1215);
  for (const n of NODES) {
    assert.ok(at(n.id).length, `${n.id} ist unerreichbar`);
    assert.equal(n.kind === 'ending', !n.exits.length, n.id);
    for (const e of n.exits) assert.ok(nodeOf(e.to) && e.to !== n.id, `${n.id} > ${e.to}`);
    if (n.kind !== 'ending') for (const f of at(n.id)) assert.equal(n.exits.filter((e) => e.idle && ok(e, f)).length, 1, n.id);
  }
});

test('keine Schleife: kein Knoten kommt zweimal', () => {
  const seen = new Map();
  (function walk(i, trail) {
    if (seen.get(i) === 2) return;
    assert.notEqual(seen.get(i), 1, `Schleife: ${[...trail, i].join(' > ')}`);
    seen.set(i, 1);
    nodeOf(i).exits.forEach((e) => walk(e.to, [...trail, i]));
    seen.set(i, 2);
  }('start', []));
});

test('ein Anlass führt nie auf zwei Wege', () => {
  for (const n of NODES) for (const f of at(n.id)) for (const by of new Set(n.exits.map((e) => e.by))) {
    assert.ok(n.exits.filter((e) => e.by === by && ok(e, f)).length <= 1, `${n.id}: ${by}`);
    if (by === 'time') assert.ok(exitFor(n.id, by, (k) => f.has(k)));
  }
});

test('Nichtstun kommt von überall an und verkauft Hope nie', () => {
  for (const n of NODES) for (const e of n.exits) assert.ok(!(e.idle && e.sets.includes('sold')), n.id);
  for (const [k, f0] of states) {
    let [n, f] = [nodeOf(k.split('|')[0]), f0];
    for (let i = 0; n.exits.length && i < 60; i++) { const e = n.exits.find((x) => x.idle && ok(x, f)); f = add(f, e); n = nodeOf(e.to); }
    assert.equal(n.kind, 'ending', k);
    assert.ok(f0.has('sold') || !f.has('sold'), k);
  }
});

test('am Schluss ist alles genau einmal entschieden, und nichts ohne seinen Grund', () => {
  for (const end of ENDINGS) for (const f of at(end)) {
    const one = (a) => assert.equal(a.filter((x) => f.has(x)).length, 1, `${end}: ${[...f]}`);
    one(['closed', 'opened', 'sold', 'across']);
    one(['asSelf', 'asNils', 'onRead']);
    assert.equal(f.has('sold'), end === 'sold');
    assert.ok(!f.has('kept'), 'kept ist abgeleitet');
    if (f.has('toldL')) assert.ok(f.has('readLetter') && f.has('sawPage'));
    if (f.has('toldNils') || f.has('sold')) assert.ok(f.has('readLetter'));
    if (f.has('knowsMat')) assert.ok(f.has('asNils'));
  }
  assert.deepEqual(NODES.flatMap((n) => n.exits.filter((e) => e.sets.includes('sold')).map(() => n.id)), ['door', 'lateletter']);
});

test('Seite, Lampe, beides, keines: jede Fassung von Entscheidung 2 erreicht jeden Schluss', () => {
  for (const end of ENDINGS) for (const [l, n] of [[1, 1], [1, 0], [0, 1], [0, 0]]) {
    assert.ok(at(end).some((f) => f.has('readLetter') && f.has('toldL') === !!l && f.has('toldNils') === !!n), `${end} ${l}${n}`);
  }
});

test('Brief erst an der Tür: nichts von Entscheidung 2, jeder Schluss bleibt offen', () => {
  assert.equal(at('lateletter').length, 24);
  for (const f0 of at('lateletter')) {
    assert.ok(f0.has('readLetter') && !f0.has('toldL') && !f0.has('toldNils'));
    const reach = new Set();
    (function go(i, f) { const n = nodeOf(i); if (!n.exits.length) reach.add(i); n.exits.forEach((e) => ok(e, f) && go(e.to, add(f, e))); }('lateletter', f0));
    assert.equal(reach.size, 4);
  }
});

test('Länge: 5:00 ohne etwas zu tun, 5:52 auf dem längsten Weg, mit allen Haltezeiten höchstens acht Minuten', () => {
  let paths = 0;
  let max = 0;
  let late = 0;
  (function go(i, f, t, late0) {
    const n = nodeOf(i);
    t += cost(n);
    late0 ||= i === 'lateletter';
    if (!n.exits.length) { paths++; max = Math.max(max, t); if (late0) late = Math.max(late, t); }
    n.exits.forEach((e) => ok(e, f) && go(e.to, add(f, e), t, late0));
  }('start', new Set(), 0, false));
  assert.equal(paths, 5720);
  assert.equal(max, 352);
  const [n, f, t] = (function idle(id, f, t) { const x = nodeOf(id); const e = x.exits.find((y) => y.idle && ok(y, f)); return e ? idle(e.to, add(f, e), t + cost(x)) : [id, f, t + cost(x)]; }('start', new Set(), 0));
  assert.equal(n, 'threshold');
  assert.equal(t, 299.5);
  assert.deepEqual([...f], ['onRead', 'across']);
  assert.ok(max + STORY.hold + STORY.letter + STORY.doorLook + STORY.doorLeft <= 480);
  assert.ok(late + STORY.hold + STORY.letterDoor + STORY.doorLook + STORY.doorLeft <= 480);
});

test('höchstens 9 s pro Film, ausser «Unter der Tür», «Der Spalt» und «Schwelle»', () => {
  assert.deepEqual(NODES.filter((n) => n.kind === 'scene' && n.sec > 9).map((n) => n.id), ['knock', 's4', 's_across']);
  assert.deepEqual([windowOf('tracker'), windowOf('lateletter')], [22, 50]);
});
