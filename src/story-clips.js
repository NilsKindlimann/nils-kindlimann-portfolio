// «hof.hinten»: das zweite Zuhause, von der anderen Seite des Hofs gefilmt. Kurze Videos ohne Ton und fast ohne Worte, sie liegen
// zwischen Nils' Reels. Wer sie nicht findet, verpasst keine Handlung: die Bildlegenden sind die Zeiten aus Hopes Halsband.
// Alles wird gezeichnet (klein und körnig wie ein altes Handy), es gibt keine Videodateien und kein echtes Konto.
import { said } from './story-lines.js';

export const HANDLE = 'hof.hinten';
/** Reihenfolge, in der sie erscheinen. when(s): ab wann es das Video gibt */
export const CLIPS = [
  { id: 'saucer', when: (s) => said(s.log, 'l.offer2') || said(s.log, 'sys.unsent') },
  { id: 'door', when: (s) => said(s.log, 'mira.gone') },
  { id: 'dots', when: (s) => said(s.log, 'mira.dots') && !['evenings', 'tracker'].includes(s.node) },
  { id: 'drum', when: (s) => s.flags.sawTracker || s.flags.sawPage || s.flags.sawBack },
  { id: 'nine', when: (s) => !!s.flags.end },
];
/** Was gerade online ist, das neueste zuerst */
export const online = (s) => CLIPS.filter((c) => c.when(s)).map((c) => c.id).reverse();

const W = 156;
const H = 338;
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- Bausteine ----------
const ground = (c, y, top, low) => { const g = c.createLinearGradient(0, y, 0, H); g.addColorStop(0, top); g.addColorStop(1, low); c.fillStyle = g; c.fillRect(0, y, W, H - y); };
function glow(c, x, y, r, rgb, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
const oval = (c, x, y, a, b, fill, turn = 0) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, a, b, turn, 0, 7); c.fill(); };
/** Katze von der Seite, dunkel vor Licht. s Grösse, low 0…1 = Kopf unten, step = Schritt */
function cat(c, x, y, s, { low = 0, step = 0, dir = 1, col = '#120d0a' } = {}) {
  c.save();
  c.translate(x, y);
  c.scale(s * dir, s);
  c.strokeStyle = c.fillStyle = col;
  c.lineCap = 'round';
  c.lineWidth = 7;
  c.beginPath(); c.moveTo(-26, -24); c.bezierCurveTo(-46, -26, -50, -50 - Math.sin(step) * 3, -40, -60); c.stroke();
  oval(c, 0, -23, 29, 14.5, col);
  oval(c, 19, -25, 13, 14, col);
  c.lineWidth = 6;
  [[-20, 0], [-14, Math.PI], [15, Math.PI / 2], [21, -Math.PI / 2]].forEach(([lx, p]) => { c.beginPath(); c.moveTo(lx, -16); c.lineTo(lx + Math.sin(step + p) * 5 * (step ? 1 : 0), -1); c.stroke(); });
  const [hx, hy] = [35 + low * 3, -39 + low * 25];
  oval(c, hx, hy, 11, 9.5, col);
  c.beginPath(); c.moveTo(hx - 9, hy - 4); c.lineTo(hx - 7, hy - 17); c.lineTo(hx, hy - 8); c.lineTo(hx + 6, hy - 17); c.lineTo(hx + 9, hy - 3); c.fill();
  c.restore();
}
function rosemary(c, x, y, s, t) {
  c.fillStyle = '#7d4a33'; c.beginPath(); c.moveTo(x - 13 * s, y - 20 * s); c.lineTo(x + 13 * s, y - 20 * s); c.lineTo(x + 9 * s, y); c.lineTo(x - 9 * s, y); c.fill();
  c.lineWidth = 1.3 * s;
  for (let i = 0; i < 11; i++) {
    const a = (i - 5) * 0.13 + Math.sin(t * 0.9 + i) * 0.015;
    const l = (34 + ((i * 7) % 5) * 5) * s;
    c.strokeStyle = i % 2 ? '#41543d' : '#566b4b';
    c.beginPath(); c.moveTo(x + (i - 5) * 1.6 * s, y - 19 * s); c.lineTo(x + Math.sin(a) * l + (i - 5) * 1.6 * s, y - 19 * s - Math.cos(a) * l); c.stroke();
    for (let k = 2; k < 8; k++) { const [px, py] = [x + (i - 5) * 1.6 * s + (Math.sin(a) * l * k) / 8, y - 19 * s - (Math.cos(a) * l * k) / 8]; c.beginPath(); c.moveTo(px - 3 * s, py - 2 * s); c.lineTo(px, py); c.lineTo(px + 3 * s, py - 2 * s); c.stroke(); }
  }
}
const plate = (c, x, y, r, water = 0.5) => { oval(c, x, y + 2, r * 1.03, r * 0.36, '#4a2618'); oval(c, x, y, r, r * 0.33, '#a5623f'); oval(c, x, y, r * 0.84, r * 0.25, '#7e4429'); if (water) oval(c, x, y + 0.5, r * 0.78, r * 0.22, `rgba(205,196,176,${water})`); };
const dot = (c, x, y, r) => { oval(c, x, y, r, r, '#f0c31c'); oval(c, x - r * 0.3, y - r * 0.35, r * 0.25, r * 0.2, 'rgba(255,255,255,.45)'); };

const LENGTH = { saucer: 11, door: 12, dots: 10, drum: 8, nine: 12 };
const DRAW = {
  // Untersetzer auf Steinplatten. Hope kommt, trinkt, das Wasser zittert
  saucer(c, t) {
    c.fillStyle = '#2b221c'; c.fillRect(0, 0, W, H);
    ground(c, 120, '#4d4137', '#6b5b4c');
    c.strokeStyle = 'rgba(20,14,10,.5)'; c.lineWidth = 2;
    for (const y of [163, 232]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y + 5); c.stroke(); }
    for (const [x, y] of [[44, 120], [112, 164], [30, 234]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 8, y + 62); c.stroke(); }
    glow(c, 120, 150, 130, '255,186,104', 0.36);
    rosemary(c, 124, 128, 1.15, t);
    plate(c, 92, 214, 33);
    const here = smooth(1.6, 3.4, t) - smooth(9.2, 10.6, t);
    const drink = smooth(3.6, 4.4, t) - smooth(8.2, 8.9, t);
    if (drink > 0.5) for (let i = 0; i < 2; i++) { const k = (t * 1.6 + i * 0.5) % 1; c.strokeStyle = `rgba(255,240,214,${0.45 * (1 - k)})`; c.lineWidth = 1; c.beginPath(); c.ellipse(82, 214, 4 + k * 18, 1.5 + k * 5, 0, 0, 7); c.stroke(); }
    if (here > 0) cat(c, -52 + here * 82, 216, 1.12, { low: drink, step: drink > 0.05 ? 0 : t * 9 });
  },
  // Die Tür mit dem Rosmarin im dunklen Hof. Innen geht Licht an, die Tür einen Spalt auf, Hope geht hinein
  door(c, t) {
    c.fillStyle = '#12141a'; c.fillRect(0, 0, W, H);
    ground(c, 236, '#1b1b1e', '#2c2825');
    const lit = (t > 2.2 ? 1 : 0) * (t > 10.8 ? 0 : 1) * (t > 2.3 && t < 2.42 ? 0.3 : 1);
    const wide = (smooth(3.4, 4.6, t) - smooth(8.6, 9.6, t)) * 30;
    c.fillStyle = '#23211f'; c.fillRect(38, 92, 84, 147);
    c.fillStyle = lit ? `rgba(255,190,110,${lit})` : '#0d0c0c'; c.fillRect(44, 98, 72, 141);
    if (lit) { glow(c, 80, 250, 95 + wide, '255,182,100', 0.2 + wide * 0.011); }
    const inside = smooth(5.2, 8, t);
    if (t > 4.8 && t < 8.4) cat(c, 150 - inside * 78, 244 - inside * 7, 0.72, { dir: -1, step: t * 10 });
    c.fillStyle = '#2e3b38'; c.beginPath(); c.moveTo(44, 98); c.lineTo(116 - wide, 98 + wide * 0.12); c.lineTo(116 - wide, 239 + wide * 0.1); c.lineTo(44, 239); c.fill();
    if (lit) { c.fillStyle = 'rgba(255,196,120,.85)'; c.fillRect(54, 110, 50 - wide * 0.75, 44); c.fillStyle = '#2e3b38'; c.fillRect(77 - wide * 0.4, 110, 3, 44); }
    c.fillStyle = '#a58a55'; c.fillRect(107 - wide, 172, 5, 3);
    rosemary(c, 24, 246, 1, t);
    plate(c, 40, 256, 15, 0.3);
  },
  // Ein gelber Punkt nach dem anderen: Kiste, Lampe, Stuhl. Zuletzt der Untersetzer
  dots(c, t) {
    c.fillStyle = '#8d7a62'; c.fillRect(0, 0, W, H);
    ground(c, 226, '#4c3a2b', '#5f4936');
    glow(c, 30, 90, 150, '255,214,150', 0.35);
    c.fillStyle = 'rgba(240,228,205,.35)'; c.fillRect(84, 60, 46, 58); // helle Stelle, wo ein Bild hing
    c.fillStyle = '#b98f5c'; c.fillRect(76, 178, 66, 60); c.fillStyle = '#a57c4c'; c.fillRect(82, 136, 52, 42); c.fillStyle = 'rgba(80,50,25,.45)'; c.fillRect(104, 136, 7, 102);
    c.strokeStyle = '#2b2420'; c.lineWidth = 3; c.beginPath(); c.moveTo(34, 238); c.lineTo(34, 116); c.stroke(); oval(c, 34, 239, 15, 4, '#2b2420');
    c.fillStyle = '#d9c39c'; c.beginPath(); c.moveTo(22, 88); c.lineTo(46, 88); c.lineTo(56, 120); c.lineTo(12, 120); c.fill();
    plate(c, 60, 282, 27, 0);
    [[0.9, 93, 158, 6], [2.5, 126, 208, 6], [4.1, 34, 106, 5], [6.6, 60, 281, 7]].forEach(([at, x, y, r]) => { if (t > at) dot(c, x, y, r * (1 + 0.5 * (1 - smooth(at, at + 0.18, t)))); });
  },
  // Waschmaschine, donnerstags
  drum(c, t) {
    c.fillStyle = '#cfcbc2'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#bdb8ae'; c.fillRect(0, 0, W, 66);
    c.fillStyle = '#8f8a82'; c.fillRect(12, 20, 46, 24);
    oval(c, 116, 33, 13, 13, '#e6e2da'); c.fillStyle = '#55504a'; c.fillRect(115, 21, 2, 10);
    dot(c, 74, 33, 6);
    const [x, y] = [78 + Math.sin(t * 41) * 0.7, 184 + Math.cos(t * 37) * 0.7];
    oval(c, x, y, 66, 66, '#a9a49b'); oval(c, x, y, 58, 58, '#e2ded6'); oval(c, x, y, 48, 48, '#22262b');
    c.save(); c.beginPath(); c.arc(x, y, 47, 0, 7); c.clip(); c.translate(x, y); c.rotate(t * (Math.PI / 2) * 3);
    [['#a8584a', 18, 14], ['#d9cbb0', -14, 20], ['#5f7a86', -6, -20], ['#e9e2d2', 22, -12]].forEach(([col, px, py], i) => oval(c, px, py, 24, 13, col, i * 1.1));
    c.restore();
    glow(c, x - 18, y - 22, 26, '255,255,255', 0.22);
  },
  // Nach neun: Hope steht an der Tür, jemand macht auf, sie geht. Das Licht bleibt noch einen Moment an
  nine(c, t) {
    c.fillStyle = '#3a2d23'; c.fillRect(0, 0, W, H);
    ground(c, 240, '#4d3a2a', '#352719');
    glow(c, 20, 110, 140, '255,190,110', 0.34 * (t > 10.6 ? 0.12 : 1));
    c.fillStyle = '#241c16'; c.fillRect(56, 76, 88, 168);
    const w = smooth(4, 5.6, t) * 58;
    c.fillStyle = '#0c1017'; c.fillRect(62, 82, 76, 160);
    for (const [px, py] of [[84, 112], [110, 98], [122, 140]]) { c.fillStyle = 'rgba(255,206,130,.5)'; c.fillRect(px, py, 5, 7); }
    const go = smooth(6, 8.4, t);
    if (go < 1) cat(c, 74 + go * 44, 246 - go * 10, 0.95 - go * 0.35, { step: go > 0.02 ? t * 9 : 0, col: '#0c0907' });
    c.fillStyle = '#51605a'; c.beginPath(); c.moveTo(138, 82); c.lineTo(62 + w, 82 - w * 0.1); c.lineTo(62 + w, 242 + w * 0.12); c.lineTo(138, 242); c.fill();
    if (t > 10.6) { c.fillStyle = 'rgba(8,6,5,.62)'; c.fillRect(0, 0, W, H); }
  },
};

/** Zeichnet ein Video in die Leinwand: play(), pause(). still: ein ruhiges Bild (Bewegung reduzieren) */
export function createClip(canvas, id, { still = false } = {}) {
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  let timer = 0;
  let t = still ? LENGTH[id] * 0.6 : 0;
  let grain = 1;
  function draw() {
    const sway = [Math.sin(t * 0.8) * 1.6 + Math.sin(t * 2.3) * 0.5, Math.cos(t * 0.63) * 1.4]; // aus der Hand gefilmt
    c.setTransform(1.04, 0, 0, 1.04, -3 + sway[0], -6 + sway[1]);
    DRAW[id](c, t);
    c.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = 0; i < 520; i++) { grain = (grain * 48271) % 2147483647; const p = grain / 2147483647; c.fillStyle = i % 2 ? 'rgba(255,240,220,.06)' : 'rgba(0,0,0,.09)'; c.fillRect((p * 977) % W, (p * 7919) % H, 1.6, 1.6); }
    const v = c.createRadialGradient(W / 2, H / 2, 70, W / 2, H / 2, 200);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)');
    c.fillStyle = v; c.fillRect(0, 0, W, H);
  }
  draw();
  return {
    play() { if (timer || still) return; timer = setInterval(() => { t = (t + 1 / 14) % LENGTH[id]; draw(); }, 1000 / 14); },
    pause() { clearInterval(timer); timer = 0; },
  };
}
