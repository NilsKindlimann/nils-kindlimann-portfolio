// Ein Materialstil für alles: ruhige Farben, matt, ohne Foto-Rauschen. Die Blender-Modelle bringen gebackene
// PBR-Texturen mit, die gecodeten Dinge nur Farben. Damit beide zusammenpassen, bekommt jedes Material hier
// Rauheit und Metall aus derselben kleinen Tabelle; Rauheits-, Metall- und Normalen-Texturen fallen weg.
//
//   applyFinish(scene);   // einmal nach dem Aufbau; ändert Materialien an Ort und Stelle (?nofinish schaltet es zum Vergleichen aus)
//
// blender/strip-maps.mjs liest RULES auch und wirft die nicht mehr gebrauchten Bilder aus den .glb-Dateien.

// ---------- Oberflächen: [Rauheit, Metall, Anteil Spiegelung der Umgebung] ----------
export const SURFACE = {
  wood: [0.68, 0, 0.8],
  leather: [0.5, 0, 0.8], // fängt den Lampenschein auf dem Tisch
  metal: [0.42, 0.55, 1.4],
  chrome: [0.3, 0.85, 2.2],
  enamel: [0.38, 0, 1],
  plastic: [0.52, 0, 1],
  ceramic: [0.5, 0, 1],
  glass: [0.2, 0, 1],
  fabric: [0.95, 0, 0.6],
  paper: [0.92, 0, 0.6],
  plant: [0.75, 0, 0.8],
};

// ---------- Blender-Materialien: [Name, Oberfläche, Optionen] (der erste Treffer gilt) ----------
// color = einfarbig statt Farbtextur · ao = gebackene Selbstverschattung behalten ·
// glow = Leucht-Textur mit dieser Stärke behalten
export const RULES = [
  [/^1920s Wooden Office Desk/, 'leather', { ao: true }],
  [/^Bookcase wood/, 'wood', { ao: true }],
  [/^window\.?001/, 'wood', { ao: true }],
  [/^(Rideau|Plane\.?004)_baked/, 'fabric', { color: '#a79d8f', ao: true }],
  [/^Tringle/, 'metal', { color: '#2a2624' }],
  // MacBook, Monitor, Tastatur, Maus
  [/^(Back cover|Screan)_baked/, 'metal', { color: '#232327' }],
  [/^Fan_baked/, 'plastic', { color: '#141416' }],
  [/^(Corps|Kayboard back|Keyboard|Top Key)_baked/, 'metal', {}],
  [/^monitor_screen/, 'glass', { color: '#050506' }], // liegt hinter dem gecodeten Bildschirm
  [/^monitor_/, 'metal', {}],
  [/^magic_keyboard/, 'plastic', { glow: 0.3 }], // Beschriftung bleibt im Dunkeln lesbar
  [/^magic_mouse/, 'plastic', { glow: 0.3 }],
  [/^mouse_logo/, 'plastic', {}],
  // iPhone
  [/^Screen$/, 'glass', { color: '#050506' }],
  [/^(Cube|Circle)[._\d]*baked/, 'metal', { color: '#1d1d21' }],
  [/^(iphone|Material\.?003)/, 'metal', {}],
  // Lampe, Tasse, Pflanze, Beistelltisch
  [/^Bell Portable/, 'enamel', { glow: 1 }],
  [/^mug_/, 'ceramic', { color: '#c98f73' }],
  [/^Snake Plant/, 'plant', {}],
  [/^(Barres|Poign|Serrure)/, 'chrome', { color: '#c4c6ca' }],
  [/^Pieds/, 'plastic', { color: '#1a1a1c' }],
  [/^USM Panels/, 'plastic', { color: '#b98d5c' }],
  // Raum (models/room-decor.js): eine kleine Farbtextur pro Möbel
  [/^decor-(carpet)/, 'fabric', {}],
  [/^decor-(sofa|binder)/, 'leather', {}],
  [/^decor-(door|cabinet|lamptable|drafting)/, 'wood', {}],
  [/^decor-(books)/, 'paper', {}],
  [/^decor-(flower)/, 'plant', {}],
  [/^decor-(mat|penholder)/, 'plastic', {}],
];
export const ruleFor = (name) => RULES.find(([re]) => re.test(name));

// Bildschirme, Papier mit Zeichnung und Hopes Fell haben ihre eigenen Regeln
const KEEP = new Set(['card', 'sketchbook', 'cat']);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const drop = (m, ...maps) => { for (const k of maps) if (m[k]) { m[k] = null; m.needsUpdate = true; } };

function finish(m) {
  const rule = ruleFor(m.name);
  if (!rule) {
    // Gecodet: nur die Ausreisser (Spiegelglanz, volles Metall) in denselben Bereich holen
    if (m.transparent || m.emissiveMap) return;
    m.roughness = clamp(m.roughness, 0.42, 0.95);
    m.metalness = Math.min(m.metalness, 0.55);
    return;
  }
  const [, surface, { color, ao, glow }] = rule;
  [m.roughness, m.metalness, m.envMapIntensity] = SURFACE[surface];
  drop(m, 'roughnessMap', 'metalnessMap', 'normalMap');
  if (!ao) drop(m, 'aoMap');
  if (color) { drop(m, 'map'); m.color.set(color); }
  if (glow) m.emissiveIntensity = glow;
  else { drop(m, 'emissiveMap'); m.emissive.set('#000000'); m.emissiveIntensity = 1; }
  if (m.isMeshPhysicalMaterial) m.clearcoat = m.sheen = m.anisotropy = 0;
}

/** Alle Materialien unter root angleichen. Mehrmals aufrufen schadet nicht: Fertiges ist markiert, Klone (Hover) auch. */
export function applyFinish(root) {
  const walk = (o) => {
    if (KEEP.has(o.name)) return;
    if (o.isMesh && o.name !== 'screen' && !o.userData.hitProxy) {
      for (const m of [o.material].flat()) if (m.isMeshStandardMaterial && !m.userData.finished) { m.userData.finished = true; finish(m); }
    }
    o.children.forEach(walk);
  };
  walk(root);
}
