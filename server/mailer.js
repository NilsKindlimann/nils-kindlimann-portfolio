// Mails zum Kontaktformular über SMTP (Zugangsdaten nur als Umgebungsvariablen in Coolify, nie im Code):
//  1) Benachrichtigung an CONTACT_TO, «Antworten» geht direkt an die Person
//  2) Bestätigung an die Person
// Ohne SMTP-Variablen ist der Versand aus; die Nachricht landet trotzdem in der Datenbank.
import nodemailer from 'nodemailer';

export function createMailer(env = process.env, { transport } = {}) {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS, CONTACT_TO } = env;
  const port = Number(env.SMTP_PORT ?? 465);
  const from = env.CONTACT_FROM || SMTP_USER;
  if (!transport && (!SMTP_HOST || !CONTACT_TO || !from)) return null;
  if (!transport && SMTP_USER && !SMTP_PASS) return null; // Login ohne Passwort: noch nicht eingerichtet, nicht versuchen
  const tx = transport ?? nodemailer.createTransport({
    host: SMTP_HOST, port, secure: port === 465, auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined, // ohne Login nur für lokale Test-Postfächer (Mailpit)
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
  });
  const site = env.SITE_URL || 'https://nkstudios.ch';

  return {
    async notify({ name, email, message }) {
      await tx.sendMail({
        from: `"Portfolio nkstudios.ch" <${from}>`,
        to: CONTACT_TO,
        replyTo: `"${name.replace(/"/g, '')}" <${email}>`,
        subject: `Neue Nachricht von ${name}`,
        text: [`Neue Nachricht über ${site}`, '', `Name: ${name}`, `E-Mail: ${email}`, '', message, '', '— Mit «Antworten» geht die Mail direkt an die Person.'].join('\n'),
      });
    },
    // Kurzer Hinweis an Nils: neue Gästebuch-Notiz wartet auf Freigabe
    async notifyNote({ id }) {
      await tx.sendMail({
        from: `"Portfolio nkstudios.ch" <${from}>`,
        to: CONTACT_TO,
        subject: 'Neue Notiz wartet auf Freigabe',
        text: [`Jemand hat auf ${site} eine Notiz gezeichnet (Nr. ${id}).`, '', `Freigeben oder ablehnen: ${site.replace(/\/$/, '')}/admin.html`].join('\n'),
      });
    },
    async confirm({ name, email, message }) {
      const first = name.split(/\s+/)[0] || name;
      await tx.sendMail({
        from: `"Nils Kindlimann" <${from}>`,
        to: email,
        subject: 'Deine Nachricht ist angekommen',
        text: [
          `Hallo ${first}`, '',
          'Danke für deine Nachricht über mein Portfolio. Sie ist bei mir angekommen.',
          'Ich lese alles selbst und melde mich, wenn es passt.', '',
          'Deine Nachricht:', ...message.split('\n').map((l) => `> ${l}`), '',
          'Liebe Grüsse', 'Nils Kindlimann', 'Media Engineer', site,
        ].join('\n'),
      });
    },
  };
}
