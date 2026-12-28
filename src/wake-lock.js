// Handy: der Bildschirm soll nicht ausgehen, während die Geschichte läuft und niemand tippt.
// Anfordern geht erst nach dem ersten Tipp und nach jedem Zurückkehren in den Tab neu. Lehnt der Browser ab, ist das kein Fehler.
/** wanted(): soll er gerade wach bleiben? Gibt es keine Unterstützung, dauert der Anfang der Geschichte kürzer (story.js) */
export function createWakeLock({ wanted, nav = navigator, doc = document }) {
  const supported = !!nav.wakeLock?.request;
  let lock = null;
  let asking = false;
  let touched = false;
  async function sync() {
    if (!supported || !touched || asking) return;
    const want = wanted() && doc.visibilityState === 'visible';
    if (!want) { const l = lock; lock = null; try { await l?.release(); } catch { /* schon frei */ } return; }
    if (lock) return;
    asking = true;
    try {
      const l = await nav.wakeLock.request('screen');
      lock = l;
      l.addEventListener?.('release', () => { if (lock === l) lock = null; }); // das System gibt ihn frei, z. B. beim Tabwechsel
    } catch { touched = false; /* Akku schwach oder verboten: beim nächsten Tipp wieder */ }
    asking = false;
  }
  doc.addEventListener('pointerup', () => { touched = true; sync(); }, true);
  doc.addEventListener('visibilitychange', sync);
  return { supported, sync, get held() { return !!lock; } };
}
