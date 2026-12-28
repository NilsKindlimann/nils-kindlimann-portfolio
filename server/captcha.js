// Rechen-Captcha wie bei Add Motion: der Server signiert die Aufgabe (HMAC), speichert nichts
// ausser bereits benutzten Antworten (gegen Wiederverwendung). Gültig 10 Minuten.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const TTL = 10 * 60_000;

export function createCaptcha({ secret = process.env.CAPTCHA_SECRET || randomBytes(32).toString('hex'), now = () => Date.now() } = {}) {
  const used = new Map(); // token → Ablaufzeit
  const sign = (p) => createHmac('sha256', secret).update(p).digest('base64url');
  const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

  function issue() {
    const a = 2 + Math.floor(Math.random() * 12);
    const b = 2 + Math.floor(Math.random() * 12);
    const p = Buffer.from(JSON.stringify({ a, b, exp: now() + TTL, n: randomBytes(6).toString('hex') })).toString('base64url');
    return { token: `${p}.${sign(p)}`, prompt: `${a} + ${b}` };
  }

  function verify(token, answer) {
    if (typeof token !== 'string' || !token.includes('.')) return { ok: false, code: 'sumMissing', error: 'Bitte die Rechenaufgabe lösen.' };
    const n = typeof answer === 'number' ? answer : Number(String(answer ?? '').trim());
    if (!Number.isInteger(n)) return { ok: false, code: 'sumNumber', error: 'Bitte eine Zahl eingeben.' };
    const [p, s] = token.split('.');
    if (!p || !s || !same(sign(p), s)) return { ok: false, code: 'sumInvalid', error: 'Die Aufgabe ist ungültig. Bitte eine neue lösen.' };
    let d;
    try { d = JSON.parse(Buffer.from(p, 'base64url').toString('utf8')); } catch { return { ok: false, code: 'sumInvalid', error: 'Die Aufgabe ist ungültig. Bitte eine neue lösen.' }; }
    const t = now();
    if (t > d.exp) return { ok: false, code: 'sumExpired', error: 'Die Aufgabe ist abgelaufen. Bitte eine neue lösen.' };
    if (used.has(token)) return { ok: false, code: 'sumUsed', error: 'Diese Aufgabe wurde schon benutzt. Bitte eine neue lösen.' };
    if (n !== d.a + d.b) return { ok: false, code: 'sumWrong', error: 'Das stimmt leider nicht.' };
    used.set(token, d.exp);
    if (used.size > 2000) for (const [k, e] of used) if (e < t) used.delete(k);
    return { ok: true };
  }

  return { issue, verify };
}
