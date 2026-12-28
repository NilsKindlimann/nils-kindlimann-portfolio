// Nachrichten der Geschichte «Nach neun» im iPhone: die Chats von L. («079 … 17») und Mira. Die Geschichte (story.js) entscheidet,
// was wann kommt; hier steht nur, wie es aussieht und sich bewegt. Jeder Chat wird aus story.thread() gebaut, darum ist er nach
// dem Neuladen und in der anderen Sprache derselbe. Liste, Banner und Sperrbildschirm bleiben in fake-ios.js.
import { tr, locale } from './i18n.js';

export const THREADS = ['l', 'mira'];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className, ...(text === undefined ? {} : { textContent: text }) });
const text = (id) => tr(`story.${id}`);
export const nameOfThread = (th) => tr(`story.ui.${th}`);
const PHOTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8.5" cy="10" r="1.6" fill="currentColor"/><path d="m4.5 17 4.8-4.6 3.2 3 3-3.2 4.2 4.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

// Antwort → Handlung der Geschichte. Alles andere ist story.act('reply', { id })
const ACT = { page: 'sendPage', haggle: 'haggle', sold: 'sold' };

/** Aufbau eines Chats: Bilder sind eigene Blasen, nur die letzte Blase einer Gruppe hat die spitze Ecke, first = Abstand zur Gruppe davor */
export function layoutThread(items) {
  const rows = items.flatMap(({ id, from, img }) => [
    ...(img ? [{ id, from, img }] : []),
    ...(id === 'me.page' ? [] : [{ id, from, img: null }]), // die Seite ist nur ein Bild
  ]);
  return rows.map((r, i) => ({ ...r, first: rows[i - 1]?.from !== r.from, tail: r.from !== 'sys' && rows[i + 1]?.from !== r.from }));
}
/** Tag über dem Chat, ohne Uhrzeit. Beim nächsten Besuch kann das Gespräch von gestern sein. */
export function dayStamp(story, now = new Date()) {
  const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  const then = story?.next && story.state.endedAt ? new Date(story.state.endedAt) : now;
  const ago = Math.round((day(now) - day(then)) / 864e5);
  if (ago < 1) return tr('story.ui.heute');
  const s = ago === 1 ? new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-1, 'day')
    : new Intl.DateTimeFormat(locale, ago < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'long' }).format(then);
  return s[0].toUpperCase() + s.slice(1);
}
/** Letzte Zeile für Liste, Banner und Sperrbildschirm */
export const preview = (id) => (id === 'me.page' ? tr('phone.photo') : text(id).replace(/\s*\n\s*/g, ' '));

export const threadHtml = (th, avatar) => `
  <div class="ios-chat ios-mpane ios-story" data-pane="${th}" tabindex="-1">
    <header class="ios-chat-head"><button type="button" class="ios-back" data-mview="list" aria-label="${tr('phone.allMessages')}">‹<span class="ios-mback-n"></span></button>
      <span class="ios-chat-av q">${avatar}</span><b>${nameOfThread(th)}</b></header>
    <div class="chat-log" role="log" aria-live="polite" aria-label="${tr('phone.chatWith', { name: nameOfThread(th) })}"></div>
    <div class="ios-replies" role="group" aria-label="${tr('phone.replies')}" hidden></div>
  </div>`;

/**
 * node(): der Knoten der Nachrichten-App oder null · visible(th): sieht der Besucher diesen Chat gerade?
 * spread: die zwei Bilder der Doppelseite «Von hinten» · onSend(): eine Antwort ist weg (Haptik)
 */
export function createThreads({ node, visible, spread = [], onSend = () => {} }) {
  let story = null;
  let pictures = {};
  let typing = null; // wer gerade tippt
  let flying = null; // Lage der angetippten Antwort: von dort fliegt die Blase in den Chat
  const pane = (th) => node()?.querySelector(`[data-pane=${th}]`);
  const logOf = (th) => pane(th)?.querySelector('.chat-log');
  const moves = (th) => visible(th) && !reduced();

  function picture(img) {
    const src = pictures[img] ? [pictures[img]] : img === 'page' ? spread : [];
    const box = el('span', `st-pic${src.length > 1 ? ' two' : ''}${src.length ? '' : ' none'}`);
    const alt = img === 'page' ? `${text('page.week')}. ${text('page.ask')}` : tr('phone.lampPhoto');
    if (!src.length) { // Bild fehlt noch: ruhige Fläche statt eines kaputten Bildes
      box.innerHTML = PHOTO;
      box.setAttribute('role', 'img');
      box.setAttribute('aria-label', alt);
    }
    // Ein Bild hat erst nach dem Laden seine Höhe: wer unten war, bleibt unten
    const settle = () => {
      const log = box.closest('.chat-log');
      if (log && log.scrollHeight - log.scrollTop - log.clientHeight < box.offsetHeight + 90) log.scrollTop = log.scrollHeight;
    };
    src.forEach((s, i) => box.append(Object.assign(new Image(), { onload: settle, src: s, alt: i ? '' : alt, draggable: false })));
    return box;
  }
  function bubble(r) {
    if (r.from === 'sys') return Object.assign(el('p', 'st-sys', text(r.id)), { row: r });
    const b = el('p', `bubble ${r.from === 'me' ? 'me' : 'them'}${r.img ? ' img' : ''}${r.first ? ' first' : ''}${r.tail ? ' tail' : ''}`, r.img ? undefined : text(r.id));
    if (r.img) b.append(picture(r.img));
    b.row = r;
    return b;
  }
  function dots(th) {
    const d = el('p', 'bubble them st-dots tail');
    d.innerHTML = '<i></i><i></i><i></i>';
    d.setAttribute('aria-label', tr('phone.typing', { name: nameOfThread(th) }));
    return d;
  }

  /** Inhalt ändern, unten bleiben, und was schon dasteht, gleitet an seinen neuen Platz */
  function shift(th, change) {
    const log = logOf(th);
    if (!log) return;
    const mark = log.lastElementChild;
    const at = () => mark.offsetTop - log.scrollTop;
    const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 90; // wer weiter oben liest, bleibt dort
    const old = [...log.children];
    const y = mark ? at() : 0;
    change(log);
    if (stick) log.scrollTop = log.scrollHeight;
    if (!mark?.isConnected || !moves(th)) return;
    const d = y - at();
    if (Math.abs(d) < 1) return;
    for (const c of old) if (c.isConnected) c.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.22, .9, .3, 1)', composite: 'add' });
  }
  /** Ecken und Abstände der Gruppen neu, wenn eine Zeile kommt oder geht */
  function corners(th) {
    const rows = layoutThread(story.thread(th));
    for (const b of logOf(th).children) {
      const now = b.row && rows.find((x) => x.id === b.row.id && x.img === b.row.img);
      if (now && b.row.from !== 'sys') { b.classList.toggle('tail', now.tail); b.classList.toggle('first', now.first); }
    }
  }
  function dropDots(th) {
    const d = logOf(th)?.querySelector('.st-dots');
    if (!d) return;
    clearTimeout(d.off);
    d.remove();
  }
  function rebuild(th) {
    const log = logOf(th);
    if (!log) return;
    const rows = story ? layoutThread(story.thread(th)) : [];
    log.replaceChildren(...(rows.length ? [el('p', 'st-day', dayStamp(story))] : []), ...rows.map(bubble));
    if (typing === th) log.append(dots(th));
    log.scrollTop = log.scrollHeight;
    renderReplies(th);
  }
  /** Eine neue Zeile: die Punkte werden zur Blase, die eigene Antwort fliegt vom Knopf herauf */
  function add({ thread: th, id, from }) {
    const log = logOf(th);
    if (!log) return;
    if (!log.childElementCount) return rebuild(th);
    const from0 = flying;
    flying = null;
    const rows = layoutThread(story.thread(th));
    const fresh = rows.filter((r) => r.id === id).map(bubble);
    if (from === 'me') log.scrollTop = log.scrollHeight; // wer antwortet, sieht seine Antwort
    shift(th, () => {
      if (from === th) dropDots(th);
      log.append(...fresh);
      if (from === 'me') { const d = log.querySelector('.st-dots'); if (d) log.append(d); } // sie tippt weiter: Punkte bleiben unten
      corners(th);
    });
    if (!moves(th)) return;
    for (const b of fresh) {
      if (from === 'sys') b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      else if (from0) {
        const s = getComputedStyle(b);
        b.animate([{ transform: `translate(${from0.x - b.offsetLeft}px, ${from0.y - (b.offsetTop - log.scrollTop)}px)`, ...(b.row.img ? {} : { backgroundColor: 'transparent', color: s.backgroundColor }) }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22, 1.1, .36, 1)' });
      } else b.animate([{ transform: 'scale(.55)', opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.2, 1.25, .4, 1)' });
    }
  }
  function setTyping(th, on) {
    typing = on ? th : typing === th ? null : typing;
    const log = logOf(th);
    if (!log) return;
    const now = log.querySelector('.st-dots');
    if (on) {
      if (now) { clearTimeout(now.off); now.getAnimations().forEach((a) => a.cancel()); return; }
      const d = dots(th);
      shift(th, () => log.append(d));
      if (moves(th)) d.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2, 1.3, .4, 1)' });
    } else if (now) { // kommt gleich eine Zeile, ersetzt sie die Punkte (add). Sonst hat es sich die Person anders überlegt.
      now.off = setTimeout(() => {
        const gone = () => shift(th, () => now.remove());
        if (!moves(th)) return gone();
        const a = now.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.5)', opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
        a.onfinish = gone;
      }, 40);
    }
  }
  function unsend({ thread: th, id }) {
    const b = [...(logOf(th)?.children ?? [])].find((x) => x.row?.id === id);
    if (!b) return;
    b.leaving = true;
    const gone = () => shift(th, () => { b.remove(); corners(th); });
    if (!moves(th)) return gone();
    b.animate([{ opacity: 1, filter: 'blur(0)', transform: 'none' }, { opacity: 0, filter: 'blur(7px)', transform: 'scale(1.06)' }], { duration: 420, easing: 'ease-in', fill: 'forwards' }).onfinish = gone;
  }

  // ---------- Antworten ----------
  /** Der Verlauf läuft unter den Antworten durch: unten so viel Platz lassen, wie sie brauchen */
  function room(th) {
    const tray = pane(th).querySelector('.ios-replies');
    logOf(th).style.paddingBottom = tray.hidden ? '' : `${tray.offsetHeight - 8}px`;
  }
  function renderReplies(th) {
    const tray = pane(th)?.querySelector('.ios-replies');
    if (!tray) return;
    const ids = th === 'l' ? story?.chips() ?? [] : [];
    const had = [...tray.children].map((b) => b.dataset.reply);
    if (had.join() === ids.join()) return;
    const focused = tray.contains(document.activeElement);
    shift(th, () => {
      tray.replaceChildren(...ids.map((id) => {
        const b = el('button', `st-reply${id === 'page' ? ' pic' : ''}`);
        b.type = 'button';
        b.dataset.reply = id;
        if (id === 'page') { const p = picture('page'); p.setAttribute('aria-hidden', 'true'); b.append(p); }
        b.append(el('span', '', text(`chip.${id}`)));
        return b;
      }));
      tray.hidden = !ids.length;
      room(th);
    });
    if (focused) (tray.firstElementChild ?? pane(th)).focus({ preventScroll: true });
    if (!moves(th)) return;
    [...tray.children].filter((b) => !had.includes(b.dataset.reply)).forEach((b, i) => b.animate([{ transform: 'translateY(22px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 60 * i, easing: 'cubic-bezier(.2, 1.1, .35, 1)', fill: 'backwards' }));
  }
  function send(button) {
    const id = button.dataset.reply;
    const act = ACT[id];
    const at = button.querySelector('.st-pic') ?? button;
    const tray = button.parentElement;
    flying = { x: tray.offsetLeft + at.offsetLeft, y: tray.offsetTop + at.offsetTop };
    const ok = act ? story?.act(act) : story?.act('reply', { id });
    flying = null;
    if (ok) onSend();
    return !!ok;
  }

  const HANDLERS = {
    restore() { typing = null; THREADS.forEach(rebuild); },
    message: add,
    typing: ({ thread, on }) => setTyping(thread, on),
    unsend,
    chips: () => renderReplies('l'),
  };
  return {
    connect(s, pics = {}) {
      story = s;
      pictures = pics;
      s.on((m) => HANDLERS[m.type]?.(m));
      THREADS.forEach(rebuild);
    },
    mount() { THREADS.forEach(rebuild); },
    send,
    /** nach dem Öffnen: unten anfangen */
    bottom(th) { if (pane(th)) room(th); const log = logOf(th); if (log) log.scrollTop = log.scrollHeight; },
    has: (th) => THREADS.includes(th) && !!story?.thread(th).length,
    last: (th) => story?.thread(th).at(-1)?.id ?? null,
    /** letzte Zeile der anderen Person (Mitteilungen) */
    lastTheirs: (th) => story?.thread(th).findLast((m) => m.from === th)?.id ?? null,
    unread: (th) => (!story || visible(th) ? 0 : Math.max(0, story.unread(th))),
    /** Chats mit Inhalt, der neueste zuerst */
    order: () => THREADS.filter((th) => story?.thread(th).length).sort((a, b) => story.log.lastIndexOf(story.thread(b).at(-1).id) - story.log.lastIndexOf(story.thread(a).at(-1).id)),
    stamp: () => dayStamp(story),
    picture: (id) => { const img = story?.thread('mira').find((m) => m.id === id)?.img; return img ? pictures[img] ?? null : null; },
    get story() { return story; },
  };
}
