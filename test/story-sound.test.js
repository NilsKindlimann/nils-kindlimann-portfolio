// Jedes Geräusch, das irgendwo gespielt wird, gibt es, und jedes hat eine sichtbare Spur
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SOUNDS, cityAt, createSound } from '../src/story-sound.js';

const src = new URL('../src/', import.meta.url);
const files = readdirSync(src).filter((f) => /^(story|hope)-.*\.js$/.test(f)).map((f) => readFileSync(new URL(f, src), 'utf8')).join('\n');
const called = new Set([...files.matchAll(/(?:sound\.play|\bplay)\(('[a-z]+'(?:\s*:\s*'[a-z]+')?|[^,()]*\? '[a-z]+' : '[a-z]+')/g)].flatMap((m) => [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1])).filter((n) => n !== 'jammed'));
const door = [...files.matchAll(/\bon\((?:to === 'shut' \? )?'([a-z]+)'(?: : '([a-z]+)')?, /g)].flatMap((m) => [m[1], m[2]]).filter(Boolean);

test('alle Namen sind bekannt, jedes Geräusch hat eine Spur, keines ist überflüssig', () => {
  const names = new Set([...called, ...door]);
  assert.ok(names.size >= 18, [...names].join(' '));
  for (const n of names) assert.ok(SOUNDS[n], n);
  for (const [n, [trace, make]] of Object.entries(SOUNDS)) { assert.ok(trace.length > 8, n); assert.equal(typeof make, 'function'); assert.ok(names.has(n), `${n} spielt niemand`); }
});

test('die Stadt: zu still, vom Tisch aus nur bei offener Tür', () => {
  assert.equal(cityAt(0, 0.5), 0);
  assert.equal(cityAt(10, 5), 0);
  assert.ok(cityAt(10, 1) > 0.1);
  assert.ok(cityAt(80, 5) > 0.2 && cityAt(80, 1) > cityAt(80, 5));
});

test('ohne Browser und vor dem ersten Klick: still, ohne Fehler', () => {
  const s = createSound();
  s.play('knock', { at: [0, 0, 0], level: 1 });
  s.city(0.3);
  s.tick(10);
  s.stop(true);
  assert.deepEqual(s.log, ['knock']);
});
