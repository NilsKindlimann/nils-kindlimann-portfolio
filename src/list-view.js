// Ansicht ohne 3D (?liste, kein WebGL, WebGL-Start scheitert): alle Inhalte als normale, scrollbare Seite.
// Der Kontakt-Chat funktioniert auch hier.
import { SECTIONS, CV, LINKS } from './content.js';
import { createChat } from './chat.js';
import { loaderOff } from './loader.js';
import { LIVE, lang, tr } from './i18n.js';
import { nameOf, switchLang } from './lang-choice.js';

const $ = (s) => document.querySelector(s);

export function showList(why) {
  const fb = $('#fallback');
  // intro = false: der erste Absatz erklärt nur das 3D-Gerät («Tabs auf dem Monitor …») und fällt hier weg
  const part = (id, intro = true) => `<section><h2>${SECTIONS[id].title}</h2>${intro ? SECTIONS[id].html : SECTIONS[id].html.replace(/<p>.*?<\/p>/s, '')}</section>`;
  fb.innerHTML = `
    <nav class="fb-langs" aria-label="${tr('page.language')}">${LIVE.map((c) => `<button type="button" lang="${c}" data-lang="${c}"${c === lang ? ' aria-current="true"' : ''}>${nameOf(c)}</button>`).join('')}</nav>
    <header class="fb-head">
      <h1>${CV.name}</h1>
      <p class="fb-role">${CV.role} · ${CV.place}</p>
      <p class="fb-why">${why}</p>
    </header>
    <section><h2>${tr('page.about')}</h2><p>${CV.about}</p>${SECTIONS.card.html}</section>
    ${part('monitor', false)}
    ${part('macbook', false)}
    ${part('phone')}
    <footer><p><a href="${LINKS.github}/nils-kindlimann-portfolio" target="_blank" rel="noopener">${tr('page.code')}</a></p></footer>`;
  fb.hidden = false;
  document.body.classList.add('no-webgl');
  loaderOff();
  const dlg = $('#contact');
  const chat = createChat(dlg);
  fb.addEventListener('click', (e) => {
    if (e.target.closest('[data-contact]')) chat.open();
    const to = e.target.closest('[data-lang]')?.dataset.lang;
    if (to && to !== lang) switchLang(to);
  });
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
}
