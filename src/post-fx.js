// Desktop: alles, was die Tiefe des Bildes braucht, in einem einzigen Durchgang mit halber Auflösung:
//   R = Umgebungsverschattung (Ecken, Fugen) · G = Dunst im Lampenkegel · B = Dunst im Fensterstrahl · A = Tiefe
// Zusammengesetzt wird im ohnehin nötigen letzten Durchgang (grade.js), dort läuft auch die Bewegungsunschärfe mit.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tDepth;
  uniform mat4 uProj, uInvProj, uCamWorld;
  uniform vec2 uRes; // Pixel des halben Bildes
  uniform float uAo, uLampOn, uBeamOn;
  uniform vec3 uLampAt, uToSun, uCat;
  uniform vec4 uWin; // Mitte x, halbe Breite, Unterkante, Beginn des Bogens
  uniform float uWinZ, uOpen;
  vec3 at(vec2 uv) { vec4 p = uInvProj * vec4(vec3(uv, textureLod(tDepth, uv, 0.0).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
  float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main() {
    vec3 p = at(vUv);
    float ign = noise(gl_FragCoord.xy);
    float ao = 1.0;
    if (uAo > 0.0) {
      vec2 px = 1.0 / uRes;
      vec3 r = at(vUv + vec2(px.x, 0.0)) - p, l = p - at(vUv - vec2(px.x, 0.0)), t = at(vUv + vec2(0.0, px.y)) - p, b = p - at(vUv - vec2(0.0, px.y));
      vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(t.z) < abs(b.z) ? t : b));
      const float R = 0.11; // Meter
      float rad = min(R * uProj[1][1] * 0.5 / -p.z, 0.12), sum = 0.0;
      for (int i = 0; i < 10; i++) {
        float f = (float(i) + 0.5) / 10.0, a = float(i) * 2.4 + ign * 6.2832;
        vec3 v = at(vUv + vec2(cos(a) * uRes.y / uRes.x, sin(a)) * rad * f) - p;
        float vv = dot(v, v), w = max(0.0, R * R - vv);
        sum += w * w * w * max(0.0, (dot(v, n) - 0.006 + p.z * 0.003) / (vv + 1e-4));
      }
      ao = clamp(1.0 - sum * 2.2 / (pow(R, 6.0) * 10.0) * R, 0.3, 1.0);
      // Hopes Fell: jedes Haar gäbe einen Fleck, sie bekommt nur wenig. Der Boden unter ihr behält den Schatten.
      vec3 c = (uCamWorld * vec4(p, 1.0)).xyz - uCat;
      ao = mix(ao, 1.0, 0.85 * smoothstep(0.006, 0.02, c.y) * smoothstep(0.42, 0.34, length(c - vec3(0.0, 0.14, 0.0))));
    }
    float lamp = 0.0, beam = 0.0;
    vec3 eye = uCamWorld[3].xyz, dir = mat3(uCamWorld) * normalize(p);
    float far = min(length(p), 5.0);
    if (uLampOn > 0.0) {
      // nur das Stück des Sehstrahls in der Nähe der Lampe
      const float S = 0.62;
      vec3 o = eye - uLampAt; float b = dot(o, dir), h = b * b - dot(o, o) + S * S;
      if (h > 0.0) {
        h = sqrt(h); float t0 = max(0.0, -b - h), t1 = min(far, -b + h), dt = (t1 - t0) / 7.0;
        if (t1 > t0) for (int i = 0; i < 7; i++) {
          vec3 q = o + dir * (t0 + (float(i) + ign) * dt); float d = length(q);
          float cone = smoothstep(0.12, 0.62, -q.y / d); // der Schirm lässt das Licht nur nach unten
          lamp += cone * dt / (d * d + 0.03) * smoothstep(S, 0.1, d);
        }
      }
    }
    if (uBeamOn > 0.0) {
      float dt = far / 12.0;
      for (int i = 0; i < 12; i++) {
        vec3 q = eye + dir * (float(i) + ign) * dt;
        float k = (uWinZ - q.z) / uToSun.z; // zurück zum Fenster
        if (k < 0.0 || k > 2.4) continue;
        vec2 h = (q + uToSun * k).xy; float soft = 0.015 + k * 0.05, x = abs(h.x - uWin.x);
        float top = uWin.w + sqrt(max(0.0, uWin.y * uWin.y - x * x));
        float in_ = smoothstep(uWin.y * uOpen + soft, uWin.y * uOpen - soft, x) * smoothstep(uWin.z - soft, uWin.z + soft, h.y) * smoothstep(top + soft, top - soft, h.y);
        in_ *= 1.0 - 0.55 * smoothstep(0.02 + soft * 0.5, 0.004, x); // Mittelpfosten
        beam += in_ * dt * exp(-k * 0.9);
      }
    }
    gl_FragColor = vec4(ao, lamp, beam, -p.z);
  }`;

export class DepthFx extends Pass {
  constructor(camera, { opening }) {
    super();
    this.camera = camera;
    this.needsSwap = false;
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tDepth: { value: null }, uProj: { value: camera.projectionMatrix }, uInvProj: { value: camera.projectionMatrixInverse }, uCamWorld: { value: camera.matrixWorld },
        uRes: { value: new THREE.Vector2() }, uAo: { value: 1 }, uLampOn: { value: 1 }, uBeamOn: { value: 1 }, uLampAt: { value: new THREE.Vector3() }, uCat: { value: new THREE.Vector3(0, -9, 0) }, uToSun: { value: new THREE.Vector3(0, 0, -1) },
        uWin: { value: opening }, uWinZ: { value: -0.9 }, uOpen: { value: 1 },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: FRAG, depthTest: false, depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.material);
  }
  setSize(w, h) {
    this.target.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.material.uniforms.uRes.value.set(this.target.width, this.target.height);
  }
  render(renderer, write, read) {
    this.material.uniforms.tDepth.value = read.depthTexture;
    if (this.depthOut) this.depthOut.value = read.depthTexture;
    renderer.setRenderTarget(this.target);
    this.quad.render(renderer);
  }
}
