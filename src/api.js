// Verbindung zum eigenen Node.js-Server (/api). Ist der Server nicht erreichbar,
// läuft das Portfolio mit den Daten aus content.js weiter.
import { tr, lang, area } from './i18n.js';

async function request(path, { method = 'GET', body, timeout = 6000 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { code: 'offline' } };
  } finally {
    clearTimeout(timer);
  }
}

// Warum es nicht klappte, in der Sprache der Seite. Der Server schickt dafür einen Code mit; sein deutscher Text
// («error», «fields») gilt nur noch, wenn der Code unbekannt ist. field = Feld des Formulars
export function reason(r, field) {
  const code = field && field !== 'captcha' ? field : r.data.code;
  if (code && Object.hasOwn(area('errors'), code)) return tr(`errors.${code}`);
  return (lang === 'de' && (r.data.fields?.[field] ?? r.data.error)) || tr('errors.failed');
}

// Video-Projekte aus der Datenbank (null = Server nicht erreichbar)
export async function loadVideos() {
  const r = await request('/videos');
  return r.ok && Array.isArray(r.data) && r.data.length ? r.data : null;
}

export const sendContact = (form) => request('/contact', { method: 'POST', body: form, timeout: 20000 });

// Prüfung gegen Spam: Add Captcha { type: 'cap', endpoint } oder Rechenaufgabe { type: 'math', token, prompt }; null = Server nicht erreichbar
export async function getCaptcha() {
  const r = await request('/captcha');
  return r.ok && (r.data.token || r.data.type === 'cap') ? r.data : null;
}

// Wie oft die Katze schon gestreichelt wurde (oder null)
export async function getCatCount() {
  const r = await request('/cat', { timeout: 4000 });
  return r.ok ? r.data.pets : null;
}

// Katze streicheln: gibt die neue Gesamtzahl zurück (oder null)
export async function petCat() {
  const r = await request('/cat/pet', { method: 'POST', timeout: 4000 });
  return r.ok ? r.data.pets : null;
}

// Quest: Hope gefunden, gibt zurück, die wievielte Person (oder null)
export async function hopeFound() {
  const r = await request('/hope/found', { method: 'POST', timeout: 4000 });
  return r.ok ? r.data.found : null;
}

// NK Reels: Likes aller Reels { id: Anzahl } (oder null)
export async function getReelLikes() {
  const r = await request('/reels/likes', { timeout: 4000 });
  return r.ok ? r.data : null;
}

// Like setzen oder zurücknehmen, gibt die neue Anzahl zurück (oder null)
export async function likeReel(id, on) {
  const r = await request(`/reels/${id}/like`, { method: on ? 'POST' : 'DELETE', timeout: 4000 });
  return r.ok ? r.data.likes : null;
}

// Gästebuch: freigegebene Notizen für die Notizwand (oder null)
export async function loadNotes() {
  const r = await request('/notes', { timeout: 5000 });
  return r.ok && Array.isArray(r.data) ? r.data : null;
}

// Notiz einreichen: 201 { id, status: 'pending' }; 429 = zu viele, 503 = Gästebuch voll, 0 = Server nicht erreichbar
export const sendNote = (note) => request('/notes', { method: 'POST', body: note, timeout: 8000 });
