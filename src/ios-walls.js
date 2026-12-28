// Hintergründe des Handys: dieselben Farben als CSS (HTML-iOS) und auf der Canvas (Handy auf dem Tisch),
// damit der Übergang beim Heranfliegen nicht springt.
import { tr } from './i18n.js';

export const WALLS = [
  { id: 'abend', name: tr('phone.wallSunset'), glow: '255,207,154', deep: '59,29,77', lin: ['#f0a35e', '#d4556a', '#4a2f7a'] },
  { id: 'nacht', name: tr('phone.wallLake'), glow: '96,140,190', deep: '8,12,34', lin: ['#35527e', '#253460', '#12173a'] },
  { id: 'holz', name: tr('phone.wallLamp'), glow: '255,214,140', deep: '40,22,14', lin: ['#c98a45', '#8a4f2c', '#33211c'] },
];
export const wallCss = (w) => `radial-gradient(70% 45% at 80% 12%, rgb(${w.glow}) 0%, rgba(${w.glow},0) 60%),radial-gradient(80% 60% at 10% 95%, rgb(${w.deep}) 0%, rgba(${w.deep},0) 65%),linear-gradient(165deg, ${w.lin[0]} 0%, ${w.lin[1]} 50%, ${w.lin[2]} 100%)`;
export function paintWall(ctx, w, W, H) {
  const a = (15 * Math.PI) / 180; // 165° in CSS = 15° aus der Senkrechten
  const len = (Math.sin(a) * W + Math.cos(a) * H) / 2;
  const g = ctx.createLinearGradient(W / 2 - Math.sin(a) * len, H / 2 - Math.cos(a) * len, W / 2 + Math.sin(a) * len, H / 2 + Math.cos(a) * len);
  w.lin.forEach((col, i) => g.addColorStop(i / 2, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const [col, x, y, rx, ry, stop] of [[w.deep, 0.1, 0.95, 0.8, 0.6, 0.65], [w.glow, 0.8, 0.12, 0.7, 0.45, 0.6]]) {
    ctx.save();
    ctx.translate(x * W, y * H);
    ctx.scale(rx * W, ry * H);
    const r = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    r.addColorStop(0, `rgb(${col})`);
    r.addColorStop(stop, `rgba(${col},0)`);
    ctx.fillStyle = r;
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
}
