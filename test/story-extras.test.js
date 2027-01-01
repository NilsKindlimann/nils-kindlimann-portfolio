// Funde aus den Möbeln und die stillen Videos: beides ist Zugabe. Die Handlung läuft ohne sie gleich, und keine Zeile hängt daran
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStory, fresh } from '../src/story.js';
import { NODES } from '../src/story-graph.js';
import { CLIPS, online, HANDLE } from '../src/story-clips.js';
import de from '../src/lang/de/story.js';
import en from '../src/lang/en/story.js';

const DESK = { open: null, story: null, free: true, calm: 99, doorInView: false, leafHeld: false, visible: true };
const at = (node, flags) => { const s = createStory(null, { hour: () => 14 }); s.jump(node, flags); return s; };
const run = (s, sec) => { for (let i = 0; i < sec * 20; i++) s.tick(0.05, DESK); };

test('ohne Fund keine zusätzlichen Zeilen und Antworten', () => {
  const s = at('last', { read: 1 });
  run(s, 12);
  assert.ok(!s.log.some((id) => ['l.mouse', 'l.heart'].includes(id)));
  assert.ok(!s.chips().some((c) => ['diet', 'mouse'].includes(c)));
});
test('Impfbüchlein: sobald L. vom Fressen schreibt, kann man von der Diät erzählen, genau einmal', () => {
  const s = at('last', { read: 1 });
  assert.equal(s.act('found', { id: 'weighed' }), true);
  assert.equal(s.can('reply', 'diet'), false);
  run(s, 8);
  assert.ok(s.log.includes('l.hungry'));
  assert.equal(s.act('reply', { id: 'diet' }), true);
  assert.equal(s.act('reply', { id: 'diet' }), false);
  run(s, 5);
  assert.deepEqual(s.log.slice(-1), ['l.diet']);
});
test('Filzmaus: L. vermisst sie, man kann sagen, wo sie liegt', () => {
  const s = at('last', { mouse: 1 });
  run(s, 14.5);
  assert.ok(s.log.includes('l.mouse'));
  assert.equal(s.act('reply', { id: 'mouse' }), true);
  run(s, 5.5);
  assert.ok(s.log.includes('l.keep'));
});
test('Herz unter einem Video: L. schreibt davon an der Tür', () => {
  const s = at('door', { liked: 1 });
  run(s, 16);
  assert.ok(s.log.includes('l.heart'));
  assert.ok(s.log.indexOf('l.heart') > s.log.findIndex((x) => x.startsWith('l.wide')));
});
test('unbekannte Funde zählen nicht, alte Speicherstände kennen die neuen Merkmale nicht und laufen weiter', () => {
  assert.equal(at('start').act('found', { id: 'liked' }), false);
  const old = fresh();
  for (const k of ['weighed', 'mouse', 'liked']) delete old.flags[k];
  const store = { getItem: () => JSON.stringify(old), setItem() {}, removeItem() {} };
  assert.deepEqual(['weighed', 'mouse', 'liked'].map((k) => createStory(store).flags[k]), [false, false, false]);
});
test('Videos: am Anfang keines, danach kommen sie nacheinander und verschwinden nie wieder', () => {
  assert.deepEqual(online(fresh()), []);
  const s = createStory(null, { hour: () => 14 });
  let had = [];
  s.on((m) => { if (m.type === 'scene' && !m.quiet) queueMicrotask(() => s.sceneDone(m.id)); });
  return (async () => {
    for (let i = 0; i < 9000 && !s.done; i++) {
      s.tick(0.05, DESK);
      await null;
      const now = online(s.state);
      for (const id of had) assert.ok(now.includes(id), `${id} fehlt in ${s.node}`);
      had = now;
    }
    assert.ok(s.done && had.includes('saucer') && had.includes('nine'));
  })();
});
test('jedes Video hat in beiden Sprachen seine Legende, das Konto verrät niemanden', () => {
  for (const { id } of CLIPS) for (const t of [de, en]) assert.ok(t[`reel.${id}`], id);
  assert.match(HANDLE, /^[a-z.]+$/);
  assert.ok(NODES.length === 26);
});
