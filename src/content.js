// Inhalte der Bereiche. Platzhalter für M1 – ab M3 kommen Projekte und Galerie aus der API.
// Links fürs Handy. Leere Einträge zeigen im Handy «folgt» statt eines Buttons.
export const LINKS = {
  github: 'https://github.com/NilsKindlimann',
  website: 'https://nkstudios.ch',
  instagram: '', // z. B. https://instagram.com/…
  instagramHandle: '',
  linkedin: '',
  mail: '',
};

// Projekte auf dem Monitor (Platzhalter bis M3)
export const WORKS = [
  { title: 'Gefunden!', sub: '3D-Browsergame · three.js', color: '#e05a47' },
  { title: 'Projekt 2', sub: 'Platzhalter', color: '#3d7bd9' },
  { title: 'Projekt 3', sub: 'Platzhalter', color: '#e0a23e' },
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
    teaser: 'Websites, Games und 3D-Projekte, an denen ich gearbeitet habe.',
    html: `
      <p>Ausgewählte Projekte aus Web, 3D und Game.</p>
      <ul class="cards">
        <li><strong>Gefunden!</strong><span>3D-Browsergame, three.js · 2026</span></li>
        <li><strong>Projekt 2</strong><span>Platzhalter</span></li>
        <li><strong>Projekt 3</strong><span>Platzhalter</span></li>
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
      <ul class="links"><li>GitHub</li><li>LinkedIn</li><li>Instagram</li></ul>`,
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
