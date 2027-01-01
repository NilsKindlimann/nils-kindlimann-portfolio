// Baukasten für die Raumeinrichtung (furniture.mjs). Läuft nur beim Bauen in Node, nicht auf der Website.
// Jedes Teil hat eine Oberfläche («walnut», «brass» …); pro Oberfläche entsteht am Schluss ein Gitter mit
// Farbe pro Eckpunkt und UV in Metern (1 Einheit = 1 m, u läuft mit der Maserung). So passen Kacheltexturen überall.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';

// UV 0…1 → Meter
const metric = (g, w, h) => {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  g.userData.metric = true;
  return g;
};
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const soft = (w, h, d, r, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, r); // runde Kanten
export const cyl = (top, bottom, h, seg = 16) => metric(new THREE.CylinderGeometry(top, bottom, h, seg), Math.PI * (top + bottom), h);
export const pipe = (top, bottom, h, seg = 16, rows = 1) => metric(new THREE.CylinderGeometry(top, bottom, h, seg, rows, true), Math.PI * (top + bottom), h);
export const ball = (r, seg = 14) => metric(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)), Math.PI * 2 * r, Math.PI * r);
export function lathe(pts, seg = 24) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return metric(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), Math.PI * 2 * Math.max(...pts.map((p) => p[0])), len);
}
export function tube(pts, r, seg = 12, sides = 6) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  return metric(new THREE.TubeGeometry(c, seg, r, sides, false), c.getLength(), Math.PI * 2 * r);
}
/** Stab zwischen zwei Punkten */
export function rod(a, b, r0, r1 = r0, seg = 8) {
  const A = new THREE.Vector3(...a);
  const d = new THREE.Vector3(...b).sub(A);
  const g = cyl(r1, r0, d.length(), seg);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
}
/** Fläche aus einer Funktion (u, v) → [x, y, z], beidseitig sichtbar; w × h = Grösse in Metern für die UV */
export function sheet(nu, nv, f, w = 1, h = 1) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(p.getX(i) + 0.5, p.getY(i) + 0.5));
  g.computeVertexNormals();
  return metric(g, w, h);
}
/** Kissen: zwei gewölbte Seiten, Ecken leicht eingezogen. Steht auf der Unterkante, Vorderseite +Z. */
export function cushion(w, h, t, n = 7) {
  const side = (s) => sheet(n, n, (u, v) => {
    const x = (u * 2 - 1) * s;
    const y = v * 2 - 1;
    const puff = Math.sqrt(Math.max(0, (1 - x ** 4) * (1 - y ** 4)));
    return [x * (w / 2) * (1 - 0.07 * (1 - y * y)), h / 2 + y * (h / 2) * (1 - 0.07 * (1 - x * x)), s * puff * (t / 2)];
  }, w, h);
  const g = mergeGeometries([side(1), side(-1)]);
  g.userData.metric = true;
  return g;
}
/** Sitzkissen: gerundete Kanten, oben gewölbt, in der Mitte eingesessen, leichte Falten. Mitte im Ursprung wie soft() */
export function seat(w, h, d, r, { crown = 0.014, dent = 0.012, seed = 0 } = {}) {
  let g = new THREE.BoxGeometry(w, h, d, 18, 5, 14);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  const lim = (x, a) => Math.min(a, Math.max(-a, x));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(lim(v.x, w / 2 - r), lim(v.y, h / 2 - r), lim(v.z, d / 2 - r));
    v.sub(c);
    if (v.lengthSq() > 1e-12) v.setLength(r);
    v.add(c);
    const [x, z] = [(2 * v.x) / w, (2 * v.z) / d];
    const top = Math.max(0, v.y / (h / 2));
    const fold = Math.sin(v.x * 23 + v.z * 9 + seed) * Math.sin(v.z * 15 - v.x * 4 + seed * 2);
    v.y += top * ((1 - x ** 4) * (1 - z ** 4) * crown - Math.exp(-((x * 1.5) ** 2) - ((z + 0.1) * 1.7) ** 2) * dent + fold * 0.0022);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-5);
  g.computeVertexNormals();
  return g;
}
/** Keder: dünner Schlauch rund um ein gerundetes Rechteck a × b (Ecken c), in der xy-Ebene */
export function piping(a, b, c, r = 0.0038) {
  const s = new THREE.Shape();
  const [x, y] = [a / 2, b / 2];
  s.moveTo(-x + c, -y).lineTo(x - c, -y).quadraticCurveTo(x, -y, x, -y + c).lineTo(x, y - c).quadraticCurveTo(x, y, x - c, y).lineTo(-x + c, y).quadraticCurveTo(-x, y, -x, y - c).lineTo(-x, -y + c).quadraticCurveTo(-x, -y, -x + c, -y);
  const pts = s.getSpacedPoints(52).slice(0, -1).map((q) => new THREE.Vector3(q.x, q.y, 0));
  return metric(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 52, r, 5, true), 2 * (a + b), Math.PI * 2 * r);
}
/**
 * Profilleiste als geschlossener Rahmen mit Gehrung. Liegt in der xy-Ebene, Mitte im Ursprung, Vorderseite +Z.
 * profile: Punkte [nach innen, nach vorn] vom Aussenrand her; step: Länge der Abschnitte (Licht pro Eckpunkt)
 */
export function moulding(w, h, profile, step = 0.6) {
  const pos = [];
  const uv = [];
  const ring = ([o, z]) => [[-w / 2 + o, -h / 2 + o, z], [w / 2 - o, -h / 2 + o, z], [w / 2 - o, h / 2 - o, z], [-w / 2 + o, h / 2 - o, z]];
  let s = 0;
  for (let i = 1; i < profile.length; i++) {
    const a = ring(profile[i - 1]);
    const b = ring(profile[i]);
    const s1 = s + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]);
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      const ax = k % 2; // Laufrichtung: 0 = x, 1 = y
      const steps = Math.max(1, Math.round((ax ? h : w) / step));
      const mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
      for (let m = 0; m < steps; m++) {
        const [a0, a1, b0, b1] = [mix(a[k], a[n], m / steps), mix(a[k], a[n], (m + 1) / steps), mix(b[k], b[n], m / steps), mix(b[k], b[n], (m + 1) / steps)];
        for (const [p, t] of [[a0, s], [a1, s], [b1, s1], [a0, s], [b1, s1], [b0, s1]]) { pos.push(...p); uv.push(p[ax], t); }
      }
    }
    s = s1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  g.userData.metric = true;
  return g;
}
/** Gerade Leiste entlang X mit Profil [Tiefe z, Höhe y] */
export function strip(len, profile, step = 0.5) {
  const pos = [];
  const uv = [];
  let s = 0;
  for (let i = 1; i < profile.length; i++) {
    const [z0, y0] = profile[i - 1];
    const [z1, y1] = profile[i];
    const s1 = s + Math.hypot(z1 - z0, y1 - y0);
    const n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) {
      const a = -len / 2 + (len * k) / n;
      const b = a + len / n;
      pos.push(a, y0, z0, b, y0, z0, b, y1, z1, a, y0, z0, b, y1, z1, a, y1, z1);
      uv.push(a, s, b, s, b, s1, a, s, b, s1, a, s1);
    }
    s = s1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  g.userData.metric = true;
  return g;
}

// UV aus der Lage: jedes Dreieck wird auf seine Hauptebene geworfen, u läuft entlang der Maserung (längste Seite)
function boxUV(g, grain) {
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const abs = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    const skip = abs.indexOf(Math.max(...abs));
    const axes = [0, 1, 2].filter((k) => k !== skip);
    if (axes[1] === grain) axes.reverse();
    [a, b, c].forEach((v, k) => uv.set([v.getComponent(axes[0]), v.getComponent(axes[1])], (i + k) * 2));
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** Sammelt Teile. at(x, y, z, ry) setzt den Platz des Möbels, danach sind alle Masse lokal. */
export function createKit(rects, atlas) {
  const lists = {};
  const base = new THREE.Matrix4();
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const S = new THREE.Vector3();
  const V = new THREE.Vector3();
  const col = new THREE.Color();
  const local = ([x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], s = 1) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.setScalar(s)).premultiply(base);
  const kit = {
    lists,
    base,
    at(x, y, z, ry = 0) { base.makeRotationY(ry).setPosition(x, y, z); return kit; },
    /**
     * surface: Material («walnut»); color: Farbe oder Funktion (Punkt lokal) → Farbe
     * grain: 'x' | 'y' | 'z' = Richtung der Maserung; edge: längste Kante in m, damit das gebackene Licht pro Eckpunkt fein genug ist (0 = nicht teilen)
     */
    add(surface, geo, color, pos, { r, s, grain, edge = surface === 'brass-fittings' ? 0 : 0.3 } = {}) {
      let g = geo.index ? geo.toNonIndexed() : geo;
      if (!geo.userData.metric) {
        g.computeBoundingBox();
        const d = g.boundingBox.getSize(new THREE.Vector3());
        boxUV(g, grain ? 'xyz'.indexOf(grain) : [d.x, d.y, d.z].indexOf(Math.max(d.x, d.y, d.z)));
      }
      if (edge) g = new TessellateModifier(edge, 7).modify(g);
      const p = g.attributes.position;
      const c = new Float32Array(p.count * 3);
      const fn = typeof color === 'function';
      if (!fn) col.set(color);
      for (let i = 0; i < p.count; i++) {
        if (fn) col.set(color(V.fromBufferAttribute(p, i), i));
        c.set([col.r, col.g, col.b], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.applyMatrix4(local(pos, r, s));
      (lists[surface] ??= []).push(g);
      return kit;
    },
    /** Bild aus dem Sammelbild, Breite w; Höhe aus dem Seitenverhältnis. Gibt die Höhe zurück. */
    print(name, w, pos, { r } = {}) {
      const [x, y, rw, rh] = rects[name];
      const h = (w * rh) / rw;
      let g = new THREE.PlaneGeometry(w, h, 3, 4).toNonIndexed();
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + 1 + (rw - 2) * uv.getX(i)) / atlas.w, 1 - (y + 1 + (rh - 2) * (1 - uv.getY(i))) / atlas.h);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3));
      g.applyMatrix4(local(pos, r));
      (lists['paper-prints'] ??= []).push(g);
      return h;
    },
    /** Gerahmtes Bild mit Passepartout: Ursprung = Bildmitte auf der Wand, Vorderseite +Z */
    frame(name, w, pos, { mount = 0.1, bar = 0.022, wood = '#3a2618' } = {}) {
      const [x, y, z] = pos;
      const ph = kit.print(name, w, [x, y, z + 0.0125]);
      const W = w + 2 * mount;
      const H = ph + 2 * mount;
      kit.add('paper-mounts', moulding(W, H, [[0, 0], [0.014, 0], [mount * 0.35, 0], [mount * 0.65, 0], [mount - 0.006, 0], [mount, 0]], 0.09), '#efe9dc', [x, y, z + 0.0115], { edge: 0 }); // als Rahmen: unter dem Bild wären die Eckpunkte schwarz
      kit.add('paper-mounts', moulding(w + 0.012, ph + 0.012, [[0, 0.0035], [0.006, 0.0012]]), '#fbf6ea', [x, y, z + 0.0118], { edge: 0 }); // Schrägschnitt
      kit.add('walnut-furniture', moulding(W + 2 * bar, H + 2 * bar, [[0, 0], [0, 0.031], [0.003, 0.034], [bar, 0.034], [bar, 0.008]], 0.8), wood, [x, y, z], { edge: 0 });
      return { w: W + 2 * bar, h: H + 2 * bar };
    },
    /** → [{ name, geometry }], ein Gitter pro Oberfläche */
    build() {
      return Object.entries(lists).map(([name, list]) => {
        const merged = mergeGeometries(list.map((g) => { const c = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) c.setAttribute(k, g.attributes[k]); return c; }));
        return { name, geometry: mergeVertices(merged, 1e-5) };
      });
    },
  };
  return kit;
}
