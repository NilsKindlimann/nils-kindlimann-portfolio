// Prüft die Eingaben des Kontaktformulars. Gibt { ok, value } oder { ok: false, errors } zurück.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateContact(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const value = { name: str(b.name), email: str(b.email).toLowerCase(), message: str(b.message) };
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
