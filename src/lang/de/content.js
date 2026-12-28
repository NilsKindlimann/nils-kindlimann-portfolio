// Inhalte (src/content.js): Profil, Projekte, Reels, Lebenslauf, Texte zu den Gegenständen.
// Titel von Arbeiten, Namen und Links stehen in content.js und bleiben in jeder Sprache gleich.
export default {
  // Instagram und LinkedIn am iPhone
  igStats: ['Beiträge', 'Follower', 'Gefolgt'],
  liHeadline: 'BSc Student Medien Engineering',
  liPlace: 'Wald (Zürich), Zürich, Schweiz',
  liContacts: '176 Kontakte',
  school: 'FHGR Fachhochschule Graubünden',
  about: 'Nils bringt Struktur ins Chaos. Mit einem Hintergrund in Medientechnik, Branding und Filmregie sorgt er dafür, dass Projekte nicht nur gut aussehen – sondern auch fertig werden.',

  // Videos auf dem Monitor: Titel (nicht übersetzen) → [Art, Beschreibung]
  videos: {
    'Nachts im Medienhaus': ['Kurzfilm · NK Studios', 'Ein Short von NK Studios: eine Nacht im Medienhaus.'],
    'Fashion Fish': ['Kampagne · Animation', '24 individuelle Animationen für den digitalen Adventskalender eines Schweizer Fashion Outlets. Jeden Tag eine neue Welt.'],
    'Amore Magazine': ['Motion Graphics · Opener', 'Ein visueller Opener für ein Schweizer Magazin von Kreativen für Kreative – auf Social Media und live am Release-Event.'],
    '3D Logos': ['3D · Eigenprojekt', 'Unser eigenes Logo, neu interpretiert in verschiedenen Stilen – inspiriert von den bekanntesten Marken der Welt.'],
    Traumoffice: ['3D · Konzeptstudie', 'So würde unser Traum-Büro aussehen: eine Mischung aus moderner Architektur und klassischen Details.'],
    'Hermès': ['Brand-Kampagne · Markenstudie', 'Ein Promovideo rund um die Birkin-Bag und die ikonischen Seidenscarfs – konzipiert als High-End-Markenstudie.'],
  },

  // NK Reels: id (nicht übersetzen) → Text, Art, Kommentare [wer, was]. Es kommentieren nur Dinge vom Schreibtisch.
  reels: {
    'nachts-im-medienhaus': { text: 'Eine Nacht. Ein Laptop. Und das Gefühl, nicht allein zu sein. 🌙', tag: 'Kurzfilm · Best of',
      comments: [['lampe', 'Ich hätte einfach das Licht angemacht'], ['hope', 'Nachts wach sein ist mein Spezialgebiet'], ['kaffee', 'Um diese Zeit braucht es mich doppelt ☕']] },
    'saint-michel': { text: 'Einmal durch die Halle, raus in die Wolken. ☁️', tag: '3D-Animation',
      comments: [['hope', 'Auf dieser Wolke würde ich schlafen'], ['pflanze', 'Die Bäume sind auch sehr gut'], ['monitor', 'So viel Weiss, ich blende mich selbst']] },
    'bts-clay': { text: 'Erst grau, dann Laser: vom Clay-Modell zum fertigen Bild. 🔴', tag: '3D · Making-of',
      comments: [['macbook', 'Mein Lüfter erinnert sich 🥵'], ['lampe', 'Laser. Warum habe ich keine Laser?'], ['hope', 'ROTER PUNKT. WO.']] },
    ottolinger: { text: 'Basel Social Club, einmal quer durch die Nacht. 🔊', tag: 'Aftermovie',
      comments: [['kaffee', 'Wir sehen uns am Morgen danach'], ['hope', 'Zu laut. Trotzdem geschaut.'], ['stift', 'Mein Kopf nickt mit']] },
    usm: { text: 'Ein Möbel nimmt sich auseinander und setzt sich neu zusammen. 🟥🟩⬜', tag: '3D-Animation',
      comments: [['skizzenbuch', 'So ordentlich war es hier noch nie'], ['hope', 'Passt da eine Katze rein? Frage für mich'], ['pflanze', 'Endlich Kolleginnen im Bild 🌿']] },
    'motion-graphic-ui': { text: 'Ein Logo rein, viele Stile raus. ✨', tag: 'Motion Graphics · ANK Studios',
      comments: [['visitenkarte', 'Ich nehme das in Chrom, bitte'], ['monitor', 'Dieser Zeiger ist grösser als meiner'], ['hope', 'Der Zeiger bewegt sich. Ich beobachte ihn.']] },
  },

  // Lebenslauf und Software
  skillFilm: ['Regie', 'Kurzfilm'],
  tools: {
    ps: 'Bildbearbeitung', ai: 'Vektoren, Logos', id: 'Layout, Print', pr: 'Videoschnitt', ae: 'Motion Design', lr: 'Fotografie', me: 'Export',
    blender: '3D, Szene dieses Portfolios', c4d: '3D, Animation', figma: 'UX/UI', cursor: 'Code-Editor mit KI', claude: 'KI, Code dieses Portfolios',
  },
  role: 'Media Engineer',
  place: 'Wald (ZH), Schweiz',
  studyWhen: 'seit 2024',
  studyWhat: 'BSc Multimedia Production (Media Engineering)',
  studyWhere: 'FHGR Fachhochschule Graubünden, Chur',
  workAnk: ['Motion Design & 3D', 'ANK Studios, Zürich'],
  workAdd: ['Motion Design & Video', 'Add Motion, Wald ZH'],
  workNk: ['Eigene Video-Projekte: Kurzfilm, Kampagnen, 3D', 'NK Studios'],

  // Tabs auf dem Monitor
  siteWatch: 'Meine Video-Projekte',
  siteAnk: 'Motion Design & 3D · Zürich',
  siteAdd: 'Motion Design & Video · Wald ZH',
  siteArcade: 'Snake und Easy Ease',

  // Schrift auf den Deckeln
  bookSketches: 'Skizzenbuch',
  bookNotes: 'Notizen & Skizzen',

  // Gegenstände: label = Schild beim Zeigen, title/teaser = Karte daneben, Rest = Text im Panel (HTML erlaubt)
  monitor: { label: 'Arbeiten', title: 'Portfolio-Arbeiten & Websites', teaser: 'Meine zwei Agenturen: ANK Studios und Add Motion.', html: '<p>Die zwei Agenturen, bei denen ich mitarbeite. Die Tabs auf dem Monitor lassen sich anklicken, im letzten warten zwei kleine Spiele.</p>', found: '3D-Browsergame, three.js · 2026' },
  macbook: { label: 'Skills & CV', title: 'Skillset & Lebenslauf', html: '<p>Auf dem MacBook läuft ein kleines macOS: Lebenslauf, skills.js und Terminal lassen sich öffnen.</p>', skills: 'Skills', cv: 'Lebenslauf' },
  phone: { label: 'Kontakt', title: 'Kontakt & Socials', teaser: 'Schreib mir – oder finde mich auf Social Media.', html: '<p>Plaudere mit meinem Assistenten (ein Chatbot) – er leitet deine Nachricht an mich weiter.</p>', write: 'Nachricht schreiben' },
  sketchbook: { label: 'Galerie', title: 'Skizzen & Fotos', teaser: 'Skizzen und Fotos aus meinen Notizbüchern.', html: '<p>Klick auf die rechte Seite blättert weiter, links zurück. Oder wischen.</p>' },
  card: { label: 'Über mich', title: 'Hallo, ich bin Nils', teaser: 'Wer hinter diesem Schreibtisch sitzt.', html: '<p>Media Engineer aus der Schweiz. Ich baue interaktive Websites und 3D-Erlebnisse im Browser.</p>' },
  window: { label: 'Wetter Zürich – Vorhang ziehen', title: 'Blick nach Zürich', teaser: 'Das Wetter draussen ist echt – live aus Zürich.', html: '<p>Das Fenster zeigt das aktuelle Wetter und die Tageszeit in Zürich (Open-Meteo API).</p>' },
  cat: { label: 'Hope · Sibirische Waldkatze – streicheln?', breed: 'Sibirische Waldkatze' },
  notes: { label: 'Gästebuch', title: 'Hinterlass eine Notiz', teaser: 'Nimm einen Stift und zeichne mir einen Gruss auf den Zettel.', html: '<p>Zeichne mit Maus oder Finger auf den obersten Zettel. «Ankleben» schickt ihn mir; nach meiner Freigabe hängt er für alle an der Notizwand. Auf deinem Gerät klebt er sofort.</p>' },
  notewall: { label: 'Notizwand', title: 'Notizwand', teaser: 'Grüsse von Besucherinnen und Besuchern.', html: '<p>Hier hängen freigegebene Notizen aus dem Gästebuch. Deine eigenen siehst du sofort – bis zur Freigabe nur auf deinem Gerät.</p><p>Zieh die Zettel, wohin du magst, oder tippe einen an, um ihn gross zu lesen. Deine Ordnung bleibt auf deinem Gerät.</p>' },
  lamp: { label: 'Licht' },
};
