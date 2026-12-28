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
import { area } from './i18n.js';

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[’`´]/g, "'").replace(/\s+/g, ' ').trim();
const chip = (label, id) => ({ label, id });
const link = (label, href) => ({ label, href });

// Ablauf, in jeder Sprache gleich. Stichwörter und Antworten: src/lang/<code>/assistant.js. Reihenfolge = Vorrang.
// chips = Vorschläge darunter (Namen: chips in der Sprachdatei, LINK); flow = Thema mit Rückfragen. Fehlt ein Thema in einer Sprache (english, german), fällt es weg.
const INTENTS = {
  english: { chips: ['switchTo', 'write'] }, german: { chips: ['switchTo', 'write'] },
  bot: { chips: ['write', 'joke'] }, human: { chips: ['write', 'linkedin'] }, privacy: { chips: ['write'] }, price: { chips: ['project'] }, time: { chips: ['project', 'write'] },
  job: { flow: 'job' }, collab: { flow: 'collab' }, project: { flow: 'project' }, feedback: { flow: 'feedback' }, hello: { flow: 'hello' },
  hint: { chips: ['hope'] }, hope: { chips: ['hint', 'joke'] }, film: { chips: ['askVideo', 'tools'] }, threeD: { chips: ['askMotion', 'made'] }, brand: { chips: ['askDesign', 'work'] }, web: { chips: ['askWeb', 'github'] },
  made: { chips: ['look', 'codeLink'] }, tools: { chips: ['work', 'project'] }, school: { chips: ['work', 'who'] }, place: { chips: ['who', 'look'] }, cv: { chips: ['job', 'linkedin'] }, who: { chips: ['work', 'hope'] },
  work: { chips: ['film', 'threeD', 'brand', 'web'] }, sketch: { chips: ['look', 'who'] }, game: { chips: ['joke', 'write'] }, look: { chips: ['hope', 'game', 'made'] }, guest: { chips: ['look'] }, weather: { chips: ['look'] },
  social: { chips: ['instagram', 'linkedin'] }, joke: { chips: ['another', 'write'] }, coffee: { chips: ['hello', 'joke'] }, love: { chips: ['joke'] }, life: { chips: ['joke'] }, rude: { chips: ['feedback', 'write'] },
  praise: { chips: ['praise', 'made'] }, you: { chips: ['joke', 'bot'] }, thanks: { chips: ['write', 'look'] }, bye: { chips: ['write'] }, hi: { chips: ['project', 'who', 'look'] },
};
// Vorschläge, deren Befehl anders heisst als ihr Name, und Links nach aussen
const CHIP_ID = { askVideo: 'p:video', askMotion: 'p:motion', askDesign: 'p:design', askWeb: 'p:web', another: 'joke', praise: 'feedback', good: 'm:good', bad: 'm:bad', yours: 'you', justChat: 'chat', askNils: 'write' };
const LINK = { linkedin: link('LinkedIn', LINKS.linkedin), instagram: link('Instagram', LINKS.instagram), github: link('GitHub', LINKS.github) };
const WHY = ['project', 'job', 'collab', 'feedback', 'hello', 'browse'];

const text = () => area('assistant'); // Wörter der gewählten Sprache
const known = () => Object.keys(INTENTS).filter((id) => text().intents[id]);
// Angaben aus content.js in den Antworten
const details = () => ({
  videos: VIDEOS.slice(0, 3).map((v) => v.title).join(', '), video: VIDEOS[0].title, tools: TOOLS.map((t) => t.name).join(', '), insta: LINKS.instagramHandle,
  eduWhen: CV.education[0].when, eduWhat: CV.education[0].what, eduWhere: CV.education[0].where, jobs: CV.work.map((w) => `${w.what} (${w.where})`).join(' · '),
  name: CV.name, role: CV.role, place: CV.place, about: CV.about,
});
const put = (s, params) => s.replace(/\{(\w+)\}/g, (all, k) => (Object.hasOwn(params, k) ? params[k] : all));

/** «Hoi, ich bin Anna» → «Anna»; null, wenn es kein Name ist */
export function readName(input) {
  const L = text();
  const t = input.trim().replace(L.nameLead, '');
  const said = L.nameIntro.test(t);
  const rest = t.replace(L.nameIntro, '').replace(/[.!,]+$/, '').trim();
  const words = rest.split(/\s+/);
  if (rest.length < 2 || rest.length > 40 || words.length > 3 || !/^[\p{L}][\p{L}'’\-. ]*$/u.test(rest)) return null;
  const n = norm(rest);
  if (L.yes.test(n) || L.no.test(n) || L.good.test(n) || L.bad.test(n) || L.notName.test(n)) return null;
  if (!said && find(rest).length) return null;
  return words.map((w) => (w === w.toLowerCase() ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
}

/** Erkannte Themen in der Reihenfolge der Liste */
export function find(input) {
  const t = norm(input);
  const hits = known().filter((id) => text().intents[id].re.test(t));
  const real = hits.filter((id) => !['hi', 'thanks', 'praise', 'bye'].includes(id));
  return real.length ? real : hits;
}

export function createAssistant({ hour = new Date().getHours(), random = Math.random } = {}) {
  const L = text();
  const { lines, kinds: KINDS, jobs: JOBS, when: WHEN } = L;
  const about = details();
  const C = (id) => LINK[id] ?? (id === 'codeLink' ? link(L.chips.codeLink, `${LINKS.github}/nils-kindlimann-portfolio`)
    : id === 'switchTo' ? chip(L.chips.switchTo, `lang:${(L.intents.english ?? L.intents.german)?.to}`) : chip(L.chips[id], CHIP_ID[id] ?? id));
  const chips = (...ids) => ids.flat().map(C);
  const byKey = (table, prefix) => Object.entries(table).map(([k, v]) => chip([v].flat()[0], `${prefix}:${k}`));
  let step = 'name';
  let name = '';
  let topic = null;
  let facts = []; // Angaben aus den Rückfragen, stehen über der Nachricht
  let draft = '';
  let pending = ''; // Text, der vielleicht eine Nachricht an Nils ist
  let misses = 0;
  const used = new Map(); // Thema → wie oft schon beantwortet
  const first = () => name.split(' ')[0];
  const fill = (s) => s.replace('{n}', name ? `, ${first()}` : '');
  const pickFrom = (list) => list[Math.floor(random() * list.length) % list.length];
  const out = (say, list = [], extra = {}) => {
    const typed = extra.text ?? !list.length;
    const own = !typed && !['review', 'forward'].includes(step); // dort gibt es nur ja, ändern oder verwerfen
    return { say: [say].flat().filter(Boolean).map(fill), chips: own ? [...list, C('type')] : list, hint: step === 'when' ? lines.hintWhen : lines.hintAsk, ...extra, text: typed };
  };

  const mood = (lead) => { step = 'mood'; return out([lead, lines.mood], chips('good', 'bad', 'yours')); };
  const why = (lead) => { step = 'free'; return out([lead, lines.why], chips(WHY)); };

  function answer(id) {
    const it = INTENTS[id];
    const { say } = L.intents[id] ?? {};
    if (it.flow) return flow(it.flow);
    const n = used.get(id) ?? 0;
    used.set(id, n + 1);
    const reply = put(say[n % say.length], about);
    return { text: n && say.length === 1 ? put(lines.again, { text: reply }) : reply, chips: chips(it.chips) };
  }

  function flow(id) {
    topic = id;
    facts = [];
    pending = '';
    if (id === 'project') { step = 'kind'; return out(lines.project, byKey(KINDS, 'k')); }
    if (id === 'job') { step = 'jobkind'; return out(lines.job, byKey(JOBS, 'j')); }
    return write(['collab', 'feedback', 'hello'].includes(id) ? lines[id] : lines.write);
  }
  function write(lead) { step = 'write'; return out(lead, chips('chat'), { hint: lines.hintMessage, text: true }); }
  const message = () => (facts.length ? `${facts.join(' · ')}\n\n${draft}` : draft);
  function review(lead = lines.review) {
    step = 'review';
    return out([lead, message()], chips('send', 'more', 'redo'));
  }
  function take(text) {
    const next = draft ? `${draft}\n${text}` : text;
    if (next.length > 3800) return out(lines.tooLong, [], { hint: lines.hintMessage });
    if (next.length < 10) return out(lines.tooShort, [], { hint: lines.hintMessage });
    draft = next;
    return review();
  }
  const kind = (k) => { facts.push(put(L.facts.project, { x: KINDS[k][0] })); step = 'when'; return out([KINDS[k][1], lines.until], byKey(WHEN, 'w')); };
  const when = (label) => {
    facts.push(put(L.facts.when, { x: label }));
    return write(fill(lines.noted));
  };
  const job = (label) => { facts.push(put(L.facts.job, { x: label })); return write(lines.jobNoted); };
  const match = (table, input) => Object.keys(table).find((k) => table[k].at(-1).test(norm(input)));

  // Angetippter Vorschlag
  function command(id) {
    const [a, b] = id.split(':');
    if (a === 'noname') return mood(lines.noname);
    if (a === 'm') return feel(b === 'good');
    if (a === 'p') { topic = 'project'; facts = []; return kind(b); }
    if (a === 'k') return kind(b);
    if (a === 'w') return when(WHEN[b]);
    if (a === 'j') return job(JOBS[b][0]);
    if (a === 'forward') { draft = ''; topic ??= 'hello'; facts = []; const t = pending; pending = ''; return take(t); }
    if (a === 'send') { step = 'sent'; return out([], [], { done: { topic: topic ?? 'hello', message: message() } }); }
    if (a === 'more') return write(lines.more);
    if (a === 'redo') { draft = ''; return write(lines.redo); }
    if (a === 'chat') { step = 'free'; draft = ''; facts = []; topic = null; return out(lines.chat, chips('who', 'look', 'joke')); }
    if (a === 'browse') { step = 'free'; return out([lines.browse, L.intents.look.say[0]], chips('hope', 'joke', 'write')); }
    if (a === 'write') { topic ??= 'hello'; return write(lines.write); }
    if (a === 'lang') return out(L.intents.english?.say ?? L.intents.german?.say ?? [], chips('write')); // Umschalten erledigt chat.js
    return topicTurn([a]);
  }
  function feel(good) {
    const late = hour >= 22 || hour < 5;
    return why(pickFrom(good
      ? [lines.good, late ? lines.goodLate : lines.goodDay]
      : [lines.bad, late ? lines.badLate : lines.badDay]));
  }
  function topicTurn(ids) {
    misses = 0;
    const flowId = ids.find((id) => INTENTS[id].flow);
    if (flowId) return flow(INTENTS[flowId].flow);
    const got = ids.slice(0, 2).map(answer);
    const next = [...new Map(got.flatMap((g) => g.chips).map((c) => [c.label, c])).values()].slice(0, 4);
    const wasMood = step === 'mood' && ids[0] === 'you';
    if (step === 'name') step = 'free';
    if (wasMood) { step = 'free'; return out([...got.map((g) => g.text), lines.whyShort], chips(WHY)); }
    return out(got.map((g) => g.text), next);
  }
  function miss(input) {
    if (input.length >= 40) {
      pending = input;
      step = 'forward';
      return out(lines.forward, chips('forward', 'justChat'));
    }
    misses++;
    if (misses > 1) return out(lines.missAgain, chips('askNils', 'look', 'joke'));
    return out(lines.miss, chips('who', 'work', 'look', 'project'));
  }

  return {
    get name() { return name; },
    get step() { return step; },
    start() {
      const hello = hour < 5 ? lines.late : hour < 11 ? lines.morning : hour < 18 ? lines.day : lines.evening;
      return out([put(lines.intro, { hello }), lines.introName], chips('noname', 'write', 'who'), { hint: lines.hintName, text: true });
    },
    reply(text, id) {
      if (id) return command(id);
      const t = norm(text);
      if (step === 'write') return take(text);
      if (step === 'review') {
        if (L.yes.test(t)) return command('send');
        if (L.no.test(t)) return command('redo');
        return take(text); // wer weiterschreibt, ergänzt
      }
      if (step === 'forward') {
        if (L.yes.test(t)) return command('forward');
        if (L.no.test(t)) return command('chat');
        step = 'free';
      }
      if (step === 'kind') { const k = match(KINDS, text); if (k) return kind(k); facts.push(put(L.facts.project, { x: text.slice(0, 80) })); step = 'when'; return out([lines.projectOwn, lines.until], byKey(WHEN, 'w')); }
      if (step === 'when') return when(text.slice(0, 80)); // «bis Ende März» bleibt wörtlich
      if (step === 'jobkind') { const j = match(JOBS, text); return job(j ? JOBS[j][0] : text.slice(0, 80)); }
      const n = readName(text);
      if (step === 'name' && n) { name = n; return mood(put(lines.met, { first: first() })); }
      if (n && L.nameIntro.test(text.replace(L.nameLead, ''))) { name = n; return out(put(lines.metAsk, { first: first() }), chips(WHY)); }
      const ids = find(text);
      if (step === 'name' && ids[0] === 'hi') return out(lines.helloName, chips('noname', 'write'), { hint: lines.hintName, text: true });
      if (step === 'mood') {
        if (L.bad.test(t)) return feel(false);
        if (L.good.test(t) && (!ids.length || ids.every((x) => ['praise', 'thanks'].includes(x)))) return feel(true);
      }
      // Lange Texte sind meist schon die Nachricht: nicht mit einem Stichwort abspeisen
      if (text.length >= 140) return miss(text);
      if (ids.length) return topicTurn(ids);
      if (L.yes.test(t)) return out(lines.next, chips(WHY));
      if (L.no.test(t)) return out(lines.okNo, chips('look', 'joke', 'write'));
      if (step === 'mood') return why(lines.toldMood);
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
