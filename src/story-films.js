// Bild und Ablauf der sechs Filme von «Nach neun», ohne DOM und darum testbar (test/story-films.test.js).
// Jeder Film ist eine Funktion (bühne, fassung) → { run, finish, drop } für cutscene.js. Die Bühne reicht story-scenes.js herein.

/** Noch nicht gedreht: die Kamera bleibt beim Besucher, Untertitel und Dauer stimmen */
const still = (caps = () => []) => (stage, v) => ({
  * run(s) {
    for (const [from, id, to] of caps(v)) {
      yield s.until(from);
      s.say(stage.line(id));
      yield s.until(to);
      s.say('');
    }
    yield () => false; // bis zur Grenze des Films
  },
});

export const FILMS = {
  s1: still(),
  knock: still((v) => [[0.5, 'cap.steps', 3.4], ...(v === 'self' ? [] : [[3.4, v === 'nils' ? 'cap.knock2' : 'cap.knock', 7.6]])]),
  ret: still(),
  s4: still((v) => [[1.7, 'cap.plate', 4.6], ...(v === 'sold' ? [[10, 'cap.fall', 12.4]] : [])]),
  s_closed: still(),
  s_across: still(),
};
