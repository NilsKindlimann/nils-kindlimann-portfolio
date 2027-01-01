// Regal füllen: Bücher ohne Titel, Schachteln, Keramik, eine Hängepflanze, ein kleiner Globus.
// Alles in einem Gitter mit einem Material, das je Teil Leinen, Leder, Papier, Karton … ist (props-kit.js): ein Zeichenaufruf.
// Gebaut in Weltkoordinaten der Desktop-Ansicht (dort sind die Bretter gemessen), dann ans Regal gehängt.
//
// Bleibt absichtlich leer:
//   Fach links über Brett 0.269 (direkt neben dem Monitor)     → reserviert für die Jukebox
//   Fach links über Brett 0.537 rechts der Bücher               → bleibt frei
//   Fach rechts über Brett 0.537 links des Globus               → dort glänzen vorher ihre Augen im Dunkeln
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './util.js';
import { createContacts } from './contact-shadows.js';
import { as, block, carton, face, propsMaterial } from './props-kit.js';

const BAY = { L: [0.376, 1.136], R: [1.21, 1.968] };
const BACK = -0.856;
/** freies Fach für die Jukebox, Weltkoordinaten der Desktop-Ansicht */
export const FREE_BAY = { min: [0.376, 0.269, -0.856], max: [1.136, 0.505, -0.58] };

const GLOBE_R = 0.07;
// Landkarte auf dem Globus (public/pbr/globe.webp, blender/pbr/globe.py), pro Bildpunkt aus der Richtung gelesen
function addLand(material, center, spin) {
  const map = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}pbr/globe.webp`, (x) => { x.userData.on.value = 1; });
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  map.userData.on = { value: 0 };
  material.userData.patch = (sh) => { // room-detail.js ruft das beim Übersetzen auf
    Object.assign(sh.uniforms, { uGlobe: { value: center }, uSpin: spin, tGlobe: { value: map }, uGlobeOn: map.userData.on });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vShelf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShelf = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vShelf;\nuniform vec3 uGlobe; uniform float uSpin, uGlobeOn; uniform sampler2D tGlobe;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 gp = (vShelf - uGlobe) / ${GLOBE_R.toFixed(3)};
        float gl = length(gp);
        gp.xy = mat2(0.917, 0.399, -0.399, 0.917) * gp.xy; // Erdachse: 23.5° geneigt
        gp.xz = mat2(cos(uSpin), -sin(uSpin), sin(uSpin), cos(uSpin)) * gp.xz;
        vec2 guv = vec2(atan(gp.x, gp.z) / 6.2831853 + 0.5, asin(clamp(gp.y / max(gl, 1e-4), -1.0, 1.0)) / 3.1415927 + 0.5);
        vec2 gdx = dFdx(guv), gdy = dFdy(guv);
        gdx.x -= floor(gdx.x + 0.5); gdy.x -= floor(gdy.x + 0.5); // Naht bei ±180°
        float onGlobe = step(gl, 1.004) * step(0.98, gl) * uGlobeOn;
        diffuseColor.rgb = mix(diffuseColor.rgb, textureGrad(tGlobe, guv, gdx, gdy).rgb * 0.82, onGlobe);`);
  };
}

const HIDE = new Set(['#5b2620', '#33302e', '#8c4a2f', '#7a3b46', '#22344a']); // Leder mit Bünden, die andern sind Leinen
const INK = ['#5b2620', '#22344a', '#2f4a3c', '#a07a3a', '#d9cbb0', '#33302e', '#435c60', '#8c4a2f', '#c9b18c', '#6d6a5c', '#7a3b46', '#e2d8c4'];

export function createShelfDecor() {
  const r = rng(91);
  const r2 = rng(17); // nur für Farben, damit die Reihen gleich bleiben
  const parts = [];
  const contacts = createContacts(48);
  let nc = 0;
  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const E = new THREE.Euler();
  const one = new THREE.Vector3(1, 1, 1);
  const V = new THREE.Vector3();
  const col = new THREE.Color();
  const globeAt = new THREE.Vector3();

  // Geometrie einfärben (unten und hinten etwas dunkler: dort kommt im Fach wenig Licht hin) und ablegen
  function put(surf, geo, color, x, y, z, { ry = 0, rz = 0, rx = 0, h = 0, label = null } = {}) {
    const g = as(surf, geo, label);
    const p = g.attributes.position;
    const c = new Float32Array(p.count * 3);
    col.set(color);
    for (let i = 0; i < p.count; i++) {
      const k = h ? 0.62 + 0.38 * Math.min(1, Math.max(0, p.getY(i) / (h * 0.45))) : 1;
      c.set([col.r * k, col.g * k, col.b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.applyMatrix4(M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), one));
    parts.push(g);
  }
  const contact = (x, y, z, hw, hd, soft = 0.03, op = 0.6, ry = 0) => contacts.set(nc++, new THREE.Matrix4().makeRotationY(ry).setPosition(x, y + 0.0012, z), hw, hd, soft, op);

  // Ein Buch: Einband mit rundem Rücken (vorn), heller Buchblock, manchmal Zierstreifen. Ursprung: unten, Mitte Rücken.
  function book(w, h, d) {
    const spine = (o) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2 - o, d);
      s.lineTo(-w / 2 - o, 0.004);
      s.quadraticCurveTo(-w / 2 - o, -0.003 - o, 0, -0.005 - o);
      s.quadraticCurveTo(w / 2 + o, -0.003 - o, w / 2 + o, 0.004);
      s.lineTo(w / 2 + o, d);
      return s;
    };
    const cover = spine(0);
    const t = Math.min(0.0022, w * 0.12);
    cover.lineTo(w / 2 - t, d);
    cover.lineTo(w / 2 - t, 0.006);
    cover.lineTo(-w / 2 + t, 0.006);
    cover.lineTo(-w / 2 + t, d);
    const ex = (s, depth, y) => new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 }).rotateX(Math.PI / 2).translate(0, y + depth, 0).scale(1, 1, -1);
    return { cover: flip(ex(cover, h, 0)), pages: new THREE.BoxGeometry(w - 2 * t, h - 0.007, d - 0.012).translate(0, h / 2, -(d + 0.004) / 2), band: (y, bh, o = 0.0006) => flip(ex(band(spine, o), bh, y)), head: () => new THREE.CylinderGeometry(0.0016, 0.0016, w - 2 * t, 6).rotateZ(Math.PI / 2).translate(0, h - 0.0035, -0.006) };
  }
  // Zierstreifen: nur der vordere Teil des Rückens, einen Hauch vor dem Einband
  function band(spine, o) {
    const s = spine(o);
    const pts = s.getPoints(4).filter((q) => q.y < 0.02);
    return new THREE.Shape(pts);
  }
  // gespiegelte Geometrie: Umlaufsinn und Normalen wieder nach aussen drehen
  function flip(g) {
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const a = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = a; }
    g.computeVertexNormals();
    return g;
  }

  // Einband: Leder mit erhabenen Bünden und Goldlinien, oder Leinen mit geprägten Streifen
  const worn = new THREE.Color();
  function bind(b, c, kind, h, w, add, leaves) {
    const hide = HIDE.has(c);
    worn.set(c).offsetHSL(0, 0, (r2() - 0.5) * 0.05); // jeder Band ist anders verblichen
    add(hide ? 'hide' : 'cloth', b.cover, worn);
    add(leaves, b.pages, '#d3c5a6');
    add('cloth', b.head(), kind > 0.5 ? '#a4523f' : '#c9b891');
    const gold = '#c79d4e';
    if (hide && w > 0.016) {
      for (const k of [0.14, 0.32, 0.5, 0.68, 0.86]) { add('hide', b.band(h * k, 0.0042, 0.0016), worn); add('brass', b.band(h * k - 0.0022, 0.0007), gold); add('brass', b.band(h * k + 0.0057, 0.0007), gold); }
      if (kind > 0.3) add('hide', b.band(h * 0.68 + 0.008, h * 0.18 - 0.0125, 0.0004), '#2a1c18'); // Titelfeld
    } else if (kind > 0.45 && w > 0.017) {
      const [surf, tint] = kind > 0.7 ? ['brass', gold] : ['print', '#e8dfca'];
      add(surf, b.band(h * 0.8, 0.003), tint);
      add(surf, b.band(h * 0.8 - 0.009, 0.0015), tint);
      if (kind > 0.6) add(surf, b.band(h * 0.12, 0.003), tint);
    } else if (w > 0.02) add('print', b.band(h * 0.66, h * 0.16), '#ddd0b2'); // aufgeklebtes Schild
  }

  // Reihe Bücher von x0 bis x1; lean: das letzte lehnt sich an
  function row(x0, x1, y, { hMin = 0.16, hMax = 0.225, lean = true } = {}) {
    let x = x0;
    let set = 0; // kleine Reihen aus gleich hohen Bänden, wie im echten Regal
    let look = null;
    while (true) {
      if (set <= 0 || !look) {
        look = { h: hMin + r() * (hMax - hMin), w: 0.014 + r() * 0.026, d: 0.12 + r() * 0.05, c: INK[Math.floor(r() * INK.length)], b: r() };
        set = r() > 0.62 ? 2 + Math.floor(r() * 3) : 1;
      }
      set--;
      const w = look.w;
      if (x + w > x1) break;
      const last = x + w + 0.05 > x1 && lean;
      const rz = last ? 0.2 : (r() - 0.5) * 0.008;
      const b = book(w, look.h, look.d);
      const z = -0.655 - r() * 0.012;
      const px = x + w / 2 + (last ? Math.sin(0.2) * look.h + 0.002 : 0);
      const o = { rz, h: look.h };
      const py = y + (last ? Math.sin(0.2) * w * 0.5 : 0);
      bind(b, look.c, look.b, look.h, w, (surf, g, c) => put(surf, g, c, px, py, z, o), 'leaves');
      x += w + 0.0008 + r() * 0.0012;
    }
    contact((x0 + x) / 2, y, -0.74, (x - x0) / 2, 0.09, 0.05, 0.65);
    return x;
  }
  // liegender Stapel
  function pile(x, y, n) {
    let top = y;
    for (let i = 0; i < n; i++) {
      const w = 0.018 + r() * 0.014;
      const h = 0.2 - i * 0.014;
      const b = book(w, h, 0.14 - i * 0.006);
      const ry = (r() - 0.5) * 0.16;
      const place = (surf, g, c) => put(surf, g.rotateZ(Math.PI / 2).translate(h / 2, w / 2, 0), c, x, top, -0.655, { ry });
      bind(b, INK[Math.floor(r() * INK.length)], 0.5 + i * 0.13, h, w, place, 'leavesFlat');
      top += w;
    }
    contact(x, y, -0.725, 0.1, 0.07, 0.035);
    return top;
  }
  const lathe = (pts, seg = 36) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);
  function vase(x, y, z, s, c) {
    // Bauch und Hals als weiche Kurve, Boden und Lippe bleiben Kanten
    const wall = new THREE.SplineCurve([[0.034, 0], [0.05, 0.03], [0.056, 0.065], [0.046, 0.105], [0.022, 0.135], [0.018, 0.155], [0.024, 0.168]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(30).map((q) => [q.x, q.y]);
    put('glaze', lathe([[0, 0], ...wall, [0.02, 0.168], [0.014, 0.153], [0.014, 0.1]].map(([a, b]) => [a * s, b * s]), 48), c, x, y, z, { h: 0.168 * s });
    contact(x, y, z, 0.03 * s, 0.03 * s, 0.035);
  }
  function bowl(x, y, z, c) {
    put('glaze', lathe([[0, 0], [0.026, 0], [0.028, 0.006], [0.055, 0.03], [0.066, 0.052], [0.062, 0.052], [0.05, 0.032], [0.02, 0.012], [0, 0.01]]), c, x, y, z, { h: 0.052 });
    contact(x, y, z, 0.03, 0.03, 0.035);
  }
  // Schachtel mit Deckel und Schildhalter
  function box(x, y, w, h, d, c, ry = 0) {
    const z = -0.63 - d / 2;
    for (const [surf, g, k] of carton(w + 0.004, h, d + 0.004, c)) put(surf, g, k, x, y, z, { ry, h });
    const at = h * 0.42;
    for (const s of [-1, 1]) { put('brass', block(0.056, 0.0028, 0.0022, 0.0008).translate(0, at + s * 0.0125 - 0.0014, d / 2 + 0.0012), '#a98a50', x, y, z, { ry }); put('brass', block(0.0028, 0.025, 0.0022, 0.0008).translate(s * 0.0266, at - 0.0125, d / 2 + 0.0012), '#a98a50', x, y, z, { ry }); }
    put('print', face(0.052, 0.024).translate(0, at, d / 2 + 0.0008), '#f2ead8', x, y, z, { ry, label: 'card' });
    contact(x, y, z, w / 2, d / 2, 0.03, 0.7, ry);
  }
  // Globus auf Messingfuss, Kontinente nur als ruhige Flecken
  function globe(x, y, z) {
    put('brass', lathe([[0, 0], [0.04, 0], [0.04, 0.006], [0.01, 0.014], [0.006, 0.03], [0, 0.03]]), '#8f7440', x, y, z);
    put('brass', new THREE.TorusGeometry(0.076, 0.0026, 8, 40, Math.PI * 1.1).rotateZ(-Math.PI * 0.62), '#8f7440', x, y + 0.104, z, { ry: -0.5 });
    put('print', new THREE.SphereGeometry(GLOBE_R, 48, 32), '#5d7f8c', x, y + 0.104, z);
    globeAt.set(x, y + 0.104, z);
    contact(x, y, z, 0.036, 0.036, 0.04);
  }
  // Hängepflanze: Ranken laufen über die Brettkante und fallen nach unten
  function trailing(x, y, z) {
    put('glaze', lathe([[0, 0], [0.036, 0], [0.05, 0.075], [0.052, 0.085], [0.046, 0.085], [0.042, 0.072], [0, 0.07]]), '#d8cdb8', x, y, z, { h: 0.085 });
    contact(x, y, z, 0.036, 0.036, 0.04);
    const leaf = () => {
      const g = new THREE.CircleGeometry(0.017, 7).toNonIndexed();
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = p.getX(i); const v = p.getY(i); p.setXYZ(i, u * (0.82 - v * 12), v * 1.25, -Math.abs(u) * 0.35 - v * v * 9); }
      g.computeVertexNormals();
      return g;
    };
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * Math.PI * 2 + r() * 0.4;
      const front = Math.sin(a) > 0.1; // nach vorn: hängt über die Kante
      const out = 0.06 + r() * 0.05;
      const drop = front ? 0.1 + r() * 0.16 : 0.01;
      const zz = front ? -0.548 : z + Math.sin(a) * 0.05;
      const xx = x + Math.cos(a) * out * 1.5;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, y + 0.07, z), new THREE.Vector3(x + Math.cos(a) * 0.05, y + 0.115 + r() * 0.02, z + Math.sin(a) * 0.05),
        new THREE.Vector3(xx, y + (front ? 0.035 : 0.07), zz), new THREE.Vector3(xx + (r() - 0.5) * 0.02, y + 0.03 - drop, zz + 0.004)]);
      put('leaf', new THREE.TubeGeometry(curve, 14, 0.0013, 4), '#5d6b3c', 0, 0, 0);
      const n = front ? 13 : 7;
      for (let i = 1; i <= n; i++) {
        const q = curve.getPointAt(i / n);
        const g = leaf().scale(0.8 + r() * 0.5, 0.8 + r() * 0.5, 1);
        put('leaf', g, ['#4a6a3a', '#5b7d45', '#3f5c36', '#6d8a50'][Math.floor(r() * 4)], q.x, q.y, q.z + 0.004, { rx: -0.5 + r() * 0.5, ry: (r() - 0.5) * 1.7, rz: (i % 2 ? 1 : -1) * (0.7 + r() * 0.7) + Math.PI });
      }
    }
  }
  // Holzleiste rundum, 9 mm breit, das Blatt liegt 6 mm tiefer
  function frameOf(w, h) {
    const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([a, b]) => new THREE.Vector2(a, b)));
    const b = 0.009;
    s.holes.push(new THREE.Path([[-w / 2 + b, b], [-w / 2 + b, h - b], [w / 2 - b, h - b], [w / 2 - b, b]].map(([a, c]) => new THREE.Vector2(a, c))));
    return new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.0012, bevelSegments: 2 });
  }
  // Bilderrahmen, lehnt an der Rückwand: abstrakte Flächen
  function frame(x, y, w, h) {
    const o = { rx: -0.13 };
    const z = -0.79;
    put('timber', frameOf(w, h), '#4a3526', x, y, z, o);
    put('board', new THREE.BoxGeometry(w - 0.014, h - 0.014, 0.002).translate(0, h / 2, 0.003), '#ddd2bc', x, y, z, o);
    put('print', new THREE.CircleGeometry(w * 0.2, 36).translate(w * 0.07, h * 0.62, 0.0046), '#a4502f', x, y, z, o);
    put('print', new THREE.PlaneGeometry(w * 0.62, h * 0.24).translate(0, h * 0.3, 0.0048), '#33505a', x, y, z, o);
    contact(x, y, z, w / 2, 0.008, 0.035);
  }

  // ---------- Bretter (Oberkanten im Modell gemessen) ----------
  const [L0, L1] = BAY.L;
  const [R0, R1] = BAY.R;
  // links oben: Schachteln und Vase
  box(L0 + 0.12, 0.814, 0.19, 0.13, 0.2, '#6f6455');
  box(L0 + 0.335, 0.814, 0.19, 0.13, 0.2, '#8d8068', 0.03);
  row(L0 + 0.47, L1 - 0.03, 0.814, { hMin: 0.15, hMax: 0.19, lean: false });
  // links unter dem freien Fach
  row(L0 + 0.02, L0 + 0.47, -0.001);
  const top = pile(L1 - 0.125, -0.001, 4);
  bowl(L1 - 0.125, top, -0.72, '#b9654a');
  // rechts
  row(R0 + 0.02, R0 + 0.33, 0.814);
  trailing(R1 - 0.2, 0.814, -0.69);
  globe(R0 + 0.325, 0.537, -0.7);
  row(R0 + 0.46, R1 - 0.05, 0.537);
  frame(R0 + 0.14, 0.269, 0.15, 0.19);
  vase(R0 + 0.29, 0.269, -0.68, 1, '#4e6d68');
  row(R0 + 0.4, R1 - 0.02, 0.269, { lean: false });
  row(R0 + 0.02, R0 + 0.42, -0.001);
  box(R1 - 0.14, -0.001, 0.22, 0.15, 0.2, '#8d8068', -0.03);
  row(R0 + 0.02, R1 - 0.1, -0.251, { hMin: 0.15, hMax: 0.2 });

  const group = new THREE.Group();
  group.name = 'shelf-decor';
  group.userData.globe = { spin: null, at: () => group.localToWorld(globeAt.clone()) };
  const mesh = new THREE.Mesh(mergeGeometries(parts), propsMaterial());
  parts.forEach((g) => g.dispose());
  mesh.material.side = THREE.DoubleSide; // Blätter sind einseitige Flächen
  const spin = { value: 0 }; // antippen dreht ihn (story-furniture.js)
  addLand(mesh.material, globeAt, spin);
  group.userData.globe.spin = spin;
  group.add(mesh, contacts.mesh);
  group.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = false;
    m.receiveShadow = m !== contacts.mesh;
    m.raycast = () => {};
    m.userData.fx = true;
  });
  return group;
}
