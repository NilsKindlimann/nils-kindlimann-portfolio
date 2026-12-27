// Masse des Raums und Aufteilung der gebackenen Lichtkarte. Einzige Quelle dafür: die Website (room.js, scene.js,
// room-detail.js) und die Werkzeuge in blender/room/ lesen beide hier.
export const ROOM = {
  W: 4.8, // halbe Breite: Seitenwände bei ±W
  FRONT: -0.9, // Fensterwand
  BACK: 4.2, // Wand hinter dem Betrachter
  FLOOR: -0.75,
  CEIL: 2.7,
  // Fenstertür in der linken Wand: Mitte (z), Breite und Höhe der Öffnung
  DOOR: { z: 1.25, w: 1.6, h: 2.6 },
  RUG: { x: -2.72, z: 2.62, w: 3.1, d: 2.1, h: 0.0125 }, // Teppich vor dem Sofa
};

// Lichtkarte (public/wall/room-light.webp): zwei Kacheln nebeneinander, links Lampenlicht (RGB),
// rechts Verdeckung (R) und Tageslicht (G). Werte als Wurzel gespeichert, damit dunkle Stellen nicht stufig werden.
export const LIGHTMAP = { tile: 512, lampMax: 5, dayMax: 1.2 };
// Fläche → Rechteck in Pixeln einer Kachel [x, y, Breite, Höhe]
export const LIGHT_RECTS = {
  floor: [4, 4, 360, 192], front: [4, 204, 360, 130], back: [4, 342, 360, 130],
  left: [372, 4, 136, 92], right: [372, 104, 136, 92], ceiling: [372, 204, 136, 72],
  rug: [372, 284, 136, 92],
};
const { W, FRONT, BACK, FLOOR, CEIL, RUG } = ROOM;
const span = (v, a, b) => (v - a) / (b - a);
/** Ort auf einer Fläche → UV in der linken Kachel (0…1 über die Kachel, v von unten) */
export function lightUV(face, x, y, z) {
  const [px, py, pw, ph] = LIGHT_RECTS[face];
  let u = face === 'left' || face === 'right' ? span(z, FRONT, BACK) : span(x, -W, W);
  let v = face === 'floor' || face === 'ceiling' ? span(z, FRONT, BACK) : span(y, FLOOR, CEIL);
  if (face === 'rug') [u, v] = [(x - RUG.x) / RUG.w + 0.5, (z - RUG.z) / RUG.d + 0.5];
  return [(px + u * pw) / LIGHTMAP.tile, 1 - (py + (1 - v) * ph) / LIGHTMAP.tile];
}
