// Terminal und Suche des kleinen macOS (src/mac-shell.js, src/mac-search.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createShell } from '../src/mac-shell.js';
import { search, calc } from '../src/mac-search.js';

function setup() {
  const log = [];
  let dark = false;
  const file = (name, text) => ({ name, text, run: () => log.push(name) });
  const shell = createShell({
    tree: { name: '~', items: [
      { name: 'Dokumente', run: () => log.push('Dokumente'), items: [file('Lebenslauf.pdf'), file('skills.js', 'const nils')] },
      { name: 'Projekte', run: () => log.push('Projekte'), items: [file('Hermès.mp4', 'Film')] },
    ] },
    act: { open: (id) => log.push(`win:${id}`), link: (l) => log.push(`link:${l}`), dark: (v) => { dark = v; }, isDark: () => dark, walls: () => [{ id: '', word: 'nacht', name: 'Nacht' }, { id: 'autumn', word: 'herbst', name: 'Herbst' }], wall: (id) => log.push(`wall:${id}`), uptime: () => '1 Minute', closeTerm: () => log.push('exit') },
    info: () => [['OS', 'Test']],
    about: { name: 'N', role: 'R', place: 'P' }, skills: [{ label: 'Code', items: ['JS'] }], software: [{ name: 'Blender', kind: '3D' }],
    hope: { now: () => 'Jetzt: zu Hause', ping: () => 'PING' },
  });
  return { shell, log, isDark: () => dark };
}
const plain = (t) => t.replace(/\x1b\[\d+m/g, '');

test('Ordner wechseln und Dateien lesen', () => {
  const { shell } = setup();
  assert.match(plain(shell.run('ls').out), /Dokumente\/\s+Projekte\//);
  assert.equal(shell.run('cd dokumente').out, '');
  assert.equal(shell.prompt, 'nils@macbook Dokumente %');
  assert.equal(shell.run('cat skills.js').out, 'const nils');
  assert.equal(shell.run('pwd').out, '/Users/nils/Dokumente');
  shell.run('cd ../Projekte');
  assert.equal(shell.run('pwd').out, '/Users/nils/Projekte');
  shell.run('cd ../../..');
  assert.equal(shell.run('pwd').out, '/Users/nils');
  assert.match(shell.run('cd skills.js').out, /nicht gefunden/);
});
test('open findet Dateien überall, auch ohne Endung und mit Gross/Klein', () => {
  const { shell, log } = setup();
  shell.run('open lebenslauf.pdf');
  shell.run('open skills');
  shell.run('projekte');
  shell.run('open github');
  shell.run('open Wo ist?');
  assert.deepEqual(log, ['Lebenslauf.pdf', 'skills.js', 'Projekte', 'link:github', 'win:find']);
  assert.match(shell.run('open quatsch').out, /nicht gefunden/);
});
test('Erscheinungsbild, Hope und unbekannte Befehle', () => {
  const { shell, log, isDark } = setup();
  shell.run('theme dunkel');
  assert.equal(isDark(), true);
  shell.run('theme');
  assert.equal(isDark(), false);
  assert.match(shell.run('theme lila').out, /gibt es nicht/);
  shell.run('wallpaper Herbst');
  assert.deepEqual(log, ['wall:autumn']);
  assert.equal(shell.run('hope').out, 'Jetzt: zu Hause');
  assert.equal(shell.run('ping hope').out, 'PING');
  assert.match(shell.run('find hope').out, /Wo ist\?/);
  assert.equal(log.at(-1), 'win:find');
  assert.match(shell.run('HOPE-1234').out, /command not found/);
  assert.match(shell.run('constructor').out, /command not found/);
  assert.match(shell.run('toString').out, /command not found/);
  assert.equal(shell.run('clear').clear, true);
});
test('kein Befehl wirft', () => {
  const { shell } = setup();
  const names = plain(shell.run('help').out).match(/^ {2}\w+/gm).map((x) => x.trim());
  for (const n of [...names, 'man', 'man hope', 'tree', 'ls -l', 'cat', 'cat hope', 'sudo', 'sudo kaffee', 'rm -rf /', 'vim', 'npm run dev', 'git status', 'neofetch', 'history', 'date', 'echo hi', 'cd', '']) assert.equal(typeof shell.run(n).out, 'string', n);
});
test('Tab vervollständigt', () => {
  const { shell } = setup();
  assert.equal(shell.complete('neo').text, 'neofetch ');
  assert.equal(shell.complete('cd Dok').text, 'cd Dokumente/');
  assert.equal(shell.complete('cat Dokumente/sk').text, 'cat Dokumente/skills.js ');
  assert.equal(shell.complete('theme d').text, 'theme dunkel ');
  assert.ok(shell.complete('c').list.length > 1);
});
test('Suche ordnet Treffer, Rechner rechnet', () => {
  const items = [{ t: 'Finder' }, { t: 'Wo ist?', k: ['Hope'] }, { t: 'Hermès' }, { t: 'After Effects' }];
  assert.equal(search('hope', items)[0].t, 'Wo ist?');
  assert.equal(search('hermes', items)[0].t, 'Hermès');
  assert.equal(search('eff', items)[0].t, 'After Effects');
  assert.equal(search('', items).length, 0);
  assert.equal(calc('12*7+3'), 87);
  assert.equal(calc('(4,5 + 1,5) / 3'), 2);
  assert.equal(calc('2^3^2'), 512);
  assert.equal(calc('0.1+0.2'), 0.3);
  for (const t of ['2026', '1/0', '3+', '08.01.2027', 'abc', '(2+3']) assert.equal(calc(t), null, t);
});
