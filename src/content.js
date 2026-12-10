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

// Browser-Tabs auf dem Monitor: meine zwei Agenturen. img = Screenshot in public/.
export const SITES = [
  { title: 'ANK Studios', sub: 'Motion Design & 3D · Zürich', host: 'ankstudios.ch', url: 'https://ankstudios.ch', img: 'sites/ankstudios.jpg', dot: '#f4f4f4' },
  { title: 'Add Motion', sub: 'Motion Design & Video · Wald ZH', host: 'motion.add-use.ch', url: 'https://motion.add-use.ch', img: 'sites/addmotion.jpg', dot: '#a855f7' },
];

// Seiten im Skizzenbuch. src = Datei in public/, doodle = gezeichneter Platzhalter.
export const SKETCHES = [
  { src: 'sketches/skizze-desk.jpg', caption: 'Erste Skizze: der Schreibtisch' },
  { doodle: 'cube', caption: 'Greybox: erst Klötze, dann Modelle' },
  { doodle: 'phone', caption: 'Handy mit App-Screen' },
  { doodle: 'lamp', caption: 'Pilzlampe' },
  { doodle: 'cat', caption: 'Katze. Muss sein.' },
];

export const SECTIONS = {
  monitor: {
    label: 'Arbeiten',
    title: 'Portfolio-Arbeiten & Websites',
    teaser: 'Meine zwei Agenturen: ANK Studios und Add Motion.',
    html: `
      <p>Die zwei Agenturen, bei denen ich mitarbeite. Die Tabs auf dem Monitor lassen sich anklicken.</p>
      <ul class="cards">
        ${SITES.map((w) => `<li><strong><a href="${w.url}" target="_blank" rel="noopener">${w.title}</a></strong><span>${w.sub} · ${w.host}</span></li>`).join('')}
        <li><strong>Gefunden!</strong><span>3D-Browsergame, three.js · 2026</span></li>
      </ul>`,
  },
  macbook: {
    label: 'Skills & CV',
    title: 'Skillset & Lebenslauf',
    teaser: 'Womit ich arbeite und wo ich herkomme.',
    html: `
      <h3>Skills</h3>
      <ul class="tags"><li>JavaScript</li><li>three.js</li><li>Node.js</li><li>PostgreSQL</li><li>Blender</li><li>UX/UI</li></ul>
      <h3>Lebenslauf</h3>
      <p>Bachelor Multimedia Production (Media Engineering), FHGR – Platzhalter.</p>`,
  },
  phone: {
    label: 'Kontakt',
    title: 'Kontakt & Socials',
    teaser: 'Schreib mir – oder finde mich auf Social Media.',
    html: `
      <p>Kontaktformular folgt in M3 (Node.js + PostgreSQL).</p>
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
