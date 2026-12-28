// Die sechs Filme von «Nach neun». Regie: cutscene.js · Bild und Ablauf je Film: story-films.js · Ton: story-sound.js
// Hier: Balken, Untertitel, Kamera und Ton zusammenhalten, damit jeder Film vorbereitet, gespielt und beendet wird.
import { createDirector, createLetterbox, ASK } from './cutscene.js';
import { tr } from './i18n.js';
import { FILMS } from './story-films.js';
import './film.css';

/**
 * onEnd(id, 'end' | 'skip' | 'later') genau einmal pro Film, sobald der Endzustand gilt; end() erst, wenn die Kamera wieder
 * auf der Übersicht liegt. Der Rest sind die Dinge, die ein Film bewegt (story-wire.js).
 */
export function createScenes({ hope, door, paper, props, stair, sound, objects, portrait, reduced = () => false, dim = () => {}, live, camera, fade, end = () => {}, onStart = () => {}, onEnd = () => {} }) {
  const box = createLetterbox({
    label: tr('story.ui.skip'),
    onSkip: () => film.skip(),
    onLater() { if (film.time >= ASK || !film.canLater) return false; film.later(); return true; },
  });
  const film = createDirector({
    live, view: camera, reduced, fade,
    say: box.say,
    onStart: (f) => { box.show(); onStart(f.id); },
    onEnd: (f, why) => { sound.stop(); box.close(why !== 'end'); onEnd(f.id, why); },
    onFree: end,
  });
  const stage = { hope, door, paper, props, stair, sound, objects, dim, portrait, line: (id) => tr(`story.${id}`) };
  return {
    /** wahr, bis die Kamera wieder steht und die Balken weg sind */
    get active() { return film.active || film.moving || box.busy; },
    get moving() { return film.moving; },
    get id() { return film.id; },
    get time() { return film.time; },
    /** later: ein Klick in der ersten Sekunde darf den Film verschieben */
    play({ id, variant = null, max = 9, later = false }) {
      film.play({ id, max, later, ...FILMS[id](stage, variant) });
    },
    /** sofort zu Ende, zählt nicht als Überspringen (Zurück im Browser, Handy gedreht) */
    cut: () => film.cut(),
    tick: (dt) => film.tick(dt),
  };
}
