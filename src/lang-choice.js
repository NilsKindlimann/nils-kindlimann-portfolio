// Welche Sprache gilt? ?lang=xx vor der gemerkten Wahl (localStorage) vor der Sprache des Browsers.
// Wechseln lädt die Seite neu: Fortschritt, Notizen und Einstellungen liegen im localStorage und bleiben dabei unberührt.
import { LANGS, LIVE } from './i18n.js';
import FIRST from './lang/first.js';

const KEY = 'nk-lang';
/** localStorage oder null: schon der Zugriff wirft, wenn der Browser den Speicher sperrt */
export const store = (() => { try { return localStorage; } catch { return null; } })();
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }; // gesperrter Speicher
const write = (k, v) => { try { localStorage.setItem(k, v); return localStorage.getItem(k) === v; } catch { return false; } };

const url = new URLSearchParams(location.search).get('lang')?.toLowerCase();
const saved = read(KEY);
const browser = (navigator.languages ?? [navigator.language ?? '']).map((l) => l.slice(0, 2).toLowerCase()).find((l) => LIVE.includes(l));

/** Schon entschieden: über die Adresse (auch unfertige Sprachen, zum Prüfen) oder bei einem früheren Besuch */
export const known = LANGS.includes(url) ? url : LIVE.includes(saved) ? saved : null;
/** Vorschlag für die Karte. Spricht der Browser keine unserer Sprachen, ist Englisch die bessere Wahl. */
export const guess = known ?? browser ?? 'en';

let now = guess;
/** Texte vor der Sprachwahl (Karte, Ladebild) */
export const first = (k) => (FIRST[now] ?? FIRST.de)[k];
export const nameOf = (code) => FIRST[code].name;
export function setFirst(code) { now = code; document.documentElement.lang = code; }

export const rememberLang = (code) => write(KEY, code);

/** Sprache wechseln (Mac-Menü, iPhone-Einstellungen, Ansicht ohne 3D) */
export function switchLang(code) {
  const to = new URL(location.href);
  // ohne Speicher (privater Modus) trägt die Adresse die Wahl
  if (rememberLang(code)) to.searchParams.delete('lang'); else to.searchParams.set('lang', code);
  if (to.href === location.href) location.reload(); else location.replace(to);
}

// Handy-Blick (nur iOS fragt): 'gyro' oder 'drag'
const LOOK = 'nk-look';
export const savedLook = () => read(LOOK);
export const rememberLook = (mode) => write(LOOK, mode);
