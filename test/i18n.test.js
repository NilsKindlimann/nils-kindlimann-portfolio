// Sprachdateien: vollständig, gleiche Platzhalter, nichts leer, kein Deutsch übrig; dazu HTML, Mails und das Docker-Image
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { LANGS, LIVE, area, lang, locale, num, tr, useLang } from '../src/i18n.js';
import FIRST from '../src/lang/first.js';
import { MAIL, MAIL_LANGS } from '../server/lang/index.js';
import { createMailer } from '../server/mailer.js';
import { validateContact } from '../server/validate.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const PACKS = Object.fromEntries(await Promise.all(LANGS.map(async (c) => [c, (await import(`../src/lang/${c}/index.js`)).default])));
const others = LIVE.filter((c) => c !== 'de');
after(() => useLang('de'));

// { 'mac.menus.file': 'Ablage', … }: jedes Blatt mit seinem Pfad
function leaves(v, path = '', out = new Map()) {
  if (v && typeof v === 'object' && !(v instanceof RegExp)) for (const [k, x] of Object.entries(v)) leaves(x, path ? `${path}.${k}` : k, out);
  else out.set(path, v);
  return out;
}
const params = (s) => [...new Set(String(s).match(/\{\w+\}/g))].sort().join(' ');
const tags = (s) => (String(s).match(/<\/?(a|b|p|br|i|small|strong|span|kbd|code)\b/g) ?? []).sort().join(' ');
// Listen von Suchwörtern dürfen verschieden lang sein, ebenso Themen, die es nur in einer Sprache braucht
const free = (path) => /^mac\.k[A-Z]|\.say\.\d+$|^assistant\.intents\.(english|german)\b|^shell\.(alias|names)\b/.test(path);

for (const code of others) {
  test(`${code}: gleiche Schlüssel wie Deutsch, nichts leer`, () => {
    const de = leaves(PACKS.de);
    const xx = leaves(PACKS[code]);
    assert.deepEqual([...de.keys()].filter((k) => !xx.has(k) && !free(k)), [], 'fehlt');
    assert.deepEqual([...xx.keys()].filter((k) => !de.has(k) && !free(k)), [], 'gibt es auf Deutsch nicht');
    assert.deepEqual([...xx].filter(([k, v]) => typeof v === 'string' && !v.trim() && de.get(k)?.trim()).map(([k]) => k), [], 'leer');
  });

  test(`${code}: gleiche Platzhalter und HTML-Tags`, () => {
    const xx = leaves(PACKS[code]);
    for (const [k, v] of leaves(PACKS.de)) {
      if (free(k) || typeof v !== 'string') continue;
      assert.equal(params(xx.get(k)), params(v), k);
      assert.equal(tags(xx.get(k)), tags(v), k);
    }
  });
}

test('Englisch: kein Deutsch übrig', () => {
  // Namen und Titel, die in jeder Sprache so heissen
  const NAMES = /Nachts im Medienhaus|Wo ist\?|Deutsch|Zürich|Hermès|Graubünden|Grüezi/g;
  const GERMAN = /[äöüß«»]|\b(der|das|und|oder|nicht|ist|sind|ein|eine|einen|einem|mit|für|von|vom|zum|zur|auf|aus|im|den|dem|wie|noch|nur|auch|dein|deine|mein|meine|du|ich|sie|wir|kein|keine|wird|werden|Seite|Seiten|Tisch|Fenster|Datei|Ordner|Nachricht|Nachrichten|Einstellungen|Suchen|Schliessen|Zurück|Weiter|Licht|Wetter|Katze|Sprache|Spiel|Punkte|Heute|Gestern)\b/;
  // taugt die Prüfung? In den deutschen Dateien muss sie die meisten Sätze erkennen
  const long = [...leaves(PACKS.de).values()].filter((v) => typeof v === 'string' && v.split(/\s+/).length > 5);
  assert.ok(long.filter((v) => GERMAN.test(v)).length > long.length * 0.9);
  const left = [...leaves(PACKS.en), ...leaves(MAIL.en, 'mail'), ...leaves(FIRST.en, 'first')]
    .filter(([k, v]) => typeof v === 'string' && !k.startsWith('assistant.intents.german') && k !== 'assistant.chips.switchTo' && !k.startsWith('mac.k') && GERMAN.test(v.replace(NAMES, '')));
  assert.deepEqual(left, []);
  // Ganz gleich wie auf Deutsch darf nur sein, was wirklich gleich heisst: längere Sätze fallen auf
  const same = [...leaves(PACKS.de)].filter(([k, v]) => typeof v === 'string' && v.split(/\s+/).length > 5 && leaves(PACKS.en).get(k) === v);
  assert.deepEqual(same.map(([k]) => k).filter((k) => !/^(content\.studyWhat|assistant\.intents\.joke)/.test(k)), []);
});

test('jeder Schlüssel im Code steht in den deutschen Dateien', () => {
  const missing = [];
  for (const f of readdirSync(join(ROOT, 'src'), { recursive: true }).filter((x) => x.endsWith('.js') && !x.startsWith('lang'))) {
    for (const [, key] of read(join('src', f)).matchAll(/\btr\('([\w.]+)'/g)) {
      const [a, ...k] = key.split('.');
      if (!Object.hasOwn(PACKS.de[a] ?? {}, k.join('.')) && key !== 'bereich.schluessel') missing.push(`${f}: ${key}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('index.html: deutscher Text gleich wie in der Sprachdatei', () => {
  const html = read('index.html');
  const page = PACKS.de.page;
  const seen = new Set();
  for (const [tag] of html.matchAll(/<[a-z][^>]*\bdata-t(-\w+)?="[^>]*>/g)) {
    const at = (n) => tag.match(new RegExp(`\\s${n}="([^"]*)"`))?.[1];
    for (const [data, attr] of [['data-t-aria', 'aria-label'], ['data-t-hint', 'placeholder']]) if (at(data)) { assert.equal(at(attr), page[at(data)], tag); seen.add(at(data)); }
    const key = at('data-t');
    if (key) { seen.add(key); assert.ok(html.includes(`${tag}${page[key]}<`), `${key}: ${page[key]}`); }
  }
  assert.ok(seen.size > 18);
  assert.ok(html.includes(`<title>${page.title}</title>`) && html.includes(`content="${page.description}"`));
});

test('Nachschlagen: Platzhalter, Mehrzahl, Ersatz auf Deutsch, Zahlen', async () => {
  assert.equal(lang, 'de');
  assert.equal(tr('mac.up', { n: 1 }), '1 Minute');
  assert.equal(tr('mac.up', { n: 3 }), '3 Minuten');
  assert.equal(num(12345), (12345).toLocaleString('de-CH'));
  assert.equal(await useLang('en'), 'en');
  assert.equal(locale, 'en-GB');
  assert.equal(tr('mac.up', { n: 1 }), '1 minute');
  assert.equal(num(12345), '12,345');
  // noch nicht übersetzt: Deutsch springt ein, mit einer Warnung
  const warn = console.warn;
  const said = [];
  console.warn = (...a) => said.push(a.join(' '));
  try {
    await useLang('fr');
    assert.equal(tr('page.send'), PACKS.fr.page?.send ?? 'Senden');
    assert.ok(area('assistant').lines);
    assert.equal(await useLang('xx'), 'de');
    assert.equal(tr('page.gibtesnicht'), 'page.gibtesnicht');
  } finally { console.warn = warn; }
  assert.ok(said.some((s) => s.includes('gibtesnicht')));
});

test('Karte und Ladebild: alle Sprachen vollständig, auch die noch nicht wählbaren', () => {
  assert.deepEqual(Object.keys(FIRST), LANGS);
  for (const c of LANGS) {
    assert.deepEqual(Object.keys(FIRST[c]), Object.keys(FIRST.de), c);
    assert.ok(Object.values(FIRST[c]).every((s) => s.trim()), c);
  }
});

test('die 3D-Dateien laden vor der Sprachwahl: scene-files.js zieht keine Texte nach', () => {
  const seen = new Set();
  const walk = (f) => {
    if (seen.has(f)) return;
    seen.add(f);
    for (const [, to] of read(f).matchAll(/from '(\.{1,2}\/[^']+\.js)'/g)) walk(join(f, '..', to));
  };
  walk('src/scene-files.js');
  walk('src/welcome.js');
  assert.ok(!seen.has('src/content.js') && !seen.has('src/main.js'));
  // i18n.js darf dabei sein (Liste der Sprachen), aber niemand schlägt schon etwas nach
  for (const f of seen) if (f !== 'src/i18n.js') assert.ok(!/\b(tr|area)\(/.test(read(f)), f);
});

test('Bestätigungsmail folgt der Sprache der Seite, Mails an Nils bleiben deutsch', async () => {
  assert.deepEqual(LIVE.filter((c) => !MAIL_LANGS.includes(c)), [], 'Sprache wählbar, aber ohne Mailtext');
  for (const c of MAIL_LANGS) assert.deepEqual([...leaves(MAIL[c]).keys()], [...leaves(MAIL.de).keys()], c);
  const body = { name: 'Anna Muster', email: 'anna@example.ch', message: 'Hello from a test', topic: 'project' };
  const checked = (l) => validateContact({ ...body, lang: l }).value;
  assert.equal(checked('en').lang, 'en');
  for (const bad of ['xx', '__proto__', 'constructor', ['en'], { a: 1 }, null]) assert.ok(!Object.hasOwn(checked(bad), 'lang'));
  const mails = [];
  const m = createMailer({ CONTACT_TO: 'nils@example.ch', CONTACT_FROM: 'hallo@example.ch' }, { transport: { sendMail: async (x) => mails.push(x) } });
  await m.notify(checked('en'));
  await m.confirm(checked('en'));
  await m.confirm(checked('xx'));
  await m.confirm({ ...body, lang: '__proto__' });
  assert.match(mails[0].subject, /^Projekt: Neue Nachricht/);
  assert.match(mails[1].text, /^Hi Anna/);
  assert.match(mails[2].text, /^Hallo Anna/);
  assert.match(mails[3].text, /^Hallo Anna/);
});

test('jeder Fehlercode des Servers hat einen Text', () => {
  const codes = readdirSync(join(ROOT, 'server')).filter((f) => f.endsWith('.js')).flatMap((f) => [...read(join('server', f)).matchAll(/\bcode: '(\w+)'/g)].map((m) => m[1]));
  assert.ok(codes.length > 10);
  for (const c of LIVE) assert.deepEqual(codes.filter((x) => !PACKS[c].errors[x]), [], c);
});

test('Sprachdateien ohne Lookbehind: ältere Safari könnten sie sonst nicht laden', () => {
  for (const f of readdirSync(join(ROOT, 'src/lang'), { recursive: true }).filter((x) => x.endsWith('.js'))) assert.ok(!/\(\?<[!=][^ ]/.test(read(join('src/lang', f))), f);
});

test('Docker-Image: mit den kopierten Dateien startet der Server', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'nk-image-'));
  try {
    for (const [, from, to] of read('Dockerfile').matchAll(/^COPY (?!--from)(\S.*) (\S+)$/gm)) {
      const list = from.split(' ');
      if (list[0] === '.' || list[0].startsWith('package')) continue;
      for (const f of list) {
        const target = to.endsWith('/') ? join(dir, to, f.split('/').at(-1)) : join(dir, to);
        mkdirSync(join(target, '..'), { recursive: true });
        cpSync(join(ROOT, f), target, { recursive: true });
      }
    }
    cpSync(join(ROOT, 'package.json'), join(dir, 'package.json'));
    symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
    for (const f of ['app', 'db', 'mailer']) await import(pathToFileURL(join(dir, `server/${f}.js`)));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
