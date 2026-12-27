// Zeichnet das HTML-macOS auf die Bildtextur des MacBooks. Es liest Masse, Farben und Schrift direkt aus dem
// DOM, darum sieht der Bildschirm vom Tisch aus immer genau so aus wie in der Nahansicht: gleiche Fenster,
// gleiches Hintergrundbild, heller oder dunkler Modus. Beim Hineinzoomen springt nichts.
const cache = new Map(); // SVG-Text bzw. Bildadresse → Image

function picture(src, again) {
  let im = cache.get(src);
  if (!im) {
    im = new Image();
    im.onload = again;
    im.src = src;
    cache.set(src, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}

// Inline-SVG samt Farben aus dem Stylesheet als Bild
const SVG_PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-dasharray', 'font', 'paint-order'];
function svgPicture(el, r, again) {
  const copy = el.cloneNode(true);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', Math.ceil(r.width * 2));
  copy.setAttribute('height', Math.ceil(r.height * 2));
  const from = [el, ...el.querySelectorAll('*')];
  [copy, ...copy.querySelectorAll('*')].forEach((n, i) => {
    const cs = getComputedStyle(from[i]);
    n.setAttribute('style', SVG_PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';').replace(/"/g, "'"));
  });
  return picture(`data:image/svg+xml,${encodeURIComponent(copy.outerHTML)}`, again);
}

// an Kommas trennen, aber nicht innerhalb von Klammern
function split(t) {
  const out = [''];
  let deep = 0;
  for (const c of t) {
    if (c === '(') deep++;
    if (c === ')') deep--;
    if (c === ',' && !deep) out.push(''); else out[out.length - 1] += c;
  }
  return out.map((x) => x.trim());
}
const stopsOf = (parts) => parts.map((p, i) => {
  const m = p.match(/^(.*\)|\S+)(?:\s+([\d.]+)%)?$/);
  return [m[2] !== undefined ? m[2] / 100 : i / Math.max(1, parts.length - 1), m[1]];
});
function gradient(ctx, css, x, y, w, h) {
  const parts = split(css.slice(css.indexOf('(') + 1, -1));
  if (css.startsWith('linear')) {
    const a = ((/deg$/.test(parts[0]) ? parseFloat(parts.shift()) : 180) * Math.PI) / 180;
    const len = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2;
    const [cx, cy] = [x + w / 2, y + h / 2];
    const g = ctx.createLinearGradient(cx - Math.sin(a) * len, cy + Math.cos(a) * len, cx + Math.sin(a) * len, cy - Math.cos(a) * len);
    stopsOf(parts).forEach(([o, c]) => g.addColorStop(o, c));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    return;
  }
  const m = parts[0].match(/([\d.]+)% ([\d.]+)% at ([\d.]+)% ([\d.]+)%/);
  if (!m) return;
  parts.shift();
  ctx.save();
  ctx.translate(x + (w * m[3]) / 100, y + (h * m[4]) / 100);
  ctx.scale((w * m[1]) / 100, (h * m[2]) / 100);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  stopsOf(parts).forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g;
  ctx.fillRect(-20, -20, 40, 40);
  ctx.restore();
}
function cover(ctx, im, x, y, w, h, py = 0.5) {
  const f = Math.max(w / im.naturalWidth, h / im.naturalHeight);
  ctx.drawImage(im, x + (w - im.naturalWidth * f) / 2, y + (h - im.naturalHeight * f) * py, im.naturalWidth * f, im.naturalHeight * f);
}

// Erfüllt, sobald alle bisher verlangten Bilder da sind (oder gescheitert)
export const picturesReady = () => Promise.all([...cache.values()].map((im) => im.decode().catch(() => {})));

const range = document.createRange();
function text(ctx, node, cs) {
  const s = node.data;
  if (!s.trim()) return;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
  ctx.fillStyle = cs.color;
  ctx.textAlign = 'left';
  const up = ctx.measureText('x').fontBoundingBoxAscent;
  // Wörter nach Zeilen sammeln (Umbruch macht der Browser, wir lesen ihn nur ab)
  const tidy = cs.whiteSpace.startsWith('pre') ? (t) => t.replace(/\n/g, '') : (t) => t.replace(/\s+/g, ' ');
  let line = null;
  const flush = () => { if (line) ctx.fillText(line.t.trimEnd(), line.x, line.y + up); };
  for (const m of s.matchAll(/[^\s-]*-+\s*|[^\s-]+\s*/g)) {
    range.setStart(node, m.index);
    range.setEnd(node, m.index + m[0].trimEnd().length);
    const r = range.getClientRects()[0];
    if (!r) continue;
    if (line && Math.abs(line.y - r.top) < 2) line.t += tidy(m[0]);
    else { flush(); line = { t: tidy(m[0]), x: r.left, y: r.top }; }
  }
  flush();
}

function box(ctx, el, r, cs, again) {
  const rad = Math.min(parseFloat(cs.borderTopLeftRadius) * (cs.borderTopLeftRadius.endsWith('%') ? r.width / 100 : 1) || 0, r.width / 2, r.height / 2);
  const path = () => { ctx.beginPath(); ctx.roundRect(r.left, r.top, r.width, r.height, rad); };
  if (el.classList.contains('fos-win')) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.4)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 16;
    path();
    ctx.fillStyle = cs.backgroundColor;
    ctx.fill();
    ctx.restore();
  }
  const clear = cs.backgroundColor === 'rgba(0, 0, 0, 0)';
  if (!clear) { path(); ctx.fillStyle = cs.backgroundColor; ctx.fill(); }
  if (cs.backgroundImage !== 'none') {
    ctx.save();
    path();
    ctx.clip();
    split(cs.backgroundImage).reverse().forEach((b) => {
      if (b.startsWith('url')) {
        const im = picture(b.slice(4, -1).replace(/["']/g, ''), again);
        if (im) cover(ctx, im, r.left, r.top, r.width, r.height, (parseFloat(cs.backgroundPositionY) || 0) / 100);
      } else gradient(ctx, b, r.left, r.top, r.width, r.height);
    });
    ctx.restore();
  }
  const side = (name, x, y, w, h) => {
    const b = parseFloat(cs[`border${name}Width`]);
    if (!b || cs[`border${name}Style`] === 'none') return;
    ctx.fillStyle = cs[`border${name}Color`];
    ctx.fillRect(x, y, w || b, h || b);
  };
  if (rad > 1 && parseFloat(cs.borderTopWidth) && cs.borderTopStyle !== 'none') { path(); ctx.strokeStyle = cs.borderTopColor; ctx.lineWidth = parseFloat(cs.borderTopWidth); ctx.stroke(); }
  else {
    side('Top', r.left, r.top, r.width);
    side('Bottom', r.left, r.bottom - parseFloat(cs.borderBottomWidth), r.width);
    side('Left', r.left, r.top, 0, r.height);
    side('Right', r.right - parseFloat(cs.borderRightWidth), r.top, 0, r.height);
  }
  return path;
}

let skip = ''; // Teile, die paintMac weglassen soll
function walk(ctx, el, again) {
  if (skip && el.matches(skip)) return;
  const cs = getComputedStyle(el);
  const alpha = Number(cs.opacity);
  if (cs.display === 'none' || alpha === 0) return;
  const r = el.getBoundingClientRect();
  if (cs.display !== 'contents' && (!r.width || !r.height)) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (el.tagName === 'svg') {
    const im = svgPicture(el, r, again);
    if (im) ctx.drawImage(im, r.left, r.top, r.width, r.height);
  } else {
    const path = box(ctx, el, r, cs, again);
    if (cs.overflowX !== 'visible' || el.tagName === 'IMG') { path(); ctx.clip(); }
    if (el.tagName === 'IMG') {
      const im = el.src && picture(el.src, again);
      if (im) cover(ctx, im, r.left, r.top, r.width, r.height);
    } else if (/^(INPUT|TEXTAREA)$/.test(el.tagName)) {
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.fillStyle = cs.color;
      if (!el.value) ctx.globalAlpha *= 0.5;
      if (el.type !== 'checkbox') ctx.fillText(el.value || el.placeholder, r.left + parseFloat(cs.paddingLeft), r.top + r.height / 2 + parseFloat(cs.fontSize) * 0.36);
    } else {
      for (const n of el.childNodes) {
        if (n.nodeType === 3) text(ctx, n, cs);
        else if (n.nodeType === 1) walk(ctx, n, again);
      }
    }
  }
  ctx.restore();
}

// root = das macOS in seiner festen Grösse (w × h), canvas = Bildtextur, pad = Anteil Rand (schwarzes Glas).
// again wird gerufen, sobald ein Bild nachgeladen ist: dann einfach nochmals zeichnen.
// without = Selektor für Teile, die fehlen sollen (der Einstieg baut den Schreibtisch in Schichten auf, src/intro.js).
export function paintMac(root, canvas, w, h, pad, again, without = '') {
  const ctx = canvas.getContext('2d');
  const keep = root.style.transform;
  root.style.transform = 'none'; // Masse ohne Perspektive lesen, im selben Schritt zurück (kein Bild dazwischen)
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  const [px, py] = [(canvas.width * pad.x) / 2, (canvas.height * pad.y) / 2];
  ctx.translate(px, py);
  ctx.scale((canvas.width - 2 * px) / w, (canvas.height - 2 * py) / h);
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, parseFloat(getComputedStyle(root).borderTopLeftRadius) || 0);
  ctx.clip();
  skip = without;
  try {
    const z = (el) => Number(getComputedStyle(el).zIndex) || 0;
    [...root.children].map((el) => [z(el), el]).sort((a, b) => a[0] - b[0]).forEach(([, el]) => walk(ctx, el, again));
  } finally {
    skip = '';
    ctx.restore();
    root.style.transform = keep;
  }
}
