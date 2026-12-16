// Inhalte der Bereiche. Platzhalter für M1 – ab M3 kommen Projekte und Galerie aus der API.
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
    stats: [['13', 'Beiträge'], ['365', 'Follower'], ['420', 'Gefolgt']],
    avatar: 'social/ig-avatar.png',
    posts: [1, 2, 3, 4, 5, 6].map((i) => `social/ig-${i}.jpg`),
  },
  linkedin: {
    name: 'Nils Kindliman',
    headline: 'BSc Student Medien Engineering',
    place: 'Wald (Zürich), Zürich, Schweiz',
    contacts: '176 Kontakte',
    school: 'FHGR Fachhochschule Graubünden',
    about: 'Nils bringt Struktur ins Chaos. Mit einem Hintergrund in Medientechnik, Branding und Filmregie sorgt er dafür, dass Projekte nicht nur gut aussehen – sondern auch fertig werden.',
    avatar: 'social/li-avatar.png',
    banner: 'social/li-banner.png',
  },
};

// Video-Projekte für den dritten Monitor-Tab (Streaming-Ansicht). url = wo das Video läuft.
// yt = YouTube-ID: dann spielt das Video direkt auf dem Monitor.
export const VIDEOS = [
  { title: 'Nachts im Medienhaus', tag: 'Kurzfilm · NK Studios', text: 'Ein Short von NK Studios: eine Nacht im Medienhaus.', img: 'videos/yt-0lEJQ6AR5vk.jpg', yt: '0lEJQ6AR5vk', url: 'https://www.youtube.com/watch?v=0lEJQ6AR5vk' },
  { title: 'Fashion Fish', tag: 'Kampagne · Animation', text: '24 individuelle Animationen für den digitalen Adventskalender eines Schweizer Fashion Outlets. Jeden Tag eine neue Welt.', img: 'videos/fashion-fish.webp', url: 'https://www.instagram.com/reel/DSgMiqkjFsq/' },
  { title: 'Amore Magazine', tag: 'Motion Graphics · Opener', text: 'Ein visueller Opener für ein Schweizer Magazin von Kreativen für Kreative – auf Social Media und live am Release-Event.', img: 'videos/amore-magazine.webp', url: 'https://www.instagram.com/reel/DKznbNyC6d5/' },
  { title: '3D Logos', tag: '3D · Eigenprojekt', text: 'Unser eigenes Logo, neu interpretiert in verschiedenen Stilen – inspiriert von den bekanntesten Marken der Welt.', img: 'videos/logo-variations.webp', url: 'https://www.instagram.com/reel/DOTAIAVjKEr/' },
  { title: 'Traumoffice', tag: '3D · Konzeptstudie', text: 'So würde unser Traum-Büro aussehen: eine Mischung aus moderner Architektur und klassischen Details.', img: 'videos/office-space.webp', url: 'https://www.instagram.com/reel/DU8qNDPjDEU/' },
  { title: 'Hermès', tag: 'Brand-Kampagne · Markenstudie', text: 'Ein Promovideo rund um die Birkin-Bag und die ikonischen Seidenscarfs – konzipiert als High-End-Markenstudie.', img: 'videos/hermes.webp', yt: '-LxYmhg8IkY', url: 'https://www.youtube.com/watch?v=-LxYmhg8IkY' },
];

// Skills & Lebenslauf: Quelle für das macOS auf dem MacBook und das Info-Panel.
// Nur belegte Angaben (LinkedIn, Agentur-Seiten). TODO Nils: Jahre und weitere Stationen ergänzen.
export const SKILLS = [
  { group: 'code', label: 'Code', items: ['JavaScript', 'three.js', 'Node.js', 'PostgreSQL'] },
  { group: 'motion', label: '3D & Motion', items: ['Blender', 'Motion Design', 'Animation'] },
  { group: 'design', label: 'Design', items: ['UX/UI', 'Branding'] },
  { group: 'film', label: 'Film', items: ['Regie', 'Kurzfilm'] },
];

export const CV = {
  name: 'Nils Kindlimann',
  role: 'Media Engineer',
  place: 'Wald (ZH), Schweiz',
  about: 'Nils bringt Struktur ins Chaos. Mit einem Hintergrund in Medientechnik, Branding und Filmregie sorgt er dafür, dass Projekte nicht nur gut aussehen – sondern auch fertig werden.',
  education: [
    { when: 'seit 2024', what: 'BSc Multimedia Production (Media Engineering)', where: 'FHGR Fachhochschule Graubünden, Chur' },
  ],
  work: [
    { when: '', what: 'Motion Design & 3D', where: 'ANK Studios, Zürich', url: 'https://ankstudios.ch' },
    { when: '', what: 'Motion Design & Video', where: 'Add Motion, Wald ZH', url: 'https://motion.add-use.ch' },
    { when: '', what: 'Eigene Video-Projekte: Kurzfilm, Kampagnen, 3D', where: 'NK Studios', url: 'https://nkstudios.ch' },
  ],
};

// Browser-Tabs auf dem Monitor: meine zwei Agenturen (img = Screenshot in public/) und die Video-Ansicht.
export const SITES = [
  { title: 'ANK Studios', sub: 'Motion Design & 3D · Zürich', host: 'ankstudios.ch', url: 'https://ankstudios.ch', img: 'sites/ankstudios.jpg', dot: '#f4f4f4' },
  { title: 'Add Motion', sub: 'Motion Design & Video · Wald ZH', host: 'motion.add-use.ch', url: 'https://motion.add-use.ch', img: 'sites/addmotion.jpg', dot: '#a855f7' },
  { title: 'NK Studios · Watch', sub: 'Meine Video-Projekte', host: 'nkstudios.ch', kind: 'watch', dot: '#ff5a3c' },
];

// Skizzenbücher: eingescannte Seiten (aus sketch-scans/ zugeschnitten nach public/sketches/, Skript scripts/sketch-export.py).
// Jedes Buch zeigt immer die ganze Doppelseite. Eine Doppelseite ist eins von:
//  { right }          – nur am Anfang: Seite 1 rechts, links die Innenseite des Deckels
//  { left, right }    – zwei Seiten; fehlt eine, bleibt sie leer
//  { wide }           – eine Skizze gross über beide Seiten (quer gezeichnet oder einzeln gescannt)
// Ein Buch ohne spreads bleibt geschlossen im Stapel, bis seine Scans da sind (Dateien sb2-…, sb3-…).
const sb = (n) => `sketches/sb-${n}.jpg`;
const SKETCH_SPREADS = [
  { right: sb('p01') }, // Titel «Sketchbook 2026»
  { left: sb('p02'), right: sb('p03') }, // Bleistift: Pferd / Figur
  { left: sb('p04'), right: sb('p05') }, // Kleiderstudien / Roboter
  { left: sb('p06'), right: sb('p07') }, // Katze mit Fisch / Frosch-Krieger
  { wide: sb('p08') }, // Figur am Tisch (quer)
  { wide: sb('p09') }, // Strohhut-Gruppe (quer)
  { left: sb('p10'), right: sb('p11') }, // Katzen + Katzenbus
  { left: sb('p12'), right: sb('p13') }, // Porträts
  { right: sb('p15') }, // Porträt mit Zigarettenspitze
  { wide: sb('p17') }, // Figuren mit Federmantel (quer)
  { right: sb('p19') }, // Figur auf der Bank
  { wide: sb('p20') }, // Platz mit Laterne (einzeln gescannt)
  { wide: sb('p21') }, // Altstadt (einzeln gescannt)
  { wide: sb('p22') }, // violette Skizze (quer)
  { wide: sb('p23') }, // «Catch Use» (quer)
  { wide: sb('p24') }, // Raum (einzeln gescannt)
];
// Reihenfolge = Stapel von oben nach unten. color = Einband, cover = Scans von Titel und Innenseite (sonst Titel als Schrift).
export const SKETCH_BOOKS = [
  { title: 'Sketchbook 2026', color: '#b8441f', cover: { front: sb('cover'), inside: sb('inside') }, spreads: SKETCH_SPREADS },
  { title: 'Sketchbook II', color: '#a23b2a', spreads: [] },
  { title: 'Sketchbook III', color: '#2f4858', spreads: [] },
];

export const SECTIONS = {
  monitor: {
    label: 'Arbeiten',
    title: 'Portfolio-Arbeiten & Websites',
    teaser: 'Meine zwei Agenturen: ANK Studios und Add Motion.',
    html: `
      <p>Die zwei Agenturen, bei denen ich mitarbeite. Die Tabs auf dem Monitor lassen sich anklicken.</p>
      <ul class="cards">
        ${SITES.filter((w) => w.url).map((w) => `<li><strong><a href="${w.url}" target="_blank" rel="noopener">${w.title}</a></strong><span>${w.sub} · ${w.host}</span></li>`).join('')}
        ${VIDEOS.map((v) => `<li><strong><a href="${v.url}" target="_blank" rel="noopener">${v.title}</a></strong><span>${v.tag}</span></li>`).join('')}
        <li><strong>Gefunden!</strong><span>3D-Browsergame, three.js · 2026</span></li>
      </ul>`,
  },
  macbook: {
    label: 'Skills & CV',
    title: 'Skillset & Lebenslauf',
    teaser: CV.about,
    html: `
      <p>Auf dem MacBook läuft ein kleines macOS: Lebenslauf, skills.js und Terminal lassen sich öffnen.</p>
      <h3>Skills</h3>
      ${SKILLS.map((g) => `<p><strong>${g.label}</strong></p><ul class="tags">${g.items.map((i) => `<li>${i}</li>`).join('')}</ul>`).join('')}
      <h3>Lebenslauf</h3>
      <ul class="cards">
        ${[...CV.education, ...CV.work].map((e) => `<li><strong>${e.what}</strong><span>${[e.where, e.when].filter(Boolean).join(' · ')}</span></li>`).join('')}
      </ul>`,
  },
  phone: {
    label: 'Kontakt',
    title: 'Kontakt & Socials',
    teaser: 'Schreib mir – oder finde mich auf Social Media.',
    html: `
      <p>Schreib mir direkt hier – die Nachricht landet bei mir.</p>
      <p><button type="button" class="btn-contact" data-contact>Nachricht schreiben</button></p>
      <ul class="links">
        <li><a href="${LINKS.github}" target="_blank" rel="noopener">GitHub</a></li>
        <li><a href="${LINKS.linkedin}" target="_blank" rel="noopener">LinkedIn</a></li>
        <li><a href="${LINKS.instagram}" target="_blank" rel="noopener">Instagram</a></li>
      </ul>`,
  },
  sketchbook: {
    label: 'Galerie',
    title: 'Skizzen & Fotos',
    teaser: 'Skizzen und Fotos aus meinen Notizbüchern.',
    html: `<p>Klick auf die rechte Seite blättert weiter, links zurück. Oder wischen.</p>`,
  },
  card: {
    label: 'Über mich',
    title: 'Hallo, ich bin Nils',
    teaser: 'Wer hinter diesem Schreibtisch sitzt.',
    html: `<p>Media Engineer aus der Schweiz. Ich baue interaktive Websites und 3D-Erlebnisse im Browser.</p>`,
  },
  window: {
    label: 'Wetter Zürich – Vorhang ziehen',
    nav: false, // kein Tour-Punkt; Klick öffnet die Wetter-Karte
    title: 'Blick nach Zürich',
    teaser: 'Das Wetter draussen ist echt – live aus Zürich.',
    html: '<p>Das Fenster zeigt das aktuelle Wetter und die Tageszeit in Zürich (Open-Meteo API).</p>',
  },
  cat: {
    label: 'Schläft … streicheln?',
    nav: false,
    title: null,
  },
  lamp: {
    label: 'Licht',
    title: null, // kein Panel, nur Licht an/aus
  },
};
