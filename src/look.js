// Verbindet die Bild-Bausteine mit dem Licht der Szene: Spiegelumgebung, Schatten, Durchscheinen, Dunst, Vignette.
// main.js ruft light(…) aus updateLighting auf und update(…) einmal pro Bild vor dem Zeichnen.
import * as THREE from 'three';
import { createShadowCare } from './shadow-care.js';
import { AMBIENT, setDetail, THROUGH } from './models/surface-detail.js';

const FILL_NIGHT = new THREE.Color('#ffe2c4');
const FILL_DARK = new THREE.Color('#93a3cc');
const FILL_DAY = new THREE.Color('#f4f3f2');

export function createLook({ scene, renderer, quality, env, sun, lampLight, objects, beam, depthFx, grade, lite }) {
  const cat = objects.cat?.children[0];
  const care = createShadowCare({ scene, lights: [sun, lampLight].filter((l) => l.castShadow), cat });
  const win = objects.window.userData.opening;
  const v = new THREE.Vector3();
  let day = { day: 0, dusk: 0, lamp: 0, curtain: 1 };
  let blurOk = false;
  const tint = new THREE.Color();
  AMBIENT.uEnvK = env.uEnvK;

  // Handy hat keinen letzten Durchgang: Vignette als ruhende Fläche über dem Bild, unter allen Knöpfen
  let veil = null;
  if (!grade) {
    veil = document.createElement('div');
    veil.className = 'veil';
    veil.setAttribute('aria-hidden', 'true');
    veil.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:1;opacity:0;transition:opacity .6s;background:radial-gradient(ellipse 78% 68% at 50% 47%,transparent 55%,rgba(8,5,4,.42) 100%)';
    document.querySelector('#scene').after(veil);
  }

  quality.watch((q) => {
    setDetail(q.on('detail'));
    sun.shadow.radius = q.on('soft') ? 11 : 3;
    if (lampLight.castShadow) lampLight.shadow.radius = q.on('soft') ? 9 : 4;
    care.redraw();
    if (depthFx) depthFx.enabled = q.on('ao') || q.on('beam');
    if (depthFx && !depthFx.enabled) grade.uniforms.tZ.value = null; // sonst hält die Farbstimmung einen Tiefenpuffer in alter Grösse fest
    beam.shaft.visible = !(depthFx && q.on('beam')); // sonst käme das Licht im Dunst doppelt
    blurOk = q.on('blur') && !!depthFx && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (q.tier !== 'high' && !lite) renderer.setPixelRatio(Math.min(devicePixelRatio, q.tier === 'low' ? 1 : 1.5));
    if (!lite) dispatchEvent(new Event('resize'));
  });

  return {
    light(state) {
      day = state;
      env.light(state);
      const day2 = state.day ** 1.6; // Dämmerung bleibt stimmungsvoll
      AMBIENT.uAmbFill.value.copy(FILL_NIGHT).multiplyScalar(0.13 * state.lamp).add(tint.copy(FILL_DARK).multiplyScalar(0.85 * (1 - state.lamp) * (1 - state.day))).add(tint.copy(FILL_DAY).multiplyScalar(1.6 * day2 + 0.15 * state.dusk));
      AMBIENT.uAmbGain.value = 1.4 + 1.8 * day2;
      AMBIENT.uAmbRoom.value = 0.5 + 0.55 * day2 + 0.7 * (1 - state.lamp) * (1 - state.day);
      scene.environmentIntensity = 1 + day2 * 2.6 + (lite ? 3 : 1.5) * (1 - state.lamp) * (1 - state.day); // Material ohne eigenen Zusatz (Fell, Karte)
    },
    update(dt, { focused, flying, opening, intro, busy }) {
      scene.updateMatrixWorld();
      care.update(dt);
      quality.frame(busy);
      if (quality.on('env')) env.update(dt, busy);
      // Licht hinter Stoff und Blättern
      THROUGH.uSunTo.value.copy(sun.position).sub(sun.target.position).normalize();
      const thin = quality.on('sss') ? 1 : 0;
      THROUGH.uSunCol.value.copy(beam.mat.color).multiplyScalar(thin * (0.05 + 1.5 * day.day + 1.6 * day.dusk));
      lampLight.getWorldPosition(THROUGH.uLampAtW.value);
      THROUGH.uLampColW.value.copy(lampLight.color).multiplyScalar(thin * lampLight.intensity * 0.35);
      if (veil) veil.style.opacity = focused || opening || !quality.on('vignette') ? 0 : 1;
      if (!grade?.uniforms.uAoK) return;
      const g = grade.uniforms;
      const deep = depthFx?.enabled ? 1 : 0;
      const haze = deep && quality.on('beam') && !focused ? 1 : 0;
      g.uVignette.value = quality.on('vignette') ? 1 : 0;
      g.uAoK.value = deep && quality.on('ao') ? 0.85 * g.uAmount.value : 0;
      g.uLampHaze.value.copy(lampLight.color).multiplyScalar(haze * lampLight.intensity * 0.0045);
      g.uBeamHaze.value.copy(beam.mat.color).multiplyScalar(haze * beam.mat.opacity * 9 * (beam.grp.visible ? 1 : 0));
      grade.update(dt, focused || opening, { blur: blurOk && deep && flying && !intro ? 1 : 0 });
      if (!deep) return;
      const f = depthFx.material.uniforms;
      f.uAo.value = g.uAoK.value;
      f.uLampOn.value = g.uLampHaze.value.r;
      f.uBeamOn.value = Math.max(g.uBeamHaze.value.r, g.uBeamHaze.value.b);
      f.uLampAt.value.copy(THROUGH.uLampAtW.value);
      f.uToSun.value.copy(THROUGH.uSunTo.value);
      cat?.getWorldPosition(f.uCat.value);
      if (win) {
        const o = objects.window;
        o.localToWorld(v.set(win.cx, win.y0, win.z));
        const s = o.scale.x;
        f.uWin.value.set(v.x, win.halfW * s, v.y, v.y + (win.archY - win.y0) * s);
        f.uWinZ.value = v.z;
        f.uOpen.value = 0.35 + 0.65 * day.curtain;
      }
    },
  };
}
