// Qualitätsstufen an einem Ort. high = Desktop, medium = schwächerer Desktop, low = Handy oder langsamer Rechner.
//   ?q=high|medium|low   Stufe erzwingen (dann ohne automatisches Zurückschalten)
//   ?fx=ao:0,beam:0      einzelne Effekte ausschalten (zum Vergleichen), ?fx=ao:1 schaltet sie auch auf low ein
// Im laufenden Betrieb: __portfolio.quality.set('ao', false) und __portfolio.quality.tier = 'medium'

// Effekt → Stufen, auf denen er läuft
const FX = {
  detail: 'high medium low', // Maserung, Narben, Gewebe, Putz (models/surface-detail.js)
  env: 'high medium low', // Spiegelungen aus dem eigenen Raum (environment.js)
  soft: 'high medium', // breiter Halbschatten
  ao: 'high', // Ecken und Fugen dunkler (post-fx.js)
  beam: 'high medium', // Licht im Dunst: Lampenkegel und Fensterstrahl (post-fx.js)
  blur: 'high', // Bewegungsunschärfe der Kamera, nur in Fahrten (post-fx.js)
  sss: 'high medium low', // Licht durch Vorhang, Blätter, Ohren
  vignette: 'high medium low',
};
const ORDER = ['high', 'medium', 'low'];

export function createQuality({ lite = false, query = new URLSearchParams(location.search) } = {}) {
  const forced = ORDER.includes(query.get('q')) ? query.get('q') : null;
  let tier = forced ?? (lite ? 'low' : 'high');
  const own = new Map((query.get('fx') ?? '').split(',').filter(Boolean).map((s) => { const [k, v = '1'] = s.split(':'); return [k, v !== '0']; }));
  const listeners = [];
  const api = {
    lite,
    get tier() { return tier; },
    set tier(t) { if (ORDER.includes(t) && t !== tier) { tier = t; tell(); } },
    on: (name) => own.get(name) ?? FX[name].includes(tier),
    set(name, on) { own.set(name, on); tell(); },
    /** fn(api) sofort und bei jeder Änderung */
    watch(fn) { listeners.push(fn); fn(api); },
    /** jedes Bild; busy = Bild zählt nicht (Laden, Fahrt aus dem Ladebild) */
    frame,
  };
  const tell = () => listeners.forEach((fn) => fn(api));

  // Zurückschalten: zwei Fenster von je 90 Bildern hintereinander langsamer als 45 Bilder pro Sekunde (Median).
  // Nur abwärts, sonst pendelt die Stufe hin und her.
  const times = [];
  let last = 0;
  let slow = 0;
  function frame(busy) {
    if (forced || tier === 'low') return;
    const now = performance.now();
    const dt = now - last;
    last = now;
    if (busy || document.hidden || dt > 250) { times.length = 0; return; } // Pause oder Tab im Hintergrund
    times.push(dt);
    if (times.length < 90) return;
    const median = times.sort((a, b) => a - b)[45];
    times.length = 0;
    slow = median > 22 ? slow + 1 : 0;
    if (slow < 2) return;
    slow = 0;
    api.tier = ORDER[ORDER.indexOf(tier) + 1];
  }
  return api;
}
