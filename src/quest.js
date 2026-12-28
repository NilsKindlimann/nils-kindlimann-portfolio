// Quest «Wo ist Hope?»: eine kleine Schnitzeljagd quer über den Schreibtisch.
// Die Module melden, was der Besucher tut (emit), die Quest entscheidet, wann es weitergeht,
// und sagt es allen weiter (on). Gespeichert wird nur der Fortschritt in localStorage, kein Tracking.
//
// Geschichte: Wer sich umschaut, merkt irgendwann, dass Hope verschwunden ist. Mira, die auf sie aufpasst,
// schreibt aufs iPhone. Licht aus → leuchtende Pfoten → Skizzenbuch mit dem Halsband-Anhänger →
// «Wo ist?» im MacBook → Hope im Regal finden und Mira ein Beweisfoto schicken.
//
// Stufen:
//   0 idle     – Besucher schaut sich um. Nach 3 verschiedenen Objekten oder STORY.vanish Sekunden ist die Quest «bereit»;
//                die Szene lässt Hope verschwinden (ungesehen oder mit einem Satz vom Tisch) und meldet 'vanish' → 1
//   1 gone     – Mira fragt nach Hope: Licht ausmachen. Lampe aus ('lamp' {on:false}) → 2
//   2 prints   – leuchtende Pfoten führen zu den Skizzenbüchern. Doppelseite mit dem Anhänger ('clue') → 3
//   3 tag      – Anhänger mit Tracker-Nummer. Nummer in «Wo ist?» auf dem MacBook ('locate') → 4
//   4 located  – Im Dunkeln glänzen zwei Augen. Ein Leckerli aus der Dose lockt sie hervor ('treat' → lured),
//                dann Foto mit Hope an Mira ('photo' {hope:true}) → 5
//   5 done     – Hope springt zurück auf ihre Matte. Quest im Mac-Menü zurücksetzbar.
//
// Keine Sackgassen: Abkürzungen sind erlaubt. Wer Hope früh entdeckt ('spot') oder die Nummer schon kennt, springt vor.
// Die Uhr (story-clock.js) gibt jeder Stufe ein Zeitfenster: zwei Tipps, dann hilft sich die Geschichte selbst weiter
// (reason 'help' bzw. 'patience'), aber nur, solange tick mit free: true meldet, dass der Besucher gerade nichts tut.
//
// Ereignisse (emit): 'open' {id} · 'tick' {dt, tempo, free} · 'vanish' · 'lamp' {on} · 'clue' · 'locate' {text}
//                    · 'spot' · 'treat' · 'photo' {hope, eyes} · 'find' {id} · 'pet' · 'app' {id} · 'mac' {id}
// Nachrichten (on):  'stage' {stage, prev, reason} – alle Stufenwechsel, auch beim Laden ('restore')
//                    'hint'  {stage, n} – n-ter Tipp (0, 1) oder Ankündigung der Hilfe (2) für die aktuelle Stufe, Text: hintText(stage, n)
//                    'find'  {id}       – neue Spur gefunden, Miras Antwort: QUEST_TEXT.react[id]
//                    'lured' {reason}   – Hope traut sich aus dem Dunkeln ('treat' | 'patience')

// Die alte Suche läuft nicht mehr, main.js erzeugt sie nicht. Diese Datei geht, sobald fake-os, fake-ios und hope-* sie nicht mehr importieren.
const STORY = {
  vanish: 50, // Hope verschwindet, Mira schreibt (oder früher: nach drei angeschauten Dingen)
  stages: {
    1: { window: 50, hints: [18, 34] }, // Lampe aus            → Mira schaltet sie über die App aus
    2: { window: 55, hints: [20, 38] }, // Anhänger im Buch      → er rutscht von selbst heraus
    3: { window: 55, hints: [20, 38] }, // Nummer in «Wo ist?»   → Mira tippt sie ein
    4: { window: 45, hints: [16, 31] }, // Leckerli              → Hope kommt von selbst
    photo: { window: 45, hints: [16, 31] }, // Foto für Mira     → Selbstauslöser am iPhone
  },
  lead: 3.5, // Ankündigung → Ereignis
  dark: 12, // Lampe war schon aus (tagsüber): so lange nach Miras Nachricht zeigt sich die Spur von selbst
  calm: 1.5, // so lange muss der Tisch ruhig sein, bevor eine Szene anfängt
  busy: 6, // nach dem letzten Antippen oder dem Schliessen des richtigen Gegenstands hilft niemand
  away: 360, // so lange ohne jede Eingabe zählt noch als zuschauen
};
const planFor = (stage, lured) => STORY.stages[stage === 4 && lured ? 'photo' : stage] ?? null;

export const QUEST_CODE = 'HOPE-2511'; // Tracker-Nummer auf dem Halsband-Anhänger
export const STAGES = ['idle', 'gone', 'prints', 'tag', 'located', 'done'];
export const DONE = STAGES.length - 1;
export const FINDS = ['pen', 'hair', 'tin', 'tag']; // kleine Spuren auf dem Tisch, alle freiwillig
const KEY = 'nk-quest-v2';
const PET_WINDOW = 30; // Sekunden, so lange bleibt Hope nach dem Streicheln wach
const TRIGGER_OBJECTS = 3;
const HINTS = 3; // zwei Tipps und die Ankündigung, dass es von selbst weitergeht

export const QUEST_TEXT = {
  sender: 'Mira',
  role: 'passt auf Hope auf',
  notice: 'Ist Hope bei dir? 🙈',
  // Was Mira beim Erreichen einer Stufe schreibt (Index = Stufe)
  lines: [
    [],
    [
      'Hey, hier ist Mira 👋 Ich passe auf Hope auf, solange Nils weg ist.',
      'Bist du gerade an seinem Schreibtisch? Auf ihrer Matte liegt sie nicht, oder?',
      'Keine Panik. Sie hat vorhin in der Katzenminze gewühlt, und die leuchtet im Dunkeln.',
      'Mach mal die Lampe aus 💡',
    ],
    ['Siehst du die Pfoten? 🐾', 'Sie führen zu den Skizzenbüchern, oder? Hope schläft gern auf Papier. Blätter mal im obersten!'],
    ['Ihr Anhänger! Da ist ein Tracker drin 🎉', 'Öffne auf Nils’ MacBook «Wo ist?» und gib die Nummer vom Anhänger ein.'],
    ['Beim Bücherregal?! Typisch 😂', 'Siehst du ihre Augen? Für ein Leckerli kommt sie raus. Die rote Dose steht auf ihrer Matte.', 'Und dann bitte ein Foto, sonst glaub ich es nicht 📸'],
    ['DA IST SIE 🧡🧡🧡', 'Danke dir! Leg das Handy kurz weg und schau: Jetzt will sie nach Hause.', 'Nils freut sich bestimmt über eine Notiz an der Pinnwand.'],
  ],
  // Mira reagiert auf das, was der Besucher findet oder tut (Nachricht 'find' bzw. 'lured')
  react: {
    pen: 'Hat sie wieder die Stifte umgeworfen? Das macht sie nur, wenn sie es eilig hat 🙄',
    hair: 'Haare auf der Tastatur? Dann ist sie dort durchgelaufen. Wie immer, wenn Nils arbeitet 😄',
    tin: 'Die Dose! Dieses Rascheln hört sie durch drei Wände.',
    lured: 'Sie kommt raus? Schnell, ein Foto! Kamera nach rechts, zum Regal 📸',
  },
  // Index = Stufe: zwei Tipps, dann kündigt Mira an, was gleich von selbst passiert
  hints: [
    [],
    ['Ist das Licht schon aus?', 'Klick auf die Lampe auf dem Tisch oder auf den Knopf «Licht» 💡', 'Warte, ich hab ja Nils’ Lampen-App. Ich mach sie aus 💡'],
    ['Die Pfoten führen zu den Skizzenbüchern. Blätter mal durch.', 'Gleich die erste Doppelseite im obersten Buch!', 'Hörst du das? Da rutscht etwas aus dem Buch 👂'],
    ['Auf dem Anhänger steht eine Nummer. Ab damit in «Wo ist?» auf dem MacBook.', `MacBook öffnen, im Dock «Wo ist?» antippen. Die Nummer ist ${QUEST_CODE}.`, 'Ich geb die Nummer schnell selbst ein. Moment …'],
    ['Sie traut sich noch nicht raus. Probier es mit einem Leckerli.', 'Die kleine Dose auf ihrer Matte: einfach antippen.', 'Psst, ganz still. Ich glaub, sie kommt von selbst!'],
    [],
  ],
  // Stufe 4, sobald Hope aus dem Dunkeln gekommen ist: es fehlt nur noch das Foto
  photoHints: ['Kamera-App öffnen und nach rechts Richtung Regal schwenken.', 'Regal ins Bild wischen, auslösen, «An Mira senden».', 'Ich starte den Selbstauslöser am iPhone. Bitte lächeln, Hope!'],
  onlyEyes: 'Ich sehe nur zwei Augen 👀 Leg ihr ein Leckerli hin, die Dose steht auf ihrer Matte.',
  noHope: 'Da sehe ich keine Katze 🤔 Sie war zuletzt beim Bücherregal.',
  early: 'Moment, wo bist du gerade? Sie ist doch noch auf der Matte 😄',
  done: 'Hope ist gefunden. Danke!',
};

const now = () => (typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000);
const norm = (t) => String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export function createQuest(storage = typeof localStorage !== 'undefined' ? localStorage : null, clock = now) {
  const listeners = new Set();
  const fresh = () => ({ stage: 0, seen: [], active: 0, at: 0, inStage: 0, hints: 0, finds: [], lured: false });
  const clampStage = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(DONE, Math.round(n))) : 0);
  const num = (v) => (Number.isFinite(v) ? Math.max(0, v) : 0);
  let s = fresh();
  try {
    const raw = JSON.parse(storage?.getItem(KEY) ?? 'null');
    // nur bekannte Felder mit passendem Typ übernehmen (alter oder kaputter Stand wirft sonst später)
    if (raw && typeof raw === 'object') {
      s.stage = clampStage(raw.stage);
      s.seen = Array.isArray(raw.seen) ? raw.seen.filter((x) => typeof x === 'string') : [];
      s.active = num(raw.active);
      s.at = Number.isFinite(raw.at) ? raw.at : 0;
      s.inStage = num(raw.inStage);
      s.hints = Math.min(HINTS, Math.round(num(raw.hints)));
      s.finds = Array.isArray(raw.finds) ? FINDS.filter((x) => raw.finds.includes(x)) : [];
      s.lured = raw.lured === true && s.stage === 4;
    }
  } catch { /* kaputter Speicher: neu anfangen */ }
  let lastPet = -Infinity;
  let helpAt = 0; // Stufenzeit, zu der sich die Geschichte selbst hilft (0 = noch nicht angekündigt)
  let unsaved = 0; // aktive Sekunden seit dem letzten Speichern

  const save = () => { try { storage?.setItem(KEY, JSON.stringify(s)); } catch { /* privat/voll */ } };
  // ein fehlerhaftes Modul darf die anderen (und activate() im Aufrufer) nicht mitreissen
  const tell = (msg) => listeners.forEach((fn) => { try { fn(msg); } catch (e) { console.error('[quest]', e); } });
  function go(stage, reason) {
    if (stage === s.stage || (stage < s.stage && reason !== 'debug')) return; // nur vorwärts (ausser zum Testen)
    const prev = s.stage;
    s.stage = stage;
    s.at = Date.now();
    s.inStage = 0;
    s.hints = 0;
    s.lured = false;
    helpAt = 0;
    save();
    tell({ type: 'stage', stage, prev, reason });
  }
  // Hope kommt hervor; die Tipps beginnen von vorn, jetzt zum Foto
  function lure(reason) {
    s.lured = true;
    s.inStage = 0;
    s.hints = 0;
    helpAt = 0;
    save();
    tell({ type: 'lured', reason });
  }
  const running = () => s.stage >= 1 && s.stage < DONE;
  const late = () => running() && s.inStage >= planFor(s.stage, s.lured).window;
  // Die Uhr einer laufenden Stufe: Tipp, Ankündigung, Hilfe
  function beat(free) {
    const plan = planFor(s.stage, s.lured);
    const hint = () => { const n = s.hints++; unsaved = 0; save(); tell({ type: 'hint', stage: s.stage, n }); };
    if (s.hints < HINTS - 1) { if (s.inStage >= plan.hints[s.hints]) hint(); return; }
    if (!late() || !free) return;
    if (s.hints < HINTS) { helpAt = s.inStage + STORY.lead; hint(); return; }
    helpAt ||= s.inStage + STORY.lead; // nach dem Neuladen
    if (s.inStage < helpAt) return;
    if (s.stage === 4 && !s.lured) lure('patience');
    else go(s.stage + 1, 'help');
  }

  const q = {
    get stage() { return s.stage; },
    get name() { return STAGES[s.stage]; },
    get progress() { return { stage: s.stage, of: DONE, seen: s.seen.length }; },
    /** Genug umgeschaut: die Szene darf Hope jetzt verschwinden lassen (und meldet dann 'vanish') */
    get ready() { return s.stage === 0 && (s.seen.length >= TRIGGER_OBJECTS || s.active >= STORY.vanish); },
    /** Zeit für den ersten Akt, auch wenn der Besucher nichts geöffnet hat */
    get due() { return s.stage === 0 && s.active >= STORY.vanish; },
    /** Das Zeitfenster ist um, die Geschichte wartet nur noch auf einen ruhigen Moment am Tisch */
    get late() { return late(); },
    /** Hope ist nicht auf ihrer Matte (versteckt im Regal) */
    get hidden() { return running(); },
    /** Hope ist im Versteck hervorgekommen (nur Stufe 4) */
    get lured() { return s.lured; },
    /** aktive Sekunden in dieser Stufe (für stille Hinweise in der Szene) */
    get inStage() { return s.inStage; },
    found: (id) => s.finds.includes(id),
    hintText: (stage, n) => (stage === 4 && s.lured ? QUEST_TEXT.photoHints : QUEST_TEXT.hints[stage])?.[n] ?? '',
    /** Hope ist wach, wenn sie in den letzten 30 s gestreichelt wurde */
    hopeAwake: () => clock() - lastPet < PET_WINDOW,
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** Beim Start einmal aufrufen, damit alle Module den gespeicherten Stand anzeigen */
    restore() { tell({ type: 'stage', stage: s.stage, prev: s.stage, reason: 'restore' }); },
    /**
     * Besucher hat etwas getan. Antworten:
     * photo  → 'ok' | 'nohope' | 'early' | null (null = schon erledigt)
     * locate → 'ok' | 'wrong' | 'early' | null
     * spot   → 'ok' | null
     * treat  → 'ok' | 'early' | null (früh: die Dose raschelt nur)
     * photo mit {eyes} (nur ihre Augen im Dunkeln) → 'eyes'
     * find   → 'new' | 'known' | null
     */
    emit(type, data = {}) {
      if (type === 'tick') {
        const dt = Number.isFinite(data.dt) && data.dt > 0 ? Math.min(data.dt, 1) * (data.tempo ?? 1) : 0; // tempo: ?tempo=N
        if (s.stage === 0) {
          s.active += dt;
          unsaved += dt;
          if (unsaved >= 10) { unsaved = 0; save(); } // aktive Zeit übersteht ein Neuladen
        } else if (running()) {
          s.inStage += dt;
          unsaved += dt;
          if (unsaved >= 10) { unsaved = 0; save(); }
          beat(!!data.free);
        }
        return null;
      }
      if (type === 'open') {
        if (data.id && !s.seen.includes(data.id)) { s.seen.push(data.id); save(); }
        return null;
      }
      if (type === 'vanish') { if (q.ready) go(1, 'vanish'); return null; }
      if (type === 'lamp') { if (s.stage === 1 && data.on === false) go(2, 'lamp'); return null; }
      if (type === 'clue') { if (running() && s.stage < 3) go(3, 'clue'); return null; }
      if (type === 'spot') { if (!running()) return null; if (s.stage < 4) go(4, 'spot'); return 'ok'; }
      if (type === 'treat') {
        if (!running() || s.lured) return null;
        if (s.stage < 4) return 'early';
        lure('treat');
        return 'ok';
      }
      if (type === 'find') {
        if (!running() || !FINDS.includes(data.id)) return null;
        if (s.finds.includes(data.id)) return 'known';
        s.finds.push(data.id);
        save();
        // die Dose in Stufe 4 lockt Hope gleich hervor: dann antwortet Mira nur darauf
        if (QUEST_TEXT.react[data.id] && !(data.id === 'tin' && s.stage === 4)) tell({ type: 'find', id: data.id });
        return 'new';
      }
      if (type === 'pet') { lastPet = clock(); return null; }
      if (type === 'locate') {
        if (s.stage === DONE) return null;
        if (norm(data.text) !== norm(QUEST_CODE)) return 'wrong';
        if (s.stage === 0) return 'early'; // Nummer stimmt, aber Hope ist noch gar nicht weg
        go(4, 'locate');
        return 'ok';
      }
      if (type === 'photo') {
        if (s.stage === DONE) return null;
        if (s.stage === 0) return 'early';
        if (!data.hope && data.eyes) { go(4, 'spot'); return 'eyes'; } // nur die Augen erwischt: gefunden, aber noch scheu
        if (!data.hope) return 'nohope';
        go(DONE, 'photo');
        return 'ok';
      }
      return null;
    },
    reset() {
      const prev = s.stage;
      s = fresh();
      helpAt = 0;
      lastPet = -Infinity;
      unsaved = 0;
      save();
      tell({ type: 'stage', stage: 0, prev, reason: 'reset' });
    },
    /** nur zum Testen (?quest=0…5) */
    jump(stage) { if (Number.isFinite(Number(stage))) go(clampStage(Number(stage)), 'debug'); },
  };
  return q;
}
