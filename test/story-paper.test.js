// Papier von «Nach neun»: zweiter Zettel, Foto, Dateien, die Nils austauscht
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { noteParts, struck } from '../src/story-note.js';
import { levels, readPrint } from '../src/story-print.js';
import { SKETCH_BOOKS } from '../src/content.js';

const parts = (f) => noteParts({ who: 'self', end: 'closed', toldL: false, toldNils: false, readLetter: true, ...f }).flat();

test('zweiter Zettel: Lampe vor Seite, beides in einer Zeile', () => {
  assert.deepEqual(noteParts({ who: 'silent', end: 'across', toldL: true, toldNils: true, readLetter: true }), [['hi'], ['a.across'], ['b.lamp', 'b.page'], ['money'], ['sign']]);
});
test('zweiter Zettel: ungelesen nur, wenn der Umschlag zu blieb und niemand etwas erfuhr', () => {
  assert.ok(parts({ readLetter: false }).includes('b.unread'));
  assert.ok(!parts({ readLetter: false, toldL: true }).includes('b.unread'));
  assert.ok(!parts({}).some((p) => p.startsWith('b.')));
});
test('zweiter Zettel: PS je nach Absender, nach dem Handel keines an den Besucher', () => {
  assert.equal(parts({ who: 'nils', end: 'sold' }).at(-1), 'ps.nils');
  assert.equal(parts({ who: 'self' }).at(-1), 'ps.self');
  assert.equal(parts({ who: 'self', end: 'sold' }).at(-1), 'sign');
});
test('durchgestrichene Wörter', () => {
  assert.deepEqual(struck('a ~~b c~~ d'), [{ text: 'a ', struck: false }, { text: 'b c', struck: true }, { text: ' d', struck: false }]);
});
test('jeder Satz des zweiten Zettels hat Text in beiden Sprachen und eine Datei', async () => {
  const all = new Set(['closed', 'opened', 'sold', 'across'].flatMap((end) => ['nils', 'self', 'silent'].flatMap((who) => [0, 1, 2, 3, 4].flatMap((b) => noteParts({ end, who, toldL: !!(b & 1), toldNils: !!(b & 2), readLetter: b !== 4 }).flat()))));
  for (const l of ['de', 'en']) {
    const t = (await import(`../src/lang/${l}/story.js`)).default;
    for (const id of all) assert.equal(typeof t[`note2.${id}`], 'string', `${l} ${id}`);
  }
  for (const id of all) assert.ok(existsSync(new URL(`../public/story/zettel-2-${id.replace('.', '-')}.webp`, import.meta.url)), id);
});
test('eine Doppelseite gehört zur Geschichte, mit beiden Fassungen der Antworten', () => {
  const clue = SKETCH_BOOKS.flatMap((b) => b.spreads).filter((s) => s.clue);
  assert.equal(clue.length, 1);
  for (const f of [clue[0].left, clue[0].right, clue[0].right.replace('.webp', '-1.webp'), clue[0].right.replace('.webp', '-2.webp')]) {
    assert.equal(readFileSync(new URL(`../public/${f}`, import.meta.url)).toString('latin1', 8, 12), 'WEBP', f);
  }
});
test('Foto: nur das gespeicherte, das zu diesem Schluss gehört', () => {
  const p = JSON.stringify({ end: 'sold', at: 5, img: 'data:image/jpeg;base64,AAAA' });
  assert.equal(readPrint(p, 'sold', 5), 'data:image/jpeg;base64,AAAA');
  for (const [j, e, a] of [[p, 'closed', 5], [p, 'sold', 6], ['{', 'sold', 5], [null, 'sold', 5], [JSON.stringify({ end: 'sold', at: 5, img: 'javascript:1' }), 'sold', 5]]) assert.equal(readPrint(j, e, a), null);
});
test('Foto: Schwarz und Weiss liegen auf den Rändern der Verteilung', () => {
  const h = new Array(256).fill(0);
  h[40] = 50; h[120] = 900; h[200] = 50;
  assert.deepEqual(levels(h, 1000), [39, 199]);
  h[120] = 0; h[40] = 1000; h[200] = 0;
  const [a, b] = levels(h, 1000);
  assert.ok(b >= a + 24);
});
