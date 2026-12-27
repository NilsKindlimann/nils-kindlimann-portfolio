// Zusatz an ein eingebautes Material hängen, ohne vorhandene Zusätze zu verlieren: Fell, Vorhang, Lampenknopf, Raumlicht …
// hängen am selben Haken (onBeforeCompile). Klone (Hover in main.js) behalten den Zusatz.
export function patchShader(mat, key, fn) {
  const before = mat.onBeforeCompile;
  const keyBefore = mat.customProgramCacheKey.bind(mat);
  const cloneBefore = mat.clone;
  mat.onBeforeCompile = (sh, r) => { before.call(mat, sh, r); fn(sh, r); };
  mat.customProgramCacheKey = () => `${keyBefore()}|${key}`;
  mat.clone = function () {
    const c = cloneBefore.call(this);
    c.onBeforeCompile = this.onBeforeCompile;
    c.customProgramCacheKey = this.customProgramCacheKey;
    c.clone = this.clone;
    return c;
  };
  mat.needsUpdate = true;
  return mat;
}
