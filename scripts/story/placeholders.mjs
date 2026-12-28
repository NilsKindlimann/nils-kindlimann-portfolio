// Platzhalter für Nils' Seiten und Zettel, bis seine Scans da sind (public/story/README.md). Keine nachgemachte Handschrift
// und keine nachgemachte Zeichnung: links bleibt das Blatt leer, rechts steht die Woche gesetzt.
//   node scripts/story/placeholders.mjs /pfad/zu/browser.mjs    (Helfer mit launch(), eval(), close(); braucht Chrome)
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const { launch } = await import(pathToFileURL(process.argv[2]));
const out = (f) => fileURLToPath(new URL(`../../public/${f}`, import.meta.url));
const draw = `(() => {
  const W = 640, H = 896;
  const page = (n) => {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const x = c.getContext('2d');
    x.fillStyle = '#f7f6ea'; x.fillRect(0, 0, W, H);
    const g = x.createLinearGradient(n ? 0 : W, 0, n ? 90 : W - 90, 0); g.addColorStop(0, 'rgba(90,76,52,.16)'); g.addColorStop(1, 'rgba(90,76,52,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (n) {
      const f = (w, s) => { x.font = w + ' ' + s + "px 'Avenir Next', Avenir, 'Helvetica Neue', sans-serif"; };
      const line = (t, a, y, w = 500, s = 31, col = '#57544e') => { f(w, s); x.fillStyle = col; x.fillText(t, a, y); return a + x.measureText(t).width; };
      [['Mo', '18.55'], ['Di', '18.40'], ['Mi', '19.00'], ['Do', 'bleibt da. Warum?'], ['Fr', '18.45'], ['Sa', '18.50'], ['So', '18.30']].forEach(([d, t], i) => {
        line(d, 92, 170 + i * 62);
        const e = line(t, 164, 170 + i * 62, i === 3 ? 600 : 500);
        if (i === 3 && n > 1) line('Waschmaschine.', 164, 170 + i * 62 + 31, 400, 23, '#85817a');
      });
      line('Wo geht sie hin?', 92, 690, 600);
      if (n > 2) line('Hof, Tür mit dem Rosmarin.', 92, 728, 400, 23, '#85817a');
    }
    return c.toDataURL('image/webp', 0.86);
  };
  const dot = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).toDataURL('image/webp');
  return { 'sketches/hinten-l': page(0), 'sketches/hinten-r': page(1), 'sketches/hinten-r-1': page(2), 'sketches/hinten-r-2': page(3), dot };
})()`;
const p = await launch({ w: 800, h: 600 });
try {
  const { dot, ...pages } = await p.eval(draw);
  const save = (name, url) => writeFileSync(out(`${name}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  for (const [name, url] of Object.entries(pages)) save(name, url);
  for (const id of ['1', ...['hi', 'a-closed', 'a-opened', 'a-sold', 'a-across', 'b-lamp', 'b-page', 'b-unread', 'money', 'sign', 'ps-nils', 'ps-self'].map((x) => `2-${x}`)]) save(`story/zettel-${id}`, dot);
} finally { await p.close(); }
