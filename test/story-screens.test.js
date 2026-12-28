// Handy und MacBook der Geschichte: Aufbau der Chats und die sieben Abende (ohne Browser)
import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutThread, dayStamp } from '../src/ios-threads.js';
import { lastWeek } from '../src/mac-find.js';

test('Chat: Bilder sind eigene Blasen, nur die letzte einer Gruppe hat die Ecke', () => {
  const rows = layoutThread([{ id: 'mira.gone', from: 'mira', img: null }, { id: 'mira.lamp', from: 'mira', img: 'mira-lamp' }]);
  assert.deepEqual(rows.map((r) => [r.id, r.img, r.first, r.tail]), [['mira.gone', null, true, false], ['mira.lamp', 'mira-lamp', false, false], ['mira.lamp', null, false, true]]);
});
test('Chat: die Seite an L. ist nur ein Bild, Hinweise trennen Gruppen', () => {
  const rows = layoutThread([{ id: 'l.name', from: 'l', img: null }, { id: 'sys.unsent', from: 'sys', img: null }, { id: 'l.letter', from: 'l', img: null }, { id: 'me.page', from: 'me', img: 'page' }]);
  assert.deepEqual(rows.map((r) => [r.id, r.tail]), [['l.name', true], ['sys.unsent', false], ['l.letter', true], ['me.page', true]]);
});
test('Stempel: heute, beim nächsten Besuch der Tag von damals', () => {
  const now = new Date(2027, 0, 6, 21);
  assert.equal(dayStamp(null, now), 'Heute');
  const then = (d) => ({ next: true, state: { endedAt: +new Date(2027, 0, d, 23, 50) } });
  assert.equal(dayStamp(then(6), now), 'Heute');
  assert.equal(dayStamp(then(5), now), 'Gestern');
  assert.equal(dayStamp(then(3), now), 'Sonntag');
});
test('Verlauf: sieben echte Wochentage, neuster zuerst, der Donnerstag bleibt leer', () => {
  const track = [['1', 'a'], ['2', 'b'], ['3', 'c'], null, ['5', 'e'], ['6', 'f'], ['7', 'g']];
  for (let d = 1; d <= 14; d++) { // auch über den Jahreswechsel
    const now = new Date(Date.UTC(2026, 11, 24 + d, 20));
    const week = lastWeek(track, now, 'de-CH');
    assert.equal(week.length, 7);
    assert.equal(new Set(week.map((r) => r.name)).size, 7);
    assert.deepEqual(week.filter((r) => r.out === '–').map((r) => r.name), ['Donnerstag']);
    assert.equal(week[0].name, new Intl.DateTimeFormat('de-CH', { weekday: 'long', timeZone: 'UTC' }).format(new Date(+now - 864e5)));
  }
  assert.equal(lastWeek(track, new Date('2026-12-31T23:30:00Z'), 'de-CH')[0].name, 'Donnerstag'); // in Zürich schon Neujahr
});
