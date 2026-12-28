// «Nach neun»: die laufende Geschichte. Sie kennt keine Kamera, kein 3D und kein HTML. main.js meldet, was der Besucher tut
// (act) und wo er gerade ist (tick), und hört zu, was passiert (on). Wege: story-graph.js, Zeilen: story-lines.js,
// Zeiten: story-clock.js. Vertrag und Regeln: docs/quest-roadmap.md.
import { nodeOf, windowOf, exitFor } from './story-graph.js';
import { STORY } from './story-clock.js';
import { pending, script, said, baseOf, bubbles, threadOf, fromOf, lCalls } from './story-lines.js';

export const KEY = 'nk-story-v1';
const OLD_KEY = 'nk-quest-v2'; // die Suche davor
const EPS = 1e-6;

export const fresh = () => ({
  v: 1, node: 'start', t: 0,
  flags: { who: null, knowsMat: false, sawTracker: false, beeped: false, readLetter: false, sawBack: false, sawPage: false, toldL: false, end: null, kept: null, toldNils: null, weighed: false, mouse: false, liked: false },
  paper: { env: 'none', letter: 'env', money: 'in' },
  log: [], read: { l: 0, mira: 0 },
  holds: { story: 0, letter: 0, door: 0, look: 0 },
  skips: 0, turned: 0, done: false, endedAt: 0,
  next: false, // nächster Besuch: das Zimmer ist wieder wie am Anfang, dazu Foto und zweiter Zettel
});

const ENDS = { closed: 'closed', opened: 'open', sold: 'sold', across: 'threshold' }; // Entscheidung 3 → Schluss
const DOOR = ['door', 'lateletter'];
const EVENING = ['evenings', 'tracker'];
const HALVES = ['halves', 'page', 'drawn', 'laid', 'last', 'late']; // Entscheidung 2 offen, das Skizzenbuch hält die Uhr an
const AGAIN = 25; // s
const HOME = ['start', 's1']; // Hope liegt noch auf der Matte
const PHONE = ['l', 'mira', 'list', 'home'];

/** Das Zimmer folgt aus dem Stand, niemand stellt diese Dinge einzeln */
export function room(s) {
  const at = (hope, leaf, wedge, dot) => ({ hope, leaf, wedge, dot, rattles: leaf === 'gap' && wedge === 'loose' });
  if (s.next) return at('mat', 'gap', 'jammed', false);
  switch (['s_closed', 's4', 's_across'].includes(s.node) ? 'door' : s.node) {
    case 'start': case 's1': return at('mat', 'gap', 'jammed', false);
    case 'door': case 'lateletter': return at('gap', s.flags.end === 'closed' ? 'shut' : s.flags.end === 'opened' ? 'wide' : 'gap', ['closed', 'opened'].includes(s.flags.end) ? 'floor' : 'loose', true);
    case 'closed': return at('door', 'shut', 'floor', true);
    case 'open': return at('mat', 'wide', 'floor', false);
    case 'sold': return at('out', 'gap', 'loose', false);
    case 'threshold': return at('sill', 'side', 'loose', true);
    default: return at('out', 'gap', 'jammed', false);
  }
}

/** Gespeicherten Stand prüfen: kaputt oder unbekannt = von vorn */
export function parse(text) {
  try {
    const o = JSON.parse(text);
    const f = fresh();
    if (o?.v !== 1 || !nodeOf(o.node) || !Array.isArray(o.log) || !o.log.every((x) => typeof x === 'string')) return f;
    const s = { ...f, ...o };
    for (const k of ['flags', 'paper', 'read', 'holds']) s[k] = { ...f[k], ...o[k] };
    if (!Number.isFinite(s.t) || !Object.values(s.holds).every(Number.isFinite)) return f;
    return s;
  } catch { return fresh(); }
}

const zurich = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** Stunde in Zürich mit Bruchteil */
export const zurichHour = (d = new Date()) => { const [h, m] = zurich.format(d).split(':').map(Number); return h + m / 60; };

/** shortStart(): `start` dauert nur 25 s (Handy ohne Wake Lock) */
export function createStory(store = null, { hour = zurichHour, now = Date.now, shortStart = () => false } = {}) {
  const subs = new Set();
  const emit = (type, data) => [...subs].forEach((fn) => fn({ type, ...data }));
  let s = load();
  let r = runtime();

  // Alles, was ein Neuladen nicht überleben muss
  function runtime() {
    return {
      seen: new Set(), // in `start` geöffnete Dinge
      head: null, waited: 0, since: Infinity, speaker: null, // nächste Zeile, ihre Pause, Zeit seit der letzten Blase, wer sie schrieb
      inNode: 0, // Zeilen aus dem Drehbuch dieses Knotens
      beepT: Infinity, haggleT: Infinity, // Zeit seit «Das Halsband piepst.» und «Es sind 640.»
      playing: null, due: 0, desk: 0, wait: 0, hinted: false, putDown: false, laters: {}, // Film
      opening: null, held: 0, // dieses Öffnen eines Dings der Geschichte
      portfolio: false, // zuletzt war etwas vom Portfolio offen
      reading: false, // der Brief ist zum ersten Mal in der Hand
      cue: Infinity, touched: false, titled: false, titleT: 0,
      typing: '', chips: '', saved: 0,
    };
  }
  function load() {
    let t = null;
    try { store?.removeItem?.(OLD_KEY); t = store?.getItem(KEY); } catch { /* Speicher gesperrt */ }
    const o = t ? parse(t) : fresh();
    if (o.flags.end && !o.done) { // entschieden ist entschieden: der Schluss gilt, L.s letzte Zeilen stehen im Chat
      o.node = ENDS[o.flags.end];
      o.log.push(...pending(o, hour()).map((l) => l.id));
      Object.assign(o, { done: true, endedAt: now() });
    }
    if (o.done) o.next = true;
    // Neu geladen, während eine Entscheidung offen ist: es bleibt Zeit, sich wieder zurechtzufinden
    if (!o.done && ['offer', 'last', 'door'].includes(o.node) && Number.isFinite(windowOf(o.node))) o.t = Math.min(o.t, Math.max(0, windowOf(o.node) - AGAIN));
    return o;
  }
  function save() { r.saved = 0; try { store?.setItem(KEY, JSON.stringify(s)); } catch { /* voll oder gesperrt */ } }

  const F = () => s.flags;
  const scene = () => nodeOf(s.node).kind === 'scene';
  const ending = () => nodeOf(s.node).kind === 'ending';
  const seconds = () => (s.node === 'start' && shortStart() ? STORY.startTouch : windowOf(s.node));
  const open2 = () => F().readLetter && F().kept === null && !DOOR.includes(s.node) && !F().end; // Entscheidung 2, bis `ret` anfängt
  const hasMark = (k) => ({
    asSelf: F().who === 'self', asNils: F().who === 'nils', onRead: F().who === 'silent',
    toldNils: s.paper.letter === 'lamp', closed: F().end === 'closed', opened: F().end === 'opened', sold: F().end === 'sold', across: F().end === 'across',
  }[k] ?? !!F()[k]);
  const queue = () => pending(s, hour()).filter((l) => !(l.id === 'mira.rattle' && r.touched)); // sie schreibt nur, wenn niemand etwas anfasst
  const lines = (test) => queue().filter(test);

  /** Eine Blase ist da */
  function say(l) {
    const id = l.id ?? l;
    s.log.push(id);
    const thread = threadOf(id);
    if (id === 'sys.unsent') emit('unsend', { thread, id: 'l.offer2' });
    if (baseOf(id) === 'l.wide') emit('cue', { id: 'arrow' }); // die Tür liegt hinter dem Besucher
    if (id === 'l.beep') r.beepT = 0;
    if (id === 'l.haggle') r.haggleT = 0;
    if (fromOf(id) !== 'me') { r.since = 0; r.speaker = thread; }
    r.saved = Infinity; // jede Blase überlebt ein Neuladen
    emit('message', { thread, id, from: fromOf(id), plot: !!l.plot, img: l.img ?? null });
  }
  /** Ein Fenster endet früher: was die Handlung trägt, kommt vorher an, mit allem, was davor steht */
  function flush() {
    const own = script(s.node, s, hour()).filter((l) => !said(s.log, baseOf(l.id)) && !l.only && !l.ask);
    const last = own.findLastIndex((l) => l.plot);
    own.slice(0, last + 1).forEach(say);
  }
  function mark(k) { if (!F()[k]) { F()[k] = true; emit('flag', { name: k }); } }

  /** Den Ausgang nehmen, den der Graph für diesen Anlass kennt. Merkmale der Entscheidungen setzt nur er. */
  function go(by, rest = 0) {
    const exit = exitFor(s.node, by, hasMark);
    if (!exit) return false;
    flush();
    for (const k of exit.sets) {
      if (k === 'asSelf' || k === 'asNils' || k === 'onRead') { F().who = { asSelf: 'self', asNils: 'nils', onRead: 'silent' }[k]; emit('flag', { name: 'who' }); }
      if (ENDS[k]) { F().end = k; emit('flag', { name: 'end' }); }
    }
    const prev = s.node;
    s.node = exit.to;
    if (!nodeOf(s.node).keeps) s.t = scene() ? 0 : rest;
    if (s.node === 'door') r.touched = false; // Miras Hinweis zählt ab hier neu
    Object.assign(r, { head: null, waited: 0, inNode: 0, due: 0, desk: 0, wait: 0, hinted: false, putDown: false });
    emit('node', { id: s.node, prev });
    save();
    return true;
  }

  // ---------- Film ----------
  /** Hope kommt zurück: ab jetzt steht fest, was der Besucher mit beiden Hälften gemacht hat */
  function close2() {
    if (F().kept !== null) return;
    F().toldNils = s.paper.letter === 'lamp';
    F().kept = !F().toldNils && !F().toldL;
    emit('flag', { name: 'kept' });
  }
  const variant = () => ({ knock: F().who, s4: F().end === 'sold' ? 'sold' : 'open' }[s.node] ?? null);
  function start(quiet = false) {
    if (s.node === 'ret') close2();
    const id = s.node;
    const n = r.laters[id] ?? 0;
    if (!quiet) r.playing = id;
    emit('scene', { id, variant: variant(), quiet, max: nodeOf(id).sec, later: n < STORY.later });
    if (quiet) finish(true);
  }
  function finish(quiet) {
    const id = s.node;
    r.playing = null;
    if (id === 's1') script('s1', s, hour()).forEach(say);
    if (id === 'knock') { s.paper.env = 'floor'; emit('paper', { ...s.paper }); }
    if (id === 's4' && F().end === 'opened' && !quiet) script('open', s, hour()).slice(0, 2).forEach((l) => say({ ...l, plot: false }));
    go('scene');
    if (quiet && id === 'knock') say({ id: F().who === 'self' ? 'l.underNils' : 'l.under', plot: true });
    if (quiet && id === 'ret') say({ id: 'mira.back', plot: true });
  }
  function awaitScene(dt, w) {
    const talk = lines((l) => l.react);
    if (talk.length || r.haggleT < STORY.afterHaggle) { // L. schreibt noch: erst fertig, dann der Film
      s.holds.story = Math.min(STORY.hold, s.holds.story + dt);
      return pump(dt, { hurry: true });
    }
    r.due += dt;
    if (F().end === 'sold' && w.open === 'phone') {
      if (r.due >= STORY.soldDown - EPS && !r.putDown) { r.putDown = true; emit('putDown', { id: 'phone' }); }
      return undefined;
    }
    if (w.open || w.story) {
      if (r.reading && spend('letter', dt, letterMax())) { r.due = 0; return undefined; } // der Brief wird zu Ende gelesen
      r.wait += dt;
      s.holds.story = Math.min(STORY.hold, s.holds.story + dt);
      if (r.wait >= STORY.hint && !r.hinted) { r.hinted = true; emit('hint', { id: 'desk', scene: s.node }); }
      if (['knock', 'ret'].includes(s.node) && PHONE.includes(w.story)) { // Hopes Rückkehr und das Klopfen: nie ohne Film, nur weil ein Chat offen ist
        if (r.wait >= STORY.putDown && !r.putDown) { r.putDown = true; emit('putDown', { id: 'phone' }); }
        return undefined;
      }
      if (r.wait >= STORY.sceneWait || (s.holds.story >= STORY.hold && r.wait >= STORY.hint + 2)) start(true);
      return undefined;
    }
    if (!w.free) return undefined;
    r.desk += dt;
    const calm = r.portfolio ? STORY.calmAfter : STORY.calm;
    if (r.due < STORY.calm - EPS || (w.calm < calm - EPS && r.desk < STORY.restless)) return undefined;
    r.portfolio = false;
    return start(s.node === 'ret' && s.skips >= STORY.skips);
  }

  // ---------- Uhr ----------
  const letterMax = () => (DOOR.includes(s.node) ? STORY.letterDoor : STORY.letter);
  /** Aus einem Vorrat an Haltezeit nehmen; false, wenn er leer ist */
  function spend(k, dt, max) { if (s.holds[k] + dt > max + EPS) return false; s.holds[k] += dt; return true; }
  function holdsOwn(w) {
    const n = s.node;
    if (n === 'offer') return w.story === 'l' || w.story === 'find';
    if (n === 'nils') return w.story === 'l';
    if (EVENING.includes(n)) return w.story === 'find';
    if (HALVES.includes(n)) return w.story === 'page' || w.story === 'letter';
    return DOOR.includes(n) && (w.doorInView || w.story === 'letter');
  }
  /** Steht die Uhr dieses Knotens? (L. und Mira schreiben derweil zu Ende.) */
  function held(dt, w) {
    if (r.reading && w.story === 'letter') {
      if (spend('letter', dt, letterMax())) return true;
      if (s.node === 'halves' && !F().sawBack) return spend('story', dt, STORY.hold); // die zehn Sekunden zählen erst ab der Rückseite
    }
    if (DOOR.includes(s.node) && w.leafHeld) return true;
    if (DOOR.includes(s.node) && w.doorInView && !queue().some((l) => l.plot && !l.only) && spend('look', dt, STORY.doorLook)) return true; // er steht davor und überlegt
    if (haggling()) return spend('story', dt, STORY.hold);
    const next = queue()[0];
    if (!holdsOwn(w) || (next && !next.ask) || r.held + dt > STORY.holdOnce) return false; // wer noch schreibt, schreibt zu Ende
    if (!spend('story', dt, STORY.hold - STORY.holdKept)) return false;
    r.held += dt;
    return true;
  }
  const haggling = () => lines((l) => l.id === 'l.haggle').length > 0 || r.haggleT < STORY.afterHaggle;

  /** Die Schlange der Zeilen weiterlaufen lassen */
  function pump(dt, { hurry = false, freeze = false, home = false, chat = false } = {}) {
    r.since += dt; r.beepT += dt; r.haggleT += dt;
    for (let left = dt; ;) {
      const l = queue()[0];
      if (!l || (home && !l.react && !(r.inNode && threadOf(l.id) === r.speaker))) { typing(null); return; }
      if (r.head !== l.id) { r.head = l.id; r.waited = 0; r.chatAt = null; }
      if (chat) r.chatAt ??= r.waited; // wann der Chat aufging, während L. auf eine Antwort wartet
      if (l.ask && freeze) left = 0;
      r.waited += left;
      const need = hurry && l.id !== 'l.haggle' ? Math.min(l.wait, STORY.hurry) : l.id === 'l.eats' && r.chatAt != null && can('reply', 'yes') ? Math.max(l.wait, Math.min(STORY.replyMax, r.chatAt + STORY.reply)) : l.wait;
      const gap = !hurry && r.speaker && r.speaker !== threadOf(l.id) && r.since < STORY.speaker - EPS;
      if (r.waited < need - EPS || gap) {
        const k = need ? r.waited / need : 0;
        typing(!gap && l.dots.some(([a, b]) => k >= a && k < b) ? threadOf(l.id) : null);
        return;
      }
      left = gap ? 0 : Math.min(left, r.waited - need);
      r.head = null;
      if (!l.react) r.inNode++;
      typing(null);
      say(l);
      r.since = left;
      if (home && !l.react) s.t = Math.max(s.t, script(s.node, s, hour()).slice(0, r.inNode).reduce((n, x) => n + x.wait, 0));
    }
  }
  function typing(thread) {
    const key = thread ?? '';
    if (key === r.typing) return;
    if (r.typing) emit('typing', { thread: r.typing, on: false });
    r.typing = key;
    if (key) emit('typing', { thread: key, on: true });
  }

  function tick(dt, w) {
    if (!w.visible) return;
    look(w);
    if (r.playing || s.done) return;
    const home = w.story === 'home';
    if (w.open && (!w.story || home)) { // das Portfolio geht vor: alles steht. Nur ein laufendes Gespräch schreibt am Homescreen fertig.
      r.portfolio = true;
      if (home && !scene()) { pump(dt, { home: true }); settle(); }
      return;
    }
    if (scene()) { awaitScene(dt, w); settle(dt); return; }
    const freeze = held(dt, w);
    const over = HALVES.includes(s.node) && s.t >= seconds() - EPS; // Hope kommt schon, L. ist noch nicht fertig
    if (over && !freeze) s.holds.story = Math.min(STORY.hold, s.holds.story + dt);
    pump(dt, { freeze, hurry: over, chat: w.story === 'l' });
    if (!freeze) s.t += dt;
    draught(dt);
    if (ending()) finale(dt, w);
    else windowEnd(dt, w);
    settle(dt);
  }
  /** Was sich aus dem Ort des Besuchers ergibt */
  function look(w) {
    if (w.story !== r.opening) {
      r.opening = w.story; r.held = 0;
      if (w.story === 'page' && !s.done) act('sawPage');
    }
    if (w.story === 'find' && s.node === 'evenings') go('find');
    const th = w.story === 'l' || w.story === 'mira' ? w.story : null;
    if (th) { const n = bubblesIn(th); if (s.read[th] !== n) { s.read[th] = n; emit('read', { thread: th }); save(); } }
    if (DOOR.includes(s.node) && w.leafHeld) r.touched = true;
  }
  const bubblesIn = (th) => s.log.filter((id) => threadOf(id) === th && fromOf(id) !== 'me' && fromOf(id) !== 'sys').length;

  function windowEnd(dt, w) {
    const n = s.node;
    const sec = seconds();
    if (n === 'offer') typing(s.t >= sec - STORY.dots ? 'l' : null);
    if (n === 'nils') {
      if (queue().length || (r.since < STORY.speaker - EPS && s.t < sec - EPS)) return;
      go(said(s.log, 'me.mat') ? 'mat' : said(s.log, 'me.here') ? 'here' : 'time');
      return;
    }
    if (n === 'tracker' && !w.open && !F().beeped) { go('left'); return; }
    if (n === 'late' && !lines((l) => l.react).length && r.sentLate) { end(); return; } // die Seite ist geschickt und beantwortet
    if (s.t < sec - EPS) return;
    if (EVENING.includes(n) && F().beeped && (!said(s.log, 'l.beep') || r.beepT < STORY.afterBeep)) {
      if (spend('story', dt, STORY.hold)) { s.t = sec; return; } // L. war eben noch bei ihr und hat einen Hof und eine Treppe vor sich
    }
    if (lines((l) => l.react).length || haggling()) { s.t = sec; return; } // der Rest kommt schneller, siehe awaitScene
    end();
  }
  /** Das Fenster ist um */
  function end() {
    const rest = Math.max(0, s.t - seconds());
    go(s.node === 'tracker' && F().beeped ? 'beep' : 'time', rest);
  }
  function draught(dt) {
    if (r.cue === Infinity) return;
    if (!open2() || F().toldL) { r.cue = Infinity; return; }
    r.cue -= dt;
    if (r.cue <= 0) { r.cue = Infinity; emit('cue', { id: 'pages' }); }
  }
  /** Schluss: Verschluss, Titel, Licht im Treppenhaus, dann ist die Geschichte zu Ende */
  function finale(dt, w) {
    const at = seconds() - STORY.title;
    if (!r.titled && s.t >= at - EPS) {
      if (!w.free && r.titleT < STORY.titleWait) { r.titleT += dt; s.t = at; return; }
      r.titled = true;
      emit('title', { free: w.free });
    }
    if (s.t < seconds() - EPS) return;
    Object.assign(s, { done: true, endedAt: now() });
    typing(null);
    emit('done', { end: F().end });
    save();
  }

  // ---------- Besucher ----------
  function chips() {
    const out = [];
    if (s.node === 'offer') out.push('self', 'nils');
    if (can('reply', 'mat')) out.push('mat', 'here');
    if (can('sendPage')) out.push('page');
    if (can('haggle')) out.push('haggle');
    if (can('reply', 'diet')) out.push('diet');
    if (can('reply', 'mouse')) out.push('mouse');
    if (can('sold')) out.push('sold');
    if (can('reply', 'yes')) out.push('yes', 'notyet');
    return out;
  }
  function can(name, id) {
    const p = s.paper;
    const has = (x) => said(s.log, x);
    if (s.next) return false;
    switch (name) {
      case 'reply':
        if (id === 'self' || id === 'nils') return s.node === 'offer';
        if (id === 'mat' || id === 'here') return s.node === 'nils' && has('l.where') && !['me.mat', 'me.here', 'l.nevermind'].some(has);
        // Funde aus den Möbeln (story-furniture.js) geben etwas zu sagen
        if (id === 'diet') return F().weighed && (has('l.year') || has('l.hungry')) && !has('me.diet') && !F().end;
        if (id === 'mouse') return F().mouse && has('l.mouse') && !has('me.mouse') && !F().end;
        if (id === 'yes' || id === 'notyet') return s.node === 'sold' && has('l.knows') && !['me.yes', 'me.notyet', 'l.eats'].some(has);
        return false;
      case 'tracker': return !F().sawTracker;
      case 'beep': return !F().beeped && room(s).hope === 'out' && !F().end && !r.playing;
      case 'fetchEnvelope': return p.env === 'floor';
      case 'openEnvelope': return p.env === 'floor' || p.env === 'desk';
      case 'letterDown': case 'letterBack': return p.env === 'open';
      case 'sendPage': return open2() && F().sawPage && !F().toldL;
      case 'layLetter': return open2() && p.letter === 'env';
      case 'unlayLetter': return open2() && p.letter === 'lamp';
      case 'takeMoney': return p.env === 'open' && p.money === 'in';
      case 'returnMoney': return p.money === 'out' && F().end !== 'sold';
      case 'haggle': return F().who !== 'self' && p.money === 'out' && !F().end && !has('me.haggle') && !has('l.van');
      case 'sold': return DOOR.includes(s.node) && p.money === 'out' && has('l.wide') && !F().end;
      case 'door': case 'doorClosed': case 'doorOpened': return DOOR.includes(s.node) && !F().end;
      default: return true;
    }
  }
  function doorLeft() { // einmal: an der Tür bleiben noch mindestens 20 s
    if (!DOOR.includes(s.node) || s.holds.door) return;
    s.holds.door = STORY.doorLeft;
    s.t = Math.min(s.t, seconds() - STORY.doorLeft);
  }
  const paper = (extra) => emit('paper', { ...s.paper, ...extra });

  const ACTS = {
    opened({ id }) {
      if (s.node !== 'start' || !id || id === 'note') return false;
      r.seen.add(id);
      if (r.seen.size >= 3) go(F().sawPage ? 'lookedPage' : 'looked');
      return true;
    },
    reply({ id }) {
      say(`me.${id}`);
      if (id === 'mat') mark('knowsMat');
      if (s.node === 'offer') go(id);
      return true;
    },
    /** Impfbüchlein oder Filzmaus in der Hand gehabt */
    found({ id }) { if (!['weighed', 'mouse'].includes(id)) return false; mark(id); return true; },
    /** Herz unter einem Video von hof.hinten */
    liked() { mark('liked'); return true; },
    tracker() { mark('sawTracker'); return true; },
    beep() { mark('beeped'); return true; },
    fetchEnvelope() { s.paper.env = 'desk'; r.touched = true; paper(); return true; },
    openEnvelope() {
      Object.assign(r, { reading: true, touched: true });
      go('read'); // zuerst: L.s letzte Zeilen davor gelten noch für den ungelesenen Brief
      s.paper.env = 'open';
      mark('readLetter');
      paper();
      return true;
    },
    letterBack() { mark('sawBack'); return true; },
    letterDown() {
      const turn = !F().sawBack; // Rückseite noch nicht gesehen: er dreht sich auf dem Weg zum Tisch
      mark('sawBack');
      if (r.reading) {
        r.reading = false;
        if (s.node === 'halves' || s.node === 'late') s.t = 0;
        doorLeft();
        if (open2()) r.cue = STORY.cue;
      }
      paper({ turn });
      return true;
    },
    sawPage() {
      r.cue = F().readLetter ? Infinity : r.cue;
      if (s.node === 'halves') go('spread');
      mark('sawPage');
      return true;
    },
    sendPage() {
      if (s.node === 'late') r.sentLate = true; else go('page');
      say('me.page');
      mark('toldL');
      return true;
    },
    layLetter() {
      if (r.reading) ACTS.letterDown();
      go('lay');
      s.paper.letter = 'lamp';
      paper();
      return true;
    },
    unlayLetter() { s.paper.letter = 'env'; paper(); return true; },
    takeMoney() { s.paper.money = 'out'; r.touched = true; paper(); return true; },
    returnMoney() { s.paper.money = 'in'; paper(); return true; },
    haggle() { say('me.haggle'); r.head = null; return true; },
    sold() { say('me.sold'); return go('sold'); },
    doorTried() { r.touched = true; if (s.node === 'last') go('rattle'); return true; },
    doorClosed: () => go('shut'),
    doorOpened: () => go('open'),
    turned() { s.turned++; return true; },
  };
  function act(name, data = {}) {
    if (!ACTS[name] || !can(name, data.id)) return false;
    const ok = ACTS[name](data);
    settle();
    save();
    return ok;
  }
  /** Nach jeder Änderung: Antworten neu anbieten, ab und zu speichern */
  function settle(dt = 0) {
    const ids = chips();
    const key = ids.join();
    if (key !== r.chips) {
      const had = r.chips.split(',');
      r.chips = key;
      emit('chips', { thread: 'l', ids });
      for (const id of ['haggle', 'sold']) if (ids.includes(id) && !had.includes(id)) { emit('cue', { id: 'phone' }); if (id === 'sold') doorLeft(); }
    }
    if (s.node !== 'offer' && !queue().length) typing(null);
    r.saved += dt;
    if (r.saved > 2) save();
  }

  return {
    get node() { return s.node; }, get t() { return s.t; }, get flags() { return s.flags; }, get paper() { return s.paper; }, get log() { return s.log; },
    get state() { return s; }, get done() { return s.done; }, get next() { return s.next; }, get playing() { return r.playing; },
    /** Die Uhr könnte laufen: Bildschirm wach halten */
    get running() { return !s.done; },
    lCalls: () => lCalls(s.flags),
    room: () => room(s),
    /** Hope ist draussen: Marke auf «Wo ist?» erst ab `evenings` */
    get badge() { return !HOME.includes(s.node) && !['offer', 'self', 'nils', 'silent'].includes(s.node) && room(s).hope === 'out'; },
    thread: (name) => bubbles(s.log, name),
    unread: (name) => bubblesIn(name) - s.read[name],
    chips, can, act, tick,
    on(fn) { subs.add(fn); return () => subs.delete(fn); },
    sceneDone(id, reason = 'end') {
      if (r.playing !== id) return false;
      if (reason === 'later' && (r.laters[id] ?? 0) < STORY.later) { // «nicht jetzt»: zurück in die Schlange
        r.laters[id] = (r.laters[id] ?? 0) + 1;
        Object.assign(r, { playing: null, due: 0, desk: 0 });
        return true;
      }
      if (reason === 'skip') s.skips++;
      finish(false);
      settle();
      save();
      return true;
    },
    /** Nach dem Verdrahten: alle zeigen den gespeicherten Stand */
    restore() { r.chips = ''; emit('restore', {}); settle(); save(); },
    /** In einem anderen Tab ging es weiter: dessen Stand gilt */
    reload() { s = load(); r = runtime(); this.restore(); emit('node', { id: s.node, prev: null }); },
    /** Zum Testen an eine Stelle springen, mit allem, was bis dahin geschrieben steht. flags: { who, read, page, told, lamp, money, mat, beep, end } */
    jump(node, flags = {}) {
      if (!nodeOf(node)) return false;
      s = jumped(node, flags, hour());
      r = runtime();
      this.restore();
      emit('node', { id: s.node, prev: null });
      return true;
    },
    reset() { s = fresh(); r = runtime(); emit('reset', {}); this.restore(); emit('node', { id: s.node, prev: null }); },
  };
}

const ROUTE = ['start', 's1', 'offer', 'who', 'evenings', 'knock', 'letter', 'halves', 'last', 'ret', 'door'];
function jumped(node, { who = 'silent', read, page, told, lamp, money, mat, beep, end, next, weighed, mouse, liked } = {}, hour) {
  const s = fresh();
  Object.assign(s.flags, { weighed: !!weighed, mouse: !!mouse, liked: !!liked });
  const at = { self: 'who', nils: 'who', silent: 'who', tracker: 'evenings', page: 'halves', drawn: 'halves', laid: 'halves', late: 'last', lateletter: 'door' }[node] ?? node;
  const i = ROUTE.includes(at) ? ROUTE.indexOf(at) : ROUTE.length;
  const past = (n) => i > ROUTE.indexOf(n);
  const letter = past('knock') && !!(read || page || told || lamp || money || ['halves', 'page', 'drawn', 'laid', 'late', 'lateletter'].includes(node));
  const over = i === ROUTE.length;
  const say = (n) => s.log.push(...script(n, s, hour).filter((l) => !said(s.log, baseOf(l.id)) && !l.only).map((l) => l.id));
  if (past('s1')) say('s1');
  if (past('offer')) {
    s.flags.who = ['self', 'nils', 'silent'].includes(node) ? node : who;
    if (s.flags.who !== 'silent') s.log.push(`me.${s.flags.who}`);
  }
  if (past('who')) {
    s.flags.knowsMat = s.flags.who === 'nils' && !!mat;
    if (s.flags.knowsMat) script('nils', s, hour).slice(0, 4).forEach((l) => s.log.push(l.id));
    if (s.flags.knowsMat) s.log.push('me.mat');
    say(s.flags.who);
  }
  if (past('evenings')) say('evenings');
  if (past('evenings') && beep) { s.flags.beeped = true; s.log.push('l.beep'); }
  if (past('knock')) s.paper.env = letter ? 'open' : 'floor';
  Object.assign(s.flags, { readLetter: letter, sawBack: letter, sawPage: !!(page || told || node === 'page') });
  if (letter && past('knock')) {
    if (told || node === 'drawn') { s.flags.toldL = true; s.flags.sawPage = true; s.log.push('me.page'); if (past('halves')) s.log.push('l.washing', 'l.yard', `l.knew.${s.flags.who === 'self' ? 'nils' : 'you'}`); }
    if (lamp || node === 'laid') s.paper.letter = 'lamp';
    if (money) s.paper.money = 'out';
  }
  if (past('last')) say('last');
  if (past('ret')) { s.flags.toldNils = s.paper.letter === 'lamp'; s.flags.kept = !s.flags.toldNils && !s.flags.toldL; }
  if (over) {
    say('door');
    s.flags.end = { s_closed: 'closed', s_across: 'across', closed: 'closed', open: 'opened', sold: 'sold', threshold: 'across' }[node] ?? (end === 'sold' ? 'sold' : 'opened');
    if (s.flags.end === 'sold') { Object.assign(s.flags, { readLetter: true, sawBack: true }); Object.assign(s.paper, { env: 'open', money: 'out' }); s.log.push('me.sold'); }
  }
  s.node = node;
  if (over && next) { s.log.push(...pending(s, hour).map((l) => l.id)); Object.assign(s, { done: true, next: true, endedAt: Date.now() }); }
  return s;
}
