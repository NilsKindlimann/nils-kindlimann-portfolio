// Übersetzungen: tr('bereich.schluessel', { n: 3 }) sucht den Text in src/lang/<code>/<bereich>.js.
// Geladen wird nur die gewählte Sprache. Fehlt ein Text, springt Deutsch ein (mit Warnung in der Entwicklung);
// Deutsch kommt dafür nur in der Entwicklung mit und bei Sprachen, die noch nicht fertig sind.
//
// Viele Module bauen ihre Texte schon beim Laden (content.js, fake-os.js …). Darum muss die Sprache feststehen,
// bevor sie laufen: src/boot.js ruft useLang() und lädt erst danach main.js. In Node (Tests, Server) gilt Deutsch.
export const LANGS = ['de', 'en', 'fr', 'it'];
// Diese Sprachen stehen zur Wahl. fr und it kommen dazu, sobald ihre Dateien vollständig sind (test/i18n.test.js prüft das).
export const LIVE = ['de', 'en'];

const LOCALE = { de: 'de-CH', en: 'en-GB', fr: 'fr-CH', it: 'it-CH' };
// ausgeschrieben, damit Vite pro Sprache eine eigene Datei baut
const LOAD = {
  de: () => import('./lang/de/index.js'),
  en: () => import('./lang/en/index.js'),
  fr: () => import('./lang/fr/index.js'),
  it: () => import('./lang/it/index.js'),
};
const DEV = !!import.meta.env?.DEV;
const inNode = typeof document === 'undefined';

export let lang = 'de';
export let locale = LOCALE.de;
let pack = {};
let base = null; // Deutsch, als Ersatz
let plural = new Intl.PluralRules(locale);
const warned = new Set();

/** Sprache laden und einstellen. Lässt sie sich nicht laden, gilt Deutsch. Gibt die Sprache zurück, die jetzt gilt. */
export async function useLang(code) {
  let next = LOAD[code] ? code : 'de';
  let mod;
  try {
    mod = await LOAD[next]();
  } catch (err) {
    if (next === 'de') throw err;
    console.warn('[i18n]', next, 'lässt sich nicht laden, weiter auf Deutsch', err);
    next = 'de';
    mod = await LOAD.de();
  }
  base = next === 'de' ? mod.default : DEV || inNode || !LIVE.includes(next) ? (await LOAD.de()).default : null;
  pack = mod.default;
  lang = next;
  locale = LOCALE[next];
  plural = new Intl.PluralRules(locale);
  return lang;
}

function find(from, key) {
  const i = key.indexOf('.');
  const area = from?.[key.slice(0, i)];
  const k = key.slice(i + 1);
  return area && Object.hasOwn(area, k) ? area[k] : undefined;
}

/**
 * Text zum Schlüssel. {name} wird aus params ersetzt; { one, other } wählt nach params.n die Einzahl oder Mehrzahl.
 * Listen und andere Werte kommen unverändert zurück.
 */
export function tr(key, params) {
  let v = find(pack, key);
  if (v === undefined) {
    v = find(base, key);
    if ((DEV || inNode) && !warned.has(key)) { warned.add(key); console.warn(`[i18n] ${lang}: «${key}» fehlt`); }
    if (v === undefined) return key;
  }
  if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.other === 'string') v = v[plural.select(params?.n ?? 0)] ?? v.other;
  return params && typeof v === 'string' ? v.replace(/\{(\w+)\}/g, (all, k) => (k in params ? params[k] : all)) : v;
}

/** Ganzer Bereich, z. B. die Regeln des Assistenten */
export const area = (name) => ({ ...base?.[name], ...pack[name] });

/** Zahl in der Schreibweise der Sprache */
export const num = (n, opts) => n.toLocaleString(locale, opts);

if (inNode) await useLang('de');
