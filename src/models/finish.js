// Ein Materialstil für alles. Die Blender-Modelle bringen gebackene PBR-Texturen mit, die gecodeten Dinge nur Farben.
// Damit beide zusammenpassen, bekommt jedes Material hier Rauheit, Metall, Spiegelung und feine Struktur aus derselben
// kleinen Tabelle. Wo es echte Karten gibt (pbr-maps.js: Rauheit, Metall, Normalen), ersetzen sie die festen Werte.
//
//   applyFinish(scene);   // einmal nach dem Aufbau; ändert Materialien an Ort und Stelle (?nofinish schaltet es zum Vergleichen aus)
//
// blender/strip-maps.mjs liest RULES auch und wirft die nicht mehr gebrauchten Bilder aus den .glb-Dateien.

// ---------- Oberflächen: [Rauheit, Metall, Spiegelung der Umgebung, feine Struktur (models/surface-detail.js)] ----------
export const SURFACE = {
  wood: [0.52, 0, 1, { layer: 'wood', bump: 0.3, rough: 0.5, tone: 0.55 }],
  leather: [0.46, 0, 1, { layer: 'leather', bump: 1, rough: 0.9, tone: 1 }],
  metal: [0.38, 0.6, 1, { layer: 'brushed', bump: 0.06, rough: 0.25, tone: 0.2 }],
  anodised: [0.42, 0.6, 1, { layer: 'speckle', bump: 0.03, rough: 0.08, tone: 0.05 }], // MacBook, Monitor, iPhone
  chrome: [0.16, 0.95, 1, { layer: 'speckle', bump: 0, rough: 0.12, tone: 0 }],
  brass: [0.27, 0.95, 1, { layer: 'brushed', bump: 0.05, rough: 0.25, tone: 0.2 }],
  steel: [0.28, 0.95, 1, { layer: 'brushed', bump: 0.05, rough: 0.25, tone: 0.2 }],
  enamel: [0.34, 0, 1, { layer: 'speckle', bump: 0.03, rough: 0.2, tone: 0.1 }],
  plastic: [0.5, 0, 1, { layer: 'speckle', bump: 0.1, rough: 0.2, tone: 0 }],
  ceramic: [0.36, 0, 1, { layer: 'speckle', bump: 0.12, rough: 0.25, tone: 0.7 }],
  glass: [0.08, 0, 1, null],
  marble: [0.16, 0, 1, { layer: 'marble', bump: 0, rough: 0.2, tone: 0.8 }],
  plaster: [0.92, 0, 0.6, { layer: 'plaster', bump: 0.6, rough: 0.35, tone: 0.14 }],
  fabric: [0.95, 0, 0.6, { layer: 'linen', bump: 1.25, rough: 0.3, tone: 1.5 }],
  carpet: [1, 0, 0.5, { layer: 'pile', bump: 1.3, rough: 0.2, tone: 0.8 }],
  paper: [0.92, 0, 0.6, { layer: 'paper', bump: 0.35, rough: 0.2, tone: 0.8 }],
  plant: [0.5, 0, 0.8, { layer: 'speckle', bump: 0.1, rough: 0.3, tone: 0.2, thin: 0.5 }],
};
// Raum: Materialien heissen room-<Oberfläche>-<was> (models/room*.js). Andere Namen für dasselbe:
const ALIAS = {
  oak: 'wood', walnut: 'wood', parquet: 'wood', linen: 'fabric', wool: 'carpet', velvet: 'carpet', rug: 'carpet', felt: 'carpet', cotton: 'fabric',
  gold: 'brass', bronze: 'brass', iron: 'metal', aluminium: 'metal', nickel: 'chrome', lacquer: 'enamel', paint: 'enamel', porcelain: 'ceramic',
  stone: 'marble', travertine: 'marble', leaf: 'plant', leaves: 'plant', wall: 'plaster', ceiling: 'plaster', vinyl: 'plastic', canvas: 'fabric',
  bark: 'wood', sisal: 'fabric', soil: 'carpet',
};

// ---------- Blender-Materialien: [Name, Oberfläche, Optionen] (der erste Treffer gilt) ----------
// color = einfarbig statt Farbtextur · ao = gebackene Selbstverschattung behalten ·
// glow = Leucht-Textur mit dieser Stärke behalten
export const RULES = [
  [/^1920s Wooden Office Desk/, 'wood', { ao: true, leather: true }],
  [/^Bookcase wood/, 'wood', { ao: true }],
  [/^window\.?001/, 'wood', { ao: true }],
  [/^(Rideau|Plane\.?004)_baked/, 'fabric', { color: '#a79d8f', ao: true, thin: 0.55 }],
  [/^Tringle/, 'metal', { color: '#2a2624' }],
  // MacBook, Monitor, Tastatur, Maus
  [/^(Back cover|Screan)_baked/, 'anodised', { color: '#232327' }],
  [/^Fan_baked/, 'plastic', { color: '#141416' }],
  [/^(Corps|Kayboard back|Keyboard|Top Key)_baked/, 'anodised', {}],
  [/^monitor_screen/, 'glass', { color: '#050506' }], // liegt hinter dem gecodeten Bildschirm
  [/^monitor_/, 'anodised', {}],
  [/^magic_keyboard/, 'plastic', { glow: 0.3 }], // Beschriftung bleibt im Dunkeln lesbar
  [/^magic_mouse/, 'plastic', { glow: 0.3 }],
  [/^mouse_logo/, 'plastic', {}],
  // iPhone
  [/^Screen$/, 'glass', { color: '#050506' }],
  [/^(Cube|Circle)[._\d]*baked/, 'anodised', { color: '#1d1d21' }],
  [/^(iphone|Material\.?003)/, 'anodised', {}],
  // Lampe, Tasse, Pflanze, Beistelltisch
  [/^Bell Portable/, 'enamel', { glow: 1 }],
  [/^mug_/, 'ceramic', { color: '#c98f73' }],
  [/^Snake Plant/, 'plant', {}],
  [/^(Barres|Poign|Serrure)/, 'chrome', { color: '#c4c6ca' }],
  [/^Pieds/, 'plastic', { color: '#1a1a1c' }],
  [/^USM Panels/, 'plastic', { color: '#b98d5c' }],
  // Requisiten auf Tisch und Regal (models/room-decor.js); Möbel heissen room-<Oberfläche>-<was>, siehe ALIAS
  [/^decor-binder/, 'leather', {}],
  [/^decor-books/, 'paper', {}],
  [/^decor-mat/, 'plastic', {}],
];
export const ruleFor = (name) => {
  const rule = RULES.find(([re]) => re.test(name));
  if (rule) return rule;
  const [, kind] = name.match(/^room-([a-z]+)/) ?? [];
  const surface = SURFACE[kind] ? kind : ALIAS[kind];
  return surface ? [null, surface, { ao: true, own: true }] : undefined; // own: der Raum bestimmt Rauheit, Farbe und Leuchten selbst
};

// Bildschirme, Papier mit Zeichnung und Hopes Fell haben ihre eigenen Regeln
const KEEP = new Set(['card', 'sketchbook', 'cat']);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const drop = (m, ...maps) => { for (const k of maps) if (m[k]) { m[k] = null; m.needsUpdate = true; } };

function finish(m, { env, lite }) {
  if (env && !m.envMap) m.envMap = env; // als envMap statt scene.environment: nur so gilt envMapIntensity je Material
  if (m.userData.mixed) { detailOf?.(m, { mixed: true, bump: 1, rough: 1, tone: 1 }, lite); return; } // Kleinteile: props-kit.js
  const rule = ruleFor(m.name);
  if (!rule) {
    // Gecodet: nur die Ausreisser (Spiegelglanz, volles Metall) in denselben Bereich holen
    m.envMapIntensity = 0.7;
    if (m.transparent || m.emissiveMap) return;
    m.roughness = clamp(m.roughness, 0.42, 0.95);
    m.metalness = Math.min(m.metalness, 0.55);
    detailOf?.(m, { layer: 'paper', bump: 0.08, rough: 0.1, tone: 0.25 }, lite); // kaum Struktur, aber gleiches Umgebungslicht
    return;
  }
  const [, surface, { color, ao, glow, own, leather, thin }] = rule;
  const [rough, metal, mirror, detail] = SURFACE[surface];
  m.envMapIntensity = mirror;
  if (own) { // Glanz nur grob auf die Oberfläche einstellen, damit Eiche hell oder dunkel, matt oder geölt sein darf
    if (m.roughness === 1) m.roughness = rough;
    if (metal > 0.5) [m.roughness, m.metalness] = [rough, metal];
  } else {
    [m.roughness, m.metalness] = [rough, metal];
    drop(m, 'roughnessMap', 'metalnessMap', 'normalMap');
    if (!ao) drop(m, 'aoMap');
    if (color) { drop(m, 'map'); m.color.set(color); }
    if (glow) m.emissiveIntensity = glow;
    else { drop(m, 'emissiveMap'); m.emissive.set('#000000'); m.emissiveIntensity = 1; }
    if (m.isMeshPhysicalMaterial) m.clearcoat = m.sheen = m.anisotropy = 0;
  }
  // Wo eine Farbtextur schon Maserung zeigt, kommt nur die feine Struktur dazu
  // Raum: das gebackene Licht enthält den Rückwurf der Wände schon, darum dort abends nur das halbe Umgebungslicht
  const mapped = !own && mapsOf?.(m, lite); // echte Karten: die Kacheln geben nur noch die Körnung ganz nah
  const seen = m.map && surface === 'wood' ? { bump: detail.bump * 0.5, rough: detail.rough * 0.5, tone: detail.tone * 0.35 } : null;
  if (detail && detailOf) detailOf(m, { ...detail, ...seen, ...(mapped && { bump: (seen?.bump ?? detail.bump) * 0.6, rough: (seen?.rough ?? detail.rough) * 0.4 }), ...(own && { ambient: -1, byUv: surface === 'wood' }), leather, ...(thin && { thin }) }, lite);
}

let detailOf = null; // gesetzt von main.js (useDetail), damit diese Datei auch ohne three.js in Node läuft
export const useDetail = (fn) => { detailOf = fn; };
let mapsOf = null; // dasselbe für die Karten der Modelle (pbr-maps.js)
export const useMaps = (fn) => { mapsOf = fn; };

/**
 * Alle Materialien unter root angleichen. Mehrmals aufrufen schadet nicht: Fertiges ist markiert, Klone (Hover) auch.
 * env = Umgebung zum Spiegeln (environment.js)
 */
export function applyFinish(root, opt = {}) {
  const walk = (o) => {
    if (KEEP.has(o.name)) return;
    if (o.isMesh && o.name !== 'screen' && !o.userData.hitProxy) {
      for (const m of [o.material].flat()) if (m.isMeshStandardMaterial && !m.userData.finished) { m.userData.finished = true; finish(m, opt); }
    }
    o.children.forEach(walk);
  };
  walk(root);
}
