// Quest «Wo ist Hope?»: eine kleine Geschichte quer über den Schreibtisch.
// Die Module melden, was der Besucher tut (emit), die Quest entscheidet, wann es weitergeht,
// und sagt es allen weiter (on). Gespeichert wird nur der Fortschritt in localStorage, kein Tracking.
//
// Stufen:
//   0 idle     – Besucher schaut sich um. Nach 3 verschiedenen Objekten oder 120 s aktiv → 1
//   1 asked    – «Unbekannt» schreibt aufs iPhone: Foto von Hope schicken.
//                Erfüllt, wenn ein Foto Hope zeigt UND sie kurz vorher gestreichelt wurde (sonst schläft sie) → 2
//   2 code     – Antwort: der Code steht hinten auf der Visitenkarte. Code im MacBook-Terminal eingeben → 3
//   3 done     – Abschluss im MacBook (Belohnung), Quest im Menü zurücksetzbar.
//
// Ereignisse (emit): 'open' {id} · 'app' {id} · 'mac' {id} · 'pet' · 'photo' {hope} · 'code' {text} · 'card' · 'tick' {dt}
// Nachrichten (on):  'stage' {stage, prev} – alle Stufenwechsel, auch beim Laden ('restore')

export const QUEST_CODE = 'HOPE-2511';
export const STAGES = ['idle', 'asked', 'code', 'done'];
const KEY = 'nk-quest-v1';
const PET_WINDOW = 30; // Sekunden, so lange bleibt Hope nach dem Streicheln wach
const TRIGGER_OBJECTS = 3;
const TRIGGER_SECONDS = 120;

export const QUEST_TEXT = {
  sender: 'Unbekannt',
  ask: [
    'Hey, sorry für die fremde Nummer 🙈',
    'Ich passe diese Woche auf Hope auf und finde sie nicht mehr. Bist du gerade bei Nils am Schreibtisch?',
    'Kannst du mir ein Foto von ihr schicken? Sie schläft meistens. Streichel sie kurz, dann schaut sie in die Kamera.',
  ],
  sleeping: 'Hm, auf dem Foto schläft sie ja 😴 Streichel sie zuerst, dann nochmal.',
  noHope: 'Da sehe ich keine Katze. Sie liegt eigentlich immer auf dem Tisch …',
  thanks: [
    'Da ist sie! 🧡 Danke!',
    'Nils hat mir gesagt, wer sie findet, darf sein geheimes Projekt sehen. Der Code steht hinten auf seiner Visitenkarte.',
    'Tipp im MacBook einfach ins Terminal ein.',
  ],
  done: 'Geschafft! Du hast Hope gefunden und den Code geknackt.',
};

const now = () => (typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000);

export function createQuest(storage = typeof localStorage !== 'undefined' ? localStorage : null, clock = now) {
  const listeners = new Set();
  const fresh = () => ({ stage: 0, seen: [], active: 0, at: 0 });
  const clampStage = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(3, Math.round(n))) : 0);
  let s = fresh();
  try {
    const raw = JSON.parse(storage?.getItem(KEY) ?? 'null');
    // nur bekannte Felder mit passendem Typ übernehmen (alter oder kaputter Stand wirft sonst später)
    if (raw && typeof raw === 'object') {
      s.stage = clampStage(raw.stage);
      s.seen = Array.isArray(raw.seen) ? raw.seen.filter((x) => typeof x === 'string') : [];
      s.active = Number.isFinite(raw.active) ? Math.max(0, raw.active) : 0;
      s.at = Number.isFinite(raw.at) ? raw.at : 0;
    }
  } catch { /* kaputter Speicher: neu anfangen */ }
  let lastPet = -Infinity;
  let unsaved = 0; // aktive Sekunden seit dem letzten Speichern

  const save = () => { try { storage?.setItem(KEY, JSON.stringify(s)); } catch { /* privat/voll */ } };
  // ein fehlerhaftes Modul darf die anderen (und activate() im Aufrufer) nicht mitreissen
  const tell = (msg) => listeners.forEach((fn) => { try { fn(msg); } catch (e) { console.error('[quest]', e); } });
  function go(stage, reason) {
    if (stage === s.stage) return;
    const prev = s.stage;
    s.stage = stage;
    s.at = Date.now();
    save();
    tell({ type: 'stage', stage, prev, reason });
  }

  const q = {
    get stage() { return s.stage; },
    get name() { return STAGES[s.stage]; },
    get progress() { return { stage: s.stage, of: STAGES.length - 1, seen: s.seen.length }; },
    /** Hope ist wach, wenn sie in den letzten 30 s gestreichelt wurde */
    hopeAwake: () => clock() - lastPet < PET_WINDOW,
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** Beim Start einmal aufrufen, damit alle Module den gespeicherten Stand anzeigen */
    restore() { tell({ type: 'stage', stage: s.stage, prev: s.stage, reason: 'restore' }); },
    /**
     * Besucher hat etwas getan. Gibt bei 'photo' und 'code' eine Antwort zurück:
     * photo → 'ok' | 'sleeping' | 'nohope' | null (Quest nicht in dieser Stufe)
     * code  → 'ok' | 'wrong' | null
     */
    emit(type, data = {}) {
      if (type === 'tick') {
        if (s.stage === 0) {
          const dt = Number.isFinite(data.dt) && data.dt > 0 ? data.dt : 0;
          s.active += dt;
          unsaved += dt;
          if (s.active >= TRIGGER_SECONDS) go(1, 'time');
          else if (unsaved >= 10) { unsaved = 0; save(); } // aktive Zeit übersteht ein Neuladen
        }
        return null;
      }
      if (type === 'open' && data.id && !s.seen.includes(data.id)) {
        s.seen.push(data.id);
        save();
        if (s.stage === 0 && s.seen.length >= TRIGGER_OBJECTS) go(1, 'explored');
        return null;
      }
      if (type === 'pet') { lastPet = clock(); return null; }
      if (type === 'photo') {
        if (s.stage !== 1) return null;
        if (!data.hope) return 'nohope';
        if (!(data.awake ?? q.hopeAwake())) return 'sleeping'; // awake: Zustand beim Auslösen
        go(2, 'photo');
        return 'ok';
      }
      if (type === 'code') {
        if (s.stage < 2) return null;
        // Gross/klein, Leerzeichen, Binde- oder Unterstrich egal: «hope 2511» = «HOPE-2511»
        const t = String(data.text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (t !== QUEST_CODE.replace(/[^A-Z0-9]/g, '')) return 'wrong';
        go(3, 'code');
        return 'ok';
      }
      return null;
    },
    reset() {
      const prev = s.stage;
      s = fresh();
      lastPet = -Infinity;
      unsaved = 0;
      save();
      tell({ type: 'stage', stage: 0, prev, reason: 'reset' });
    },
    /** nur zum Testen (?quest=1|2|3) */
    jump(stage) { if (Number.isFinite(Number(stage))) go(clampStage(Number(stage)), 'debug'); },
  };
  return q;
}
