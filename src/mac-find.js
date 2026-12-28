// «Wo ist?» auf dem MacBook: das Halsband von Hope. Oben die Karte «Neu: Verlauf», die Nils nie angetippt hat, darunter der
// Plan der Wohnung und danach sieben Abende. Die App weiss, wann und wie weit, aber nicht wohin: der Punkt liegt neben dem Plan
// auf leerem Papier. Was gilt, sagt die Geschichte (story.room, flags, badge), hier wird nur gezeichnet.
import { ROOM } from './models/room-size.js';
import { tr, locale } from './i18n.js';

const { W, FRONT, BACK, DOOR, RUG } = ROOM;
// Plan: Meter → Zeichnung. Links neben der Wohnung ist nur Papier.
const K = 40;
const X = (x) => Math.round((430 + x * K) * 10) / 10;
const Y = (z) => Math.round((60 + z * K) * 10) / 10;
const box = (x, z, w, d, cls, r = 3) => `<rect x="${X(x - w / 2)}" y="${Y(z - d / 2)}" width="${w * K}" height="${d * K}" rx="${r}" class="${cls}"/>`;
const AT = { mat: [X(0), Y(0.12)], door: [X(-W + 0.42), Y(DOOR.z)], out: [84, 156] };
const [DX, DY] = [X(-W), Y(DOOR.z)];
/** Sieben Wege, fast genau aufeinander: zusammen ein dunkler Strich */
const WAYS = [0.3, -0.7, 0.9, -0.2, 0.6, -1, 0.1].map((o, i) => `<path d="M${DX} ${DY + o * 0.5}C${DX - 48} ${DY + 5 + o} ${142 + o} ${164 - o} ${AT.out[0]} ${AT.out[1]}" class="wo-way" style="--i:${i}"/>`).join('');

const plan = () => `
  <svg class="wo-svg" viewBox="0 0 640 262" role="img">
    <rect x="${X(-W)}" y="${Y(FRONT)}" width="${2 * W * K}" height="${(BACK - FRONT) * K}" class="wo-floor"/>
    ${box(RUG.x, RUG.z, RUG.w, RUG.d, 'wo-rug')}
    ${box(-2.75, BACK - 0.56, 2.36, 0.9, 'wo-soft', 9)}${box(-3.2, -0.06, 0.84, 0.84, 'wo-soft', 10)}
    <circle cx="${X(-2.66)}" cy="${Y(2.4)}" r="${0.46 * K}" class="wo-wood"/><circle cx="${X(-2.42)}" cy="${Y(-0.55)}" r="6" class="wo-wood"/>
    ${box(0.2, BACK - 0.25, 2.1, 0.44, 'wo-wood')}${box(W - 0.3, 1.32, 0.42, 1.5, 'wo-wood')}<circle cx="${X(4.12)}" cy="${Y(3.5)}" r="13" class="wo-plant"/>
    ${box(0, 0.05, 2.3, 1.05, 'wo-desk')}${box(0, 0.12, 0.62, 0.42, 'wo-mat', 2)}
    <path d="M${X(-1.5)} ${Y(FRONT)}H${X(1.5)}M${DX} ${Y(DOOR.z - DOOR.w / 2)}V${Y(DOOR.z + DOOR.w / 2)}" class="wo-glass"/>
    <path d="M${X(2.55 - 0.42)} ${Y(BACK)}h${0.85 * K}" class="wo-gap"/><path d="M${X(2.55 - 0.42)} ${Y(BACK)}v${-0.85 * K}a${0.85 * K} ${0.85 * K} 0 0 1 ${0.85 * K} ${0.85 * K}" class="wo-door"/>
    <g class="wo-ways">${WAYS}</g>
    <g class="wo-pin"><circle r="22" class="wo-ring"/><circle r="9" class="wo-dot"/><text y="-17" class="wo-lbl" text-anchor="middle">Hope</text></g>
  </svg>`;

/** Die letzten sieben Tage in Zürich, neuster zuerst. Die Zeiten hängen am Wochentag, der Donnerstag ist immer leer. */
export function lastWeek(track, now = new Date(), lang = locale) {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(now).split('-').map(Number);
  const short = new Intl.DateTimeFormat(lang, { timeZone: 'UTC', weekday: 'short' });
  const long = new Intl.DateTimeFormat(lang, { timeZone: 'UTC', weekday: 'long' });
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(Date.UTC(y, m - 1, d - 1 - i, 12));
    const [out, back] = track[(day.getUTCDay() + 6) % 7] ?? ['–', '–'];
    return { day: short.format(day).replace(/\.$/, ''), name: long.format(day), out, back };
  });
}

const WAVES = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5z" fill="currentColor"/><path d="M15 9.2a4 4 0 0 1 0 5.600" class="w1"/><path d="M17.7 6.5a7.8 7.8 0 0 1 0 11" class="w2"/></svg>';

export const findHtml = (paw) => `
  <div class="wo"><aside class="wo-side">
      <div class="wo-item on"><span class="wo-ava">${paw}</span><span><b>${tr('story.ui.halsband')}</b><small class="wo-now"></small></span></div></aside>
    <div class="wo-main">
      <div class="wo-new" hidden><div><b>${tr('story.ui.verlauf')}</b><p>${tr('story.ui.verlaufFrage')}</p></div><button type="button" class="fos-btn primary" data-wo-show>${tr('story.ui.anzeigen')}</button></div>
      <div class="wo-map">${plan()}</div>
      <div class="wo-info">
        <div class="wo-card"><span class="wo-ava">${paw}</span><div><b>${tr('story.ui.halsband')}</b><small class="wo-now" role="status"></small></div>
          <button type="button" class="fos-btn wo-ping" data-wo-ping>${WAVES}${tr('story.ui.ton')}</button></div>
        <table class="wo-week" tabindex="-1" hidden><thead><tr><td></td><th scope="col">${tr('story.ui.weg')}</th><th scope="col">${tr('story.ui.zurueck')}</th></tr></thead><tbody></tbody></table>
      </div></div></div>`;

/** root: Fensterinhalt aus findHtml · onPing(): Ton am Halsband */
export function createFind(root, { onPing } = {}) {
  let story = null;
  let shown = false; // Karte beim nächsten Besuch angetippt: die Geschichte nimmt dann nichts mehr an
  let was = '';
  const $ = (s) => root.querySelector(s);
  const now = () => tr(story?.room().hope === 'out' ? 'story.ui.entfernt' : 'story.ui.zuhause');
  function render(fresh) {
    if (!story) return;
    const at = story.room().hope;
    const open = shown || story.flags.sawTracker;
    const week = lastWeek(tr('story.track'));
    const key = [at, open, week[0].name].join();
    if (key === was && !fresh) return;
    const moved = was && was.split(',')[0] !== at;
    was = key;
    root.querySelectorAll('.wo-now').forEach((n) => { n.textContent = now(); });
    $('.wo-new').hidden = open;
    $('.wo').classList.toggle('open', !!open);
    $('.wo-week').hidden = !open;
    $('tbody').innerHTML = week.map((r) => `<tr${r.out === '–' ? ' class="none"' : ''}><th scope="row" aria-label="${r.name}">${r.day}</th><td>${r.out}</td><td>${r.back}</td></tr>`).join('');
    $('.wo-svg').setAttribute('aria-label', `${tr('mac.flatPlan')}. Hope: ${now()}`);
    const [x, y] = AT[at === 'out' ? 'out' : at === 'mat' ? 'mat' : 'door'];
    $('.wo-pin').style.transform = `translate(${x}px, ${y}px)`;
    $('.wo-pin').classList.toggle('glide', !!moved);
  }
  function show() {
    if (!story?.act('tracker')) shown = true;
    render();
    $('.wo').classList.add('fresh'); // die Wege zeichnen sich einmal nach
    $('.wo-week').focus({ preventScroll: true });
  }
  function ping() {
    onPing?.();
    const b = $('.wo-ping');
    b.classList.remove('on');
    void b.offsetWidth;
    b.classList.add('on');
  }
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-wo-show]')) show();
    if (e.target.closest('[data-wo-ping]')) ping();
  });
  $('.wo-ping').addEventListener('animationend', (e) => { if (e.target.classList.contains('w2')) $('.wo-ping').classList.remove('on'); });
  return {
    render, ping, now,
    connect(s) {
      story = s;
      s.on((m) => { if (m.type === 'restore') { shown = false; $('.wo').classList.remove('fresh'); } if (m.type !== 'typing') render(); });
      render();
    },
  };
}
