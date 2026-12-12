// Perspektive für HTML auf 3D-Bildschirmen: berechnet die Abbildung eines w×h-Rechtecks auf vier
// Bildschirmpunkte (Homographie) als CSS-matrix3d, und zurück für Mausklicks und Ziehen.

// 3×3-Hilfen (zeilenweise gespeichert)
const adj = (m) => [
  m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
  m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
  m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3],
];
const mul = (a, b) => {
  const c = Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    let s = 0;
    for (let k = 0; k < 3; k++) s += a[3 * i + k] * b[3 * k + j];
    c[3 * i + j] = s;
  }
  return c;
};
const mulv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const basis = (p) => {
  const m = [p[0][0], p[1][0], p[2][0], p[0][1], p[1][1], p[2][1], 1, 1, 1];
  const v = mulv(adj(m), [p[3][0], p[3][1], 1]);
  return mul(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]);
};

// pts: Bildschirmpunkte oben-links, oben-rechts, unten-links, unten-rechts
export function homography(w, h, pts) {
  const s = basis([[0, 0], [w, 0], [0, h], [w, h]]);
  const d = basis(pts);
  return mul(d, adj(s)).map((x, _, a) => x / a[8]);
}

export const cssMatrix = (t) => `matrix3d(${[t[0], t[3], 0, t[6], t[1], t[4], 0, t[7], 0, 0, 1, 0, t[2], t[5], 0, t[8]].join(',')})`;

// Bildschirmpunkt → Punkt im Rechteck (für Ziehen von Fenstern auf dem schrägen Bildschirm)
export function unproject(t, x, y) {
  const [u, v, w] = mulv(adj(t), [x, y, 1]);
  return [u / w, v / w];
}

// Ecken eines Rechtecks auf einem Mesh (lokale x/y, z = 0) in Bildschirmpixel umrechnen
export function screenCorners(mesh, r, camera, v) {
  return [[-r.half, r.top], [r.half, r.top], [-r.half, r.bottom], [r.half, r.bottom]].map(([x, y]) => {
    mesh.localToWorld(v.set(x, y, 0)).project(camera);
    return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
  });
}
