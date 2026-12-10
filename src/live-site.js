// Echte Website auf dem Monitor: ein iframe wird in der Nahansicht perspektivisch genau
// auf die Bildschirmfläche gelegt. So lässt sich die Seite scrollen und anklicken,
// ohne das Portfolio zu verlassen. Geht nur bei Seiten, die das Einbetten erlauben.
import * as THREE from 'three';

// 3×3-Hilfen für die Homographie (Rechteck → vier Bildschirmpunkte)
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
function matrix3d(w, h, pts) {
  const s = basis([[0, 0], [w, 0], [0, h], [w, h]]);
  const d = basis(pts);
  const t = mul(d, adj(s)).map((x, _, a) => x / a[8]);
  return `matrix3d(${[t[0], t[3], 0, t[6], t[1], t[4], 0, t[7], 0, 0, 1, 0, t[2], t[5], 0, t[8]].join(',')})`;
}

export function createLiveSite(camera, monitor) {
  const screen = monitor.getObjectByName('screen');
  const frames = new Map(); // pro URL ein iframe, damit die Scroll-Position beim Tab-Wechsel bleibt
  const v = new THREE.Vector3();
  let shownFor = 0;
  let current = null;

  function frameFor(url, w, h) {
    let f = frames.get(url);
    if (!f) {
      f = document.createElement('iframe');
      f.className = 'live-site';
      f.title = `Website ${url}`;
      f.loading = 'eager';
      f.referrerPolicy = 'strict-origin-when-cross-origin'; // YouTube verlangt einen Referrer
      f.allow = 'autoplay; fullscreen; encrypted-media; picture-in-picture';
      f.allowFullscreen = true;
      f.src = url; // lädt erst jetzt, also erst wenn jemand den Monitor öffnet
      document.body.append(f);
      frames.set(url, f);
    }
    f.style.width = `${w}px`;
    f.style.height = `${h}px`;
    return f;
  }

  // jedes Bild aufrufen. url = Seite des aktiven Tabs oder null (Monitor nicht im Fokus / Tab ohne Seite)
  function update(dt, url) {
    shownFor = url ? shownFor + dt : 0;
    const show = url && shownFor > 1.15; // erst nach dem Kameraflug einblenden
    const next = show ? url : null;
    if (next !== current) {
      if (current) {
        const old = frames.get(current);
        old?.classList.remove('on');
        // Videos beim Verlassen ganz entfernen, sonst laufen sie unsichtbar weiter
        if (old && current.includes('youtube')) {
          old.remove();
          frames.delete(current);
        }
      }
      current = next;
    }
    if (!current) return;
    const r = monitor.userData.pageRect;
    // schmale Fenster (Handy): Seite in Tablet-Breite laden, sonst wird alles winzig
    const w = innerWidth < 700 ? 760 : 1280;
    const h = Math.round((w * (r.top - r.bottom)) / (r.half * 2));
    const f = frameFor(current, w, h);
    camera.updateMatrixWorld();
    const pts = [[-r.half, r.top], [r.half, r.top], [-r.half, r.bottom], [r.half, r.bottom]].map(([x, y]) => {
      screen.localToWorld(v.set(x, y, 0)).project(camera);
      return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
    });
    f.style.transform = matrix3d(w, h, pts);
    f.classList.add('on');
  }
  return { update };
}
