// Bestätigung an die Person, die schreibt: ein Text pro Sprache. Neue Sprache: Datei wie de.js anlegen und hier eintragen.
// Mails an Nils bleiben deutsch (server/mailer.js).
import de from './de.js';
import en from './en.js';

export const MAIL = { de, en };
export const MAIL_LANGS = Object.keys(MAIL);
