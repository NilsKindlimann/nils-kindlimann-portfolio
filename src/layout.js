// Layouts als Daten: pro Gerät, wo jedes Objekt steht. Die Objekte selbst (Greybox oder später glTF) wissen nichts davon.
// p = Position [x, y, z] auf dem Tisch, r = Drehung um Y (rad), s = Skalierung.
import * as THREE from 'three';

export const LAYOUTS = {
  // Querformat: breiter Tisch, Monitor rechts, MacBook links, wie in der Skizze
  desktop: {
    desk: { w: 2.6, d: 1.2 },
    items: {
      monitor: { p: [0.35, 0, -0.32] },
      macbook: { p: [-0.6, 0, -0.05], r: 0.35 },
      phone: { p: [-0.72, 0, 0.36], r: -0.4 },
      sketchbook: { p: [0.9, 0, 0.33], r: -0.22 },
      card: { p: [0.22, 0, 0.22], r: 0.2 },
      lamp: { p: [-0.12, 0, 0.36] },
      plant: { p: [-1.05, 0, -0.25] },
      mug: { p: [-0.98, 0, 0.28] },
      mouse: { p: [0.62, 0, 0.2] },
      window: { p: [-0.62, 0.24, -0.88], s: 0.8 },
      cat: { p: [-1.04, 0, -0.03], r: 0.4 },
      keyboard: { p: [0.33, 0, 0.0] },
      shelf: { p: [1.42, 0.3, -0.78] },
      poster: { p: [-1.46, 0.3, -0.89], s: 0.9 },
      pencup: { p: [0.98, 0, -0.34] },
      bigbook: { p: [1.1, 0, -0.03], r: 0.25 },
      note: { p: [-0.42, 0, 0.47], r: 0.25 },
      box: { p: [-0.84, 0.207, -0.8], r: 0.15 },
      chair: { p: [-0.72, -0.75, 0.86], r: 0.18 },
    },
    overview: { pos: [0, 1.05, 1.85], target: [0, 0.22, -0.15], fov: 40 },
  },

  // Hochformat: schmaler, tiefer Tisch. Objekte in zwei Reihen gestapelt, damit alles gross genug zum Antippen bleibt.
  mobile: {
    desk: { w: 1.25, d: 1.3 },
    items: {
      monitor: { p: [0.05, 0, -0.42], s: 0.7 },
      plant: { p: [-0.47, 0, -0.45], s: 0.8 },
      lamp: { p: [0.46, 0, -0.2] },
      macbook: { p: [-0.28, 0, -0.02], r: 0.3, s: 0.95 },
      sketchbook: { p: [0.33, 0, 0.12], r: -0.25, s: 0.8 },
      phone: { p: [-0.36, 0, 0.28], r: -0.25, s: 1.15 },
      card: { p: [0.08, 0, 0.34], r: 0.15, s: 1.3 },
      mug: { p: [0.47, 0, 0.45], s: 0.9 },
      mouse: { p: [0, 0, 0], s: 0 }, // auf dem Handy weggelassen
      window: { p: [-0.05, 0.36, -0.88], s: 0.72 },
      cat: { p: [-0.38, 0, 0.53], r: 0.3, s: 0.7 },
      shelf: { p: [0.52, 0.5, -0.78], s: 0.5 },
    },
    overview: { pos: [0, 1.95, 1.7], target: [0, 0.04, -0.12], fov: 54 },
  },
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
