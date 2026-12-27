// Bewegung für die Fenster des kleinen macOS: Federkurven und der «Flaschengeist» beim Ablegen im Dock.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Gedämpfte Feder als CSS linear(): bounce 0 = kritisch gedämpft (schwingt nicht über), 0.3 = leicht federnd
export function springEase(bounce = 0, steps = 28) {
  const z = 1 - bounce;
  const w = 9 / Math.max(z, 0.35); // so gewählt, dass die Feder am Ende der Dauer ruht
  const at = (t) => {
    if (z >= 1) return 1 - Math.exp(-w * t) * (1 + w * t);
    const d = w * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + ((z * w) / d) * Math.sin(d * t));
  };
  return `linear(${Array.from({ length: steps + 1 }, (_, i) => (i === steps ? 1 : at(i / steps).toFixed(4))).join(',')})`;
}
const can = () => typeof CSS !== 'undefined' && CSS.supports('transition-timing-function', 'linear(0, 1)');
export const SOFT = can() ? springEase(0) : 'cubic-bezier(.2,.8,.2,1)';
export const BOUNCY = can() ? springEase(0.28) : 'cubic-bezier(.3,1.4,.5,1)';

const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// Bilder für den Flaschengeist: zuerst zieht sich die Unterkante zum Dock und die Seiten werden zur geschwungenen
// Tülle, dann rutscht das Fenster hinein. win/icon = { x, y, w, h } auf der Arbeitsfläche. Rückwärts = zurückholen.
export function genieFrames(win, icon, frames = 22, rows = 12) {
  const ix = icon.x + icon.w * 0.2;
  const iw = icon.w * 0.6;
  const iy = Math.max(icon.y + icon.h * 0.3, win.y + 40);
  const span = iy - win.y;
  const out = [];
  for (let f = 0; f <= frames; f++) {
    const p = f / frames;
    const pinch = smooth(p / 0.5);
    const top = mix(win.y, iy, smooth((p - 0.28) / 0.72));
    const low = win.y + win.h;
    const bottom = Math.max(top + 2, mix(low, Math.max(iy, low * 0.02 + iy * 0.98), smooth(p / 0.45)));
    const side = (y) => {
      const k = pinch * smooth((y - win.y) / span);
      return [mix(win.x, ix, k), mix(win.x + win.w, ix + iw, k)];
    };
    const [l0, r0] = side(top); // oberste Zeile ist die breiteste
    const sx = (r0 - l0) / win.w;
    const sy = (bottom - top) / win.h;
    const left = [];
    const right = [];
    for (let i = 0; i <= rows; i++) {
      const [l, r] = side(mix(top, bottom, i / rows));
      const y = ((i / rows) * 100).toFixed(1);
      left.unshift(`${(((l - l0) / (r0 - l0)) * 100).toFixed(2)}% ${y}%`);
      right.push(`${(((r - l0) / (r0 - l0)) * 100).toFixed(2)}% ${y}%`);
    }
    out.push({
      transform: `translate(${(l0 - win.x).toFixed(2)}px, ${(top - win.y).toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
      clipPath: `polygon(${[...right, ...left].join(',')})`,
      opacity: p > 0.88 ? 1 - (p - 0.88) / 0.12 : 1,
    });
  }
  return out;
}
