// Fahrplan der Quest «Wo ist Hope?». Alle Zeiten stehen hier und nur hier. Es zählt aktive Zeit: der Tab ist sichtbar,
// keine Zwischenszene läuft und Miras Nachricht ist da. Wer selbst handelt, ist schneller; wer nur zuschaut, sieht die
// Geschichte in rund fünf Minuten zu Ende (50 + 50 + 55 + 55 + 45 + 45 s, dazu die Szenen).
//
// window: so lange hat der Besucher für eine Stufe · hints: Miras Tipps darin (Sekunden)
// Danach hilft sich die Geschichte selbst: Mira kündigt es an (dritter Text in QUEST_TEXT.hints), lead Sekunden später
// passiert es sichtbar auf dem Tisch. Das wartet, bis der Besucher am Tisch ist und gerade nichts tut.
export const STORY = {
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
export const planFor = (stage, lured) => STORY.stages[stage === 4 && lured ? 'photo' : stage] ?? null;
export const storyLength = () => Object.values(STORY.stages).reduce((n, s) => n + s.window, STORY.vanish);

/** ?tempo=N: die Uhr läuft N-mal so schnell (zum Testen) */
export const tempoOf = (query) => { const n = Number(query.get('tempo')); return n > 0 ? Math.min(20, n) : 1; };

/**
 * Darf jetzt eine Szene anfangen? Nur in der Übersicht des Tisches und nur, wenn nichts anderes läuft.
 * Jedes Feld ist wahr, wenn es stört: focus (Nahansicht), dialog, flight (Kamera fährt), film, held (etwas in der Hand),
 * drag, turn (der Drehstuhl dreht noch), finger (auf dem Bild), ask (Frage nach dem Bewegungssensor), intro, hidden (Tab)
 */
export const BLOCKERS = ['focus', 'dialog', 'flight', 'film', 'held', 'drag', 'turn', 'finger', 'ask', 'intro', 'hidden'];
export const deskFree = (s) => BLOCKERS.every((k) => !s[k]);

/** Ruhe am Tisch: erst wahr, wenn deskFree eine Weile am Stück gilt */
export function createCalm(sec = STORY.calm) {
  let t = 0;
  return { tick(dt, state) { t = deskFree(state) ? t + dt : 0; return t >= sec; }, get ok() { return t >= sec; } };
}
