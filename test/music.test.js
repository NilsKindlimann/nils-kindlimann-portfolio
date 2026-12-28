// Prüft die aufgeschriebene Musik der Jukebox (ohne Ton): Töne passen zu den Akkorden, Takte gehen auf.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../src/audio/tracks.js';
import { compile, createScore, swung } from '../src/audio/score.js';
import { midi, hz } from '../src/audio/dsp.js';

const name = (m) => ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][m % 12] + (Math.floor(m / 12) - 1);

test('Notennamen und Frequenzen', () => {
  assert.equal(midi('A4'), 69);
  assert.equal(midi('Bb1'), 34);
  assert.equal(midi('F#3'), 54);
  assert.equal(hz(69), 440);
});

test('Swing verschiebt nur den zweiten Teil eines Paars', () => {
  assert.equal(swung(3, 0.64, 0.5), 3);
  assert.ok(Math.abs(swung(3.5, 0.64, 0.5) - 3.64) < 1e-9);
  assert.equal(swung(3.5, 0, 0.5), 3.5);
});

test('Melodien: jede Zeile gibt ihr Ende zurück', () => {
  assert.equal(createScore().line('ep', 4, 'D5/.5 -/1.5 A4/2'), 8);
});

for (const t of TRACKS) {
  const { notes, length, beats } = compile(t);
  test(`${t.title}: Aufbau`, () => {
    assert.ok(length > 85 && length < 190, `Länge ${length}`);
    assert.ok(new Set(notes.map((n) => n.i)).size >= 5, 'mindestens fünf Instrumente');
    for (const n of notes) {
      assert.ok(n.b >= 0 && n.b < beats, `Ton ausserhalb bei ${n.b}`);
      assert.ok(n.v > 0 && n.v <= 1.3);
      if (n.m) assert.ok(n.m >= 28 && n.m <= 96, `${n.i} ${name(n.m)}`);
    }
    // es klingt immer etwas
    let end = 0;
    for (const n of notes) { assert.ok(n.b - end <= 1.5, `Stille ab Schlag ${end}`); end = Math.max(end, n.b + (n.d ?? 0.5)); }
  });
  test(`${t.title}: lange Melodietöne reiben sich nicht am Akkord`, () => {
    const comp = notes.filter((n) => n.o?.late !== undefined);
    const bad = [];
    for (const n of notes) {
      if (!n.m || n.o?.late !== undefined || n.d < 0.9 || ['sub', 'upright', 'mew', 'glass'].includes(n.i)) continue;
      for (const c of comp) {
        const both = Math.min(n.b + n.d, c.b + c.d) - Math.max(n.b, c.b);
        const up = n.m - c.m;
        if (both > 0.6 && (up === 1 || up === 13 || up === -1)) bad.push(`Schlag ${n.b} (Takt ${Math.floor(n.b / 4) + 1}): ${n.i} ${name(n.m)} gegen ${name(c.m)}`);
      }
    }
    assert.deepEqual([...new Set(bad)], []);
  });
}
