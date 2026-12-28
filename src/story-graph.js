// Der eine Graph der Geschichte «Nach neun»: 26 Knoten, ohne Schleife. story.js läuft darauf, test/story-graph.test.js geht
// jeden Weg ab; eine zweite Fassung gibt es nicht. Was in einem Knoten gesagt wird, steht in story-lines.js.
//
// sec    so viele Sekunden der Geschichtsuhr dauert der Knoten, wenn niemand etwas tut (Szenen: Länge des Films)
// keeps  der Knoten läuft im Fenster des vorigen weiter, seine Uhr beginnt nicht neu
// Ausgang: E(Ziel, Anlass, { idle: das tut die Uhr von selbst, sets: Merkmale, needs: Bedingungen, «!» = nicht })
// `kept` fehlt mit Absicht: es ist abgeleitet (weder toldL noch toldNils, wenn `ret` anfängt).
const E = (to, by, o = {}) => ({ to, by, idle: !!o.idle, sets: o.sets ?? [], needs: o.needs ?? [] });
const N = (id, kind, sec, ...exits) => ({ id, kind, sec, exits });
const keeps = (n) => ({ ...n, keeps: true });

export const NODES = [
  N('start', 'beat', 45,
    E('s1', 'looked'), // drei Dinge geöffnet (der Zettel zählt nicht)
    E('s1', 'lookedPage', { sets: ['sawPage'] }), // eines davon war das rote Skizzenbuch beim Bleistift
    E('s1', 'time', { idle: true })),
  N('s1', 'scene', 9, E('offer', 'scene', { idle: true })),
  N('offer', 'choice', 40,
    E('self', 'self', { sets: ['asSelf'] }),
    E('nils', 'nils', { sets: ['asNils'] }),
    E('silent', 'time', { idle: true, sets: ['onRead'] })),
  N('self', 'beat', 16, E('evenings', 'time', { idle: true })),
  N('nils', 'choice', 33,
    E('evenings', 'mat', { sets: ['knowsMat'] }),
    E('evenings', 'here'),
    E('evenings', 'time', { idle: true })),
  N('silent', 'beat', 20, E('evenings', 'time', { idle: true })),
  N('evenings', 'beat', 22,
    E('tracker', 'find', { sets: ['sawTracker'] }), // «Wo ist?» offen; das Merkmal selbst setzt erst die Karte «Anzeigen»
    E('knock', 'time', { idle: true })),
  keeps(N('tracker', 'beat', 0,
    E('knock', 'beep', { sets: ['beeped'] }),
    E('knock', 'left'), // App zu, zurück am Tisch
    E('knock', 'time', { idle: true }))),
  N('knock', 'scene', 14, E('letter', 'scene', { idle: true })),
  N('letter', 'beat', 30,
    E('halves', 'read', { sets: ['readLetter'] }),
    E('last', 'time', { idle: true })),
  N('halves', 'choice', 10,
    E('drawn', 'page', { sets: ['toldL'], needs: ['sawPage'] }),
    E('laid', 'lay', { sets: ['toldNils'] }),
    E('page', 'spread', { sets: ['sawPage'], needs: ['!sawPage'] }),
    E('last', 'time', { idle: true })),
  N('page', 'beat', 8,
    E('drawn', 'page', { sets: ['toldL'] }),
    E('laid', 'lay', { sets: ['toldNils'] }),
    E('last', 'time', { idle: true })),
  N('drawn', 'beat', 16, E('last', 'time', { idle: true })),
  N('laid', 'beat', 4, E('last', 'time', { idle: true })),
  N('last', 'beat', 15,
    E('late', 'read', { sets: ['readLetter'], needs: ['!readLetter'] }),
    E('late', 'page', { sets: ['sawPage', 'toldL'], needs: ['readLetter', '!toldL'] }),
    E('ret', 'lay', { sets: ['toldNils'], needs: ['readLetter', '!toldNils'] }),
    E('ret', 'rattle'), // an der Balkontür gerüttelt: sie ist schon auf der Leiter
    E('ret', 'time', { idle: true })),
  N('late', 'choice', 12,
    E('ret', 'lay', { sets: ['toldNils'], needs: ['!toldNils'] }),
    E('ret', 'page', { sets: ['sawPage', 'toldL'], needs: ['!toldL'] }),
    E('ret', 'both', { sets: ['sawPage', 'toldL', 'toldNils'], needs: ['!toldL', '!toldNils'] }),
    E('ret', 'time', { idle: true })),
  N('ret', 'scene', 9, E('door', 'scene', { idle: true })),
  N('door', 'choice', 50,
    E('s_closed', 'shut', { sets: ['closed'] }),
    E('s4', 'open', { sets: ['opened'] }),
    E('s4', 'sold', { sets: ['sold'], needs: ['readLetter'] }),
    E('lateletter', 'read', { sets: ['readLetter'], needs: ['!readLetter'] }),
    E('s_across', 'time', { idle: true, sets: ['across'] })),
  keeps(N('lateletter', 'choice', 0,
    E('s_closed', 'shut', { sets: ['closed'] }),
    E('s4', 'open', { sets: ['opened'] }),
    E('s4', 'sold', { sets: ['sold'] }),
    E('s_across', 'time', { idle: true, sets: ['across'] }))),
  N('s_closed', 'scene', 9, E('closed', 'scene', { idle: true })),
  N('s4', 'scene', 16,
    E('open', 'scene', { idle: true, needs: ['opened'] }),
    E('sold', 'scene', { idle: true, needs: ['sold'] })),
  N('s_across', 'scene', 11.5, E('threshold', 'scene', { idle: true })),
  N('closed', 'ending', 27),
  N('open', 'ending', 18),
  N('sold', 'ending', 29),
  N('threshold', 'ending', 28),
];

const byId = new Map(NODES.map((n) => [n.id, n]));
export const nodeOf = (id) => byId.get(id);
/** Fenster eines Knotens; `keeps` erbt das des Knotens davor */
export const windowOf = (id) => (id === 'tracker' ? byId.get('evenings') : id === 'lateletter' ? byId.get('door') : byId.get(id)).sec;
/** Gilt der Ausgang? has(merkmal) sagt, was schon zutrifft */
export const allows = (exit, has) => exit.needs.every((k) => (k[0] === '!' ? !has(k.slice(1)) : has(k)));
/** Der Ausgang, den ein Anlass nimmt, oder undefined */
export const exitFor = (id, by, has) => byId.get(id).exits.find((e) => e.by === by && allows(e, has));
