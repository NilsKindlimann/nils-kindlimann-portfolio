// Zeiten der Geschichte «Nach neun». Die Fenster der Knoten stehen im Graphen (story-graph.js), alles andere hier und nur hier.
// Es zählt sichtbare Zeit. Die Uhr steht, solange etwas vom Portfolio offen ist, und während eines Films (story.js).
export const STORY = {
  calm: 1.5, // so lange kein Klick und kein Ziehen, bevor ein Film anfängt
  calmAfter: 4, // dasselbe, nachdem etwas vom Portfolio geschlossen wurde: da sucht man das Nächste aus
  restless: 8, // so lange am freien Tisch, dann beginnt der Film auch ohne Ruhe
  away: 480, // so lange ohne jede Eingabe zählt noch als zuschauen
  startTouch: 25, // `start` am Handy, wenn der Bildschirm nicht wach gehalten werden kann

  // Anhalten: Dinge der Geschichte halten ihr eigenes Fenster auf
  hold: 40, // im ganzen Besuch
  holdKept: 15, // davon bleiben für wartende Filme
  holdOnce: 30, // pro Öffnen
  letter: 30, // erstes Lesen des Briefs, zählt nicht zu den 40
  letterDoor: 60, // dasselbe an der Tür
  doorLook: 35, // so lange steht die Uhr, während der Besucher zur Tür schaut und überlegt
  doorLeft: 20, // so viel bleibt an der Tür nach Brief oder Geld, einmal

  hint: 6, // ein Film wartet hinter einem Ding der Geschichte: Hinweis
  sceneWait: 25, // … und danach gilt er ohne Bild
  putDown: 12, // nur `knock` und `ret`: danach legt sich das Handy selbst weg, der Film läuft immer
  afterBeep: 12, // vom piepsenden Halsband bis `knock`
  afterHaggle: 4, // nach «Es sind 640.» geht die Uhr weiter
  reply: 6, // so lange sind «Ja.» und «Noch nicht.» im offenen Chat mindestens zu sehen
  replyMax: 14, // danach schreibt L. so oder so
  soldDown: 1.5, // nach dem Verkauf wird das Handy weggelegt

  speaker: 4, // Pause, bevor jemand anderes schreibt
  dots: 5, // so lange tippt L., bevor eine Frage verfällt
  hurry: 2, // Abstand der letzten Zeilen, wenn Hope schon kommt
  cue: 6, // Brief hingelegt → Luftzug im roten Skizzenbuch
  notice: 6, // so lange steht eine Mitteilung, so weit sind sie auseinander
  title: 6, // «Nach neun» am Schluss
  titleWait: 60,
  later: 2, // so oft heisst ein Klick in der ersten Sekunde «nicht jetzt»
  skips: 2, // danach kommt `ret` ohne Film
};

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
  return { tick(dt, state) { t = deskFree(state) ? t + dt : 0; return t >= sec; }, get ok() { return t >= sec; }, get t() { return t; } };
}
