// Bilder im Raum: legt die Vorlagen aus public/ in EIN Sammelbild (ein Download, ein Zeichenaufruf).
// Aufruf: node scripts/room-prints.mjs (braucht sharp). Auswahl und Rechtecke stehen in blender/room/prints.mjs.
import sharp from 'sharp';
import { ATLAS, PRINTS } from '../blender/room/prints.mjs';

const layers = await Promise.all(Object.values(PRINTS).map(async ([file, [left, top, w, h]]) => {
  const { width, height } = await sharp(`public/${file}`).metadata();
  const cut = Math.round(width * 0.02); // Rand vom Scan weg
  const input = await sharp(`public/${file}`).extract({ left: cut, top: cut, width: width - 2 * cut, height: height - 2 * cut }).resize(w, h, { fit: 'cover' }).toBuffer();
  return { input, left, top };
}));
await sharp({ create: { width: ATLAS.w, height: ATLAS.h, channels: 3, background: '#e9e1d2' } }).composite(layers).webp({ quality: 80 }).toFile('public/wall/room-prints.webp');
