// Echte Website auf dem Monitor: ein iframe wird in der Nahansicht perspektivisch genau
// auf die Bildschirmfläche gelegt. So lässt sich die Seite scrollen und anklicken,
// ohne das Portfolio zu verlassen. Geht nur bei Seiten, die das Einbetten erlauben.
import * as THREE from 'three';
import { homography, cssMatrix, screenCorners } from './homography.js';
import { tr } from './i18n.js';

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
      f.title = tr('desk.siteTitle', { url });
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
    f.style.transform = cssMatrix(homography(w, h, screenCorners(screen, r, camera, v)));
    f.classList.add('on');
  }
  return { update };
}
