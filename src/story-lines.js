// Wer wann was schreibt. Reine Funktionen aus dem Stand der Geschichte; die Texte selbst stehen in src/lang/<code>/story.js
// unter denselben Kennungen. Eine Kennung mit Endung («l.ear.sie») ist eine Fassung derselben Zeile («l.ear»).
//
// wait  Pause davor in Sekunden, solange tippt die Person · plot  ◆, trägt die Handlung: Mitteilung über dem Tisch
// dots  wann in der Pause die Punkte laufen, [[von, bis], …] als Anteile · img  Bild in der Blase
// ask   wartet auf eine Antwort des Besuchers · only  gilt nur, solange nichts passiert ist: verfällt beim Weitergehen
// react Antwort auf etwas, das der Besucher getan hat: kommt immer noch an, auch wenn das Fenster vorbei ist
const L = (id, wait, o = {}) => ({ id, wait, plot: false, dots: [[0, 1]], ...o });
const plot = { plot: true };
const once = [[0.15, 0.6]]; // Punkte kommen und gehen
const twice = [[0.1, 0.35], [0.5, 0.85]];

export const threadOf = (id) => (id.startsWith('mira.') ? 'mira' : 'l');
export const fromOf = (id) => id.slice(0, id.indexOf('.')); // 'l' | 'mira' | 'me' | 'sys'
/** Steht die Zeile (in irgendeiner Fassung) schon im Chat? */
export const said = (log, base) => log.some((x) => x === base || x.startsWith(`${base}.`));

/** Wie L. sie beim Loslassen nennt: was L. bis dahin gelernt hat */
export const lCalls = ({ who, toldL }) => (who === 'self' ? 'hope' : who === 'nils' || toldL ? 'sie' : 'er');

// Zu jeder Uhrzeit. hour = Stunde in Zürich mit Bruchteil (18.25 = Viertel nach sechs)
export const greeting = (h) => (h >= 6 && h < 18 ? 'day' : h >= 18 && h < 22 ? 'eve' : 'late');
export const usual = (h) => (h >= 6 && h < 18.25 ? 'early' : h >= 18.25 && h < 19.5 ? 'sharp' : 'other');
export const vanDay = (h) => (h < 6 ? 'today' : 'tomorrow');

/** Drehbuch eines Knotens: alles, was darin von selbst kommt, in dieser Reihenfolge */
export function script(node, s, hour) {
  const f = s.flags;
  const self = f.who === 'self';
  const as = lCalls(f);
  switch (node) {
    case 's1': return [L(`l.offer1.${greeting(hour)}`, 0), L('l.offer2', 0, plot)];
    case 'self': return [L('l.name', 4, { dots: once }), L('sys.unsent', 2, { dots: [] }), L('l.letter', 6, plot)];
    case 'nils': return [
      L('l.moving', 2), L('l.evenings', 3), L('l.notmeant', 4, { dots: once }), L('l.where', 2, plot),
      ...(said(s.log, 'me.mat') ? [L('l.mat', 2, { react: true }), L('l.thanks', 3, { react: true })]
        : said(s.log, 'me.here') ? [L('l.isee', 2, { react: true })]
          : [L('l.nevermind', 14, { ask: true, dots: [[9 / 14, 1]] })]),
      L('l.bring', 3)];
    case 'silent': return [L('l.shutdoor', 0, plot), L('l.notmeant', 8, plot), L('l.bring', 6)];
    case 'evenings': case 'tracker': return [
      L('mira.hi', 0), L('mira.gone', 2, plot), L(`mira.usual.${usual(hour)}`, 3), L('mira.dots', 6, { ...plot, img: 'mira-lamp' }), L('mira.lamp', 3)];
    case 'letter': return self && !f.readLetter ? [L('l.unsealed', 12, { ...plot, only: true })] : [];
    case 'last': return [
      ...(f.readLetter && !said(s.log, 'l.year')
        ? [L('l.off', 4, plot), L('l.hungry', 3)]
        : [L('l.year', 3, plot), L('l.inside', 5), L('l.off', 4, plot)]),
      ...(f.mouse ? [L('l.mouse', 2)] : [])];
    case 'door': case 'lateletter': return [
      L(`l.van.${self ? 'nils-' : ''}${vanDay(hour)}`, 3),
      L(`l.wide.${self ? 'the' : 'yours'}`, 3, plot),
      ...(self ? [] : [L('l.write', 4)]),
      ...(f.liked ? [L('l.heart', 4)] : []),
      L('mira.rattle', self ? 10 : 6, { ...plot, only: true })];
    // Die zwei Zeilen gehören zum Film und stehen danach schon im Chat. Lief er nicht, kommen sie hier.
    case 'open': return [L('l.letout', 2, plot), L(`l.loose.${as}`, 2), L('mira.bike', 6, plot)];
    case 'closed': return [L('l.shut', 3, plot), L(`l.ear.${as}`, 6, plot), L('mira.bike', 6, plot)];
    case 'threshold': return [L(`l.still.${as}`, 3, plot), L('l.open', 7, plot), L('mira.bike', 6, plot)];
    case 'sold': return [
      ...(self ? [L('l.knows', 3, plot), L('l.eats', 8, { dots: twice })]
        : f.who === 'nils' ? [L('l.thanksNils', 3, plot), L(f.knowsMat ? 'l.board' : 'l.looking', 8)]
          : [L('l.thanksOnly', 3, plot), L('l.box', 8)]),
      L('mira.bike', 6, plot)];
    default: return [];
  }
}

/** Antworten auf das, was der Besucher getan hat: gehen dem Drehbuch vor, die anderen Zeilen warten dahinter */
export function answers(s) {
  const has = (x) => said(s.log, x);
  const react = { react: true };
  const out = [];
  if (has('me.haggle') && !s.flags.end) out.push(L('l.haggle', 12, { ...react, dots: twice }));
  if (has('me.diet') && !s.flags.end) out.push(L('l.diet', 4, react));
  if (has('me.mouse') && !s.flags.end) out.push(L('l.keep', 5, { ...react, dots: once }));
  if (has('me.page')) out.push(L('l.washing', 5, react), L('l.yard', 4, react), L(`l.knew.${s.flags.who === 'self' ? 'nils' : 'you'}`, 5, { ...react, ...plot }));
  if (s.flags.beeped && ['evenings', 'tracker'].includes(s.node)) out.push(L('l.beep', 4, react));
  return out;
}

export const baseOf = (id) => id.split('.').slice(0, 2).join('.');
/** Was noch kommt, in der Reihenfolge, in der es kommt */
export const pending = (s, hour) => [...answers(s), ...script(s.node, s, hour)].filter((l) => !said(s.log, baseOf(l.id)));

/** Ein Chat, aus den Kennungen neu aufgebaut: [{ id, from, img }]. Die zurückgezogene Nachricht fehlt darin. */
export function bubbles(log, thread) {
  const gone = log.includes('sys.unsent');
  return log.filter((id) => threadOf(id) === thread && !(gone && id === 'l.offer2'))
    .map((id) => ({ id, from: fromOf(id), img: id === 'mira.dots' ? 'mira-lamp' : id === 'me.page' ? 'page' : null }));
}
