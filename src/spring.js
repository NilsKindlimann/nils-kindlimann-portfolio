// Gedämpfte Feder für kleine Bewegungen auf dem Tisch. k = Steifigkeit, c = Dämpfung (kritisch bei 2·√k).
// Fester Teilschritt, damit sie auch bei tiefer Bildrate stabil bleibt.
export class Spring {
  constructor(k = 120, c = 14, x = 0) { Object.assign(this, { k, c, x, v: 0, goal: x }); }

  step(dt) {
    const n = Math.max(1, Math.ceil(dt / 0.012));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += ((this.goal - this.x) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
    return this.x;
  }

  snap(x) { this.x = this.goal = x; this.v = 0; return x; }

  get still() { return Math.abs(this.goal - this.x) < 1e-4 && Math.abs(this.v) < 1e-3; }
}

export const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
