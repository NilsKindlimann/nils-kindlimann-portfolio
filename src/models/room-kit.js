// Baukasten für die Raumeinrichtung (room-props.js): einfache Formen mit Farbe pro Eckpunkt,
// am Schluss pro Wand zu wenigen Gittern verschmolzen (matt, glänzend, leuchtend, Bilder).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const soft = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 2, r); // runde Kanten
export const cyl = (top, bottom, h, seg = 14) => new THREE.CylinderGeometry(top, bottom, h, seg);
export const ball = (r, seg = 12) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7));
export const lathe = (pts, seg = 18) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const tube = (pts, r, seg = 12, sides = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, sides, false);
/** Stab zwischen zwei Punkten */
export function rod(a, b, r0, r1 = r0, seg = 8) {
  const A = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(A);
  const g = cyl(r1, r0, d.length(), seg);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
}
/** Fläche aus einer Funktion (u, v) → [x, y, z], beidseitig sichtbar */
export function sheet(nu, nv, f) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i) + 0.5, p.getY(i) + 0.5));
  g.computeVertexNormals();
  return g;
}
/** Kissen: zwei gewölbte Seiten, Ecken leicht eingezogen. Steht auf der Unterkante, Vorderseite +Z. */
export function cushion(w, h, t) {
  const side = (s) => sheet(9, 9, (u, v) => {
    const x = (u * 2 - 1) * s;
    const y = v * 2 - 1;
    const puff = Math.sqrt(Math.max(0, (1 - x ** 4) * (1 - y ** 4)));
    return [x * (w / 2) * (1 - 0.09 * (1 - y * y)), h / 2 + y * (h / 2) * (1 - 0.09 * (1 - x * x)), s * puff * (t / 2)];
  });
  return mergeGeometries([side(1), side(-1)]);
}

const MATS = {
  matte: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
  gloss: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, side: THREE.DoubleSide }),
  glow: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
};

/** Sammelt Teile. at(x, y, z, ry) setzt den Platz des Möbels, danach sind alle Masse lokal. */
export function createKit(rects, atlas) {
  const lists = { matte: [], gloss: [], glow: [], print: [] };
  const base = new THREE.Matrix4();
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const S = new THREE.Vector3();
  const V = new THREE.Vector3();
  const col = new THREE.Color();
  const local = ([x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], s = 1) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.setScalar(s)).premultiply(base);

  function finish(g, matrix) {
    g.applyMatrix4(matrix);
    return g.index ? g.toNonIndexed() : g;
  }
  const kit = {
    lists,
    base,
    at(x, y, z, ry = 0) { base.makeRotationY(ry).setPosition(x, y, z); return kit; },
    /** color: Farbe oder Funktion (Punkt lokal) → Farbe; shade: Helligkeit an der Unterkante (weiche Verdunkelung nach unten) */
    add(kind, geo, color, pos, { r, s, shade = 1 } = {}) {
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox;
      const p = geo.attributes.position;
      const c = new Float32Array(p.count * 3);
      const fn = typeof color === 'function';
      if (!fn) col.set(color);
      for (let i = 0; i < p.count; i++) {
        if (fn) col.set(color(V.fromBufferAttribute(p, i), i));
        const k = shade === 1 ? 1 : shade + (1 - shade) * Math.min(1, (p.getY(i) - min.y) / Math.max(1e-4, (max.y - min.y) * 0.6));
        c.set([col.r * k, col.g * k, col.b * k], i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
      geo.deleteAttribute('uv');
      lists[kind].push(finish(geo, local(pos, r, s)));
      return kit;
    },
    /** Bild aus dem Sammelbild, Breite w; bleibt im Seitenverhältnis, wenn h fehlt. Gibt die Höhe zurück. */
    print(name, w, pos, { r, h } = {}) {
      const [x, y, rw, rh] = rects[name];
      const hh = h ?? (w * rh) / rw;
      const cut = Math.min(1, (w / hh) / (rw / rh)); // schmaler als das Original: seitlich beschneiden
      const g = new THREE.PlaneGeometry(w, hh);
      const uv = g.attributes.uv;
      for (let i = 0; i < 4; i++) uv.setXY(i, (x + 1 + (rw - 2) * (0.5 + (uv.getX(i) - 0.5) * cut)) / atlas.w, 1 - (y + 1 + (rh - 2) * (1 - uv.getY(i))) / atlas.h);
      lists.print.push(finish(g, local(pos, r)));
      return hh;
    },
    /** Gerahmtes Bild an der Wand: Ursprung = Bildmitte auf der Wand, Vorderseite +Z */
    frame(name, w, pos, { color = '#2a201a', mount = 0.03, bar = 0.016, h } = {}) {
      const [x, y, z] = pos;
      const ph = kit.print(name, w, [x, y, z + 0.0125], { h });
      const W = w + 2 * mount;
      const H = ph + 2 * mount;
      kit.add('matte', new THREE.PlaneGeometry(W, H), '#efe7d8', [x, y, z + 0.011]);
      for (const s of [-1, 1]) {
        kit.add('gloss', box(bar, H + 2 * bar, 0.024), color, [x + s * (W + bar) / 2, y, z + 0.012]);
        kit.add('gloss', box(W, bar, 0.024), color, [x, y + s * (H + bar) / 2, z + 0.012]);
      }
      return { w: W + 2 * bar, h: H + 2 * bar };
    },
    /** alles zu höchstens vier Gittern verschmelzen */
    build(name, texture, prepare) {
      const g = new THREE.Group();
      g.name = name;
      for (const [kind, list] of Object.entries(lists)) {
        if (!list.length) continue;
        const merged = mergeGeometries(list);
        list.forEach((x) => x.dispose());
        const mat = kind === 'print' ? new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 }) : MATS[kind]();
        const mesh = new THREE.Mesh(mergeVertices(merged, 1e-5), prepare(mat, kind));
        mesh.name = `${name}-${kind}`;
        g.add(mesh);
      }
      return g;
    },
  };
  return kit;
}
