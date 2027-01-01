// Kleine, ruhige Reaktionen der Dinge auf dem Tisch. Nichts davon öffnet etwas oder steht einem Objekt im Weg:
// - Tasse: Kaffee mit Crema, Dampf weicht dem Zeiger aus, Antippen = ein Schluck (hinterlässt einen Ring)
// - Maus: rutscht ein Stück, wenn der Zeiger sie streift; Antippen drückt sie
// - Tastatur: getippte Tasten bewegen sich mit (nur Anzeige, nichts wird abgefangen)
// - Pflanze und Stifte federn, wenn der Zeiger sie streift
// - Hope (models/cat-life.js) bekommt gesagt, wohin der Zeiger zeigt
import * as THREE from 'three';
import { Spring, calmMotion } from './spring.js';
import { islands, patchParts, pointsIn } from './models/mesh-parts.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sfx, rub } from './audio/sound.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

export function createDeskLife({ canvas, camera, objects, interactive, desk, lite, isFree, catHome, onTap }) {
  const calm = () => calmMotion.matches;
  const shown = (o) => o?.visible && o.scale.x > 0.01;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const aim = (x, y) => { ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2); ray.setFromCamera(ndc, camera); };

  // ---------- Zeiger: Lage und Weg seit dem letzten Bild (Pixel) ----------
  const ptr = { x: 0, y: 0, dx: 0, dy: 0, on: false, idle: 99 };
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (ptr.on) { ptr.dx += e.clientX - ptr.x; ptr.dy += e.clientY - ptr.y; }
    Object.assign(ptr, { x: e.clientX, y: e.clientY, on: true, idle: 0 });
  });
  canvas.addEventListener('pointerleave', () => { ptr.on = false; ptr.dx = ptr.dy = 0; });
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') Object.assign(ptr, { x: e.clientX, y: e.clientY, dx: 0, dy: 0, on: true, idle: 0 }); });

  const toys = [keyboard(), mouse(), mug(), plant()].filter(Boolean);
  const pens = penCup();

  // Welches Ding liegt sichtbar unter dem Zeiger (vor allen anklickbaren Objekten)?
  const inv = new THREE.Matrix4();
  const lr = new THREE.Ray();
  const hitP = V();
  function toyAt(x, y) {
    aim(x, y);
    let best = null;
    for (const toy of toys) {
      if (!shown(toy.obj)) continue;
      toy.obj.updateWorldMatrix(true, false);
      lr.copy(ray.ray).applyMatrix4(inv.copy(toy.obj.matrixWorld).invert());
      if (!lr.intersectBox(toy.box, hitP)) continue;
      const h = ray.intersectObject(toy.mesh, false)[0]; // genau: Kasten allein wäre zu grosszügig
      if (h && (!best || h.distance < best.d)) best = { toy, d: h.distance, p: h.point };
    }
    if (!best) return null;
    ray.far = best.d;
    const front = ray.intersectObjects(interactive, true).some((h) => !h.object.userData.hitProxy);
    ray.far = Infinity;
    return front ? null : best;
  }

  // ---------- Tastatur ----------
  function keyboard() {
    const obj = objects.keyboard;
    const mesh = obj?.getObjectByName('button_keyboard');
    if (!mesh?.isMesh) return null;
    const { pts, inv: pinv } = pointsIn(mesh, obj);
    // Reihen: Tiefe (mm), dann Blöcke [Start x, Tasten]. «Name:Breite», ohne Angabe 16.2 mm, Abstand 2.9 mm
    const ROWS = [
      [-54, -38, [-207.1, 'Escape:26 F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 TouchID'], [72.7, 'F13 F14 F15'], [133.6, 'F16 F17 F18 F19']],
      [-35, -19.5, [-207, 'Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace:25.6'], [72.7, 'Fn Home PageUp'], [133.5, 'NumLock NumpadEqual NumpadDivide NumpadMultiply']],
      [-16.6, -1, [-207.1, 'Tab:26 KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash'], [72.7, 'Delete End PageDown'], [133.5, 'Numpad7 Numpad8 Numpad9 NumpadSubtract']],
      [1.9, 17.5, [-207.1, 'CapsLock:30.8 KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter:30.4'], [133.5, 'Numpad4 Numpad5 Numpad6 NumpadAdd']],
      [20.4, 36, [-207.1, 'ShiftLeft:40.3 KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight:39.9'], [92, 'ArrowUp'], [133.5, 'Numpad1 Numpad2 Numpad3']],
      [39, 54.6, [-207.1, 'ControlLeft:25.9 AltLeft:21 MetaLeft:25.8 Space:111.6 MetaRight:25.7 AltRight:20.9 ControlRight:25.7'], [72.7, 'ArrowLeft ArrowDown ArrowRight'], [133.6, 'Numpad0:35.4 NumpadDecimal']],
      [20.4, 54.6, [191, 'NumpadEnter']],
    ];
    const keys = [];
    for (const [z0, z1, ...blocks] of ROWS) for (const [start, names] of blocks) {
      let x = start;
      for (const n of names.split(' ')) {
        const [code, w = 16.2] = n.split(':');
        keys.push({ code, x0: x / 1e3, x1: (x + +w) / 1e3, z0: z0 / 1e3, z1: z1 / 1e3 });
        x += +w + 2.87;
      }
    }
    const part = new Float32Array(pts.length * 2);
    pts.forEach((p, i) => {
      if (p.y + 0.0607 * p.z < 0.0105) return; // Gehäuse und Tastenfuss (die Tastatur steigt nach hinten leicht an)
      const k = keys.findIndex((q) => p.x > q.x0 - 0.0012 && p.x < q.x1 + 0.0012 && p.z > q.z0 - 0.0012 && p.z < q.z1 + 0.0012);
      if (k >= 0) { part[i * 2] = k + 1; part[i * 2 + 1] = 1; keys[k].n = (keys[k].n ?? 0) + 1; }
    });
    const SLOTS = 8; // so viele Tasten gleichzeitig
    const uKeys = { value: Array.from({ length: SLOTS }, () => new THREE.Vector2()) };
    patchParts(mesh, {
      part, inv: pinv, uniforms: { uKeys }, key: 'keyboard-keys', head: `uniform vec2 uKeys[${SLOTS}];`,
      move: `for (int i = 0; i < ${SLOTS}; i++) if (abs(uKeys[i].x - aPart.x) < 0.5 && aPart.x > 0.5) off.y -= 0.0017 * uKeys[i].y;`,
      // gedrückte Taste: die Beschriftung leuchtet kurz auf, sonst sähe man den kleinen Weg von weitem nicht
      glow: `if (vPart.y > 0.99) for (int i = 0; i < ${SLOTS}; i++) if (abs(uKeys[i].x - vPart.x) < 0.5) totalEmissiveRadiance += (0.012 + diffuseColor.rgb * 2.4) * vec3(1.0, 0.8, 0.55) * clamp(uKeys[i].y, 0.0, 1.0);`,
    });
    const slots = uKeys.value.map((u) => ({ u, id: 0, held: false, min: 0, s: new Spring(900, 34) }));
    const press = (id, tap) => {
      sfx('key', { big: /Space|Enter/.test(keys[id - 1].code), gap: 12 });
      let s = slots.find((o) => o.id === id) ?? slots.find((o) => !o.id);
      if (!s) return;
      s.id = id;
      s.held = !tap;
      s.min = 0.11; // auch ein kurzer Anschlag ist zu sehen
      s.s.goal = 1;
    };
    const idOf = (code) => keys.findIndex((k) => k.code === code) + 1;
    addEventListener('keydown', (e) => { const id = !e.repeat && idOf(e.code); if (id) press(id); }, true);
    addEventListener('keyup', (e) => {
      const s = slots.find((o) => o.id && o.id === idOf(e.code));
      if (s) s.held = false;
      if (e.key === 'Meta') for (const o of slots) o.held = false; // macOS meldet das Loslassen nach Cmd nicht
    }, true);
    addEventListener('blur', () => { for (const o of slots) o.held = false; });
    return {
      obj, mesh, keys, box: new THREE.Box3().setFromPoints(pts),
      click(p) {
        const l = obj.worldToLocal(p.clone());
        const k = keys.findIndex((q) => l.x > q.x0 - 0.0015 && l.x < q.x1 + 0.0015 && l.z > q.z0 - 0.0015 && l.z < q.z1 + 0.0015);
        if (k >= 0) press(k + 1, true);
      },
      update(dt) {
        for (const o of slots) {
          if (!o.id) continue;
          o.min -= dt;
          if (!o.held && o.min <= 0) o.s.goal = 0;
          if (calm()) o.s.snap(o.s.goal); else o.s.step(dt);
          o.u.set(o.id, o.s.x);
          if (!o.held && o.min <= 0 && o.s.x < 0.01) { o.id = 0; o.s.snap(0); o.u.set(0, 0); }
        }
      },
    };
  }

  // ---------- Maus ----------
  function mouse() {
    const obj = objects.mouse;
    const mesh = obj?.getObjectByName('feet_mouse');
    if (!mesh?.isMesh) return null;
    const body = obj.children[0];
    const [x, z, r] = [new Spring(13, 7.5), new Spring(13, 7.5), new Spring(16, 6.5)];
    const dip = new Spring(700, 30);
    let down = 0;
    const local = V();
    const push = (dir, at, gain) => { // dir = Weg in Metern auf dem Tisch (Welt)
      local.copy(dir).applyAxisAngle(UP, -obj.rotation.y);
      x.v += local.x * gain;
      z.v += local.z * gain;
      const a = obj.worldToLocal(at.clone());
      r.v += THREE.MathUtils.clamp((a.z * local.x - a.x * local.z) * gain * 160, -1.6, 1.6); // seitlich getroffen: dreht mit
    };
    return {
      obj, mesh, box: new THREE.Box3().setFromPoints(pointsIn(mesh, obj).pts),
      brush(hit, dir) { push(dir, hit, 9); },
      click(p) {
        down = 0.1;
        sfx('click');
        if (!calm()) push(V().subVectors(p, camera.position).setY(0).setLength(0.008), p, 7);
      },
      update(dt) {
        down -= dt;
        dip.goal = down > 0 ? 1 : 0;
        for (const s of [x, z, r]) s.step(dt);
        dip.step(dt);
        // bleibt auf ihrem Platz: höchstens gut 2 cm weg, gleitet langsam zurück
        const d = Math.hypot(x.x, z.x);
        if (d > 0.022) { x.x *= 0.022 / d; z.x *= 0.022 / d; x.v *= 0.5; z.v *= 0.5; }
        r.x = THREE.MathUtils.clamp(r.x, -0.3, 0.3);
        body.position.set(x.x, -0.0008 * dip.x, z.x);
        body.rotation.set(-0.012 * dip.x, r.x, 0);
      },
    };
  }

  // ---------- Tasse ----------
  function mug() {
    const obj = objects.mug;
    const mesh = obj?.getObjectByName('Speckled_Ceramic_Mug_-_Sub-D_PBR_Ready');
    if (!mesh?.isMesh) return null;
    const body = obj.children[0];
    const axisZ = 0.0179; // Mitte des Bechers (der Henkel verschiebt die Mitte des ganzen Modells)
    const LEVEL = [0.066, 0.055, 0.044, 0.033, 0.02];
    const radius = (y) => (y > 0.042 ? 0.0337 : 0.0337 - (0.042 - y) * 0.16);
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: cremaTexture(), roughness: 0.16 }));
    coffee.userData.fx = true;
    coffee.raycast = () => {};
    coffee.receiveShadow = true;
    const cup = new THREE.Group(); // Drehpunkt für den Kaffeespiegel
    cup.position.set(0, LEVEL[0], axisZ);
    cup.add(coffee);
    body.add(cup);
    const steam = body.children.find((c) => c.userData.wind);
    if (steam) steam.position.set(0, LEVEL[0] + 0.004, axisZ);

    let sips = 0;
    let t = -1; // Zeit im Schluck, −1 = steht
    const lift = new Spring(75, 14);
    const tip = new Spring(70, 14);
    const level = new Spring(16, 8, LEVEL[0]);
    const sx = new Spring(150, 3.6); // Kaffee schwappt nach
    const sz = new Spring(150, 3.6);
    const slot = [new Spring(40, 12), new Spring(40, 12), new Spring(30, 10)]; // steht nach jedem Schluck etwas anders
    const SLOTS = [[0, 0, 0], [0.015, 0.007, 0.35], [-0.009, 0.013, -0.2], [0.006, -0.011, 0.15]];
    const wind = new Spring(5, 2.2);
    const puff = new Spring(6, 5, 1);
    const rings = [];
    const axis = V();
    const q = new THREE.Quaternion();
    const toCam = V();
    let lastV = 0;

    // Kaffeering auf dem Tisch, dort wo die Tasse stand (trocknet mit der Zeit etwas ein)
    function stain() {
      if (rings.length >= 3) return;
      obj.updateWorldMatrix(true, false);
      const at = body.localToWorld(V(0, 0, axisZ));
      const down = new THREE.Raycaster(at.clone().setY(0.4), V(0, -1, 0));
      const y = down.intersectObject(desk, true)[0]?.point.y ?? 0;
      const s = 0.062;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
        map: ringTexture(), color: '#ffffff', transparent: true, opacity: 0, roughness: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
      }));
      m.userData.fx = true;
      m.raycast = () => {};
      m.receiveShadow = true;
      m.position.copy(obj.worldToLocal(at.setY(y + 0.0006)));
      m.rotation.y = rings.length * 2.1;
      obj.add(m);
      rings.push({ m, t: 0 });
    }
    return {
      obj, mesh, box: new THREE.Box3().setFromPoints(pointsIn(mesh, obj).pts),
      brush(hit, dir) { sx.v += dir.x * 24; sz.v += dir.z * 24; },
      click() {
        if (t >= 0) return false;
        sfx('cup', { k: 0.45 });
        if (sips >= LEVEL.length - 1) { sips = 0; level.goal = LEVEL[0]; puff.goal = 1; return; } // leer: nachgeschenkt
        if (calm()) { sips++; level.snap(LEVEL[sips]); stain(); return; }
        t = 0;
        stain();
      },
      /** Zeiger fährt durch den Dampf (dx in Metern) */
      blow(dx) { wind.v += dx * 26; },
      top: () => body.localToWorld(V(0, 0.09, axisZ)),
      update(dt, time) {
        if (t >= 0) {
          const was = t;
          t += dt;
          lift.goal = t < 1.75 ? 1 : 0;
          tip.goal = t > 0.4 && t < 1.35 ? 1 : 0;
          if (was < 0.85 && t >= 0.85) { sfx('sip'); sips++; level.goal = LEVEL[sips]; }
          if (was < 1.6 && t >= 1.6) SLOTS[sips % SLOTS.length].forEach((v, i) => { slot[i].goal = v; });
          if (t > 2.9) t = -1;
        }
        const v0 = lift.v;
        lift.step(dt);
        if (lift.x < 0) { lift.x = 0; if (lift.v < -0.02) { if (lift.v < -0.15) sfx('cup', { gap: 300 }); sx.v += lift.v * 0.5; lift.v = 0; } } // aufgesetzt
        tip.step(dt);
        slot.forEach((s) => s.step(dt));
        level.step(dt);
        // zum Besucher hin anheben und kippen
        toCam.copy(camera.position).sub(obj.position).setY(0).normalize().applyAxisAngle(UP, -obj.rotation.y);
        axis.crossVectors(UP, toCam).normalize();
        const a = 0.62 * tip.x;
        q.setFromAxisAngle(axis, a);
        body.quaternion.setFromAxisAngle(UP, slot[2].x).premultiply(q);
        body.position.set(slot[0].x, 0, slot[1].x).addScaledVector(toCam, 0.055 * lift.x);
        body.position.y = 0.085 * lift.x + 0.02 * Math.max(0, tip.x) * lift.x;
        // Flüssigkeit bleibt waagrecht und schwappt der Bewegung nach
        sx.v += (lift.v - v0) * 0.03 + (lift.v - lastV) * 0.02;
        lastV = lift.v;
        sx.x = THREE.MathUtils.clamp(sx.step(dt), -0.12, 0.12);
        sz.x = THREE.MathUtils.clamp(sz.step(dt), -0.12, 0.12);
        cup.position.y = level.x;
        cup.quaternion.copy(body.quaternion).invert().multiply(q.setFromEuler(new THREE.Euler(sz.x, 0, -sx.x)));
        coffee.scale.setScalar(radius(level.x) * (1 + 0.1 * Math.max(0, tip.x)));
        // Dampf: verweht beim Anheben, wird mit jedem Schluck weniger
        puff.goal = sips >= LEVEL.length - 1 ? 0 : (1 - 0.18 * sips) * (1 - 0.75 * Math.min(1, Math.max(0, lift.x)));
        puff.step(dt);
        wind.x = THREE.MathUtils.clamp(wind.step(dt), -0.09, 0.09);
        steam?.userData.wind(wind.x, puff.x);
        if (steam) { steam.position.y = level.x + 0.004; steam.quaternion.copy(cup.quaternion); }
        for (const r of rings) {
          r.t += dt;
          r.m.material.opacity = Math.min(1, r.t / 0.6) * (0.5 + 0.5 * Math.exp(-r.t / 30));
          r.m.material.roughness = 0.75 - 0.53 * Math.exp(-r.t / 20); // nass glänzt, trocken matt
        }
      },
    };
  }

  // ---------- Pflanze: jedes Blatt ist eine eigene Feder ----------
  function plant() {
    const obj = objects.plant;
    const mesh = obj?.getObjectByName('Snake_Plant_|_Potted_Indoor_Plant');
    if (!mesh?.isMesh) return null;
    const { pts, inv: pinv } = pointsIn(mesh, obj);
    const all = islands(mesh, pts);
    const top = Math.max(...pts.map((p) => p.y));
    const box = new THREE.Box3().setFromPoints(pts);
    const h = top - box.min.y;
    const list = all.filter((s) => s.box.max.y > box.min.y + h * 0.42 && s.box.min.y > box.min.y + h * 0.2).slice(0, 14);
    if (!list.length) return null;
    const part = new Float32Array(pts.length * 2);
    const leaves = list.map((s, n) => {
      const { min, max } = s.box;
      const foot = V();
      const tipP = V();
      let nf = 0;
      let nt = 0;
      for (const i of s.idx) {
        const f = (pts[i].y - min.y) / (max.y - min.y);
        part[i * 2] = n + 1;
        part[i * 2 + 1] = f;
        if (f < 0.15) { foot.add(pts[i]); nf++; }
        if (f > 0.85) { tipP.add(pts[i]); nt++; }
      }
      const stiff = 60 + 90 * (1 - (max.y - min.y) / h); // kurze Blätter sind steifer
      return { foot: foot.divideScalar(nf || 1), tip: tipP.divideScalar(nt || 1), x: new Spring(stiff, 3.4), z: new Spring(stiff, 3.4), ph: n * 1.7 };
    });
    const uBend = { value: leaves.map(() => new THREE.Vector2()) };
    patchParts(mesh, {
      part, inv: pinv, uniforms: { uBend }, key: `plant-${leaves.length}`, head: `uniform vec2 uBend[${leaves.length}];`,
      move: `for (int i = 0; i < ${leaves.length}; i++) if (abs(aPart.x - 1.0 - float(i)) < 0.5) {
        vec2 b = uBend[i] * aPart.y * aPart.y;
        off = vec3(b.x, -dot(b, b) * 1.6, b.y);
      }`,
    });
    const side = V();
    const a = V();
    const b = V();
    return {
      obj, mesh, box,
      click(p) {
        if (calm()) return;
        for (const l of leaves) {
          a.copy(l.tip).applyMatrix4(obj.matrixWorld);
          const d = a.distanceTo(p);
          const k = Math.exp(-(d * d) / 0.045);
          l.x.v += (0.25 + 0.55 * k) * Math.sign(a.x - p.x || 1);
          l.z.v -= 0.4 * k;
        }
      },
      sweep(dx, dy) {
        side.setFromMatrixColumn(camera.matrixWorld, 0);
        let touch = 0;
        for (const l of leaves) {
          a.copy(l.foot).applyMatrix4(obj.matrixWorld);
          b.copy(l.tip).applyMatrix4(obj.matrixWorld);
          const dist = b.distanceTo(camera.position);
          const near = nearSegment(a, b, 26);
          if (!near) continue;
          touch = Math.max(touch, near.k);
          const m = metresPerPixel(dist);
          const g = near.k * (0.3 + 0.7 * near.f) * 8;
          l.x.v += THREE.MathUtils.clamp(dx * m * g, -0.6, 0.6);
          l.z.v += THREE.MathUtils.clamp(dy * m * g * 0.6, -0.4, 0.4);
        }
        if (touch) rub('leaf', (touch * Math.hypot(dx, dy)) / 30);
      },
      update(dt, time) {
        leaves.forEach((l, i) => {
          l.x.step(dt);
          l.z.step(dt);
          const sway = calm() ? 0 : 0.0022; // Zimmerluft
          uBend.value[i].set(
            THREE.MathUtils.clamp(l.x.x, -0.07, 0.07) + Math.sin(time * 0.8 + l.ph) * sway,
            THREE.MathUtils.clamp(l.z.x, -0.07, 0.07) + Math.sin(time * 0.63 + l.ph * 2.3) * sway,
          );
        });
      },
    };
  }

  // ---------- Stifte im Becher (gehören zum Gästebuch, models/notes.js): hier nur Form und Federn ----------
  function penCup() {
    const holder = [];
    objects.notes?.traverse((o) => {
      if (o.isGroup && o.children.length === 1 && o.children[0].geometry?.type === 'CylinderGeometry') holder.push(o);
    });
    for (const p of holder) {
      const pen = p.children[0];
      const { radiusTop: r, height: h } = pen.geometry.parameters;
      if (!pen.geometry.userData.pen) pen.geometry = penGeometry(r, h);
    }
    const list = holder.map((o) => ({ o, x: o.rotation.x, z: o.rotation.z, sx: new Spring(210, 5.5), sz: new Spring(210, 5.5) }));
    const a = V();
    const b = V();
    return {
      sweep(dx, dy) {
        for (const p of list) {
          a.setFromMatrixPosition(p.o.matrixWorld);
          b.set(0, 0.13, 0).applyMatrix4(p.o.matrixWorld);
          const near = nearSegment(a, b, 14);
          if (!near) continue;
          p.sz.v -= THREE.MathUtils.clamp(dx * near.k * 0.16, -2.4, 2.4);
          p.sx.v += THREE.MathUtils.clamp(dy * near.k * 0.1, -1.6, 1.6);
        }
      },
      update(dt) {
        for (const p of list) {
          if (p.sx.still && p.sz.still) continue;
          // der Becherrand hält die Stifte: höchstens ein paar Grad
          p.sx.x = THREE.MathUtils.clamp(p.sx.step(dt), -0.09, 0.09);
          p.sz.x = THREE.MathUtils.clamp(p.sz.step(dt), -0.09, 0.09);
          p.o.rotation.x = p.x + p.sx.x;
          p.o.rotation.z = p.z + p.sz.x;
        }
      },
    };
  }

  // ---------- Hilfen ----------
  const metresPerPixel = (dist) => (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist) / innerHeight;
  const pa = V();
  const pb = V();
  /** Abstand des Zeigers zu einer Strecke im Bild: { k: Nähe 0…1, f: Lage auf der Strecke } oder null */
  function nearSegment(a, b, reach) {
    pa.copy(a).project(camera);
    pb.copy(b).project(camera);
    if (pa.z > 1 || pb.z > 1) return null;
    const ax = ((pa.x + 1) / 2) * innerWidth;
    const ay = ((1 - pa.y) / 2) * innerHeight;
    const bx = ((pb.x + 1) / 2) * innerWidth - ax;
    const by = ((1 - pb.y) / 2) * innerHeight - ay;
    const f = THREE.MathUtils.clamp(((ptr.x - ax) * bx + (ptr.y - ay) * by) / (bx * bx + by * by || 1), 0, 1);
    const d = Math.hypot(ptr.x - ax - bx * f, ptr.y - ay - by * f);
    return d < reach ? { k: 1 - d / reach, f } : null;
  }

  const T = Object.fromEntries(toys.map((t) => [t.obj.name, t]));
  const ground = new THREE.Plane(UP.clone(), -0.02);
  const p0 = V();
  const p1 = V();
  const step = V();
  const gaze = V();
  let hover = null;

  return {
    keys: T.keyboard?.keys,
    /** Ding zum Antupfen unter dem Zeiger, sonst null */
    over(x, y) { hover = toyAt(x, y); return hover?.toy.obj ?? null; },
    click(x, y) {
      const h = toyAt(x, y);
      if (!h || !isFree()) return false;
      if (h.toy.click(h.p) !== false) onTap?.(h.toy.obj, h.p);
      return true;
    },
    update(dt, time) {
      const free = isFree();
      ptr.idle += dt;
      const moved = Math.hypot(ptr.dx, ptr.dy);
      if (free && ptr.on && moved > 0.5 && !calm()) {
        const cap = Math.min(1, 90 / moved); // ein Ruck quer übers Bild wirft nichts um
        const dx = ptr.dx * cap;
        const dy = ptr.dy * cap;
        if (shown(T.plant?.obj)) T.plant.sweep(dx, dy);
        pens.sweep(dx, dy);
        if (hover?.toy.brush) {
          aim(ptr.x - dx, ptr.y - dy);
          const from = ray.ray.intersectPlane(ground, p0);
          aim(ptr.x, ptr.y);
          const to = ray.ray.intersectPlane(ground, p1);
          if (from && to) hover.toy.brush(hover.p, step.subVectors(to, from).clampLength(0, 0.05));
        }
        if (shown(T.mug?.obj)) {
          const s = T.mug.top();
          const near = nearSegment(s, p0.copy(s).setY(s.y + 0.16), 34);
          if (near) T.mug.blow(dx * near.k * metresPerPixel(s.distanceTo(camera.position)));
        }
      }
      ptr.dx = ptr.dy = 0;
      for (const toy of toys) if (shown(toy.obj)) toy.update(dt, time);
      pens.update(dt);
      // Hope schaut dem Zeiger nach, solange er sich ab und zu bewegt
      const look = objects.cat.userData.lookAt;
      if (look) {
        const want = free && ptr.on && ptr.idle < (lite ? 3 : 6) && catHome() && !calm();
        if (want) {
          aim(ptr.x, ptr.y);
          const hit = ray.ray.intersectPlane(ground, p0);
          const d = hit ? Math.min(1.5, hit.distanceTo(camera.position)) : 1.5;
          ray.ray.at(d, gaze);
        }
        look(want ? gaze : null);
      }
    },
  };
}

// Stift: Schaft mit Fuge, Kappe mit Clip, runde Enden (ein Mesh, gleiche Farbe)
function penGeometry(r, h) {
  const y = h / 2;
  const prof = [[0, -y], [r * 0.45, -y], [r * 0.95, -y + 0.004], [r, -y + 0.006], [r, y - 0.046], [r * 0.86, y - 0.0455], [r * 0.86, y - 0.0445], [r * 1.12, y - 0.044], [r * 1.12, y - 0.003], [r * 0.95, y - 0.0006], [r * 0.5, y], [0, y]];
  const body = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 18);
  const clip = new THREE.BoxGeometry(r * 0.55, 0.03, r * 0.3).translate(0, y - 0.019, r * 1.42);
  const knob = new THREE.BoxGeometry(r * 0.55, 0.003, r * 0.6).translate(0, y - 0.005, r * 1.2);
  const g = mergeGeometries([body, clip, knob]);
  g.userData.pen = true;
  return g;
}

// Kaffee von oben: dunkel in der Mitte, haselnussbrauner Rand, ein paar Bläschen
function cremaTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 20, 128, 128, 128);
  g.addColorStop(0, '#2b1408');
  g.addColorStop(0.62, '#341a0b');
  g.addColorStop(0.86, '#5c3115');
  g.addColorStop(0.96, '#8a5226');
  g.addColorStop(1, '#3a1d0c');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  let s = 7;
  const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2;
    const d = 128 * (0.94 - 0.42 * rand() ** 2.4);
    x.strokeStyle = `rgba(196,136,78,${0.12 + rand() * 0.35})`;
    x.lineWidth = 1;
    x.beginPath();
    x.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 0.8 + rand() * 3, 0, Math.PI * 2);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Kaffeering: ungleich dicke Linie mit einer Lücke und einem Tropfen
let ringTex = null;
function ringTexture() {
  if (ringTex) return ringTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  for (let i = 0; i < 220; i++) {
    const a = (i / 220) * Math.PI * 2;
    const w = 3.4 + 3.2 * (0.5 + 0.5 * Math.sin(a * 2 + 0.6)) + Math.sin(a * 7) * 0.6;
    const al = 0.5 + 0.4 * Math.max(0, Math.sin(a * 1.5 + 0.9)) - (a > 4.1 && a < 4.7 ? 0.3 : 0);
    x.strokeStyle = `rgba(150,92,48,${al})`;
    x.lineWidth = w;
    x.beginPath();
    x.arc(128, 128, 96 + Math.sin(a * 3) * 0.8, a, a + 0.034);
    x.stroke();
  }
  x.fillStyle = 'rgba(150,92,48,.6)';
  x.beginPath();
  x.ellipse(214, 196, 6, 5, 0.4, 0, Math.PI * 2);
  x.fill();
  ringTex = new THREE.CanvasTexture(c);
  ringTex.colorSpace = THREE.SRGBColorSpace;
  return ringTex;
}
