// Bilder im Raum: Nils' eigene Zeichnungen und das Zürich-Foto, gemeinsam in public/wall/room-prints.webp.
// Rechtecke in Pixeln [x, y, Breite, Höhe]; das Sammelbild baut scripts/room-prints.mjs.
export const ATLAS = { w: 1280, h: 896 };
export const PRINTS = {
  audrey: ['sketches/b3-24.jpg', [0, 0, 318, 445]],
  bauhaus: ['sketches/b2-08.jpg', [320, 0, 318, 445]],
  stairs: ['sketches/b2-10.jpg', [640, 0, 318, 445]],
  face: ['sketches/b1-37.jpg', [960, 0, 318, 445]],
  astronaut: ['sketches/b1-40.jpg', [0, 448, 318, 445]],
  dj: ['sketches/b3-19.jpg', [320, 448, 318, 445]],
  zurich: ['wall/zh-night.webp', [640, 448, 640, 360]],
};
export const RECTS = Object.fromEntries(Object.entries(PRINTS).map(([k, [, rect]]) => [k, rect]));
