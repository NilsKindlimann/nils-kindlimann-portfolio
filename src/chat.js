// Kontakt als Chat (Nachrichten-App): Der Assistent von Nils (assistant.js, vorbereitete Antworten) plaudert zuerst und
// nimmt dann eine Nachricht auf. Danach fehlen noch Name, E-Mail und eine kurze Prüfung gegen Spam, dann geht alles an POST /api/contact.
// Prüfung: Hope fängt drei Fische (Snake in ASCII, chat-game.js, überspringbar), danach Add Captcha. Ist das nicht eingerichtet, eine Rechenaufgabe.
// Der Server speichert die Nachricht, schickt Nils eine Mail und der Person eine Bestätigung.
import { sendContact, getCaptcha, reason } from './api.js';
import { playCaptchaGame } from './chat-game.js';
import { createAssistant, fixEmail, readName } from './assistant.js';
import { tr, lang } from './i18n.js';
import { switchLang } from './lang-choice.js';

// Persönlicher Schluss je nach Thema
const NEXT = {
  project: tr('chat.nextProject'),
  job: tr('chat.nextJob'),
  collab: tr('chat.nextCollab'),
  feedback: tr('chat.nextFeedback'),
  hello: tr('chat.nextHello'),
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// root = <dialog> (Popup) oder ein beliebiges Element (z. B. die Nachrichten-App im Handy).
// isOpen sagt, ob die Unterhaltung gerade sichtbar ist (dann bekommt das Eingabefeld den Fokus).
export function createChat(root, { isOpen } = {}) {
  const dialog = root;
  const modal = root.tagName === 'DIALOG';
  const visible = () => (isOpen ? isOpen() : dialog.open);
  // Auf Touch-Geräten nicht von selbst fokussieren, sonst springt die Tastatur auf
  const autoFocus = () => visible() && matchMedia('(hover: hover)').matches && input.focus({ preventScroll: true });
  const log = dialog.querySelector('.chat-log');
  const form = dialog.querySelector('.chat-input');
  const input = form.elements.text;
  const send = form.querySelector('[type=submit]');
  let step = 'talk';
  let bot = createAssistant();
  let suggested = null; // vermutlich gemeinte E-Mail-Adresse bei einem Tippfehler
  let data = {};
  let captcha = null;
  let busy = false;
  let played = false; // Snake nur einmal pro Nachricht, nicht bei jedem neuen Versuch
  let round = 0; // zählt Neustarts: Antworten einer alten Unterhaltung gelten nicht mehr

  const scroll = () => { log.scrollTop = log.scrollHeight; };
  function bubble(text, who, extra = '') {
    const el = document.createElement('p');
    el.className = `bubble ${who} ${extra}`.trim();
    el.textContent = text;
    log.append(el);
    scroll();
    return el;
  }
  function note(text) {
    const el = document.createElement('p');
    el.className = 'chat-note';
    el.textContent = text;
    log.append(el);
    scroll();
  }
  // Der Assistent «tippt» kurz, dann erscheint seine Antwort
  async function say(text, delay = Math.min(1500, 450 + text.length * 7)) {
    const mine = round;
    const dots = bubble('', 'them', 'typing');
    dots.setAttribute('aria-label', tr('chat.typing'));
    await new Promise((r) => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : delay));
    dots.remove();
    if (mine === round) bubble(text, 'them');
  }
  // Vorschläge zum Antippen unter der letzten Antwort; verschwinden, sobald man antwortet
  function clearChips() { log.querySelector('.chat-chips')?.remove(); }
  function showChips(list) {
    clearChips();
    if (!list?.length) return;
    const row = document.createElement('div');
    row.className = 'chat-chips';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', tr('chat.suggestions'));
    for (const c of list) {
      const el = document.createElement(c.href ? 'a' : 'button');
      el.textContent = c.href ? `${c.label} ↗` : c.label;
      if (c.href) Object.assign(el, { href: c.href, target: '_blank', rel: 'noopener' });
      else if (c.id === 'type') { el.type = 'button'; el.className = 'own'; el.addEventListener('click', () => { el.remove(); typing(true, true); }); }
      else if (c.id.startsWith('lang:')) { el.type = 'button'; el.addEventListener('click', () => switchLang(c.id.slice(5))); } // Seite in der anderen Sprache
      else { el.type = 'button'; el.addEventListener('click', () => post(c.label, c)); }
      row.append(el);
    }
    log.append(row);
    scroll();
  }
  // Antwort des Assistenten zeigen; done = Nachricht steht, es fehlen nur noch Angaben
  async function show(turn) {
    const mine = round;
    if (!turn.done) typing(turn.text, true);
    for (const text of turn.say) { await say(text); if (mine !== round) return; }
    if (turn.done) {
      Object.assign(data, turn.done);
      if (bot.name) data.name = bot.name;
      return missing();
    }
    step = 'talk';
    if (turn.text) ask('talk', turn.hint);
    else input.placeholder = turn.hint;
    showChips(turn.chips);
  }
  // Etwas ging schief: ein Knopf reicht für den neuen Versuch
  function retry() {
    typing(false);
    step = 'retry';
    showChips([{ label: tr('chat.retry'), id: 'retry' }]);
  }
  // Was fehlt noch bis zum Abschicken?
  async function missing() {
    if (!data.name || !data.email) typing(true, true);
    if (!data.name) { await say(tr('chat.askName')); return ask('name', tr('chat.yourName')); }
    if (!data.email) { await say(tr('chat.askMail', { name: firstName() })); return ask('email', tr('chat.email'), 'email'); }
    return askCaptcha();
  }
  const firstName = () => data.name.split(/\s+/)[0];
  // Tippen oder wählen: Das Eingabefeld (und damit die Tastatur) erscheint nur, wenn ein eigener Text gefragt ist.
  // Direkt beim Antippen aufrufen, nicht erst nach der Antwort: iOS öffnet die Tastatur nur innerhalb der Geste.
  function typing(on, focus = false) {
    form.classList.toggle('choosing', !on);
    if (!on) input.blur();
    else if (focus && visible()) input.focus({ preventScroll: true });
    scroll();
  }
  function ask(next, placeholder, type = 'text') {
    typing(true);
    step = next;
    input.placeholder = placeholder;
    input.inputMode = type === 'email' ? 'email' : type === 'number' ? 'numeric' : 'text';
    input.autocomplete = type === 'email' ? 'email' : next === 'name' ? 'name' : 'off';
    autoFocus();
  }

  // Eingabefeld sperren, solange im Chat gespielt oder bestätigt wird
  function lock(placeholder) {
    step = 'check';
    typing(false);
    input.placeholder = placeholder;
    input.disabled = true;
  }

  async function askCaptcha(intro = tr('chat.check')) {
    const mine = round;
    if (!played) {
      lock(tr('chat.playFirst'));
      await say(tr('chat.game'));
      if (mine !== round) return;
      const how = await playCaptchaGame(log, { focus: visible() && matchMedia('(hover: hover)').matches });
      if (mine !== round || how === 'gone') return;
      played = true;
      intro = how === 'won' ? tr('chat.afterWin') : tr('chat.afterSkip');
    }
    const r = await getCaptcha();
    if (mine !== round) return;
    input.disabled = false;
    if (!r) {
      await say(tr('chat.offline'));
      return retry();
    }
    captcha = r;
    if (r.type === 'cap') return askCap(intro);
    await say(tr('chat.sum', { intro, sum: r.prompt }));
    ask('captcha', tr('chat.number'), 'number');
  }

  // Add Captcha (Cap, selbst gehostet): Widget als eigene Blase. Bestätigt → die Nachricht geht von selbst raus.
  async function askCap(intro) {
    const mine = round;
    lock(tr('chat.confirm'));
    await say(intro);
    const origin = new URL(captcha.endpoint).origin;
    window.CAP_CUSTOM_WASM_URL = `${origin}/assets/cap_wasm_bg.wasm`; // Löser vom eigenen Server statt CDN
    window.CAP_CUSTOM_HASHWX_URL = `${origin}/assets/hashwx.wasm`;
    try {
      await import('cap-widget');
    } catch {
      input.disabled = false;
      await say(tr('chat.capBroken'));
      return retry();
    }
    if (mine !== round) return;
    const box = document.createElement('div');
    box.className = 'bubble them cap-box';
    const w = document.createElement('cap-widget');
    const attrs = { 'api-endpoint': captcha.endpoint, lang, 'i18n-initial-state': tr('chat.capStart'), 'i18n-verifying-label': tr('chat.capCheck'), 'i18n-solved-label': tr('chat.capOk'), 'i18n-error-label': tr('chat.capError') };
    for (const [k, v] of Object.entries(attrs)) w.setAttribute(`data-cap-${k}`, v);
    const badge = document.createElement('a');
    badge.className = 'cap-badge';
    badge.href = 'https://add-use.ch/?ref=add-captcha';
    badge.target = '_blank';
    badge.rel = 'noopener';
    badge.innerHTML = `<span class="cap-mark" aria-hidden="true"></span>${tr('chat.capBy')} <strong>Add Captcha</strong>`;
    box.append(w, badge);
    log.append(box);
    scroll();
    w.addEventListener('solve', (e) => {
      if (mine !== round) return;
      data.capToken = e.detail.token;
      submit().catch((err) => { console.warn('[chat]', err); busy = false; });
    }, { once: true });
  }

  async function submit() {
    busy = true;
    const r = await sendContact({ ...data, lang, website: form.elements.website.value, captchaToken: captcha?.token, captchaAnswer: data.captchaAnswer, capToken: data.capToken });
    data.capToken = undefined; // gilt nur einmal
    input.disabled = false;
    busy = false;
    const mine = log.querySelectorAll('.bubble.me');
    if (r.ok) {
      note(tr('chat.delivered'));
      await say(r.data.confirmation === false
        ? tr('chat.sent', { name: firstName(), next: NEXT[data.topic] ?? NEXT.hello })
        : tr('chat.sentMail', { name: firstName(), next: NEXT[data.topic] ?? NEXT.hello, mail: data.email }));
      step = 'done';
      typing(false);
      input.placeholder = tr('chat.sentHint');
      return;
    }
    mine[mine.length - 1]?.classList.add('failed');
    const f = r.data.fields ?? {};
    if (f.captcha) return askCaptcha(tr('chat.newSum', { why: reason(r, 'captcha') }));
    if (f.email) { await say(reason(r, 'email')); return ask('email', tr('chat.email'), 'email'); }
    if (f.name) { await say(reason(r, 'name')); return ask('name', tr('chat.yourName')); }
    if (f.message) { await say(reason(r, 'message')); return ask('message', tr('chat.yourMessage')); }
    // Netzfehler, zu viele Anfragen oder Serverfehler: nichts geht verloren, ein neuer Versuch ist möglich
    await say(tr('chat.stillThere', { why: reason(r) }));
    retry();
  }

  async function handle(text, chip) {
    // Nach einem Fehler: egal was kommt, es ist ein neuer Versuch (die Rechenaufgabe gilt nur einmal)
    if (step === 'retry') return askCaptcha(tr('chat.second'));
    if (step === 'talk') return show(bot.reply(text, chip?.id));
    if (step === 'message') { // nur, wenn der Server die Nachricht abgelehnt hat
      if (text.length < 10) return say(tr('chat.tooShort'));
      data.message = text;
      return missing();
    }
    if (step === 'name') {
      if (text.length < 2 || text.length > 80) return say(tr('chat.callYou'));
      data.name = readName(text) ?? text;
      return missing();
    }
    if (step === 'email') {
      if (chip?.id === 'mail:fix') { data.email = suggested; return missing(); }
      if (chip?.id === 'mail:keep') return missing();
      const mail = text.match(/[^\s<>,;]+@[^\s<>,;]+/)?.[0].toLowerCase() ?? '';
      if (!EMAIL.test(mail) || mail.length > 160) return say(tr('chat.badMail'));
      data.email = mail;
      suggested = fixEmail(mail);
      if (suggested) {
        typing(false);
        await say(tr('chat.didYouMean', { mail: suggested }));
        return showChips([{ label: tr('chat.yesMail', { mail: suggested }), id: 'mail:fix' }, { label: tr('chat.noMail'), id: 'mail:keep' }]);
      }
      return missing();
    }
    if (step === 'captcha') {
      if (!/^-?\d+$/.test(text)) return say(tr('chat.onlyNumber'));
      data.captchaAnswer = text;
      return submit();
    }
  }

  async function post(text, chip) {
    if (!text || busy || send.disabled || input.disabled || step === 'done') return false;
    clearChips();
    bubble(text, 'me');
    send.disabled = true;
    try { await handle(text, chip); }
    catch (err) { console.warn('[chat]', err); bubble(tr('chat.broken'), 'them'); }
    finally { busy = false; send.disabled = false; }
    return true;
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || busy || send.disabled || step === 'done') return; // während der Antwort bleibt der Text im Feld
    input.value = '';
    input.style.height = '';
    post(text);
  });
  // Enter sendet, Shift+Enter macht eine neue Zeile; Feld wächst mit
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
  });
  input.addEventListener('input', () => {
    input.style.height = '';
    input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
  });

  function start() {
    log.innerHTML = '';
    data = {};
    round++;
    played = false;
    input.disabled = false;
    captcha = null;
    suggested = null;
    send.disabled = false;
    busy = false;
    bot = createAssistant();
    input.value = '';
const hi = bot.start();
    hi.say.forEach((text) => bubble(text, 'them'));
    step = 'talk';
    input.placeholder = hi.hint;
    typing(hi.text);
    showChips(hi.chips);
  }

  return {
    open() {
      if (step === 'done' || !log.children.length) start();
      if (modal) dialog.showModal();
      autoFocus();
    },
  };
}
