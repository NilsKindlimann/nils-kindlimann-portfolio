// Add Captcha: Cap (Proof of Work), selbst gehostet von Add Use auf captcha.add-use.ch.
// CAP_ENDPOINT = Adresse des Site Keys (öffentlich, z. B. https://captcha.add-use.ch/<site-key>/),
// CAP_SECRET = dessen Geheimnis (nur in Coolify). Ohne beides gilt die Rechenaufgabe (captcha.js).
const TIMEOUT = 5000;

export function createCap(env = process.env, { fetchImpl = fetch } = {}) {
  const endpoint = env.CAP_ENDPOINT;
  const secret = env.CAP_SECRET;
  if (!endpoint || !secret) return null;
  const base = endpoint.endsWith('/') ? endpoint : `${endpoint}/`;
  return {
    endpoint: base,
    // 'passed' | 'failed' | 'unavailable'. Tokens gelten einmal: erst prüfen, wenn der Rest gültig ist.
    async verify(token) {
      if (typeof token !== 'string' || !token || token.length > 2048) return 'failed';
      try {
        const r = await fetchImpl(new URL('siteverify', base), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ secret, response: token }),
          signal: AbortSignal.timeout(TIMEOUT),
        });
        const body = await r.json().catch(() => null);
        return body?.success === true ? 'passed' : 'failed';
      } catch {
        return 'unavailable'; // nichts speichern, solange Cap nicht erreichbar ist
      }
    },
  };
}
