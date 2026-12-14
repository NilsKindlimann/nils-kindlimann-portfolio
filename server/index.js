// Startpunkt des Servers: Datenbank vorbereiten, dann API und Website auf PORT ausliefern.
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createDb } from './db.js';
import { createMailer } from './mailer.js';
import { createCap } from './cap.js';

const port = Number(process.env.PORT ?? 3000);
const db = createDb();

// Beim Start auf die Datenbank warten (in Coolify kann sie ein paar Sekunden später bereit sein)
for (let i = 1; ; i++) {
  try {
    await db.migrate();
    break;
  } catch (e) {
    if (i >= 10) throw e;
    console.warn(`Datenbank noch nicht bereit (${e.message}), neuer Versuch in 3 s …`);
    await new Promise((r) => setTimeout(r, 3000));
  }
}

const mailer = createMailer();
if (!mailer) console.warn('SMTP nicht eingerichtet: Kontaktnachrichten werden nur gespeichert, keine Mails.');
const cap = createCap();
if (!cap) console.warn('Add Captcha (CAP_ENDPOINT/CAP_SECRET) nicht eingerichtet: Rechenaufgabe als Ersatz.');
const app = createApp({ db, mailer, cap, distDir: fileURLToPath(new URL('../dist', import.meta.url)) });
const server = app.listen(port, () => console.log(`Server läuft auf http://localhost:${port}`));

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => server.close(() => db.end().then(() => process.exit(0))));
}
