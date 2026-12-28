// Inhalte der Bereiche. Platzhalter für M1 – ab M3 kommen Projekte und Galerie aus der API.
// Übersetzbare Texte stehen in src/lang/<code>/content.js (T), hier nur, was in jeder Sprache gleich ist. In Node gilt Deutsch.
import { area } from './i18n.js';

const T = area('content');

// Links fürs Handy. Leere Einträge zeigen im Handy «folgt» statt eines Buttons.
export const LINKS = {
  github: 'https://github.com/NilsKindlimann',
  website: 'https://nkstudios.ch',
  instagram: 'https://www.instagram.com/nk_st_dios/',
  instagramHandle: '@nk_st_dios',
  linkedin: 'https://www.linkedin.com/in/nils-kindliman-8751021b9/',
  mail: '',
};

// Profil-Daten für die Handy-Apps (Momentaufnahme vom 10.12.2026, von Hand nachführen)
export const PROFILE = {
  instagram: {
    user: 'nk_st_dios',
    name: 'NK STUDIOS',
    bio: 'Media Engineer',
    stats: ['13', '365', '420'].map((n, i) => [n, T.igStats[i]]),
    avatar: 'social/ig-avatar.png',
    posts: [1, 2, 3, 4, 5, 6].map((i) => `social/ig-${i}.jpg`),
  },
  linkedin: {
    name: 'Nils Kindliman',
    headline: T.liHeadline,
    place: T.liPlace,
    contacts: T.liContacts,
    school: T.school,
    about: T.about,
    avatar: 'social/li-avatar.png',
    banner: 'social/li-banner.png',
  },
};

/** Art und Beschreibung in der gewählten Sprache, auch für die Videos aus der Datenbank (dort steht Deutsch). Unbekannter Titel: nichts */
export const videoText = (title) => (Object.hasOwn(T.videos, title) ? { tag: T.videos[title][0], text: T.videos[title][1] } : {});

// Video-Projekte für den dritten Monitor-Tab (Streaming-Ansicht). url = wo das Video läuft.
// yt = YouTube-ID: dann spielt das Video direkt auf dem Monitor.
export const VIDEOS = [
  { title: 'Nachts im Medienhaus', img: 'videos/yt-0lEJQ6AR5vk.jpg', yt: '0lEJQ6AR5vk', url: 'https://www.youtube.com/watch?v=0lEJQ6AR5vk' },
  { title: 'Fashion Fish', img: 'videos/fashion-fish.webp', url: 'https://www.instagram.com/reel/DSgMiqkjFsq/' },
  { title: 'Amore Magazine', img: 'videos/amore-magazine.webp', url: 'https://www.instagram.com/reel/DKznbNyC6d5/' },
  { title: '3D Logos', img: 'videos/logo-variations.webp', url: 'https://www.instagram.com/reel/DOTAIAVjKEr/' },
  { title: 'Traumoffice', img: 'videos/office-space.webp', url: 'https://www.instagram.com/reel/DU8qNDPjDEU/' },
  { title: 'Hermès', img: 'videos/hermes.webp', yt: '-LxYmhg8IkY', url: 'https://www.youtube.com/watch?v=-LxYmhg8IkY' },
].map((v) => ({ ...v, ...videoText(v.title) }));

// NK Reels (App im Handy): senkrechte Videos zum Durchscrollen wie auf Instagram. id = Schlüssel für den
// Like-Zähler in der Datenbank (nicht mehr ändern). Videos in public/reels/ (1080×1920, H.264, < 8 MB) laden erst,
// wenn der Reel sichtbar ist. comments: Es kommentieren nur Dinge vom Schreibtisch, keine erfundenen Personen.
export const REELS = [
  { id: 'nachts-im-medienhaus', title: 'Nachts im Medienhaus' },
  { id: 'saint-michel', title: 'Saint Michel × New Orchard' },
  { id: 'bts-clay', title: 'Behind the Stage' },
  { id: 'ottolinger', title: 'Ottolinger × House of Intuition' },
  { id: 'usm', title: 'USM' },
  { id: 'motion-graphic-ui', title: 'Logo Generator', silent: true },
].map((r) => ({ ...r, ...T.reels[r.id], poster: `reels/${r.id}.jpg`, src: `reels/${r.id}.mp4` }));

// Skills & Lebenslauf: Quelle für das macOS auf dem MacBook und das Info-Panel.
// Nur belegte Angaben (LinkedIn, Agentur-Seiten). TODO Nils: Jahre und weitere Stationen ergänzen.
export const SKILLS = [
  { group: 'code', label: 'Code', items: ['JavaScript', 'three.js', 'Node.js', 'PostgreSQL'] },
  { group: 'motion', label: '3D & Motion', items: ['Blender', 'Motion Design', 'Animation'] },
  { group: 'design', label: 'Design', items: ['UX/UI', 'Branding'] },
  { group: 'film', label: 'Film', items: T.skillFilm },
];

// Software fürs Widget auf dem MacBook. hours = geschätzte Stunden (Zahl). Ohne Angabe zeigt das Widget nur die
// Programme, sobald Zahlen da sind auch Stunden und Balken. Nur echte Schätzungen von Nils eintragen.
export const TOOLS = [
  { id: 'ps', name: 'Photoshop', mark: 'Ps', bg: '#001e36', fg: '#31a8ff', hours: null },
  { id: 'ai', name: 'Illustrator', mark: 'Ai', bg: '#330000', fg: '#ff9a00', hours: null },
  { id: 'id', name: 'InDesign', mark: 'Id', bg: '#49021f', fg: '#ff3366', hours: null },
  { id: 'pr', name: 'Premiere Pro', mark: 'Pr', bg: '#00005b', fg: '#9999ff', hours: null },
  { id: 'ae', name: 'After Effects', mark: 'Ae', bg: '#00005b', fg: '#cf96fd', hours: null },
  { id: 'lr', name: 'Lightroom', mark: 'Lr', bg: '#001e36', fg: '#31a8ff', hours: null },
  { id: 'me', name: 'Media Encoder', mark: 'Me', bg: '#00005b', fg: '#9999ff', hours: null },
  { id: 'blender', name: 'Blender', bg: '#f3f4f6', hours: null },
  { id: 'c4d', name: 'Cinema 4D', bg: '#10182c', hours: null },
  { id: 'figma', name: 'Figma', bg: '#1e1e1e', hours: null },
  { id: 'cursor', name: 'Cursor', bg: '#14120b', hours: null },
  { id: 'claude', name: 'Claude', bg: '#d97757', hours: null },
].map((t) => ({ ...t, kind: T.tools[t.id] }));

export const CV = {
  name: 'Nils Kindlimann',
  role: T.role,
  place: T.place,
  about: T.about,
  education: [
    { when: T.studyWhen, what: T.studyWhat, where: T.studyWhere },
  ],
  work: [
    { when: '', what: T.workAnk[0], where: T.workAnk[1], url: 'https://ankstudios.ch' },
    { when: '', what: T.workAdd[0], where: T.workAdd[1], url: 'https://motion.add-use.ch' },
    { when: '', what: T.workNk[0], where: T.workNk[1], url: 'https://nkstudios.ch' },
  ],
};

// Browser-Tabs auf dem Monitor: meine zwei Agenturen (img = Screenshot in public/) und die Video-Ansicht.
// Reihenfolge = Tabs beim Start (und Lesezeichen im neuen Tab)
// embed: false = die Seite verbietet das Einbetten (frame-ancestors 'self'): Screenshot zeigen, ein Klick öffnet sie
export const SITES = [
  { title: 'NK Studios · Watch', sub: T.siteWatch, host: 'nkstudios.ch', kind: 'watch', dot: '#ff5a3c' },
  { title: 'ANK Studios', sub: T.siteAnk, host: 'ankstudios.ch', url: 'https://ankstudios.ch', embed: false, img: 'sites/ankstudios.jpg', dot: '#f4f4f4' },
  { title: 'Add Motion', sub: T.siteAdd, host: 'motion.add-use.ch', url: 'https://motion.add-use.ch', img: 'sites/addmotion.jpg', dot: '#a855f7' },
  { title: 'Arcade', sub: T.siteArcade, host: 'arcade.local', kind: 'arcade', dot: '#ffb03c' }, // Spiele: src/games/
];

// Skizzenbücher: eingescannte Seiten (Scans vom 21.12.2026, zugeschnitten mit scripts/sketch-export.py → public/sketches/).
// Ein Scan = eine echte Doppelseite { left, right } (die erste: nur right, links ist der Deckel).
// Quer gezeichnete Seiten bleiben quer, wie im echten Buch.
// Weggelassen: leere Seiten, Seiten mit privaten Notizen/To-dos/Telefonnummern und das linierte Notizbuch
// (die Zuschnitte davon liegen nur lokal, nicht im Repo).
const S = (n) => `sketches/${n}.jpg`;
// Buch 1: 30 Doppelseiten
const B1 = [
  { right: S('b1-01') }, // Scan 001
  { left: S('b1-03'), right: S('b1-02') }, // Scan 003
  { left: S('b1-05'), right: S('b1-04') }, // Scan 004
  { left: S('b1-07'), right: S('b1-06') }, // Scan 005
  { left: S('b1-09'), right: S('b1-08') }, // Scan 006
  { left: S('b1-11'), right: S('b1-10') }, // Scan 007
  { left: S('b1-13'), right: S('b1-12') }, // Scan 008
  { left: S('b1-15'), right: S('b1-14') }, // Scan 009
  { left: S('b1-17'), right: S('b1-16') }, // Scan 010
  { left: S('b1-19'), right: S('b1-18') }, // Scan 011
  { left: S('b1-21'), right: S('b1-20') }, // Scan 012
  { left: S('b1-23'), right: S('b1-22') }, // Scan 013
  { right: S('b1-24') }, // Scan 014
  { left: S('b1-26'), right: S('b1-25') }, // Scan 015
  { left: S('b1-28'), right: S('b1-27') }, // Scan 016
  { left: S('b1-30'), right: S('b1-29') }, // Scan 017
  { left: S('b1-32'), right: S('b1-31') }, // Scan 018
  { right: S('b1-33') }, // Scan 019
  { left: S('b1-35'), right: S('b1-34') }, // Scan 020
  { left: S('b1-37'), right: S('b1-36') }, // Scan 021
  { left: S('b1-39'), right: S('b1-38') }, // Scan 022
  { right: S('b1-40') }, // Scan 023
  { left: S('b1-42'), right: S('b1-41') }, // Scan 024
  { left: S('b1-44'), right: S('b1-43') }, // Scan 025
  { left: S('b1-45') }, // Scan 026
  { left: S('b1-47'), right: S('b1-46') }, // Scan 027
  { left: S('b1-49'), right: S('b1-48') }, // Scan 028
  { left: S('b1-51'), right: S('b1-50') }, // Scan 029
  { left: S('b1-53'), right: S('b1-52') }, // Scan 030
  { right: { src: S('b1-54'), fit: 'fit' } }, // Scan 032
];
// Buch 2: 18 Doppelseiten
const B2 = [
  {  }, // Start: Seite 1 leer
  { left: S('b2-02'), right: S('b2-01') }, // Scan 034
  { left: S('b2-04'), right: S('b2-03') }, // Scan 035
  { left: S('b2-06'), right: S('b2-05') }, // Scan 036
  { left: S('b2-08'), right: S('b2-07') }, // Scan 038
  { left: S('b2-10'), right: S('b2-09') }, // Scan 039
  { left: S('b2-12'), right: S('b2-11') }, // Scan 042
  { right: S('b2-13') }, // Scan 043
  { left: S('b2-14') }, // Scan 044
  { right: S('b2-15') }, // Scan 045
  { left: S('b2-16') }, // Scan 046
  { left: S('b2-17') }, // Scan 047
  { right: S('b2-18') }, // Scan 048
  { right: S('b2-19') }, // Scan 049
  { right: S('b2-20') }, // Scan 050
  { left: S('b2-21') }, // Scan 051
  { right: S('b2-22') }, // Scan 052
  { left: S('b2-23') }, // Scan 053
];
// Buch 3: 20 Doppelseiten + 1 Seite der Geschichte «Nach neun»
const B3 = [
  { right: S('b3-03') }, // Start: Seite 1 leer
  { left: 'sketches/hinten-l.webp', right: 'sketches/hinten-r.webp', clue: true }, // «Von hinten», gehört zu «Nach neun»: hier steckt der Bleistift, hier geht das Buch auf (Platzhalter, siehe public/story/README.md)
  { left: S('b3-05'), right: S('b3-04') }, // Scan 056
  { left: S('b3-07'), right: S('b3-06') }, // Scan 060
  { left: S('b3-08'), right: S('b3-09') }, // Scan 061
  { left: S('b3-10'), right: S('b3-11') }, // Scan 062
  { left: S('b3-13'), right: S('b3-12') }, // Scan 063
  { left: S('b3-14'), right: S('b3-15') }, // Scan 064
  { left: S('b3-17'), right: S('b3-16') }, // Scan 065
  { left: S('b3-18'), right: S('b3-19') }, // Scan 066
  { left: S('b3-20'), right: S('b3-21') }, // Scan 067
  { left: S('b3-22'), right: S('b3-23') }, // Scan 068
  { right: S('b3-24') }, // Scan 069
  { right: S('b3-25') }, // Scan 070
  { right: S('b3-26') }, // Scan 071
  { right: S('b3-27') }, // Scan 072
  { left: S('b3-28') }, // Scan 073
  { left: S('b3-29') }, // Scan 074
  { left: S('b3-31'), right: S('b3-30') }, // Scan 075
  { left: S('b3-32') }, // Scan 076
  { left: S('b3-33') }, // Scan 078
];
// Reihenfolge = Stapel von oben nach unten. color = Einband, cover = Scans von Titel und Innenseite (sonst Titel als Schrift).
export const SKETCH_BOOKS = [
  { title: 'Sketchbook 2026', color: '#b8441f', cover: { front: S('b3-01'), inside: S('b3-02') }, spreads: B3 },
  { title: T.bookSketches, color: '#2e2d2b', spreads: B1 },
  { title: T.bookNotes, color: '#171717', spreads: B2 },
];

// label, title, teaser und html der meisten Gegenstände kommen ganz aus der Sprachdatei
export const SECTIONS = {
  monitor: {
    ...T.monitor,
    html: `
      ${T.monitor.html}
      <ul class="cards">
        ${SITES.filter((w) => w.url).map((w) => `<li><strong><a href="${w.url}" target="_blank" rel="noopener">${w.title}</a></strong><span>${w.sub} · ${w.host}</span></li>`).join('')}
        ${VIDEOS.map((v) => `<li><strong><a href="${v.url}" target="_blank" rel="noopener">${v.title}</a></strong><span>${v.tag}</span></li>`).join('')}
        <li><strong>Gefunden!</strong><span>${T.monitor.found}</span></li>
      </ul>`,
  },
  macbook: {
    ...T.macbook,
    teaser: CV.about,
    html: `
      ${T.macbook.html}
      <h3>${T.macbook.skills}</h3>
      ${SKILLS.map((g) => `<p><strong>${g.label}</strong></p><ul class="tags">${g.items.map((i) => `<li>${i}</li>`).join('')}</ul>`).join('')}
      <h3>${T.macbook.cv}</h3>
      <ul class="cards">
        ${[...CV.education, ...CV.work].map((e) => `<li><strong>${e.what}</strong><span>${[e.where, e.when].filter(Boolean).join(' · ')}</span></li>`).join('')}
      </ul>`,
  },
  phone: {
    ...T.phone,
    html: `
      ${T.phone.html}
      <p><button type="button" class="btn-contact" data-contact>${T.phone.write}</button></p>
      <ul class="links">
        <li><a href="${LINKS.github}" target="_blank" rel="noopener">GitHub</a></li>
        <li><a href="${LINKS.linkedin}" target="_blank" rel="noopener">LinkedIn</a></li>
        <li><a href="${LINKS.instagram}" target="_blank" rel="noopener">Instagram</a></li>
      </ul>`,
  },
  sketchbook: T.sketchbook,
  card: T.card,
  window: { ...T.window, nav: false }, // kein Tour-Punkt; Klick öffnet die Wetter-Karte
  cat: { ...T.cat, name: 'Hope', nav: false, outline: false, title: null }, // Umriss scheint durchs Fell; Hover zeigt nur Name und Zeigehand
  notes: T.notes,
  notewall: { ...T.notewall, nav: false }, // erreichbar über die Wand selbst und nach dem Ankleben
  lamp: { ...T.lamp, title: null }, // kein Panel, nur Licht an/aus
};
