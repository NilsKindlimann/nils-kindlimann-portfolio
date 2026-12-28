// Alles Papier von «Nach neun»: Nils' Zettel, der Umschlag, L.s Brief, das Geld, der Knopf an der Doppelseite «Von hinten» und
// beim nächsten Besuch der zweite Zettel und das Foto. Kleine Dinge auf dem Tisch; gelesen wird in der Hand (letter.js).
// Was gilt, sagt die Geschichte (show). Hier wird nur gelegt, gezeigt und gemeldet, was der Besucher tut (story.act).
import * as THREE from 'three';
import { ROOM } from './models/room-size.js';
import { layoutName } from './layout.js';
import { SKETCH_BOOKS } from './content.js';
import { canvasTex, wrapText, rng } from './models/util.js';
import { createReader } from './letter.js';
import { noteParts, struck } from './story-note.js';
import { createPrint } from './story-print.js';
import { tr } from './i18n.js';

const { FLOOR, BACK } = ROOM;
const text = (id) => tr(`story.${id}`);
const KEY = 'nk-story-paper-v1'; // welche Zettel schon gelesen sind: der Knopf dafür verschwindet dann

// Plätze [x, y, z, Drehung, Grösse]. Der Umschlag liegt zwischen Block und rotem Buch, der Zettel neben dem iPhone,
// das Foto an der Lampe; am Handy sitzt dort Hope davor, darum lehnt es am Fuss des Monitors
const AT = {
  desktop: {
    note: [-0.44, 0.001, 0.235, 0.13, 1.25], env: [0.445, 0.0015, 0.335, 0.08, 1], letter: [0.435, 0.004, 0.35, -0.06, 0.86],
    lamp: [-0.175, 0.0012, -0.2, 0.16, 1], money: [-0.135, 0.001, 0.12, -0.5, 1], print: [-0.115, 0, -0.4, 0.2, 1],
  },
  mobile: {
    note: [-0.178, 0.001, 0.462, 0.1, 0.84], env: [0.2, 0.0015, 0.385, 0.14, 0.86], letter: [0.2, 0.004, 0.41, -0.04, 0.68],
    lamp: [-0.27, 0.0012, -0.085, 0.3, 0.62], money: [0.105, 0.001, 0.29, 0.5, 0.8], print: [0.15, 0, -0.27, -0.12, 0.82],
  },
};
const DOOR_X = 2.5; // Umschlag an der Wohnungstür: Mitte, und wie weit er im Zimmer liegt
const LIES = BACK - 0.26;
const SERIF = "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Noto Serif', Georgia, serif";
const SANS = "'Avenir Next', Avenir, 'Segoe UI', Roboto, sans-serif";
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Papierfläche: Farbe, Licht zum Rand, ein paar Fasern */
function sheet(ctx, w, h, color, seed) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < 900; i++) { ctx.fillStyle = `rgba(110,84,50,${r() * 0.07})`; ctx.fillRect(r() * w, r() * h, 1 + r() * 5, 1); }
}
const fold = (ctx, x, y, w, h) => { ctx.fillStyle = 'rgba(80,58,30,.22)'; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(255,253,244,.6)'; ctx.fillRect(x - (h > w ? 2 : 0), y - (w > h ? 2 : 0), w, h); };

/** story, tap, scene, camera, objects · renderer: für das Foto · home(): wieder nach vorn zum Tisch · light(an): Tischlampe · hope, door: Modell fürs Foto */
export function createPaper({ story, tap, scene, camera, objects, renderer = null, reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches, home = () => {}, light = () => {}, play = () => {}, hope = null, door = null, store = null, blocked = () => false }) {
  const root = new THREE.Group();
  root.name = 'story-paper';
  scene.add(root);
  const reader = createReader({ reduced });
  const print = createPrint({ story, scene, renderer, hope, door, store, blocked });
  const paperMat = (tex, o = {}) => new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.07, ...o });
  const plane = (w, h, mat, up = true) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(up ? -Math.PI / 2 : Math.PI / 2), mat); m.castShadow = m.receiveShadow = true; return m; };
  const spots = () => AT[layoutName()];

  // ---------- Zettel ----------
  const noteTex = canvasTex(740, 525);
  const note = new THREE.Group();
  { // einmal gefaltet: die Mitte steht einen Hauch hoch
    const g = new THREE.PlaneGeometry(0.148, 0.105, 12, 1).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, 0.0035 * Math.max(0, 1 - Math.abs(p.getX(i)) / 0.074));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, paperMat(noteTex.tex, { side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    note.add(m);
  }
  let noteKey = '';
  function drawNote(n) {
    const rows = noteRows(n);
    const key = rows.map((r) => r.join(' ')).join('|');
    if (key === noteKey) return;
    noteKey = key;
    const { ctx, tex, c } = noteTex;
    sheet(ctx, c.width, c.height, '#f0ede1', 5);
    ctx.fillStyle = 'rgba(100,130,165,.34)';
    for (let x = 9; x < c.width; x += 25) ctx.fillRect(x, 0, 1.5, c.height);
    for (let y = 9; y < c.height; y += 25) ctx.fillRect(0, y, c.width, 1.5);
    ctx.fillStyle = '#4a4843';
    ctx.font = `500 25px ${SANS}`;
    let y = 60;
    for (const r of rows) y = wrapText(ctx, r.join(' ').replaceAll('~~', ''), 48, y, 650, 50 * (rows.length > 6 ? 0.92 : 1));
    fold(ctx, c.width / 2, 0, 2, c.height);
    tex.needsUpdate = true;
  }
  const noteRows = (n) => (n === 2 ? noteParts(story.flags).map((r) => r.map((id) => text(`note2.${id}`))) : text('note1.body').split('\n').map((l) => [l]));
  const noteFiles = (n) => (n === 2 ? noteParts(story.flags).flat().map((id) => `zettel-2-${id.replace('.', '-')}`) : ['zettel-1']);

  // ---------- Umschlag (C6) ----------
  const EW = 0.162;
  const EH = 0.114;
  const front = canvasTex(648, 456);
  const rear = canvasTex(648, 456);
  const flapTex = canvasTex(324, 128);
  const env = new THREE.Group();
  const shell = new THREE.Group(); // dreht sich um: Adresse oben oder Klappe oben
  env.add(shell);
  const addr = plane(EW, EH, paperMat(front.tex));
  addr.position.y = 0.0009;
  const backside = plane(EW, EH, paperMat(rear.tex), false);
  backside.position.y = -0.0009;
  const flap = new THREE.Mesh(new THREE.BufferGeometry(), paperMat(flapTex.tex, { side: THREE.DoubleSide }));
  { // Klappe: ein Dreieck an der oberen Kante, in der offenen Lage nach hinten umgelegt
    const g = flap.geometry;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-EW / 2, 0, 0, EW / 2, 0, 0, 0.012, 0, -0.058, -0.012, 0, -0.058], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.57, 1, 0.43, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
  }
  flap.castShadow = flap.receiveShadow = true;
  const edge = new THREE.Group(); // gefaltete Kante der Noten im offenen Umschlag
  const bills = [['#93a28f', 0], ['#a99490', 0.004]].map(([c, z], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.0006, 0.02), new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
    m.position.set(0.026 + i * 0.004, 0.0004 + i * 0.0007, z - EH / 2 - 0.004);
    m.rotation.y = i ? 0.05 : -0.03;
    m.castShadow = m.receiveShadow = true;
    edge.add(m);
    return m;
  });
  shell.add(addr, backside);
  env.add(flap, edge);
  sheet(rear.ctx, 648, 456, '#dccfb5', 9);
  rear.ctx.strokeStyle = 'rgba(96,70,38,.38)';
  rear.ctx.lineWidth = 2.5;
  rear.ctx.beginPath();
  for (const s of [0, 648]) { rear.ctx.moveTo(s, 0); rear.ctx.lineTo(324, 250); rear.ctx.moveTo(s, 456); rear.ctx.lineTo(324, 232); }
  rear.ctx.stroke();
  sheet(flapTex.ctx, 324, 128, '#d2c3a5', 12);
  let who = '';
  function address() {
    const key = `env.${story.flags.who ?? 'silent'}`;
    if (who === text(key)) return;
    who = text(key);
    const { ctx, tex, c } = front;
    sheet(ctx, c.width, c.height, '#e2d7bf', 7);
    ctx.fillStyle = '#262c42';
    ctx.textAlign = 'center';
    ctx.font = `400 ${who.length > 14 ? 56 : 78}px ${SERIF}`;
    wrapText(ctx, who.replace('. ', '.\n'), c.width / 2, who.length > 14 ? 215 : 252, 560, 72);
    ctx.textAlign = 'left';
    tex.needsUpdate = true;
  }
  /** offen: Klappe oben, Mündung vom Besucher weg */
  function setOpen(on) {
    shell.rotation.z = on ? Math.PI : 0;
    shell.position.y = 0.001;
    flap.visible = edge.visible = on;
    flap.position.set(0, 0.0015, -EH / 2);
  }

  // ---------- Brief auf dem Tisch: immer die Liste oben ----------
  const letterTex = canvasTex(592, 840);
  {
    const { ctx, c, tex } = letterTex;
    sheet(ctx, c.width, c.height, '#f1e8d6', 3);
    ctx.fillStyle = '#2a3048';
    ctx.font = `400 27px ${SERIF}`;
    let y = 110;
    text('letter.back').split('\n').forEach((l, i) => { y = wrapText(ctx, l, 66, y, 470, 40) + (i ? 22 : 34); });
    fold(ctx, 0, c.height / 2, c.width, 2);
    tex.needsUpdate = true;
  }
  const letter = new THREE.Group();
  {
    const g = new THREE.PlaneGeometry(0.148, 0.21, 1, 16).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = Math.abs(p.getZ(i)) / 0.105; p.setY(i, 0.0062 * z * z); } // der Falz drückt die Mitte auf den Tisch
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, paperMat(letterTex.tex, { side: THREE.DoubleSide }));
    m.castShadow = m.receiveShadow = true;
    letter.add(m);
  }

  // ---------- Geld: ein gefaltetes Bündel, ohne erkennbares Bild ----------
  const money = new THREE.Group();
  [['#93a28f', 0.05], ['#9aa694', -0.04], ['#a99490', 0.12]].forEach(([c, r], i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07 - i * 0.004, 0.0009, 0.064 - i * 0.003), new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 }));
    m.position.y = 0.0006 + i * 0.0014;
    m.rotation.set(0, r, i ? 0.012 : 0);
    m.castShadow = m.receiveShadow = true;
    money.add(m);
  });

  // ---------- Foto an der Lampe ----------
  const photo = new THREE.Group();
  const photoCard = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.108, 0.0012), new THREE.MeshStandardMaterial({ color: '#ece7dc', roughness: 0.7 }));
  const photoTex = canvasTex(480, 360);
  const photoMat = new THREE.MeshStandardMaterial({ map: photoTex.tex, roughness: 0.45, emissive: '#ffffff', emissiveMap: photoTex.tex, emissiveIntensity: 0.1 });
  const photoPic = new THREE.Mesh(new THREE.PlaneGeometry(0.118, 0.0885), photoMat);
  photoPic.position.set(0, 0.0045, 0.0008);
  photoCard.add(photoPic);
  photoCard.position.set(0, 0.0525, 0);
  photoCard.rotation.x = -0.21;
  photoCard.castShadow = photoCard.receiveShadow = true;
  photo.add(photoCard);

  const props = { note, env, letter, money, print: photo };
  for (const g of Object.values(props)) { g.visible = false; g.traverse((m) => { m.raycast = () => {}; }); root.add(g); }
  setOpen(false);

  // ---------- Legen und bewegen ----------
  const moves = new Map(); // Ding → { from, to, t, T, up, done }
  const pose = (g) => [g.position.x, g.position.y, g.position.z, g.rotation.y, g.scale.x];
  function lay(g, p) { moves.delete(g); g.position.set(p[0], p[1], p[2]); g.rotation.y = p[3]; g.scale.setScalar(p[4]); }
  function carry(g, to, { T = 0.8, up = 0.12, from = pose(g), done } = {}) {
    g.visible = true;
    if (reduced()) { lay(g, to); done?.(); return; }
    lay(g, from);
    moves.set(g, { from, to, t: 0, T, up, done });
  }
  const floorAt = (k) => [DOOR_X, FLOOR + 0.004, BACK + 0.075 + (LIES - BACK - 0.075) * k, Math.PI + 0.16 * k * k, 1];

  let state = null;
  let shown = {}; // was zuletzt gelegt wurde
  let hand = null; // was gerade in der Hand ist: sein Ding auf dem Tisch ist so lange weg
  /** Alles so hinlegen, wie die Geschichte es sagt. Beliebig oft, von jedem Stand aus */
  function show(s) {
    const was = state;
    state = { ...s };
    const next = s.note === 2;
    const P = spots();
    const env0 = next ? 'none' : s.env;
    const put = {
      note: P.note,
      env: env0 === 'none' ? null : env0 === 'floor' ? floorAt(1) : P.env,
      letter: env0 !== 'open' ? null : s.letter === 'lamp' ? P.lamp : P.letter,
      money: env0 === 'open' && s.money === 'out' ? P.money : null,
      print: next && s.end ? P.print : null,
    };
    if (env0 !== 'none') address();
    drawNote(s.note ?? 1);
    // Der Umschlag dreht sich erst um, wenn der Brief ihn verdeckt oder nichts gezeigt wird
    if (moves.get(env) == null) setOpen(env0 === 'open');
    bills.forEach((b) => { b.visible = s.money === 'in'; });
    const kind = (k) => ({ env: env0, letter: s.letter, money: s.money, note: s.note, print: s.end }[k]) + layoutName();
    for (const [k, g] of Object.entries(props)) {
      const to = put[k];
      const old = shown[k];
      shown[k] = to && kind(k);
      if (!to || hand === k) { moves.delete(g); g.visible = false; continue; }
      if (old === shown[k]) { g.visible = true; if (!moves.has(g)) lay(g, to); continue; }
      if (was && k === 'env' && was.env === 'floor' && env0 === 'desk') {
        play('paper', { at: g.position, level: 0.7 });
        carry(g, to, { T: 1.35, up: 0.5, done: () => setOpen(false) });
      } else if (was && old && k === 'letter') carry(g, to, { T: 0.75 });
      else if (was && k === 'money' && !old) { const e = P.env; carry(g, to, { T: 0.7, up: 0.07, from: [e[0] + 0.03, 0.006, e[2] - 0.05, e[3], to[4]] }); } else { lay(g, to); g.visible = true; }
    }
    if (next && s.end) print.want();
    if (s.letter === 'lamp' && env0 === 'open' && (!was || was.letter !== 'lamp')) light(true);
    reader.sync();
  }

  // ---------- In die Hand nehmen ----------
  const v = new THREE.Vector3();
  function onScreen(k) {
    const g = props[k];
    const p = g.visible || hand === k ? v.fromArray(where(k)) : v.set(0, 0, 0.5);
    p.project(camera);
    if (p.z > 1 || Math.abs(p.x) > 1.4) return { x: innerWidth / 2, y: innerHeight * 1.1 };
    return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
  }
  function where(k) {
    const P = spots();
    if (k === 'letter') return (story.paper.letter === 'lamp' ? P.lamp : P.letter).slice(0, 3);
    if (k === 'print') return [P.print[0], 0.05, P.print[2]];
    return P[k].slice(0, 3);
  }
  const take = (k) => { hand = k; if (state) show(state); };
  const putBack = () => { hand = null; if (state) show(state); };

  function openNote() {
    const n = state?.note ?? 1;
    const at = onScreen('note');
    take('note');
    seen[n] = true;
    save();
    reader.note({ at, rows: noteRows(n), files: noteFiles(n), on: { close: () => reader.leave({ at: onScreen('note') }), done: putBack } });
  }
  function openPrint() {
    const src = print.url;
    if (!src) return;
    const at = onScreen('print');
    take('print');
    reader.print({ at, src, caption: text(`print.${state.end}`), on: { close: () => reader.leave({ at: onScreen('print') }), done: putBack } });
  }
  function openLetter() {
    const first = story.paper.env !== 'open';
    const at = first ? onScreen('env') : onScreen('letter');
    hand = 'letter';
    if (first && !story.act('openEnvelope')) { hand = null; return; }
    show({ ...state, ...story.paper });
    play('paper', { at: env.position, level: 0.8 });
    let down = false; // schon hingelegt
    reader.letter({
      at, back: !first,
      state: () => ({
        lay: story.can('layLetter') || story.can('unlayLetter'), laid: story.paper.letter === 'lamp',
        money: story.can('takeMoney') ? 'in' : story.can('returnMoney') ? 'out' : 'none', fixed: story.paper.money === 'in',
      }),
      on: {
        back: () => story.act('letterBack'),
        // Das Blatt geht gleich in den Lichtkreis: man soll sehen, wo es liegt
        lay() { const turnFirst = !story.flags.sawBack; down = true; story.act('layLetter'); reader.leave({ at: onScreen('letter'), turnFirst }); },
        unlay: () => story.act('unlayLetter'),
        money(out) { story.act(out ? 'takeMoney' : 'returnMoney'); play('paper', { at: env.position, level: 0.4 }); },
        close() {
          const turnFirst = !story.flags.sawBack;
          if (!down) { down = true; story.act('letterDown'); }
          reader.leave({ at: onScreen('letter'), turnFirst });
        },
        done: () => { if (!down) { down = true; story.act('letterDown'); } putBack(); },
      },
    });
  }
  let soon = 0; // der geholte Umschlag geht auf, sobald er auf dem Tisch liegt
  function fetch() {
    if (!story.can('fetchEnvelope')) return false;
    story.act('fetchEnvelope');
    home();
    return true;
  }

  // ---------- Antippen und Knöpfe ----------
  const seen = { 1: false, 2: false };
  try { Object.assign(seen, JSON.parse(store?.getItem(KEY) ?? '{}')); } catch { /* unlesbar: der Knopf kommt noch einmal */ }
  function save() { try { store?.setItem(KEY, JSON.stringify(seen)); } catch { /* gesperrt */ } }
  const at = (g) => () => g.position;
  const lies = (g) => g.visible && !moves.has(g);
  const alive = () => state && state.note !== 2;
  tap.add({ id: 'note', at: at(note), radius: 0.075, button: 'notes.zettel', enabled: () => lies(note), onTap: openNote });
  tap.add({
    id: 'envelope', at: at(env), radius: 0.11, button: 'story.ui.umschlag', enabled: () => alive() && lies(env),
    onTap: () => { if (state.env === 'floor') { fetch(); soon = 4; } else openLetter(); }, // vom Boden: holen und gleich öffnen
  });
  tap.add({ id: 'letter', at: at(letter), radius: 0.09, enabled: () => alive() && lies(letter), onTap: openLetter });
  tap.add({ id: 'money', at: at(money), radius: 0.045, label: 'story.ui.zuruecklegen', enabled: () => lies(money) && story.can('returnMoney'), onTap: () => story.act('returnMoney') });
  tap.add({ id: 'print', front: true, at: () => v.copy(photo.position).setY(0.055), radius: 0.07, button: 'notes.print', enabled: () => lies(photo) && !!print.url, onTap: openPrint });
  const chip = (id) => document.querySelector(`.story-bar [data-tap=${id}]`);
  const keysOnly = (id, on) => chip(id)?.classList.toggle('keys-only', on);

  // ---------- Doppelseite «Von hinten» ----------
  const bar = Object.assign(document.createElement('div'), { className: 'page-bar', hidden: true });
  const line = document.createElement('p');
  const send = Object.assign(document.createElement('button'), { type: 'button' });
  send.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m20 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.7-7.7"/></svg><span></span>';
  send.lastChild.textContent = text('ui.seite');
  line.setAttribute('role', 'status');
  bar.append(line, send);
  document.body.append(bar);
  let sentT = 0;
  send.addEventListener('click', () => { if (story.act('sendPage')) { sentT = 2.6; line.textContent = tr('book.sent'); } });
  const book = objects.sketchbook.userData;
  /** Liegt das rote Buch an der Doppelseite offen? */
  function onPage() {
    if (document.body.dataset.focus !== 'sketchbook') return false;
    const i = book.pageInfo();
    return !!SKETCH_BOOKS[i.book]?.spreads[i.step]?.clue;
  }
  const english = document.documentElement.lang === 'en';
  function pageBar(dt) {
    book.setMarked(story.flags.readLetter || !!story.next);
    const on = onPage();
    if (on !== (document.body.dataset.page === 'von-hinten')) { if (on) document.body.dataset.page = 'von-hinten'; else delete document.body.dataset.page; }
    if (!on) { bar.hidden = true; sentT = 0; return; }
    sentT = Math.max(0, sentT - dt);
    const can = story.can('sendPage');
    if (!sentT) {
      const more = state?.note === 2 ? [text('page.washing'), story.flags.toldL && text('page.yard')] : [];
      const say = `${text('page.week')}${more[0] ? ` ${more[0]}` : ''} ${english ? '/ ' : ''}${text('page.ask')}${more[1] ? ` ${more[1]}` : ''}`;
      if (line.textContent !== say) line.textContent = say; // auf Deutsch steht es im Bild: nur für Vorleseprogramme
    }
    line.classList.toggle('quiet', !sentT && !english);
    if (send.hidden === can) send.hidden = !can;
    bar.hidden = false;
  }

  // ---------- Luftzug ----------
  const cue = () => book.draught?.();

  story.on((m) => {
    if (m.type === 'restore') {
      if (reader.view) reader.leave({});
      if (story.node === 'start' && !story.log.length) { seen[1] = seen[2] = false; save(); print.clear(); }
      state = null;
      shown = {};
      moves.clear();
    }
    book.setPencil?.({ washing: story.next, yard: story.next && story.flags.toldL });
  });
  print.onReady((img) => { photoTex.ctx.drawImage(img, 0, 0, 480, 360); photoTex.tex.needsUpdate = true; });

  return {
    show, cue, fetch,
    envelope: {
      /** Film «Unter der Tür»: 0 = noch im Treppenhaus, 0.5 = steckt halb unter der Tür, 1 = liegt im Zimmer · lit: 1 = der helle Türspalt fällt darauf */
      slide(k, lit = 0) { address(); setOpen(false); env.visible = true; lay(env, floorAt(k)); addr.material.emissiveIntensity = 0.07 + 0.4 * lit; },
    },
    /** Der Knopf für ein Ding: 'note' | 'envelope' | 'print' */
    chip,
    get view() { return reader.view; },
    /** Aus der Hand legen (Hinweis «Am Tisch geht es weiter») */
    putDown: () => reader.ask(),
    relayout() { if (state) { shown = {}; show(state); } },
    print,
    tick(dt) {
      for (const [g, m] of moves) {
        m.t = Math.min(1, m.t + dt / m.T);
        const k = ease(m.t);
        const p = m.from.map((a, i) => a + (m.to[i] - a) * k);
        g.position.set(p[0], p[1] + m.up * 4 * k * (1 - k), p[2]);
        g.rotation.y = p[3];
        g.scale.setScalar(p[4]);
        if (m.t >= 1) { moves.delete(g); lay(g, m.to); m.done?.(); }
      }
      keysOnly('note', !!seen[state?.note ?? 1]);
      keysOnly('envelope', state?.env === 'open');
      keysOnly('print', true);
      pageBar(dt);
      print.tick(dt);
      if (soon > 0) {
        soon -= dt;
        if (state.env === 'desk' && lies(env) && !blocked() && !reader.view) { soon = 0; openLetter(); }
      }
    },
  };
}
