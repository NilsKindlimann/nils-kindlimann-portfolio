// Bilderwand im Raum: legt Nils' eigene Bilder aus public/ in EIN kleines Sammelbild (ein Download, ein Zeichenaufruf).
// Aufruf: node scripts/room-prints.mjs (braucht sharp). Die ausgegebenen Rechtecke gehören nach src/models/room-prints.js.
import sharp from 'sharp';

const W = 2048;
const H = 1024;
// Zeilen gleicher Höhe: [Name, Datei, Breite in px (die Höhe gibt die Zeile vor), Ausschnitt oben]
const ROWS = [
  [320, [['amore', 'videos/amore-magazine.webp', 516], ['office', 'videos/office-space.webp', 492], ['film', 'videos/yt-0lEJQ6AR5vk.jpg', 508], ['hermes', 'videos/hermes.webp', 508]]],
  [352, [['zurich', 'wall/zh-night.webp', 604], ['michel', 'reels/saint-michel.jpg', 198], ['usm', 'reels/usm.jpg', 198], ['club', 'reels/ottolinger.jpg', 198], ['audrey', 'sketches/b3-24.jpg', 254], ['robot', 'sketches/b1-22.jpg', 254], ['logos', 'videos/logo-variations.webp', 326]]],
  [336, [['astronaut', 'sketches/b1-40.jpg', 240], ['catbus', 'sketches/b3-21.jpg', 240], ['monsters', 'sketches/b3-20.jpg', 240], ['cats', 'sketches/b2-14.jpg', 240], ['face', 'sketches/b1-37.jpg', 240], ['bauhaus', 'sketches/b2-08.jpg', 240], ['stairs', 'sketches/b2-10.jpg', 240], ['dj', 'sketches/b3-19.jpg', 240]]],
];
const layers = [];
const rects = {};
let y = 0;
for (const [h, items] of ROWS) {
  let x = 0;
  for (const [name, file, w] of items) {
    layers.push({ input: await sharp(`public/${file}`).resize(w, h, { fit: 'cover' }).toBuffer(), left: x, top: y });
    rects[name] = [x, y, w, h];
    x += w + 2;
  }
  if (x - 2 > W) throw new Error(`Zeile zu breit: ${x}`);
  y += h + 2;
}
await sharp({ create: { width: W, height: H, channels: 3, background: '#e9e1d2' } }).composite(layers).webp({ quality: 74 }).toFile('public/wall/room-prints.webp');
console.log(rects);
