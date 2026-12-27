// Assistent von Nils: vorbereitete Antworten für den Kontakt-Chat. Keine KI und keine API, nur Stichwörter und ein
// kleiner Gesprächsplan: Name → wie geht es dir → was führt dich her → passende Rückfragen → Nachricht → prüfen.
// Reine Logik ohne DOM (test/assistant.test.js). chat.js zeigt an, was hier herauskommt, und erledigt E-Mail und Versand.
//
// Antwort = { say: [Sätze], chips: [{ label, id?, href? }], hint, text, done? }
//   text   true = hier wird getippt (Name, Nachricht), sonst wählt man einen Vorschlag; «Selbst schreiben» öffnet das Feld
//   chips  Vorschläge zum Antippen. id = eindeutiger Befehl, href = Link nach aussen
//   done   { topic, message } → Nachricht steht, jetzt Name/E-Mail/Prüfung
// Nur belegte Angaben (content.js, README). Was hier niemand weiss, sagt der Assistent auch so.
import { TOOLS, VIDEOS, CV, LINKS } from './content.js';

export const TOPICS = { project: 'Projekt', job: 'Job', collab: 'Zusammenarbeit', feedback: 'Feedback', hello: 'Gruss' };

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
const chip = (label, id) => ({ label, id });
const link = (label, href) => ({ label, href });
const names = (list) => list.map((x) => x.title).join(', ');
const toolList = TOOLS.map((t) => t.name).join(', ');

const C = {
  project: chip('Projekt anfragen', 'project'), job: chip('Job oder Praktikum', 'job'), collab: chip('Zusammenarbeiten', 'collab'),
  feedback: chip('Feedback geben', 'feedback'), hello: chip('Einfach Hallo sagen', 'hello'), write: chip('Nachricht an Nils', 'write'),
  who: chip('Wer ist Nils?', 'who'), work: chip('Was macht er so?', 'work'), tools: chip('Welche Programme?', 'tools'),
  hope: chip('Wer ist Hope?', 'hope'), joke: chip('Erzähl einen Witz', 'joke'), made: chip('Wie ist die Seite gemacht?', 'made'),
  look: chip('Was gibt es zu entdecken?', 'look'), price: chip('Was kostet das?', 'price'), bot: chip('Bist du echt?', 'bot'),
};
const WHY = [C.project, C.job, C.collab, C.feedback, C.hello, chip('Nur schauen', 'browse')];

// id → { re, say: [Varianten], chips }. Reihenfolge = Vorrang. {n} = «, Anna» oder leer.
const INTENTS = {
  english: { re: /\b(do you speak|speak english|in english|english please|hello there|can i write|i am looking|i'm looking|i would like|i want|what do you|who are you|how are you)\b/,
    say: ['My prepared answers are in German, sorry! But you can write your message to Nils in English. Tap «Nachricht an Nils» and I will pass it on.'], chips: [C.write] },
  bot: { re: /\b(bot|chatbot|roboter|ki|ai|chatgpt|gpt|claude|kuenstliche|kunstliche|echter mensch|echt|automatisch|wer bist du|was bist du|dein name|wie heisst du)\b/,
    say: ['Ich bin der Assistent von Nils: ein kleiner Chatbot mit vorbereiteten Antworten, keine KI. Was du als Nachricht schickst, liest aber Nils selbst.', 'Kein Mensch, kein ChatGPT. Ich erkenne Stichwörter und gebe mir Mühe. Für alles Persönliche hole ich Nils dazu.'], chips: [C.write, C.joke] },
  human: { re: /\b(mit (nils|einem menschen)|nils (selber|selbst|direkt|personlich)|echte person|mensch sprechen|kontakt|kontaktieren|erreichen|anrufen|telefon|nummer|mail|e-mail|nachricht (schicken|senden|schreiben))\b/,
    say: ['Am schnellsten geht es über mich: Du schreibst, ich reiche es weiter, und Nils antwortet dir per E-Mail.'], chips: [C.write, link('LinkedIn', LINKS.linkedin)] },
  privacy: { re: /\b(datenschutz|daten|speicher\w*|gespeichert|privat|dsgvo|tracking|cookies?)\b/,
    say: ['Unser Geplauder bleibt in deinem Browser. Erst wenn du am Schluss eine Nachricht abschickst, werden Name, E-Mail und Nachricht gespeichert und an Nils gemailt.'], chips: [C.write] },
  price: { re: /\b(preis\w*|kosten|kostet|budget|offerte|angebot|stundensatz|honorar|teuer|gunstig|wie viel|wieviel)\b/,
    say: ['Zahlen kann ich dir keine nennen, das hängt vom Umfang ab. Beschreib kurz dein Projekt, dann kann Nils dir etwas Konkretes sagen.', 'Das entscheidet Nils, nicht der Bot 😄 Mit ein paar Angaben zu Art, Länge und Termin kann er es am besten einschätzen.'], chips: [C.project] },
  time: { re: /\b(wann .*(antwort|meld)\w*|antwortzeit|wie lange|wie schnell|dauert|verfugbar\w*|kapazitat|zeit fur|ausgebucht|deadline)\b/,
    say: ['Seinen Kalender sehe ich leider nicht. Schreib am besten deinen Wunschtermin dazu, dann kann Nils direkt darauf eingehen.'], chips: [C.project, C.write] },
  job: { re: /\b(job|stelle|praktikum|praktikant\w*|anstellung|festanstellung|bewerb\w*|recruit\w*|einstellen|arbeitgeber|teilzeit|vollzeit)\b/, flow: 'job' },
  collab: { re: /\b(zusammenarbeit\w*|kollab\w*|collab\w*|kooperation|gemeinsam|partner\w*|teamen)\b/, flow: 'collab' },
  project: { re: /\b(projekt anfragen|auftrag|anfrage|brauche|brauchen|suche|suchen|ich hatte gern|kannst du .*(machen|bauen|gestalten|drehen)|konnt ihr|kann nils .*(machen|bauen|gestalten|drehen)|website machen|film machen)\b/, flow: 'project' },
  feedback: { re: /\b(feedback|verbesser\w*|vorschlag|fehler gefunden|bug|kaputt|funktioniert nicht|geht nicht|ruckelt|langsam)\b/, flow: 'feedback' },
  hello: { re: /\b(hallo sagen|grusse?n?|ausrichten|liebe grusse)\b/, flow: 'hello' },
  hint: { re: /\b(tipp|hinweis|komme nicht weiter|wo ist hope|hope (ist )?(weg|verschwunden)|quest|pfoten|anhanger|mira|schnitzeljagd)\b/,
    say: ['Hope verschwindet gern mal 🐾 Schau zuerst, was Mira dir am iPhone schreibt. Und noch ein Tipp: Manche Spuren sieht man nur im Dunkeln.', 'Nicht verraten, aber: Lampe aus, Skizzenbuch auf, dann ans MacBook. Den Rest findest du.'], chips: [C.hope] },
  hope: { re: /\b(hope|katze|kater|busi|buesi|miau|haustier)\b/,
    say: ['Hope ist die Katze von Nils und die heimliche Chefin auf dem Schreibtisch. Man darf sie streicheln, sie zählt mit.', 'Miau. Entschuldige, das war Hope auf der Tastatur 🐈 Wenn sie plötzlich weg ist: Schau in die Nachrichten von Mira.'], chips: [chip('Tipp zur Suche', 'hint'), C.joke] },
  film: { re: /\b(video\w*|film\w*|kurzfilm|regie|schnitt|reels?|youtube|medienhaus|fashion fish|amore|hermes|aftermovie|trailer)\b/,
    say: [`Videos sind ein grosser Teil seiner Arbeit. Auf dem Monitor laufen zum Beispiel ${names(VIDEOS.slice(0, 3))}. Kurze Clips findest du am iPhone unter «NK Reels».`, `Mein Tipp: «${VIDEOS[0].title}», ein Kurzfilm von NK Studios. Er läuft auf dem Monitor.`], chips: [chip('Video anfragen', 'p:video'), C.tools] },
  threeD: { re: /\b(3d|blender|cinema 4d|c4d|render\w*|animation\w*|motion|after effects|usm)\b/,
    say: ['3D und Motion Design macht Nils mit Blender, Cinema 4D und After Effects. Gute Beispiele sind «3D Logos» auf dem Monitor und «USM» in den Reels. Auch dieses Zimmer hier ist 3D.'], chips: [chip('Animation anfragen', 'p:motion'), C.made] },
  brand: { re: /\b(logo\w*|branding|corporate|visitenkarte\w*|marke|grafik|design|illustrator|photoshop|figma|ux|ui)\b/,
    say: ['Branding und UX/UI gehören dazu, meist mit Illustrator, Photoshop und Figma. Die Visitenkarte auf dem Tisch kannst du übrigens umdrehen.'], chips: [chip('Design anfragen', 'p:design'), C.work] },
  web: { re: /\b(web\w*|homepage|programmier\w*|code|coden|javascript|three\.?js|github|entwickl\w*|app|shop|wordpress)\b/,
    say: ['Beim Code arbeitet Nils mit JavaScript, three.js, Node.js und PostgreSQL. Das beste Beispiel ist diese Seite, der Code liegt offen auf GitHub.'], chips: [chip('Website anfragen', 'p:web'), link('GitHub', LINKS.github)] },
  made: { re: /\b(wie .*(gemacht|gebaut|erstellt|funktioniert)|diese seite|dieses zimmer|der raum|portfolio)\b/,
    say: ['Das Zimmer ist eine 3D-Szene mit three.js, die Modelle sind in Blender angeordnet, dahinter läuft ein eigener Server mit Datenbank. Beim Code hat eine KI mitgeholfen, Idee und Gestaltung kommen von Nils.'], chips: [C.look, link('Code auf GitHub', `${LINKS.github}/nils-kindlimann-portfolio`)] },
  tools: { re: /\b(programme?|software|tools?|adobe|premiere|indesign|lightroom|womit)\b/,
    say: [`Auf dem MacBook sind diese installiert: ${toolList}.`], chips: [C.work, C.project] },
  school: { re: /\b(stud\w+|schule|fhgr|chur|ausbildung|bachelor|uni|hochschule)\b/,
    say: [`Nils studiert ${CV.education[0].when} ${CV.education[0].what} an der ${CV.education[0].where}.`], chips: [C.work, C.who] },
  place: { re: /\b(wo .*(wohnt|wohnst|lebt|kommt|arbeitet)|woher|standort|wald|zurich|zuerich|schweiz)\b/,
    say: [`Nils ist in ${CV.place} zu Hause. Der Blick aus dem Fenster zeigt Zürich, mit dem Wetter von gerade jetzt.`], chips: [C.who, C.look] },
  cv: { re: /\b(lebenslauf|cv|erfahrung|werdegang|ank|add motion|agentur|nk studios)\b/,
    say: [`Kurzfassung: ${CV.work.map((w) => `${w.what} (${w.where})`).join(' · ')}. Den ganzen Lebenslauf findest du auf dem MacBook.`], chips: [C.job, link('LinkedIn', LINKS.linkedin)] },
  who: { re: /\b(wer ist nils|uber nils|nils kindlimann|mehr uber|wer steckt|erzahl .*nils)\b/,
    say: [`${CV.name} ist ${CV.role} aus ${CV.place}. In einem Satz: ${CV.about}`], chips: [C.work, C.hope] },
  work: { re: /\b(was macht (er|nils)|arbeiten|projekte|referenzen|beispiele|skills|kann (er|nils)|konnen)\b/,
    say: ['Vier Dinge vor allem: Video und Film, 3D und Motion Design, Design und Branding, Websites. Was davon interessiert dich?'], chips: [chip('Video', 'film'), chip('3D & Motion', 'threeD'), chip('Design', 'brand'), chip('Websites', 'web')] },
  sketch: { re: /\b(skizze\w*|zeichn\w*|galerie|bilder|kunst)\b/,
    say: ['Auf dem Tisch liegen drei echte, eingescannte Skizzenbücher. Einfach blättern! Einige Zeichnungen hängen auch gerahmt an der Wand.'], chips: [C.look, C.who] },
  game: { re: /\b(spiel\w*|game|snake|arcade|zocken|langweilig)\b/,
    say: ['Auf dem Monitor gibt es den Tab «Arcade» mit Snake und Easy Ease. Und wenn du Nils schreibst, fängst du am Schluss noch Fische mit Hope 🐟'], chips: [C.joke, C.write] },
  look: { re: /\b(entdecken|was gibt es|was kann ich|easter ?egg|geheim\w*|versteckt|zeig mir|tour|hilfe|help)\b/,
    say: ['Ein paar Tipps: Vorhang ziehen, Lampe ausschalten, Hope streicheln, einen Zettel fürs Gästebuch zeichnen. Und dreh dich einmal ganz um, hinter dir geht das Zimmer weiter.'], chips: [C.hope, chip('Gibt es Spiele?', 'game'), C.made] },
  guest: { re: /\b(gastebuch|gaestebuch|zettel|pinnwand|notiz)\b/,
    say: ['Nimm den Stift beim Notizblock, zeichne etwas und kleb es an die Pinnwand. Du siehst deinen Zettel sofort, alle anderen erst, wenn Nils ihn freigegeben hat.'], chips: [C.look] },
  weather: { re: /\b(wetter|regnet|schnee|schneit|kalt|sonne|sonnig)\b/,
    say: ['Schau aus dem Fenster, das Wetter dort ist echt: live aus Zürich. Ich selbst sitze zum Glück im Trockenen.'], chips: [C.look] },
  social: { re: /\b(instagram|insta|linkedin|social|folgen|follower)\b/,
    say: [`Auf Instagram ist Nils ${LINKS.instagramHandle}, dazu kommt LinkedIn.`], chips: [link('Instagram', LINKS.instagram), link('LinkedIn', LINKS.linkedin)] },
  joke: { re: /\b(witz\w*|lustig|bring mich zum lachen|joke)\b/,
    say: ['Warum rendert der Motion Designer nachts? Weil am Morgen noch jemand «nur eine kleine Änderung» hat.', 'Wie heisst die finale Datei? final_v7_wirklich_final_NEU.aep', 'Was sagt Hope zu einem Bug? «Lecker.»', 'Ein Chatbot kommt in eine Bar. «Was darf es sein?» – «Das habe ich leider nicht verstanden.»'], chips: [chip('Noch einen', 'joke'), C.write] },
  coffee: { re: /\b(kaffee|coffee|tee|hunger|essen|pizza|bier)\b/,
    say: ['Die Tasse auf dem Tisch dampft noch ☕ Ich nehme leider nur Strom. Ein Kaffee mit Nils klingt aber nach einer guten Nachricht an ihn.'], chips: [C.hello, C.joke] },
  love: { re: /\b(liebe dich|heirate\w*|date|single|freundin|verliebt)\b/,
    say: ['Ich bin geschmeichelt, aber ich bestehe aus ein paar Listen und einer Katze. Privates von Nils verrate ich nicht 😉'], chips: [C.joke] },
  life: { re: /\b(sinn des lebens|42|philosoph\w*)\b/, say: ['42. Oder: rechtzeitig speichern.'], chips: [C.joke] },
  rude: { re: /\b(dumm\w*|scheiss\w*|idiot\w*|bloed\w*|blod\w*|nutzlos|schlecht\w* bot|nervst|arsch\w*)\b/,
    say: ['Autsch. Ich lerne noch, beziehungsweise Nils muss mir mehr beibringen. Was wolltest du eigentlich wissen? Ich gebe es gern direkt weiter.'], chips: [C.feedback, C.write] },
  praise: { re: /\b(cool\w*|schon(e|es|er)? (seite|site|website|portfolio|arbeit|zimmer)|mega|wow|geil\w*|toll\w*|genial\w*|krass|beeindruck\w*|gefallt|hammer|nice|super (seite|arbeit|portfolio))\b/,
    say: ['Das freut mich{n}, und Nils erst recht! Magst du ihm das direkt sagen? Ich leite es gern weiter.', 'Danke! Da steckt viel Handarbeit drin. Was hat dir am besten gefallen?'], chips: [chip('Lob weitergeben', 'feedback'), C.made] },
  you: { re: /\b(wie geht'?s dir|wie gehts dir|wie geht es dir|und dir|und selbst|und selber|wie gaht'?s|wie lauft'?s)\b/,
    say: ['Mir geht es gut, danke der Nachfrage! Warmes Licht, eine schlafende Katze, keine offenen Tabs. Und bei dir?', 'Bestens. Ich werde nie müde, das ist der Vorteil am Bot-Sein.'], chips: [C.joke, C.bot] },
  thanks: { re: /\b(danke\w*|merci|thx|thanks|vielen dank)\b/, say: ['Gern geschehen{n}! Kann ich sonst noch etwas für dich tun?', 'Immer gern 🙂'], chips: [C.write, C.look] },
  bye: { re: /\b(tschuss\w*|tschuess\w*|ciao|bye|ade|adieu|auf wiedersehen|bis bald|gute nacht)\b/, say: ['Mach es gut{n}! Hope winkt mit der Pfote. Falls du Nils noch etwas sagen willst: Ich bin hier.'], chips: [C.write] },
  hi: { re: /^(hallo|hey|hi|hoi|hello|salut|servus|moin|gruezi|grueezi|gruss gott|guten (tag|morgen|abend)|yo)\b/, say: ['Hallo{n}! Schön, dass du da bist.', 'Hey{n} 👋'], chips: [C.project, C.who, C.look] },
};

const GOOD = /\b(gut|super|bestens|toll|prima|top|perfekt|mega|fantastisch|glucklich|happy|great|good|fine|wunderbar|entspannt|chillig)\b/;
const BAD = /\b(schlecht|mude|gestresst|stress|stressig|traurig|krank|nicht (so )?gut|mies|kaputt|erschopft|lange?r tag|bad|tired|naja|geht so|so lala|mittel)\b/;
const YES = /^(ja|jo|jep|yes|ok|okay|klar|gern|gerne|passt|genau|stimmt|sicher|abschicken|senden)\b/;
const NO = /^(nein|ne|nee|nope|no|lieber nicht|noch nicht)\b/;

const KINDS = {
  video: ['Video', 'Schön, Bewegtbild! Dazu passt «Amore Magazine» auf dem Monitor, falls du ein Beispiel sehen willst.', /video|film|reel|clip|trailer/],
  motion: ['3D & Motion', 'Da ist Nils in seinem Element. «3D Logos» auf dem Monitor zeigt, wohin es gehen kann.', /3d|motion|animation|render/],
  design: ['Design & Branding', 'Gute Wahl. Hilfreich für Nils: Gibt es schon ein Logo oder fangt ihr bei null an?', /logo|brand|design|grafik|print/],
  web: ['Website', 'Eine Website also, vielleicht sogar mit eigener kleiner Welt wie hier?', /web|seite|app|shop/],
  other: ['Etwas anderes', 'Auch gut, ungewöhnliche Ideen sind willkommen.', /ander|weiss nicht|unsicher|mix/],
};
const JOBS = { intern: ['Praktikum', /praktik/], fixed: ['Festanstellung', /fest|vollzeit|teilzeit|stelle|anstell/], free: ['Freelance', /free|frei|auftrag|mandat/] };
const WHEN = { soon: ['Möglichst bald', /bald|asap|dringend|sofort|woche|morgen/], later: ['In den nächsten Monaten', /monat|sommer|herbst|winter|fruhling|2027|jahr/], open: ['Noch offen', /offen|egal|weiss nicht|flexibel|keine eile/] };

const NAME_LEAD = /^(hallo|hey|hi|hoi|guten (tag|morgen|abend)|grüezi)[,!. ]*/i;
const NAME_INTRO = /^(ich bin( der| die)?|ich heisse|ich heiße|mein name ist|i am|i'm|my name is|name:?|nenn mich)\s+/i;
/** «Hoi, ich bin Anna» → «Anna»; null, wenn es kein Name ist */
export function readName(text) {
  const t = text.trim().replace(NAME_LEAD, '');
  const said = NAME_INTRO.test(t);
  const rest = t.replace(NAME_INTRO, '').replace(/[.!,]+$/, '').trim();
  const words = rest.split(/\s+/);
  if (rest.length < 2 || rest.length > 40 || words.length > 3 || !/^[\p{L}][\p{L}'’\-. ]*$/u.test(rest)) return null;
  const n = norm(rest);
  if (YES.test(n) || NO.test(n) || GOOD.test(n) || BAD.test(n) || /^(ein|eine|der|die|das|nur|hier|auf|test|niemand|egal|anonym|keine?)\b/.test(n)) return null;
  if (!said && find(rest).length) return null;
  return words.map((w) => (w === w.toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
}

/** Erkannte Themen in der Reihenfolge der Liste */
export function find(text) {
  const t = norm(text);
  const hits = Object.keys(INTENTS).filter((id) => INTENTS[id].re.test(t));
  const real = hits.filter((id) => !['hi', 'thanks', 'praise', 'bye'].includes(id));
  return real.length ? real : hits;
}

export function createAssistant({ hour = new Date().getHours(), random = Math.random } = {}) {
  let step = 'name';
  let name = '';
  let topic = null;
  let facts = [];
  let draft = '';
  let pending = ''; // Text, der vielleicht eine Nachricht an Nils ist
  let misses = 0;
  const used = new Map(); // Thema → wie oft schon beantwortet
  const first = () => name.split(' ')[0];
  const fill = (s) => s.replace('{n}', name ? `, ${first()}` : '');
  const pickFrom = (list) => list[Math.floor(random() * list.length) % list.length];
  const out = (say, chips = [], extra = {}) => {
    const text = extra.text ?? !chips.length;
    const own = !text && !['review', 'forward'].includes(step); // dort gibt es nur ja, ändern oder verwerfen
    return { say: [say].flat().filter(Boolean).map(fill), chips: own ? [...chips, { label: 'Selbst schreiben', id: 'type' }] : chips, hint: step === 'when' ? 'Zum Beispiel: bis Ende März' : 'Deine Frage', ...extra, text };
  };

  const mood = (lead) => { step = 'mood'; return out([lead, 'Wie läuft dein Tag bis jetzt?'], [chip('Richtig gut', 'm:good'), chip('Geht so', 'm:bad'), chip('Und deiner?', 'you')]); };
  const why = (lead) => { step = 'free'; return out([lead, 'Und was führt dich zu Nils?'], WHY); };

  function answer(id) {
    const it = INTENTS[id];
    if (it.flow) return flow(it.flow);
    const n = used.get(id) ?? 0;
    used.set(id, n + 1);
    const text = it.say[n % it.say.length];
    return { text: n && it.say.length === 1 ? `Wie gesagt: ${text}` : text, chips: it.chips };
  }

  function flow(id) {
    topic = id;
    facts = [];
    pending = '';
    if (id === 'project') { step = 'kind'; return out('Spannend! Worum geht es ungefähr?', Object.entries(KINDS).map(([k, v]) => chip(v[0], `k:${k}`))); }
    if (id === 'job') { step = 'jobkind'; return out('Das wird Nils freuen. Welche Art von Stelle ist es?', Object.entries(JOBS).map(([k, v]) => chip(v[0], `j:${k}`))); }
    return write({
      collab: 'Zu zweit wird es meistens besser. Erzähl Nils kurz, wer du bist und was du vorhast.',
      feedback: 'Feedback ist Gold wert. Was ist dir aufgefallen? Bei einem Fehler hilft es, wenn du dein Gerät dazuschreibst.',
      hello: 'Wie nett! Was soll ich Nils ausrichten?',
    }[id] ?? 'Gern. Schreib mir jetzt deine Nachricht, ich reiche sie so an Nils weiter.');
  }
  function write(text) { step = 'write'; return out(text, [chip('Doch lieber plaudern', 'chat')], { hint: 'Deine Nachricht an Nils', text: true }); }
  const message = () => (facts.length ? `${facts.join(' · ')}\n\n${draft}` : draft);
  function review(lead = 'Das schicke ich Nils:') {
    step = 'review';
    return out([lead, message()], [chip('Passt so', 'send'), chip('Noch etwas ergänzen', 'more'), chip('Neu schreiben', 'redo')]);
  }
  function take(text) {
    const next = draft ? `${draft}\n${text}` : text;
    if (next.length > 3800) return out('Das ist zu lang für mich. Geht es etwas kürzer?', [], { hint: 'Deine Nachricht an Nils' });
    if (next.length < 10) return out('Ein bisschen mehr braucht Nils schon (mindestens 10 Zeichen) 🙂', [], { hint: 'Deine Nachricht an Nils' });
    draft = next;
    return review();
  }
  const kind = (k) => { facts.push(`Projekt: ${KINDS[k][0]}`); step = 'when'; return out([KINDS[k][1], 'Bis wann brauchst du es ungefähr?'], Object.entries(WHEN).map(([w, v]) => chip(v[0], `w:${w}`))); };
  const when = (label) => {
    facts.push(`Termin: ${label}`);
    return write(`Notiert${name ? `, ${first()}` : ''}. Jetzt in deinen Worten: Was soll entstehen, und für wen?`);
  };
  const job = (label) => { facts.push(`Job: ${label}`); return write('Alles klar. Schreib kurz, welche Firma es ist und worum es geht. Der Lebenslauf von Nils liegt auf dem MacBook.'); };
  const match = (table, text) => Object.keys(table).find((k) => table[k].at(-1).test(norm(text)));

  // Angetippter Vorschlag
  function command(id) {
    const [a, b] = id.split(':');
    if (a === 'noname') return mood('Kein Problem, dann bleiben wir geheimnisvoll.');
    if (a === 'm') return feel(b === 'good');
    if (a === 'p') { topic = 'project'; facts = []; return kind(b); }
    if (a === 'k') return kind(b);
    if (a === 'w') return when(WHEN[b][0]);
    if (a === 'j') return job(JOBS[b][0]);
    if (a === 'forward') { draft = ''; topic ??= 'hello'; facts = []; const t = pending; pending = ''; return take(t); }
    if (a === 'send') { step = 'sent'; return out([], [], { done: { topic: topic ?? 'hello', message: message() } }); }
    if (a === 'more') return write('Was soll noch dazu?');
    if (a === 'redo') { draft = ''; return write('Alles auf Anfang. Wie soll die Nachricht lauten?'); }
    if (a === 'chat') { step = 'free'; draft = ''; facts = []; topic = null; return out('Auch gut. Frag mich etwas:', [C.who, C.look, C.joke]); }
    if (a === 'browse') { step = 'free'; return out(['Dann schau dich in Ruhe um.', INTENTS.look.say[0]], [C.hope, C.joke, C.write]); }
    if (a === 'write') { topic ??= 'hello'; return write('Gern. Schreib mir jetzt deine Nachricht, ich reiche sie so an Nils weiter.'); }
    return topicTurn([a]);
  }
  function feel(good) {
    const late = hour >= 22 || hour < 5;
    return why(good
      ? pickFrom(['So soll es sein! Gute Laune ist die halbe Kreativarbeit.', late ? 'Und das um diese Uhrzeit, Respekt!' : 'Das hört man gern. Hope schnurrt zustimmend.'])
      : pickFrom(['Oh, das kenne ich nur vom Hörensagen. Hope streicheln soll helfen, sie sitzt gleich auf dem Tisch.', late ? 'Um diese Zeit darf man müde sein. Ich halte es kurz.' : 'Dann hoffe ich, dass der Rest vom Tag besser wird ☕']));
  }
  function topicTurn(ids) {
    misses = 0;
    const flowId = ids.find((id) => INTENTS[id].flow);
    if (flowId) return flow(INTENTS[flowId].flow);
    const got = ids.slice(0, 2).map(answer);
    const chips = [...new Map(got.flatMap((g) => g.chips).map((c) => [c.label, c])).values()].slice(0, 4);
    const wasMood = step === 'mood' && ids[0] === 'you';
    if (step === 'name') step = 'free';
    if (wasMood) { step = 'free'; return out([...got.map((g) => g.text), 'Was führt dich zu Nils?'], WHY); }
    return out(got.map((g) => g.text), chips);
  }
  function miss(text) {
    if (text.length >= 40) {
      pending = text;
      step = 'forward';
      return out('Das ist mehr, als ich mit meinen vorbereiteten Antworten kann. Soll ich es genau so an Nils weiterleiten?', [chip('Ja, an Nils', 'forward'), chip('Nein, nur geplaudert', 'chat')]);
    }
    misses++;
    if (misses > 1) return out('Da muss ich passen, aber Nils weiss es bestimmt. Soll ich ihn fragen?', [chip('Ja, Nils fragen', 'write'), C.look, C.joke]);
    return out('Das habe ich nicht verstanden, ich bin nur ein einfacher Bot. Damit kenne ich mich aus:', [C.who, C.work, C.look, C.project]);
  }

  return {
    get name() { return name; },
    get step() { return step; },
    start() {
      const hello = hour < 5 ? 'Noch wach?' : hour < 11 ? 'Guten Morgen!' : hour < 18 ? 'Hallo!' : 'Guten Abend!';
      return out([`${hello} 👋 Ich bin der Assistent von Nils, ein Chatbot mit vorbereiteten Antworten.`, 'Wir können plaudern, oder ich leite dir eine Nachricht an ihn weiter. Wie darf ich dich nennen?'], [chip('Lieber ohne Namen', 'noname'), C.write, C.who], { hint: 'Dein Name', text: true });
    },
    reply(text, id) {
      if (id) return command(id);
      const t = norm(text);
      if (step === 'write') return take(text);
      if (step === 'review') {
        if (YES.test(t)) return command('send');
        if (NO.test(t)) return command('redo');
        return take(text); // wer weiterschreibt, ergänzt
      }
      if (step === 'forward') {
        if (YES.test(t)) return command('forward');
        if (NO.test(t)) return command('chat');
        step = 'free';
      }
      if (step === 'kind') { const k = match(KINDS, text); if (k) return kind(k); facts.push(`Projekt: ${text.slice(0, 80)}`); step = 'when'; return out(['Klingt interessant, das schreibe ich so auf.', 'Bis wann brauchst du es ungefähr?'], Object.entries(WHEN).map(([w, v]) => chip(v[0], `w:${w}`))); }
      if (step === 'when') return when(text.slice(0, 80)); // «bis Ende März» bleibt wörtlich
      if (step === 'jobkind') { const j = match(JOBS, text); return job(j ? JOBS[j][0] : text.slice(0, 80)); }
      const n = readName(text);
      if (step === 'name' && n) { name = n; return mood(`Freut mich, ${first()}!`); }
      if (n && NAME_INTRO.test(text.replace(NAME_LEAD, ''))) { name = n; return out(`Freut mich, ${first()}! Was möchtest du wissen?`, WHY); }
      const ids = find(text);
      if (step === 'name' && ids[0] === 'hi') return out('Hallo! 👋 Und wie darf ich dich nennen?', [chip('Lieber ohne Namen', 'noname'), C.write], { hint: 'Dein Name', text: true });
      if (step === 'mood') {
        if (BAD.test(t)) return feel(false);
        if (GOOD.test(t) && (!ids.length || ids.every((x) => ['praise', 'thanks'].includes(x)))) return feel(true);
      }
      // Lange Texte sind meist schon die Nachricht: nicht mit einem Stichwort abspeisen
      if (text.length >= 140) return miss(text);
      if (ids.length) return topicTurn(ids);
      if (YES.test(t)) return out('Schön! Womit machen wir weiter?', WHY);
      if (NO.test(t)) return out('Auch gut. Ich bin da, falls dir noch etwas einfällt.', [C.look, C.joke, C.write]);
      if (step === 'mood') return why('Danke fürs Erzählen.');
      return miss(text);
    },
  };
}

const TYPO = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.con': 'gmail.com', 'gmail.ch': 'gmail.com', 'gamil.com': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'bluwin.ch': 'bluewin.ch', 'bluewin.con': 'bluewin.ch', 'icloud.con': 'icloud.com' };
/** Häufige Tippfehler: gibt die vermutlich gemeinte Adresse zurück oder null */
export function fixEmail(mail) {
  const [user, host] = mail.toLowerCase().split('@');
  return TYPO[host] ? `${user}@${TYPO[host]}` : null;
}
