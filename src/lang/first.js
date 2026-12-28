// Texte, die schon vor der Sprachwahl nötig sind (Karte am Anfang, Meldungen des Ladebilds): alle Sprachen in einer
// kleinen Datei. Alles andere liegt in src/lang/<code>/.
export default {
  de: {
    name: 'Deutsch', title: 'Willkommen', pick: 'Sprache', enter: 'Eintreten',
    look: 'Wie möchtest du dich umschauen? Fürs Bewegen braucht es den Bewegungssensor deines Handys.',
    gyro: 'Handy bewegen', drag: 'Lieber wischen',
    storage: 'Diese Seite setzt selbst keine Cookies. Sprache und Fortschritt merkt sich nur dein Browser.',
    loading: 'Szene lädt', slow: 'Das Laden dauert länger als üblich.', broken: 'Die 3D-Szene konnte nicht geladen werden.',
    reload: 'Neu laden', list: 'Inhalte ohne 3D',
  },
  en: {
    name: 'English', title: 'Welcome', pick: 'Language', enter: 'Enter',
    look: 'How would you like to look around? Moving the phone needs access to its motion sensor.',
    gyro: 'Move the phone', drag: 'Swipe instead',
    storage: 'This site sets no cookies of its own. Only your browser remembers your language and progress.',
    loading: 'Loading the scene', slow: 'Loading is taking longer than usual.', broken: 'The 3D scene could not be loaded.',
    reload: 'Reload', list: 'View without 3D',
  },
  fr: {
    name: 'Français', title: 'Bienvenue', pick: 'Langue', enter: 'Entrer',
    look: 'Comment veux-tu regarder autour de toi ? Pour bouger le téléphone, il faut l’accès à son capteur de mouvement.',
    gyro: 'Bouger le téléphone', drag: 'Plutôt balayer',
    storage: 'Ce site ne dépose lui-même aucun cookie. Seul ton navigateur retient la langue et ta progression.',
    loading: 'Chargement de la scène', slow: 'Le chargement prend plus de temps que d’habitude.', broken: 'La scène 3D n’a pas pu être chargée.',
    reload: 'Recharger', list: 'Contenu sans 3D',
  },
  it: {
    name: 'Italiano', title: 'Benvenuti', pick: 'Lingua', enter: 'Entra',
    look: 'Come vuoi guardarti intorno? Per muovere il telefono serve l’accesso al suo sensore di movimento.',
    gyro: 'Muovere il telefono', drag: 'Meglio scorrere',
    storage: 'Questo sito non imposta cookie propri. Solo il tuo browser ricorda la lingua e i progressi.',
    loading: 'Caricamento della scena', slow: 'Il caricamento dura più del solito.', broken: 'Non è stato possibile caricare la scena 3D.',
    reload: 'Ricarica', list: 'Contenuti senza 3D',
  },
};
