// Prüft die Eingaben des Kontaktformulars. Gibt { ok, value } oder { ok: false, errors } zurück.
import { MAIL_LANGS } from './lang/index.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const TOPICS = ['project', 'job', 'collab', 'feedback', 'hello']; // Thema aus dem Chat, nur für Betreff und Bestätigung

// lang: Sprache der Seite, für die Bestätigung an die Person. Unbekanntes fällt weg, dann gilt Deutsch.
export function validateContact(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const value = { name: str(b.name), email: str(b.email).toLowerCase(), message: str(b.message), ...(TOPICS.includes(b.topic) && { topic: b.topic }), ...(MAIL_LANGS.includes(b.lang) && { lang: b.lang }) };
  const errors = {};
  if (value.name.length < 2 || value.name.length > 80) errors.name = 'Bitte deinen Namen angeben (2–80 Zeichen).';
  if (!EMAIL.test(value.email) || value.email.length > 160) errors.email = 'Bitte eine gültige E-Mail-Adresse angeben.';
  if (value.message.length < 10 || value.message.length > 4000) errors.message = 'Die Nachricht braucht 10 bis 4000 Zeichen.';
  // Honigtopf: ein unsichtbares Feld, das nur Bots ausfüllen
  const bot = str(b.website).length > 0;
  return Object.keys(errors).length ? { ok: false, errors, bot } : { ok: true, value, bot };
}

// Einfache Begrenzung pro IP im Speicher: höchstens `max` Anfragen pro `windowMs`
export function rateLimiter({ max, windowMs, now = () => Date.now() }) {
  const hits = new Map();
  return (key) => {
    const t = now();
    const list = (hits.get(key) ?? []).filter((x) => t - x < windowMs);
    if (list.length >= max) {
      hits.set(key, list);
      return false;
    }
    list.push(t);
    hits.set(key, list);
    if (hits.size > 5000) hits.clear(); // Speicher begrenzen
    return true;
  };
}

// Prüft eine gezeichnete Notiz fürs Gästebuch: { bg: 0–2, strokes: [{ c: 0–3, w: 0–2, p: [x0, y0, x1, y1, …] }] }
// Koordinaten sind ganze Zahlen 0–255. Gibt { ok, value } (nur bekannte Felder) oder { ok: false, error } zurück.
export const NOTE_LIMITS = { bg: 3, c: 4, w: 3, maxStrokes: 80, maxPoints: 4000, minPoints: 3 };

export function validateNote(body) {
  const L = NOTE_LIMITS;
  const int = (v, max) => Number.isInteger(v) && v >= 0 && v < max;
  const bad = (error) => ({ ok: false, error });
  if (!body || typeof body !== 'object' || Array.isArray(body)) return bad('Ungültige Notiz.');
  if (!int(body.bg, L.bg)) return bad('Unbekannte Papierfarbe.');
  const { strokes } = body;
  if (!Array.isArray(strokes) || strokes.length < 1) return bad('Die Notiz ist leer.');
  if (strokes.length > L.maxStrokes) return bad(`Höchstens ${L.maxStrokes} Striche pro Notiz.`);
  let points = 0;
  const clean = [];
  for (const s of strokes) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return bad('Ungültiger Strich.');
    if (!int(s.c, L.c)) return bad('Unbekannte Stiftfarbe.');
    if (!int(s.w, L.w)) return bad('Unbekannte Strichstärke.');
    const { p } = s;
    if (!Array.isArray(p) || p.length < 2 || p.length % 2 !== 0) return bad('Ungültige Punkte in einem Strich.');
    points += p.length / 2;
    if (points > L.maxPoints) return bad('Die Notiz hat zu viele Punkte.');
    if (!p.every((v) => int(v, 256))) return bad('Punkte müssen ganze Zahlen von 0 bis 255 sein.');
    clean.push({ c: s.c, w: s.w, p: [...p] });
  }
  if (points < L.minPoints) return bad('Die Notiz ist leer.');
  return { ok: true, value: { bg: body.bg, strokes: clean } };
}
