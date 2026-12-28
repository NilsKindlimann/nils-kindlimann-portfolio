// Übergang: main.js und hope-scenes.js rufen noch die Schnittstelle der alten Suche «Wo ist Hope?» auf.
// Hier steht dahinter Hope aus hope-home.js; was es nicht mehr gibt (Spur, Versteck, Dose, Fotos), tut nichts.
// Sobald main.js createHopeHome direkt benutzt und hope-scenes.js ersetzt ist, kann diese Datei weg.
import './hope-trail.css'; // darin liegen noch die Kinobalken
import { createHopeHome } from './hope-home.js';
import { thump } from './hope-sound.js';

const no = () => {};
export function createHopeTrail({ scene, camera, objects }) {
  const hope = createHopeHome({ scene, camera, objects, onSound: (type) => { if (type === 'land') thump(); } });
  const mat = () => hope.homePose().p;
  Object.defineProperty(hope, 'state', { get: () => (hope.at === 'mat' && !hope.moving ? 'home' : 'hidden') });
  return Object.assign(hope, {
    shy: false, dark: false, lamp: 1, holding: false,
    slipAway: () => 0, slipped: no, hide: () => false, comeOut: no, goHome: no, rest: no, arrive: no, say: no, ping: no, showPaws: no, putBack: no,
    emerge: (done) => { done?.(); return 0; }, leapHome: ({ done } = {}) => { done?.(); return 0; },
    canVanish: () => false, // die alte Suche beginnt nie
    places: () => ({ mat: mat() }), obstacles: () => ({ boxes: [] }),
    paws: { prints: [], lightTo: no }, den: { show: no, perk: no }, clues: { throwTreat: (_, done) => done?.() },
    keepPhoto: async () => {}, tap: () => false, hover: () => null,
  });
}
