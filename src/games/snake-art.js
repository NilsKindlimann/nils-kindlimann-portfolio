// Schlange zeichnen: ein weicher Schlauch entlang der Felder, mit Verlauf, Bissen, die durch den Körper wandern, und Augen.
import { clamp, mix } from './ui.js';

const HEAD = [255, 122, 88];
const TAIL = [150, 38, 24];

// Eckige Felderkette → dichte Punkte mit runden Kurven. pts in Pixeln, Kopf zuerst. Ergebnis: [x, y, Strecke ab Kopf]
export function smooth(pts, cell) {
  const out = [];
  let len = 0;
  const put = (x, y) => {
    const p = out.at(-1);
    if (p) {
      const d = Math.hypot(x - p[0], y - p[1]);
      if (d < 0.01) return;
      len += d;
    }
    out.push([x, y, len]);
  };
  const line = (x, y) => {
    const p = out.at(-1);
    const n = Math.max(1, Math.ceil(Math.hypot(x - p[0], y - p[1]) / (cell / 4)));
    const [px, py] = p;
    for (let i = 1; i <= n; i++) put(mix(px, x, i / n), mix(py, y, i / n));
  };
  put(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i - 1];
    const [x, y] = pts[i];
    const [bx, by] = pts[i + 1];
    const la = Math.hypot(x - ax, y - ay);
    const lb = Math.hypot(bx - x, by - y);
    if (la < 0.01 || lb < 0.01) continue;
    // Endstücke (Kopf, Schwanz) dürfen ganz in die Kurve, dazwischen teilen sich zwei Kurven ein Feld
    const r = Math.min(cell / 2, i === 1 ? la : la / 2, i === pts.length - 2 ? lb : lb / 2);
    const sx = x - ((x - ax) / la) * r;
    const sy = y - ((y - ay) / la) * r;
    const ex = x + ((bx - x) / lb) * r;
    const ey = y + ((by - y) / lb) * r;
    line(sx, sy);
    if (Math.abs((x - ax) * (by - y) - (y - ay) * (bx - x)) > 0.01) {
      for (let k = 1; k <= 5; k++) {
        const t = k / 5;
        put((1 - t) ** 2 * sx + 2 * t * (1 - t) * x + t * t * ex, (1 - t) ** 2 * sy + 2 * t * (1 - t) * y + t * t * ey);
      }
    } else line(ex, ey);
  }
  line(...pts.at(-1));
  return out;
}

// o: { angle, look: [x,y] | null, gulps: [Strecke…], open 0..1, blink 0..1, gone 0..1 (löst sich vom Kopf her auf), grey 0..1 }
export function drawSnake(ctx, path, cell, o) {
  const total = path.at(-1)[2];
  const from = o.gone ? o.gone * (total + cell) : 0;
  const width = (d) => {
    const end = clamp((total - d) / (cell * 3.2));
    let w = cell * mix(0.36, 0.76, end * (2 - end));
    for (const g of o.gulps ?? []) w += cell * 0.2 * Math.exp(-(((d - g) / (cell * 0.5)) ** 2)) * end;
    return w;
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (!from) {
    ctx.beginPath();
    path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + cell * 0.12) : ctx.moveTo(x, y + cell * 0.12)));
    ctx.strokeStyle = 'rgba(0,0,0,.34)';
    ctx.lineWidth = cell * 0.74;
    ctx.stroke();
  }
  // vom Schwanz zum Kopf, damit der Kopf oben liegt
  for (let i = path.length - 1; i > 0; i--) {
    const a = path[i];
    const b = path[i - 1];
    if (b[2] < from) break;
    const t = (a[2] / Math.max(total, cell * 14)) ** 0.8;
    const col = HEAD.map((v, k) => Math.round(mix(mix(v, TAIL[k], t), 92, o.grey ?? 0)));
    ctx.strokeStyle = `rgb(${col})`;
    ctx.lineWidth = width(a[2]);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  if (from > cell * 0.4) return;
  // Kopf
  const [x, y] = path[0];
  const r = cell * (0.45 + 0.05 * (o.open ?? 0));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(o.angle ?? 0);
  const g = Math.round(mix(HEAD[1], 92, o.grey ?? 0));
  ctx.fillStyle = `rgb(${Math.round(mix(HEAD[0], 92, o.grey ?? 0))},${g},${Math.round(mix(HEAD[2], 92, o.grey ?? 0))})`;
  ctx.beginPath();
  ctx.ellipse(cell * 0.03, 0, r * 1.08, r, 0, 0, Math.PI * 2);
  ctx.fill();
  let lx = 1;
  let ly = 0;
  if (o.look) {
    const a = Math.atan2(o.look[1] - y, o.look[0] - x) - (o.angle ?? 0);
    lx = Math.cos(a);
    ly = Math.sin(a);
  }
  for (const side of [-1, 1]) {
    const ex = cell * 0.1;
    const ey = side * cell * 0.2;
    const er = cell * 0.135;
    ctx.fillStyle = '#fff8f0';
    ctx.beginPath();
    ctx.ellipse(ex, ey, er * mix(1, 0.14, o.blink ?? 0), er, 0, 0, Math.PI * 2);
    ctx.fill();
    if ((o.blink ?? 0) > 0.6) continue;
    ctx.fillStyle = '#1b0a05';
    ctx.beginPath();
    ctx.arc(ex + lx * er * 0.42, ey + ly * er * 0.42, er * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
