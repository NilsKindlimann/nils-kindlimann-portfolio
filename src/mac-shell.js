// Terminal des kleinen macOS: ein Mini-Dateisystem und Befehle, ohne DOM (darum in test/mac-shell.test.js prüfbar).
// run(zeile) → { out, clear }. Farben wie im echten Terminal als ANSI-Codes, fake-os.js macht daraus Spans.
export const paint = { dir: (t) => `\x1b[34m${t}\x1b[0m`, ok: (t) => `\x1b[32m${t}\x1b[0m`, warm: (t) => `\x1b[33m${t}\x1b[0m`, dim: (t) => `\x1b[90m${t}\x1b[0m`, bold: (t) => `\x1b[1m${t}\x1b[0m` };
const plain = (t) => t.replace(/\x1b\[\d+m/g, '');
const pad = (t, n) => t + ' '.repeat(Math.max(0, n - plain(t).length));

const HELP = [
  ['Umsehen', [['ls', 'Dateien zeigen'], ['cd <ordner>', 'Ordner wechseln'], ['tree', 'alles auf einen Blick'], ['cat <datei>', 'Datei lesen'], ['open <name>', 'Datei, App oder Link öffnen']]],
  ['Nils', [['whoami', 'wer sitzt hier?'], ['skills', 'was er kann'], ['software', 'womit er arbeitet'], ['kontakt', 'Nils schreiben']]],
  ['System', [['neofetch', 'dieser Mac in Kürze'], ['theme hell|dunkel', 'Erscheinungsbild'], ['wallpaper <name>', 'Hintergrundbild'], ['history · clear · exit', '']]],
  ['Katze', [['hope', 'wo steckt sie?'], ['ping hope', 'Halsband anpingen']]],
];
const MAN = {
  hope: 'HOPE(1)\n\nNAME\n    hope – Sibirische Waldkatze, läuft im Hintergrund\n\nBESCHREIBUNG\n    Startet von selbst, sobald Papier auf dem Tisch liegt. Reagiert nicht auf\n    Signale, ausser auf das Geräusch einer Futterdose.\n\nFEHLER\n    Haare in der Tastatur. Bekannt, wird nicht behoben.',
  nils: 'NILS(1)\n\nSIEHE AUCH\n    whoami(1), skills(1), kontakt(1), open Lebenslauf.pdf',
};
const CUP = String.raw`      ) )
     ( (
    ........
    |      |]
    \      /
     '----'`;
const CAT = String.raw`   /\_/\
  ( o.o )
   > ^ <`;
const FACE = [' /\\_/\\  ', '( o.o ) ', ' > ^ <  ', '/|   |\\ ', '(_|_|_)~'];

// tree = { name, items: [{ name, items? , open?, text? }] }, do = Aktionen, info() = Angaben für neofetch
export function createShell({ tree, act, info, about, skills, software, hope }) {
  let cwd = []; // Ordner-Namen ab Benutzerordner
  const past = [];
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const dirAt = (path) => path.reduce((d, n) => d?.items?.find((x) => x.items && same(x.name, n)), tree);
  const here = () => dirAt(cwd);
  // «~/Projekte/..», «Dokumente/skills.js» → Pfadteile
  function parts(arg) {
    const out = /^[~/]/.test(arg) ? [] : [...cwd];
    for (const p of arg.replace(/^~?\/?/, '').split('/')) {
      if (p === '..') out.pop();
      else if (p && p !== '.') out.push(p);
    }
    return out;
  }
  function find(arg) {
    const path = parts(arg);
    if (!path.length) return { path, node: tree };
    const dir = dirAt(path.slice(0, -1));
    const node = dir?.items?.find((x) => same(x.name, path[path.length - 1]));
    return node ? { path: [...path.slice(0, -1), node.name], node } : null;
  }
  // sonst irgendwo auf dem Mac, auch ohne Endung («open lebenslauf»)
  function anywhere(name, dir = tree) {
    const short = (n) => n.replace(/\.\w+$/, '');
    for (const x of dir.items) {
      if (same(x.name, name) || same(short(x.name), name)) return x;
      const deep = x.items && anywhere(name, x);
      if (deep) return deep;
    }
    return null;
  }
  const label = (x) => (x.items ? paint.dir(`${x.name}/`) : x.name);
  const strip = (t) => t.replace(/^["'«]|["'»]$/g, '');

  const cmds = {
    help: () => `${HELP.map(([h, rows]) => `${paint.bold(h)}\n${rows.map(([c, d]) => `  ${pad(paint.ok(c), 24)}${d}`).join('\n')}`).join('\n')}\n${paint.dim('Tab vervollständigt, Pfeil hoch holt den letzten Befehl zurück.')}`,
    man: (a) => MAN[a.toLowerCase()] ?? (a ? `Kein Handbuch zu ${a}. Probier «man hope».` : 'Welches Handbuch? Probier «man hope».'),
    ls: (a) => {
      const long = /(^|\s)-\w*l/.test(a);
      const hit = find(strip(a.replace(/(^|\s)-\w+/g, '').trim()) || '.');
      if (!hit) return `ls: ${a}: Datei oder Ordner nicht gefunden`;
      const list = hit.node.items ?? [hit.node];
      return long ? list.map((x) => `${paint.dim(x.items ? 'Ordner' : 'Datei ')}  ${label(x)}`).join('\n') : list.map((x) => label(x).replace(/ /g, '\u00a0')).join('    ');
    },
    cd: (a) => {
      const hit = find(strip(a) || '~');
      if (!hit) return `cd: Ordner nicht gefunden: ${a}`;
      if (!hit.node.items) return `cd: kein Ordner: ${a}`;
      cwd = hit.path;
      return '';
    },
    pwd: () => ['/Users/nils', ...cwd].join('/'),
    tree: () => {
      const rows = (d, ind) => d.items.flatMap((x, i) => {
        const last = i === d.items.length - 1;
        return [`${ind}${last ? '└── ' : '├── '}${label(x)}`, ...(x.items ? rows(x, ind + (last ? '    ' : '│   ')) : [])];
      });
      return [paint.dir(cwd.length ? cwd[cwd.length - 1] : '~'), ...rows(here(), '')].join('\n');
    },
    cat: (a) => {
      if (!a) return CAT + '\n(cat ohne Datei ist einfach eine Katze)';
      const n = find(strip(a))?.node ?? anywhere(strip(a));
      if (!n) return /^hope$/i.test(a) ? CAT : `cat: ${a}: Datei nicht gefunden`;
      if (n.items) return `cat: ${n.name}: ist ein Ordner. Die Katze passt trotzdem hinein.`;
      return n.text ?? `cat: ${n.name}: keine Textdatei. Probier «open ${n.name}».`;
    },
    open: (a) => {
      const name = strip(a);
      if (!name) return 'open: was denn? Zum Beispiel «open Lebenslauf.pdf» oder «open projekte».';
      if (/^(wo ist\??|find ?my)$/i.test(name)) { act.open('find'); return 'öffne «Wo ist?» …'; }
      const link = { website: 'website', nkstudios: 'website', 'nkstudios.ch': 'website', github: 'github', linkedin: 'linkedin' }[name.toLowerCase()];
      if (link) { act.link(link); return `öffne ${name} in einem neuen Tab …`; }
      const n = find(name)?.node ?? anywhere(name);
      if (!n?.run) return `open: ${name}: Datei nicht gefunden. Probier «ls» oder «tree».`;
      n.run();
      return `öffne ${n.name} …`;
    },
    whoami: () => `${about.name} – ${about.role}, ${about.place}`,
    skills: () => skills.map((g) => `${pad(paint.ok(g.label), 14)}${g.items.join(', ')}`).join('\n'),
    software: () => software.map((t) => `${pad(t.name, 16)}${paint.dim(t.kind)}`).join('\n'),
    kontakt: () => { act.open('msgs'); return 'öffne Nachrichten …'; },
    neofetch: () => {
      const rows = [paint.bold('nils@macbook'), paint.dim('------------'), ...info().map(([k, v]) => `${paint.warm(k)}: ${v}`)];
      return rows.map((r, i) => `${paint.warm(pad(FACE[i] ?? '', 11))}${r}`).join('\n');
    },
    theme: (a) => {
      const t = a.toLowerCase();
      const dark = /^(dunkel|dark|nacht)$/.test(t) ? true : /^(hell|light|tag)$/.test(t) ? false : t === '' || t === 'wechseln' || t === 'toggle' ? !act.isDark() : null;
      if (dark === null) return `theme: «${a}» gibt es nicht. Zur Wahl: hell, dunkel`;
      act.dark(dark);
      return dark ? 'Dunkler Modus. Hope sieht trotzdem alles.' : 'Heller Modus. Sonnenbrille liegt in der Schublade.';
    },
    wallpaper: (a) => {
      const all = act.walls();
      if (!a) return `Zur Wahl: ${all.map((w) => w.word).join(', ')}`;
      const w = all.find((x) => same(x.word, a) || same(x.name, a));
      if (!w) return `wallpaper: «${a}» kenne ich nicht. Zur Wahl: ${all.map((x) => x.word).join(', ')}`;
      act.wall(w.id);
      return `Hintergrundbild: ${w.name}`;
    },
    date: () => new Intl.DateTimeFormat('de-CH', { timeZone: 'Europe/Zurich', dateStyle: 'full', timeStyle: 'medium' }).format(new Date()),
    uptime: () => `läuft seit ${act.uptime()}, ohne Absturz. Bis jetzt.`,
    echo: (a) => strip(a),
    history: () => past.map((l, i) => `${String(i + 1).padStart(4)}  ${l}`).join('\n'),
    hope: () => hope.text(),
    ping: (a) => (/^hope$/i.test(a) ? hope.ping() : `ping: ${a || '?'}: antwortet nicht. Hier wohnt nur Hope.`),
    find: (a) => (/^hope$/i.test(a) ? hope.ping() : 'find: hier wird nur eine gesucht. «find hope»'),
    sudo: (a) => (/kaffee|coffee|sandwich/i.test(a) ? `${CUP}\nNa gut. Wenn du so fragst.` : 'nils steht nicht in der sudoers-Datei. Hope schon. Der Vorfall wird ihr gemeldet.'),
    kaffee: () => 'Fehler 418: Ich bin ein MacBook, keine Kaffeemaschine. Vielleicht mit «sudo»?',
    rm: (a) => (/-\w*r/.test(a) ? 'Netter Versuch. Hope liegt auf der Löschtaste.' : 'rm: hier wird nichts gelöscht. Schau lieber in den Papierkorb: «open papierkorb»'),
    vim: () => 'vim gestartet … und gleich wieder beendet. Gern geschehen.',
    miau: () => `${CAT}  miau.`,
    git: () => 'Auf Branch main. Nichts zu committen, der Arbeitsplatz ist aufgeräumt (hinter der Kamera).',
    npm: () => 'added 1 katze, removed 0 bugs in 3s',
    exit: () => { act.closeTerm(); return ''; },
  };
  const ALIAS = { '?': 'help', hilfe: 'help', cv: ['open', 'Lebenslauf.pdf'], code: ['open', 'skills.js'], projekte: ['open', 'Projekte'], mail: 'kontakt', contact: 'kontakt', nano: 'vim', emacs: 'vim', coffee: 'kaffee', meow: 'miau', dir: 'ls', ll: ['ls', '-l'], cal: 'date', lebenslauf: ['open', 'Lebenslauf.pdf'] };

  function one(raw) {
    const line = raw.trim();
    const [w] = line.split(/\s+/, 1);
    const key = (w ?? '').toLowerCase();
    if (!key) return '';
    if (/^hope[-\s_]*\d+$/i.test(line)) return hope.number(line); // sieht aus wie die Tracker-Nummer
    const arg = line.slice(w.length).trim();
    const al = Object.hasOwn(ALIAS, key) ? ALIAS[key] : null;
    if (Array.isArray(al)) return cmds[al[0]](arg || al[1]);
    const fn = al ?? key;
    if (Object.hasOwn(cmds, fn)) return cmds[fn](arg);
    return `zsh: command not found: ${w}\n${paint.dim('«help» zeigt, was geht.')}`;
  }
  return {
    get prompt() { return `nils@macbook ${cwd.length ? cwd[cwd.length - 1] : '~'} %`; },
    past,
    run(line) {
      if (line.trim()) past.push(line.trim());
      if (/^(clear|cls)$/i.test(line.trim())) return { out: '', clear: true };
      return { out: one(line) };
    },
    /** Tab: ergänzt Befehl oder Dateiname, bei mehreren Treffern die gemeinsamen Buchstaben (list = zur Wahl) */
    complete(text) {
      const at = text.search(/\s/) < 0 ? 0 : text.match(/^\S+\s+/)[0].length;
      const word = text.slice(at);
      const cut = word.lastIndexOf('/') + 1;
      const pool = at === 0 ? [...Object.keys(cmds), 'clear'] : (dirAt(parts(word.slice(0, cut) || '.'))?.items ?? []).map((x) => x.name + (x.items ? '/' : ''));
      if (at && /^theme\s/i.test(text)) pool.splice(0, pool.length, 'hell', 'dunkel');
      if (at && /^wallpaper\s/i.test(text)) pool.splice(0, pool.length, ...act.walls().map((w) => w.word));
      if (at && /^(ping|find|man)\s/i.test(text)) pool.splice(0, pool.length, 'hope');
      const piece = word.slice(cut).toLowerCase();
      const hits = pool.filter((n) => n.toLowerCase().startsWith(piece));
      if (!hits.length) return { text, list: [] };
      let common = hits[0];
      for (const h of hits) while (!h.toLowerCase().startsWith(common.toLowerCase())) common = common.slice(0, -1);
      return { text: text.slice(0, at + cut) + common + (hits.length === 1 && !common.endsWith('/') ? ' ' : ''), list: hits.length > 1 ? hits : [] };
    },
  };
}
