// Layouts als Daten: pro Gerät, wo jedes Objekt steht. Die Objekte selbst (Greybox oder später glTF) wissen nichts davon.
// p = Position [x, y, z] auf dem Tisch, r = Drehung um Y (rad), s = Skalierung.
import * as THREE from 'three';

// Goldener Schnitt für die Desktop-Anordnung: Linien bei 0.382 / 0.618 (Hauptlinien) und
// 0.146 / 0.854 (äussere Linien) der Tischbreite und -tiefe. Hauptobjekte stehen auf den Hauptlinien,
// Requisiten auf den äusseren.
const PHI = (1 + Math.sqrt(5)) / 2;
const DESK = { w: 2.15, d: 1.1 };
const gold = (size, f) => -size / 2 + size * f;
const G1 = 1 / PHI ** 2; // 0.382
const G2 = G1 * G1; // 0.146
const GX = { outL: gold(DESK.w, G2), L: gold(DESK.w, G1), R: gold(DESK.w, 1 - G1), outR: gold(DESK.w, 1 - G2) };
const GZ = { back: gold(DESK.d, G2), mid: gold(DESK.d, G1), front: gold(DESK.d, 1 - G1), edge: gold(DESK.d, 1 - G2) };

export const LAYOUTS = {
  // Querformat: breiter Tisch, Monitor rechts, MacBook links, wie in der Skizze
  desktop: {
    desk: DESK,
    items: {
      monitor: { p: [GX.R, 0, GZ.back] }, // Hauptobjekt auf der rechten Goldlinie
      keyboard: { p: [GX.R, 0, GZ.mid] },
      mouse: { p: [GX.R + 0.33, 0, GZ.mid + 0.03] },
      macbook: { p: [GX.L - 0.25, 0, GZ.mid], r: 0.35 }, // links neben der Lampe
      lamp: { p: [GX.L, 0, GZ.back] }, // zwischen MacBook und Monitor, auf der linken Goldlinie
      plant: { p: [GX.outL - 0.1, 0, GZ.back + 0.06] },
      cat: { p: [GX.outL - 0.09, 0, GZ.front - 0.13], r: 0.4 },
      mug: { p: [GX.outL + 0.16, 0, GZ.edge - 0.05] },
      phone: { p: [GX.L, 0, GZ.front], r: -0.3 },
      card: { p: [0, 0, GZ.front + 0.1], r: 0.12 },
      sketchbook: { p: [GX.outR - 0.1, 0, GZ.front + 0.12], r: -0.2 },
      window: { p: [GX.L - 0.3, 0.24, -0.88], s: 0.8 },
      shelf: { p: [1.15, -0.75, -0.75] },
      notes: { p: [0.27, 0, 0.27], r: -0.15 }, // Gästebuch vorne zwischen Visitenkarte und Skizzenbuch
      notewall: { p: [0.1, 0.58, -0.899], s: 0.55 }, // Notizwand über dem Monitor, zwischen Vorhang und Regal (ganz im Bild, nichts davor)
    },
    // lens = Brennweite in mm (Kleinbild). 16 mm = Weitwinkel: Kamera nah am Tisch, mehr Raumgefühl.
    overview: { pos: [0, 0.76, 1.02], target: [0, 0.2, -0.2], lens: 16 },
  },

  // Hochformat: schmaler, tiefer Tisch. Objekte in zwei Reihen gestapelt, damit alles gross genug zum Antippen bleibt.
  mobile: {
    // Blick aus Augenhöhe: hinten darf es breiter sein, vorne nah an der Mitte, sonst schneidet das Hochformat ab
    desk: { w: 1.25, d: 1.3 },
    items: {
      monitor: { p: [0.02, 0, -0.42], s: 0.7 },
      plant: { p: [-0.48, 0, -0.42], s: 0.8 },
      lamp: { p: [0.4, 0, -0.26] },
      macbook: { p: [-0.27, 0, -0.06], r: 0.35, s: 0.9 },
      sketchbook: { p: [0.27, 0, 0.1], r: -0.3, s: 0.75 }, // etwas vor die Lampe, damit ihr Fuss frei bleibt
      phone: { p: [-0.08, 0, 0.28], r: -0.2, s: 1.0 }, // weg von der Katze
      card: { p: [0.07, 0, 0.36], r: 0.12, s: 1.1 },
      mug: { p: [0.34, 0, 0.38], s: 0.85 },
      mouse: { p: [0, 0, 0], s: 0 }, // auf dem Handy weggelassen
      window: { p: [-0.5, 0.36, -0.88], s: 0.72 }, // ganz links, nicht mittig hinter dem Monitor
      cat: { p: [-0.27, 0, 0.6], r: 0.7, s: 0.7 }, // vorne links, verdeckt weder MacBook noch Handy
      shelf: { p: [0.62, -0.75, -0.76], s: 0.8 },
      notes: { p: [0.05, 0, -0.1], r: -0.1, s: 1.15 }, // in der Lücke zwischen MacBook und Skizzenbuch, vor dem Monitor
      notewall: { p: [0.3, 0.62, -0.899], s: 0.42 }, // rechts vom Vorhang, über dem Monitor, mit Abstand zum Bildrand
    },
    // pov = Blick aus Augenhöhe am Tisch; Handy neigen dreht den Blick statt um den Tisch zu kreisen
    // tief am Tisch: man sieht knapp alles und schaut mit dem Handy hoch/runter
    // Abstand so, dass Hope links und die Tasse rechts noch ganz im Bild sind
    overview: { pos: [0, 0.45, 1.16], target: [0, 0.12, -0.4], fov: 66, pov: true },
    // Start: von oben auf den Tisch, dann gleitet die Kamera auf Augenhöhe
    intro: { pos: [0, 1.95, 1.7], target: [0, 0.04, -0.12], fov: 54 },
  },
};

// Querformat: kleine Korrekturen an den Plätzen aus Blender, ohne die Szene neu zu exportieren.
// Nur was hier steht, wird überschrieben (p = [x, y, z], r = Drehung). Was an einem Objekt hängt (Matte, Bücher), wandert mit.
export const DESKTOP_TWEAKS = {
  mug: { p: [0.815, 0, -0.275], r: 0.5 }, // rechts hinter der Maus: weg von Hope, frei greifbar
};

// Hochformat mit den Blender-Modellen (echte Grössen, daher andere Skalierung als die gecodeten).
// Der Blick ist nur 34° breit. Darum drei Reihen: hinten Lampe, MacBook und Monitor, in der Mitte Hope, Notizen
// und Skizzenbuch, vorne iPhone und Visitenkarte. So ist beim Start alles ganz im Bild.
export const MOBILE_BLENDER = {
  lamp: { p: [-0.35, 0, -0.27], s: 1 },
  macbook: { p: [-0.06, 0, -0.17], r: 0.14, s: 0.82 },
  monitor: { p: [0.2, 0, -0.47], s: 0.78 },
  mug: { p: [0.36, 0, -0.2], r: 0.5, s: 1 },
  cat: { p: [-0.21, 0, 0.15], r: 0.35, s: 0.76 },
  notes: { p: [0.21, 0, -0.03], r: -0.1, s: 1.05 },
  sketchbook: { p: [0.215, 0, 0.19], r: -0.3, s: 0.7 },
  phone: { p: [0.025, 0, 0.335], r: -0.2, s: 1 },
  card: { p: [-0.1, 0, 0.395], r: 0.12, s: 1.05 },
  keyboard: { p: [0.02, 0, -0.18], s: 0 },
  plant: { p: [-0.95, -0.75, -0.55], r: 0.3, s: 1 },
  // an der Wand wie am Desktop, nur weiter rechts. Die linke Kante (x = 0.79) bestimmt Hopes Versteck (hope-trail.js)
  shelf: { p: [1.651, -0.639, -0.721], r: -Math.PI / 2, s: 1 },
};

export const layoutName = () => (window.innerWidth / window.innerHeight < 0.85 ? 'mobile' : 'desktop');

// Wendet ein Layout an. Mit duration > 0 gleiten die Objekte an den neuen Platz (z. B. beim Drehen des Tablets).
export function createLayouter(objects, desk) {
  let anim = null;
  const target = (name, id) => {
    const it = LAYOUTS[name].items[id] ?? { p: [0, 0, 0], s: 0 };
    return {
      p: new THREE.Vector3(...it.p),
      r: it.r ?? 0,
      s: it.s ?? 1,
    };
  };

  function apply(name, duration = 0) {
    const L = LAYOUTS[name];
    const from = {};
    const to = {};
    for (const [id, o] of Object.entries(objects)) {
      from[id] = { p: o.position.clone(), r: o.rotation.y, s: o.scale.x };
      to[id] = target(name, id);
    }
    const deskFrom = { ...desk.userData.size };
    const deskTo = { ...L.desk };
    if (duration <= 0 || !desk.userData.size) {
      for (const [id, o] of Object.entries(objects)) set(o, to[id]);
      desk.userData.setSize(deskTo.w, deskTo.d);
      desk.userData.size = deskTo;
      anim = null;
      return;
    }
    anim = { t: 0, duration, from, to, deskFrom, deskTo };
  }

  function set(o, v) {
    o.position.copy(v.p);
    o.rotation.y = v.r;
    o.scale.setScalar(Math.max(v.s, 0.0001));
    o.visible = v.s > 0.001;
  }

  function update(dt) {
    if (!anim) return false;
    anim.t = Math.min(1, anim.t + dt / anim.duration);
    const k = anim.t < 0.5 ? 2 * anim.t * anim.t : 1 - Math.pow(-2 * anim.t + 2, 2) / 2;
    for (const [id, o] of Object.entries(objects)) {
      const a = anim.from[id];
      const b = anim.to[id];
      set(o, { p: a.p.clone().lerp(b.p, k), r: a.r + (b.r - a.r) * k, s: a.s + (b.s - a.s) * k });
    }
    const w = anim.deskFrom.w + (anim.deskTo.w - anim.deskFrom.w) * k;
    const d = anim.deskFrom.d + (anim.deskTo.d - anim.deskFrom.d) * k;
    desk.userData.setSize(w, d);
    desk.userData.size = { w, d };
    if (anim.t >= 1) anim = null;
    return true;
  }

  return { apply, update };
}
