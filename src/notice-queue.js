// Reihenfolge der Mitteilungen über dem Tisch (notice.js), ohne DOM und getestet
import { STORY } from './story-clock.js';

/**
 * Reihenfolge und Abstand: eine nach der anderen, sechs Sekunden lang. Über etwas Offenem wartet sie, und
 * kam inzwischen eine neuere von derselben Person, fällt die alte weg.
 * stay(): eine Frage an den Besucher bleibt stehen, solange sie offen ist und niemand anderes schreibt.
 */
export function createNoticeQueue({ show, hide }) {
  const wait = [];
  let now = null;
  let t = 0;
  let blocked = false; // in der Wartezeit war etwas offen
  const close = () => { if (!now) return; const n = now; now = null; hide(n); };
  return {
    push(n) {
      if (blocked) for (let i = wait.length; i--;) if (wait[i].thread === n.thread) wait.splice(i, 1);
      wait.push(n);
    },
    close,
    clear() { wait.length = 0; close(); },
    get now() { return now; },
    get busy() { return !!now || wait.length > 0; },
    tick(dt, free) {
      blocked = !free;
      if (now) {
        if (now.over?.()) return close(); // beantwortet
        if (!free) return close(); // der Besucher hat etwas geöffnet: die Zeile steht im Chat
        t -= dt;
        if (t > 1e-6 || (now.stay?.() && !wait.length)) return undefined;
        close();
      }
      if (!free || !wait.length) return undefined;
      now = wait.shift();
      t = STORY.notice;
      return show(now);
    },
  };
}
