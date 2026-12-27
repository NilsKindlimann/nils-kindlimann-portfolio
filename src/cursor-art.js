// Eigene Mauszeiger: einmal gezeichnet (32er-Raster), zweimal gebraucht –
// als CSS-Zeiger über der ganzen Seite und als Textur für den Zeiger «im» Monitor.
const INK = '#1b1714';
const PAPER = '#fbf6ec';
const FIT = 0.92; // etwas Rand für Kontur und Schatten
const PALM = 'A2 2 0 0 1 19.5 12.3 A2 2 0 0 1 23.5 13 A1.9 1.9 0 0 1 27 14.2 V20 C27 25 24 29 19.5 29 H15.5 C12.5 29 10.8 27.6 9.2 25 L5 18.6 A2.1 2.1 0 0 1 8.4 16.1 L10.5 18.4 Z';
const KNUCKLES = 'M15.5 12.4 V16.6 M19.5 12.8 V16.6 M23.5 13.5 V16.6';

// hot = Klickpunkt im 32er-Raster; fallback = System-Zeiger, falls das Bild nicht geht
export const CURSORS = {
  arrow: { hot: [4, 3], fallback: 'default', body: 'M4 3 V23.6 L9.3 19 L12.7 26.7 Q13.1 27.5 14 27.1 L15.7 26.3 Q16.5 25.9 16.1 25 L12.8 17.7 H19.7 Z' },
  hand: { hot: [13, 3], fallback: 'pointer', body: `M10.5 4.5 A2.5 2.5 0 0 1 15.5 4.5 V12 ${PALM}`, lines: KNUCKLES },
  // wie am Mac: schwarzer Pfeil mit weissem Rand, weisse Hand mit schwarzem Rand (MacBook und Monitor)
  mac: { hot: [4, 3], fallback: 'default', fit: 0.7, fill: '#000', edge: '#fff', width: 2.7, join: 'miter', body: 'M4 3 V24 L9 19.3 L12.5 27.4 L16.1 25.9 L12.7 17.9 H19.4 Z' },
  machand: { hot: [13, 3], fallback: 'pointer', fit: 0.78, fill: '#fff', edge: '#000', width: 2.6, body: `M10.5 4.5 A2.5 2.5 0 0 1 15.5 4.5 V12 ${PALM}`, lines: KNUCKLES },
  grab: { hot: [14, 12], fallback: 'grab', body: `M10.5 13.6 A2.5 2.5 0 0 1 15.5 12 ${PALM}`, lines: KNUCKLES },
};

// Zeichnet einen Zeiger in ein Quadrat von px Pixeln; gibt den Klickpunkt als Anteil (0…1) zurück
export function paintCursor(ctx, kind, px, fit = CURSORS[kind].fit ?? FIT) {
  const c = CURSORS[kind];
  const s = (px / 32) * fit;
  const body = new Path2D(c.body);
  ctx.save();
  ctx.scale(s, s);
  ctx.lineJoin = c.join ?? 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(0, 0, 0, .38)';
  ctx.shadowBlur = 2.2 * s;
  ctx.shadowOffsetY = 1.1 * s;
  ctx.strokeStyle = c.edge ?? PAPER;
  ctx.lineWidth = c.width ?? 2.6;
  ctx.stroke(body);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = c.fill ?? INK;
  ctx.fill(body);
  if (c.lines) {
    ctx.lineWidth = 1;
    ctx.stroke(new Path2D(c.lines));
  }
  ctx.restore();
  return [(c.hot[0] * fit) / 32, (c.hot[1] * fit) / 32];
}

function png(kind, px) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  paintCursor(cv.getContext('2d'), kind, px);
  return cv.toDataURL('image/png');
}

// Setzt --cur-<name> für jeden Zeiger (arrow, hand, grab, mac, machand); das Stylesheet benutzt sie überall statt der System-Zeiger.
// Nur mit Maus: am Handy gibt es keinen Zeiger.
export function installCursors() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return false;
  const set = ['image-set', '-webkit-image-set'].find((fn) => CSS.supports('cursor', `${fn}(url("a.png") 1x, url("b.png") 2x) 0 0, auto`));
  for (const [kind, c] of Object.entries(CURSORS)) {
    const hot = c.hot.map((v) => Math.round(v * (c.fit ?? FIT))).join(' ');
    const img = set ? `${set}(url("${png(kind, 32)}") 1x, url("${png(kind, 64)}") 2x)` : `url("${png(kind, 32)}")`;
    document.documentElement.style.setProperty(`--cur-${kind}`, `${img} ${hot}, ${c.fallback}`);
  }
  return true;
}
