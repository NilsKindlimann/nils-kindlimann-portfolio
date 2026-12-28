// Nils' zweiter Zettel von «Nach neun» (nächster Besuch): welche Sätze darauf stehen, rein aus den Merkmalen der Geschichte.
// Er schreibt nur, was er vorgefunden hat. Texte: lang/*/story.js, note2.*

/** Kennungen der Sätze in ihrer Reihenfolge, nach Zeilen auf dem Zettel gruppiert */
export function noteParts(f) {
  const b = [f.toldNils && 'b.lamp', f.toldL && 'b.page', !f.toldNils && !f.toldL && !f.readLetter && 'b.unread'].filter(Boolean);
  const ps = f.who === 'nils' ? 'ps.nils' : f.who === 'self' && f.end !== 'sold' ? 'ps.self' : null;
  return [['hi'], [`a.${f.end ?? 'across'}`], ...(b.length ? [b] : []), ['money'], ['sign'], ...(ps ? [[ps]] : [])];
}
/** «~~zu~~» → [{ text, struck }] */
export const struck = (s) => s.split('~~').map((text, i) => ({ text, struck: i % 2 === 1 })).filter((p) => p.text);
