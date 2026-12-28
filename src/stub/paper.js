// PLATZHALTER für src/story-paper.js (Paket 3): kein Papier zu sehen. Der Knopf «Umschlag» holt ihn, öffnet ihn und legt den Brief
// gleich wieder hin, damit sich jeder Weg durchspielen lässt.
export function createPaper({ story, tap }) {
  let state = { env: 'none' };
  tap.add({
    id: 'envelope', radius: 0, button: 'story.ui.umschlag',
    enabled: () => state.env === 'floor' || state.env === 'desk',
    onTap: () => { if (state.env === 'floor') story.act('fetchEnvelope'); else { story.act('openEnvelope'); story.act('letterDown'); } },
  });
  return {
    /** state: { env, letter, money, turn, note: 1 | 2 } */
    show(s) { state = s; },
    envelope: { slide() {} },
    cue() {},
    chip() {},
    /** welche Nahansicht offen ist: null | 'note' | 'letter' | 'print' */
    get view() { return null; },
    putDown() {},
  };
}
