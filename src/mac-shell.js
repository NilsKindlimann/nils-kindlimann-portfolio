// Terminal des kleinen macOS: ein Mini-Dateisystem und Befehle, ohne DOM (darum in test/mac-shell.test.js prüfbar).
// run(zeile) → { out, clear }. Farben wie im echten Terminal als ANSI-Codes, fake-os.js macht daraus Spans.
import { tr, locale } from './i18n.js';

export const paint = { dir: (t) => `\x1b[34m${t}\x1b[0m`, ok: (t) => `\x1b[32m${t}\x1b[0m`, warm: (t) => `\x1b[33m${t}\x1b[0m`, dim: (t) => `\x1b[90m${t}\x1b[0m`, bold: (t) => `\x1b[1m${t}\x1b[0m` };
const plain = (t) => t.replace(/\x1b\[\d+m/g, '');
const pad = (t, n) => t + ' '.repeat(Math.max(0, n - plain(t).length));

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
    help: () => `${tr('shell.help').map(([h, rows]) => `${paint.bold(h)}\n${rows.map(([c, d]) => `  ${pad(paint.ok(c), 24)}${d}`).join('\n')}`).join('\n')}\n${paint.dim(tr('shell.helpEnd'))}`,
    man: (a) => tr('shell.man')[a.toLowerCase()] ?? (a ? tr('shell.noMan', { a }) : tr('shell.whichMan')),
    ls: (a) => {
      const long = /(^|\s)-\w*l/.test(a);
      const hit = find(strip(a.replace(/(^|\s)-\w+/g, '').trim()) || '.');
      if (!hit) return tr('shell.lsNone', { a });
      const list = hit.node.items ?? [hit.node];
      return long ? list.map((x) => `${paint.dim(x.items ? tr('shell.dir') : tr('shell.file'))}  ${label(x)}`).join('\n') : list.map((x) => label(x).replace(/ /g, '\u00a0')).join('    ');
    },
    cd: (a) => {
      const hit = find(strip(a) || '~');
      if (!hit) return tr('shell.cdNone', { a });
      if (!hit.node.items) return tr('shell.cdNot', { a });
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
      if (!a) return CAT + tr('shell.catCat');
      const n = find(strip(a))?.node ?? anywhere(strip(a));
      if (!n) return /^hope$/i.test(a) ? CAT : tr('shell.catNone', { a });
      if (n.items) return tr('shell.catDir', { name: n.name });
      return n.text ?? tr('shell.catNoText', { name: n.name });
    },
    open: (a) => {
      const name = strip(a);
      if (!name) return tr('shell.openWhat');
      if (/^(wo ist\??|find ?my)$/i.test(name)) { act.open('find'); return tr('shell.openFind'); }
      const link = { website: 'website', nkstudios: 'website', 'nkstudios.ch': 'website', github: 'github', linkedin: 'linkedin' }[name.toLowerCase()];
      if (link) { act.link(link); return tr('shell.openTab', { name }); }
      const n = find(name)?.node ?? anywhere(name);
      if (!n?.run) return tr('shell.openNone', { name });
      n.run();
      return tr('shell.opening', { name: n.name });
    },
    whoami: () => `${about.name} – ${about.role}, ${about.place}`,
    skills: () => skills.map((g) => `${pad(paint.ok(g.label), 14)}${g.items.join(', ')}`).join('\n'),
    software: () => software.map((t) => `${pad(t.name, 16)}${paint.dim(t.kind)}`).join('\n'),
    // Befehle heissen im Code deutsch; wie sie in einer anderen Sprache heissen, steht in src/lang/<code>/shell.js (names, alias)
    kontakt: () => { act.open('msgs'); return tr('shell.openMsgs'); },
    neofetch: () => {
      const rows = [paint.bold('nils@macbook'), paint.dim('------------'), ...info().map(([k, v]) => `${paint.warm(k)}: ${v}`)];
      return rows.map((r, i) => `${paint.warm(pad(FACE[i] ?? '', 11))}${r}`).join('\n');
    },
    theme: (a) => {
      const t = a.toLowerCase();
      const dark = tr('shell.darkWords').includes(t) ? true : tr('shell.lightWords').includes(t) ? false : t === '' || tr('shell.toggleWords').includes(t) ? !act.isDark() : null;
      if (dark === null) return tr('shell.themeNone', { a });
      act.dark(dark);
      return dark ? tr('shell.nowDark') : tr('shell.nowLight');
    },
    wallpaper: (a) => {
      const all = act.walls();
      if (!a) return tr('shell.wallList', { list: all.map((w) => w.word).join(', ') });
      const w = all.find((x) => same(x.word, a) || same(x.name, a));
      if (!w) return tr('shell.wallNone', { a, list: all.map((x) => x.word).join(', ') });
      act.wall(w.id);
      return tr('shell.wallSet', { name: w.name });
    },
    date: () => new Intl.DateTimeFormat(locale, { timeZone: 'Europe/Zurich', dateStyle: 'full', timeStyle: 'medium' }).format(new Date()),
    uptime: () => tr('shell.uptime', { time: act.uptime() }),
    echo: (a) => strip(a),
    history: () => past.map((l, i) => `${String(i + 1).padStart(4)}  ${l}`).join('\n'),
    hope: () => hope.text(),
    ping: (a) => (/^hope$/i.test(a) ? hope.ping() : tr('shell.pingNone', { a: a || '?' })),
    find: (a) => (/^hope$/i.test(a) ? hope.ping() : tr('shell.findOne')),
    sudo: (a) => (/kaffee|coffee|sandwich/i.test(a) ? `${CUP}${tr('shell.sudoCoffee')}` : tr('shell.sudo')),
    kaffee: () => tr('shell.coffee'),
    rm: (a) => (/-\w*r/.test(a) ? tr('shell.rmAll') : tr('shell.rm')),
    vim: () => tr('shell.vim'),
    miau: () => `${CAT}${tr('shell.meow')}`,
    git: () => tr('shell.git'),
    npm: () => tr('shell.npm'),
    exit: () => { act.closeTerm(); return ''; },
  };
  const ALIAS = { '?': 'help', hilfe: 'help', cv: ['open', tr('mac.cvFile')], code: ['open', 'skills.js'], projekte: ['open', tr('mac.projects')], projects: ['open', tr('mac.projects')], mail: 'kontakt', contact: 'kontakt', nano: 'vim', emacs: 'vim', coffee: 'kaffee', meow: 'miau', dir: 'ls', ll: ['ls', '-l'], cal: 'date', lebenslauf: ['open', tr('mac.cvFile')], ...tr('shell.alias') };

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
    return `zsh: command not found: ${w}\n${paint.dim(tr('shell.unknown'))}`;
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
      const pool = at === 0 ? [...Object.keys(cmds).map((c) => tr('shell.names')[c] ?? c), 'clear'] : (dirAt(parts(word.slice(0, cut) || '.'))?.items ?? []).map((x) => x.name + (x.items ? '/' : ''));
      if (at && /^theme\s/i.test(text)) pool.splice(0, pool.length, tr('mac.themeLight'), tr('mac.themeDark'));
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
