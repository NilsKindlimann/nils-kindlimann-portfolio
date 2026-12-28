// Verdrahtung von «Nach neun»: übersetzt, was die Geschichte meldet (story.js), in Tür, Hope, Papier, Filme und Mitteilungen,
// und sagt ihr in jedem Bild, wo der Besucher gerade ist. main.js reicht nur Kamera, Handy und Lampe herein.
import { nodeOf } from './story-graph.js';
import { createStory, KEY } from './story.js';
import { STORY, tempoOf, createCalm, deskFree } from './story-clock.js';
import { createTap } from './story-tap.js';
import { createNotice } from './notice.js';
import { createTitle } from './story-title.js';
import { createWakeLock } from './wake-lock.js';
import { createDoor, createDoorTurn, DOOR_AT } from './story-door.js';
import { createProps } from './story-props.js';
import { createHopeHome } from './hope-home.js';
import { createPaper } from './story-paper.js';
import { createScenes } from './story-scenes.js';
import { createSound } from './story-sound.js';
import { createFurniture } from './story-furniture.js';
import { createFind } from './story-find.js';
import { online } from './story-clips.js';
import { sound as desk } from './audio/sound.js';
import { tr } from './i18n.js';

const PICTURES = { 'mira-lamp': `${import.meta.env.BASE_URL}story/mira-lamp.webp` }; // Kennung → Adresse
const THREADS = ['l', 'mira'];
const JUMP = ['who', 'read', 'page', 'told', 'lamp', 'money', 'mat', 'beep', 'end', 'next', 'weighed', 'mouse', 'liked'];

/**
 * where()     → { open: was offen ist oder null, story: 'l' | 'mira' | 'list' | 'home' | 'find' | 'page' | 'letter' | null }
 * blockers()  → Felder von deskFree (story-clock.js) · active(): Tab sichtbar, Besucher da, Einstieg vorbei
 * phone       { focused(), open(thread), clips(), buzz(), notice({ title, text } | null) } · back(): Offenes weglegen
 * film        { begin(), end(), camera(v), live(), fade(), light(an), dim(k) } für die Szenen
 * view        { rig, chair(), lookMode(), overview, seat() } für den Blick zur Tür · parts: roomDetail.door
 */
export function createStoryWire({ query, store, renderer, scene, camera, objects, mobile, reduced, where, blockers, active, phone, back, film, view, parts, covered, title: showTitle = () => {}, peek = () => {} }) {
  const touch = matchMedia('(pointer: coarse)').matches;
  let wake = null;
  const story = createStory(store, { shortStart: () => touch && !wake?.supported });
  wake = createWakeLock({ wanted: () => story.running && active() });
  const tempo = tempoOf(query);
  const sound = createSound({ camera, desk });
  const calm = createCalm();
  const free = () => deskFree(state());
  // Mitteilungen und Knöpfe brauchen nur die Übersicht: ein Finger auf dem Bild oder ein drehender Stuhl nimmt sie nicht weg
  const atDesk = () => { const s = state(); return !['focus', 'dialog', 'film', 'intro', 'hidden'].some((k) => s[k]) && !paper.view && !find.view; };
  const find = createFind();
  const tap = createTap({ camera, free: atDesk, covered });
  const title = createTitle();
  const turn = createDoorTurn({ ...view, mobile, calm: reduced }); // chair und lookMode als Funktionen: main.js baut sie erst nach der Geschichte
  let turningT = 0; // der Blick dreht gerade zur Tür: die Zeit wartet schon
  const toDoor = () => { turningT = 4; return turn.turn(); };
  const door = createDoor({
    parts, camera, movable: () => story.can('door'), calm: reduced, play: sound.play,
    on: { tried: () => story.act('doorTried'), closed: () => story.act('doorClosed'), opened: () => story.act('doorOpened') },
    turn: () => toDoor(), needsTurn: () => mobile() || pointing, // am Desktop erst, wenn L. nach der Tür gefragt hat
  });
  const props = createProps({ scene, parts, door, calm: reduced, play: sound.play, on: { flatDoor: () => paper.fetch() } });
  const { stair } = props;
  const hope = createHopeHome({ scene, camera, objects, reduced });
  const paper = createPaper({ story, tap, scene, camera, objects, renderer, store, reduced, hope, door, play: sound.play, home: () => turn.home(), light: (on) => film.light(on), blocked: () => !free() || !active() });
  const furniture = createFurniture({
    scene, camera, parts, objects, calm: reduced, play: sound.play, music: desk.music, title: showTitle, peek,
    onOpen: () => story.act('opened', { id: 'furniture' }), // zusammen nur ein Ding: wer stöbert, soll nicht mitten darin den Film bekommen
    onFind(id) { find.show(id); story.act('found', { id: id === 'pass' ? 'weighed' : id }); },
  });
  [...door.taps, ...props.taps, ...furniture.taps].forEach(tap.add);
  const notice = createNotice({ onOpen: (thread) => (thread === 'reels' ? phone.clips() : phone.open(thread)), onLit: (on) => objects.phone.userData.setLit?.(on) });
  const arrow = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'story-arrow', ariaHidden: 'true' }));

  // ---------- Filme ----------
  let soft = false; // ein Film lief zu Ende: Hope ist schon dort oder dorthin unterwegs, und der Flügel schwingt noch aus
  let preview = false; // ?cut: nur ansehen, die Geschichte erfährt nichts davon
  const scenes = createScenes({
    hope, door, paper, props, stair, sound, objects, ...film, reduced, portrait: mobile,
    onStart() { desk.quiet(true); film.begin(); }, // im Film tritt die Musik zurück
    onEnd(id, why) { // die Kamera fährt noch zurück; film.end() folgt, wenn sie steht
      desk.quiet(false);
      soft = why === 'end'; // gilt auch für alles, was die Geschichte beim Weitergehen meldet
      if (preview) preview = false; else story.sceneDone(id, why);
      apply(true);
      soft = false;
    },
  });
  const state = () => ({ ...blockers(), film: scenes.active, held: tap.dragging || !!paper.view || !!find.view });

  // ---------- Was die Geschichte meldet ----------
  /** Zimmer und Papier auf den Stand bringen. force: auch wenn sich nichts geändert hat (ein Film hat umgestellt) */
  let shown = {};
  function apply(force = false) {
    const r = story.room();
    if (!(soft && hope.at === r.hope) && (force || r.hope !== shown.hope)) hope.place(r.hope);
    if (force || r.leaf !== shown.leaf || r.wedge !== shown.wedge) door.set({ leaf: r.leaf, wedge: r.wedge }, force && !soft);
    if (force || r.dot !== shown.dot) hope.dot(r.dot);
    shown = r;
    paper.show({ ...story.paper, note: story.next ? 2 : 1, end: story.next ? story.flags.end : null });
  }
  const text = (id) => tr(`story.${id}`);
  let buzzed = -Infinity;
  function buzz() { // mehrere Blasen auf einmal: das Handy brummt einmal
    if (performance.now() - buzzed < 900) return;
    buzzed = performance.now();
    // nach einem Film erst, wenn der Tisch wieder ins Bild kommt
    setTimeout(() => { phone.buzz(); sound.play('buzz', { at: objects.phone.position, level: 1 }); }, scenes.active ? 800 : 0);
  }
  const clip = (s) => (s.length > 34 ? `${s.slice(0, 33).trimEnd()}…` : s); // eine Zeile auf dem kleinen Bildschirm
  /** Sperrbildschirm des iPhones auf dem Tisch: die letzte ungelesene Zeile */
  function lockScreen() {
    const last = story.log.findLast((id) => THREADS.some((th) => id.startsWith(`${th}.`) && story.unread(th) > 0));
    phone.notice(last ? { title: tr(`story.ui.${last.split('.')[0]}`), text: clip(text(last).replace(/\s*\n\s*/g, ' ')) } : null);
  }
  // Zwei Fragen gehen an den Besucher. Ihre Mitteilung bleibt mit einem Knopf stehen, bis er antwortet oder die Zeit um ist,
  // und kommt wieder, wenn er zwischendurch etwas anderes angesehen hat.
  const ASKS = [
    { id: /^l\.offer2/, act: 'antworten', open: () => story.can('reply', 'self') },
    { id: /^l\.write/, act: 'antworten', open: () => story.can('sold') }, // das Geld liegt draussen
    { id: /^l\.wide/, act: 'zurTuer', open: () => story.can('door') && !door.glimpse(), once: () => door.glimpse(), onAct: () => toDoor() },
  ];
  /** Ist diese Zeile eine offene Frage? Dann stellen */
  function ask(id) {
    const q = ASKS.find((o) => o.id.test(id));
    if (!q?.open()) return false;
    notice.push({ thread: 'l', text: text(id), act: tr(`story.ui.${q.act}`), onAct: q.onAct, stay: q.open, over: q.once ?? (() => !q.open()) });
    return true;
  }
  let asked = 0;
  /** Eine offene Frage, die gerade niemand sieht, noch einmal stellen */
  function remind(t) {
    if (notice.busy || !atDesk() || !active()) { asked = 0; return; }
    if ((asked += t) < 1.5) return;
    asked = 0;
    const id = story.log.findLast((x) => ASKS.some((o) => o.id.test(x) && o.open()));
    if (id) ask(id);
  }
  const putAway = () => (paper.view ? paper.putDown() : back());
  let pointing = false; // L. hat geschrieben, dass die Tür offen steht
  let titleDue = false;
  // Das erste stille Video meldet das iPhone einmal, sobald gerade niemand schreibt. Die anderen zeigt nur die Marke am Symbol
  let posted = true;
  let quietT = 0;
  function post(t) {
    if (posted) return;
    const s = story.state;
    if (!s.next && !s.done && story.node !== 'offer' && nodeOf(story.node).kind !== 'scene' && online(s).length && atDesk() && active() && !notice.busy) quietT += t;
    else quietT = 0;
    if (quietT < 2.5) return;
    posted = true;
    sound.play('post', { at: objects.phone.position, level: 1 });
    notice.push({ thread: 'reels', text: text('reel.posted') });
  }
  let onStairs = 0; // ganz am Schluss: so lange brennt im Treppenhaus noch einmal Licht (s)
  const HANDLERS = {
    // neue Runde: die Herzen für hof.hinten gehören zur Geschichte und gehen mit
    reset() { try { const k = 'nk-reel-likes'; localStorage.setItem(k, JSON.stringify((JSON.parse(localStorage.getItem(k)) ?? []).filter((id) => !String(id).startsWith('hof-')))); } catch { /* kein Speicher */ } },
    restore() {
      notice.clear();
      title.hide();
      titleDue = false;
      onStairs = 0;
      stair.light(false);
      pointing = story.log.some((id) => id.startsWith('l.wide'));
      posted = !['start', 's1', 'offer', 'self', 'nils', 'silent', 'evenings'].includes(story.node);
      find.close();
      apply(true);
      lockScreen();
    },
    node({ id, prev }) {
      notice.hint(null);
      if (nodeOf(id).kind !== 'scene') apply(!!prev && nodeOf(prev).kind === 'scene');
      if (prev === 'door' || prev === 'lateletter') turn.home();
    },
    message({ thread, id, from, plot, img }) {
      if (from === 'me' || from === 'sys') return;
      if (id === 'mira.gone' || id === 'mira.back') sound.play('ladder', { at: DOOR_AT, level: 1.4 });
      if (id === 'l.year' || id === 'l.hungry' || id === 'l.box') sound.play('tape', { at: DOOR_AT, level: 1.2 });
      lockScreen();
      if (phone.focused()) return; // dort zeigt iOS die Zeile selbst
      buzz();
      if (!ask(id) && plot) notice.push({ thread, text: text(id), img: PICTURES[img] ?? null });
    },
    read: lockScreen,
    flag({ name }) { if (name === 'beeped') sound.play('beep', { at: DOOR_AT, level: 1.6 }); },
    paper: () => apply(),
    scene: ({ id, variant, quiet, max, later }) => { if (!quiet) scenes.play({ id, variant, max, later }); },
    cue({ id }) {
      if (id === 'pages') paper.cue();
      if (id === 'phone' && !phone.focused()) buzz();
      if (id === 'arrow') pointing = true;
    },
    putDown() { if (phone.focused()) back(); },
    hint: () => notice.hint(tr('story.ui.weiter'), putAway),
    title: () => { titleDue = true; },
    done: () => wake.sync(),
  };
  story.on((m) => HANDLERS[m.type]?.(m));

  /** Zeigt der Pfeil am Handy nach links oder rechts zur Tür? */
  function point() {
    const on = pointing && story.can('door') && !door.glimpse();
    document.body.classList.toggle('door-arrow', on);
    if (!on) return;
    const e = camera.matrixWorld.elements; // Spalte 0: rechts
    const side = (DOOR_AT[0] - camera.position.x) * e[0] + (DOOR_AT[1] - camera.position.y) * e[1] + (DOOR_AT[2] - camera.position.z) * e[2];
    arrow.classList.toggle('right', side > 0);
    arrow.textContent = side > 0 ? '›' : '‹';
  }
  // Zweiter Tab: ging es dort weiter, während dieser verdeckt war, gilt der neuere Stand
  let stale = false;
  addEventListener('storage', (e) => { if (e.key === KEY && e.newValue && document.hidden) stale = true; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !stale) return;
    stale = false;
    scenes.cut();
    story.reload();
  });
  let wakeT = 0;
  return {
    story, tap, scenes, hope, door, props, furniture, find, paper, notice, tempo, sound, pictures: PICTURES,
    /** Drehstuhl und Handy-Blick stehen still, wo der Türflügel liegt; dazu eine Raststelle vor der Tür */
    veto: (x, y) => door.held || door.hit(x, y, 4),
    rest: () => (story.can('door') ? turn.yaw() : null),
    /** Hope liegt auf ihrer Matte: streicheln, schnurren, schlafen */
    get home() { return story.room().hope === 'mat' && !scenes.active; },
    update(dt) {
      const t = dt * tempo;
      const w = where();
      const open = paper.view ?? find.view ?? w.open;
      calm.tick(t, state());
      const ok = free();
      if (!preview) story.tick(t, { open, story: paper.view === 'letter' ? 'letter' : w.story, free: ok, calm: calm.t, visible: active(), leafHeld: door.held || door.busy, doorInView: !open && (door.glimpse() || (turningT = Math.max(0, turningT - t)) > 0) });
      if (notice.hinting && !open) notice.hint(null);
      notice.tick(t, atDesk());
      remind(t);
      post(t);
      if (titleDue && ok && !notice.busy) { titleDue = false; sound.play('shutter', { level: 1 }); title.show(); stair.light(true); onStairs = 9.7; /* wie im Film «Unter der Tür» */ }
      if (onStairs > 0 && (onStairs -= t) <= 0) stair.light(false);
      title.tick(t);
      point();
      tap.tick();
      hope.tick(dt);
      door.yieldTo(hope.lean); // der Flügel weicht ihr aus und lehnt sich an sie
      door.tick(dt);
      props.tick(dt);
      furniture.tick(dt);
      paper.tick(dt);
      if ((wakeT += dt) > 5) { wakeT = 0; wake.sync(); }
    },
    /** Nach der Kamera des Tisches: die Szene legt sich darüber */
    film: (dt) => scenes.tick(dt * tempo),
    relayout() { scenes.cut(); hope.relayout(); paper.relayout(); },
    /** Einmal, wenn alles verdrahtet ist: gespeicherter Stand oder Sprung aus der Adresse (?story=…) */
    start() {
      const to = query.get('story');
      if (to === 'reset') return story.reset();
      if (to && story.jump(to, Object.fromEntries(JUMP.filter((k) => query.has(k)).map((k) => [k, query.get(k)])))) return undefined;
      return story.restore();
    },
    /** ?cut=<Szene>&v=<Variante> */
    cut() {
      const id = query.get('cut');
      if (nodeOf(id)?.kind !== 'scene') return;
      preview = true;
      scenes.play({ id, variant: query.get('v'), max: nodeOf(id).sec, later: false });
    },
  };
}
