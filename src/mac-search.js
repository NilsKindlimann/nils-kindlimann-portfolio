// Suche des kleinen macOS (wie Spotlight): bewertet Treffer und rechnet kleine Aufgaben. Ohne DOM, siehe test/.
const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// 0 = kein Treffer. Anfang des Titels zählt am meisten, dann Wortanfang, dann irgendwo, dann Stichwörter.
export function score(q, item) {
  const n = norm(q.trim());
  const t = norm(item.t);
  if (!n) return 0;
  if (t === n) return 100;
  if (t.startsWith(n)) return 80;
  if (t.split(/[\s.\-_·&]+/).some((w) => w.startsWith(n))) return 60;
  if ((item.k ?? []).some((k) => norm(k).startsWith(n))) return 45;
  if (n.length > 1 && t.includes(n)) return 30;
  return 0;
}
export const search = (q, items, max = 7) => items
  .map((it, i) => [score(q, it) + (score(q, it) ? (it.boost ?? 0) : 0), i, it])
  .filter(([s]) => s > 0)
  .sort((a, b) => b[0] - a[0] || a[1] - b[1])
  .slice(0, max)
  .map(([, , it]) => it);

// «12*7+3», «(4,5 + 2) / 3», «2^10» → Zahl, sonst null
export function calc(text) {
  const s = text.replace(/\s/g, '').replace(/,/g, '.').replace(/×/g, '*').replace(/[÷:]/g, '/');
  if (!/^[\d.+\-*/()^]+$/.test(s) || !/\d[+\-*/^]+[\d(-]/.test(s)) return null;
  let i = 0;
  const atom = () => {
    if (s[i] === '-') { i++; return -pow(); }
    if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') throw 0; return v; }
    const m = /^\d+(\.\d+)?|^\.\d+/.exec(s.slice(i));
    if (!m) throw 0;
    i += m[0].length;
    return Number(m[0]);
  };
  const pow = () => { const a = atom(); if (s[i] !== '^') return a; i++; return a ** pow(); };
  const mul = () => { let a = pow(); while (s[i] === '*' || s[i] === '/') a = s[i++] === '*' ? a * pow() : a / pow(); return a; };
  const sum = () => { let a = mul(); while (s[i] === '+' || s[i] === '-') a = s[i++] === '+' ? a + mul() : a - mul(); return a; };
  try {
    const v = sum();
    return i === s.length && Number.isFinite(v) ? Number(v.toPrecision(12)) : null;
  } catch { return null; }
}
