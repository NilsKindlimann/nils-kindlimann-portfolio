// Kontakt als Chat (Nachrichten-App): Nils fragt nacheinander nach Nachricht, Name, E-Mail und
// einer kurzen Prüfung gegen Spam, dann geht alles an POST /api/contact.
// Prüfung: Hope fängt drei Fische (Snake in ASCII, chat-game.js, überspringbar), danach Add Captcha. Ist das nicht eingerichtet, eine Rechenaufgabe.
// Der Server speichert die Nachricht, schickt Nils eine Mail und der Person eine Bestätigung.
import { sendContact, getCaptcha } from './api.js';
import { playCaptchaGame } from './chat-game.js';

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
  let step = 'message';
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
  // Nils «tippt» kurz, dann erscheint seine Antwort
  async function nils(text, delay = 650) {
    const dots = bubble('', 'them', 'typing');
    dots.setAttribute('aria-label', 'Nils schreibt …');
    await new Promise((r) => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : delay));
    dots.remove();
    bubble(text, 'them');
  }
  function ask(next, placeholder, type = 'text') {
    step = next;
    input.placeholder = placeholder;
    input.inputMode = type === 'email' ? 'email' : type === 'number' ? 'numeric' : 'text';
    input.autocomplete = type === 'email' ? 'email' : next === 'name' ? 'name' : 'off';
    autoFocus();
  }

  // Eingabefeld sperren, solange im Chat gespielt oder bestätigt wird
  function lock(placeholder) {
    step = 'check';
    input.placeholder = placeholder;
    input.disabled = true;
  }

  async function askCaptcha(intro = 'Kurzer Check, dass du kein Bot bist:') {
    const mine = round;
    if (!played) {
      lock('Erst kurz spielen …');
      await nils('Letzter Schritt: Zeig mir, dass du kein Bot bist. Hilf Hope, drei Fische zu fangen 🐟');
      if (mine !== round) return;
      const how = await playCaptchaGame(log, { focus: visible() && matchMedia('(hover: hover)').matches });
      if (mine !== round || how === 'gone') return;
      played = true;
      intro = how === 'won' ? 'Hope mag dich. Jetzt noch kurz bestätigen:' : 'Kein Problem. Dann nur kurz bestätigen:';
    }
    const r = await getCaptcha();
    if (mine !== round) return;
    input.disabled = false;
    if (!r) {
      await nils('Mein Server ist gerade nicht erreichbar. Deine Nachricht ist noch da: schick mir kurz ein «nochmal», dann versuche ich es wieder. Oder schreib mir auf LinkedIn.');
      return ask('retry', 'nochmal');
    }
    captcha = r;
    if (r.type === 'cap') return askCap(intro);
    await nils(`${intro} Was gibt ${r.prompt}?`);
    ask('captcha', 'Zahl', 'number');
  }

  // Add Captcha (Cap, selbst gehostet): Widget als eigene Blase. Bestätigt → die Nachricht geht von selbst raus.
  async function askCap(intro) {
    const mine = round;
    lock('Kurz bestätigen …');
    await nils(intro);
    const origin = new URL(captcha.endpoint).origin;
    window.CAP_CUSTOM_WASM_URL = `${origin}/assets/cap_wasm_bg.wasm`; // Löser vom eigenen Server statt CDN
    window.CAP_CUSTOM_HASHWX_URL = `${origin}/assets/hashwx.wasm`;
    try {
      await import('cap-widget');
    } catch {
      input.disabled = false;
      await nils('Die Prüfung lädt gerade nicht. Deine Nachricht ist noch da: schick mir ein «nochmal», dann versuche ich es wieder.');
      return ask('retry', 'nochmal');
    }
    if (mine !== round) return;
    const box = document.createElement('div');
    box.className = 'bubble them cap-box';
    const w = document.createElement('cap-widget');
    const attrs = { 'api-endpoint': captcha.endpoint, lang: 'de', 'i18n-initial-state': 'Ich bin ein Mensch', 'i18n-verifying-label': 'Wird geprüft …', 'i18n-solved-label': 'Bestätigt', 'i18n-error-label': 'Fehler – nochmal tippen' };
    for (const [k, v] of Object.entries(attrs)) w.setAttribute(`data-cap-${k}`, v);
    const badge = document.createElement('a');
    badge.className = 'cap-badge';
    badge.href = 'https://add-use.ch/?ref=add-captcha';
    badge.target = '_blank';
    badge.rel = 'noopener';
    badge.innerHTML = '<span class="cap-mark" aria-hidden="true"></span>Geschützt durch <strong>Add Captcha</strong>';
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
    const r = await sendContact({ ...data, website: form.elements.website.value, captchaToken: captcha?.token, captchaAnswer: data.captchaAnswer, capToken: data.capToken });
    data.capToken = undefined; // gilt nur einmal
    input.disabled = false;
    busy = false;
    const mine = log.querySelectorAll('.bubble.me');
    if (r.ok) {
      note('Zugestellt');
      await nils(r.data.confirmation === false
        ? 'Danke, deine Nachricht ist angekommen! Ich melde mich, wenn es passt.'
        : `Danke ${data.name.split(/\s+/)[0]}! Deine Nachricht ist angekommen, eine Bestätigung ist unterwegs an ${data.email}. Ich melde mich, wenn es passt.`);
      step = 'done';
      input.placeholder = 'Nachricht gesendet';
      return;
    }
    mine[mine.length - 1]?.classList.add('failed');
    const f = r.data.fields ?? {};
    if (f.captcha) return askCaptcha(`${f.captcha} Neue Aufgabe:`);
    if (f.email) { await nils(f.email); return ask('email', 'E-Mail', 'email'); }
    if (f.name) { await nils(f.name); return ask('name', 'Dein Name'); }
    if (f.message) { await nils(f.message); return ask('message', 'iMessage'); }
    // Netzfehler, zu viele Anfragen oder Serverfehler: nichts geht verloren, ein neuer Versuch ist möglich
    await nils(`${r.data.error ?? 'Das hat nicht geklappt.'} Deine Nachricht ist noch da: schick mir ein «nochmal», dann versuche ich es wieder.`);
    ask('retry', 'nochmal');
  }

  async function handle(text) {
    // Nach einem Fehler: egal was kommt, es ist ein neuer Versuch (die Rechenaufgabe gilt nur einmal)
    if (step === 'retry') return askCaptcha('Zweiter Versuch.');
    if (step === 'message') {
      if (text.length < 10) return nils('Erzähl mir ein bisschen mehr (mindestens 10 Zeichen) 🙂');
      data.message = (data.message ? `${data.message}\n` : '') + text;
      if (data.name && data.email) return askCaptcha();
      await nils('Danke! Wie heisst du?');
      return ask('name', 'Dein Name');
    }
    if (step === 'name') {
      if (text.length < 2 || text.length > 80) return nils('Wie darf ich dich nennen? (2–80 Zeichen)');
      data.name = text;
      await nils(`Freut mich, ${text.split(/\s+/)[0]}! An welche E-Mail-Adresse soll ich antworten?`);
      return ask('email', 'E-Mail', 'email');
    }
    if (step === 'email') {
      if (!EMAIL.test(text) || text.length > 160) return nils('Das sieht nicht nach einer E-Mail-Adresse aus. Nochmal?');
      data.email = text.toLowerCase();
      return askCaptcha();
    }
    if (step === 'captcha') {
      if (!/^-?\d+$/.test(text)) return nils('Bitte nur die Zahl 🙂');
      data.captchaAnswer = text;
      return submit();
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text || busy || step === 'done') return;
    input.value = '';
    input.style.height = '';
    bubble(text, 'me');
    send.disabled = true;
    try { await handle(text); }
    catch (err) { console.warn('[chat]', err); bubble('Da ist etwas schiefgelaufen. Schick deine Nachricht bitte nochmal.', 'them'); }
    finally { busy = false; send.disabled = false; }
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
    step = 'message';
    input.value = '';
    input.placeholder = 'iMessage';
    bubble('Hey 👋 Schön, dass du vorbeischaust. Worum geht es? Projekt, Job oder einfach Hallo – schreib mir hier.', 'them');
  }

  return {
    open() {
      if (step === 'done' || !log.children.length) start();
      if (modal) dialog.showModal();
      autoFocus();
    },
  };
}
