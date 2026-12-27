# Nils Kindlimann, Media Engineer – Portfolio

**Live:** https://nkstudios.ch

Interaktives 3D-Portfolio aus der Ich-Perspektive am Schreibtisch. Jeder Gegenstand auf dem Tisch öffnet einen Teil des Portfolios: Der Monitor zeigt die Arbeiten, das MacBook Skills und Lebenslauf, das iPhone den Kontakt, die Skizzenbücher die Galerie. Das Fenster zeigt das Live-Wetter in Zürich, und die Katze lässt sich streicheln. Wer länger bleibt, bekommt eine kleine Geschichte quer über den Tisch (Quest «Wo ist Hope?») und kann eine gezeichnete Notiz an die Pinnwand kleben.

Projekt im Modul **Interaktive Medien V** (FHGR, Multimedia Production, HS26), Einzelarbeit.
Dokumentation: [Projektplan](docs/projektplan.md) · [Devlog](docs/devlog.md) (laufend, neueste oben) · [Deployment](docs/deploy.md) · [Blender-Szene](blender/README.md)

![Übersicht am Desktop](docs/img/screens/uebersicht.jpg)

## Projektidee
Ein Portfolio ist meist eine Liste von Bildern. Hier steht man stattdessen an meinem Schreibtisch und entdeckt die Inhalte über die Gegenstände, mit denen sie entstehen. **Fragestellung:** Wie lässt sich ein persönliches Portfolio als begehbarer 3D-Raum gestalten, der schnell lädt, auf Desktop und Handy verständlich bleibt und ein eigenes Backend hat?

| Gegenstand | Inhalt | Interaktion |
|---|---|---|
| Monitor | Arbeiten: eigene Websites und Videos | Browser mit Tabs; Add Motion läuft live im Monitor, ANK Studios als Bild (die Seite verbietet das Einbetten), Videos aus der Datenbank; Tab «Arcade» mit zwei eigenen Spielen (Snake, Easy Ease) |
| MacBook | Skills & Lebenslauf | macOS im Stil des iPhones: Menüs, Finder, Lebenslauf, Software-Widget, `skills.js`, Terminal, Suche, Nachrichten, heller und dunkler Modus; jedes Element führt irgendwohin ([Audit](docs/macos-audit.md)) |
| iPhone | Kontakt & Socials | iOS in HTML: Sperrbildschirm, zwei Home-Seiten, Nachrichten (Kontakt-Chat mit dem «Assistenten von Nils», Spam-Schutz als kleines ASCII-Spiel mit Hope), NK Reels (sechs Videos, Doppeltipp = Like), Kamera, Fotos mit den Skizzen |
| Skizzenbücher | Galerie: drei echte Skizzenbücher (Scans) | blättern per Wischen/Ziehen, jeder Scan ist eine Doppelseite |
| Visitenkarte | Über mich (QR-Code zur Website) | mit Schwung drehen |
| Fenster | Live-Wetter Zürich | Ausblick nach Jahreszeit, Wetter und Tageszeit; Vorhang ziehen |
| Lampe | Licht | an/aus, Tag/Nacht nach Zürcher Uhrzeit |
| Katze | Easter Egg | streicheln; Zähler über alle Besucher |
| Notizblock | Gästebuch | Stift nehmen, auf den obersten Zettel zeichnen, ankleben |
| Pinnwand | freigegebene Notizen | Zettel abnehmen, verschieben, gross lesen; eigene Notizen hängen sofort, aber nur auf dem eigenen Gerät; öffentlich erst nach Freigabe |

**Quest «Wo ist Hope?»** ([`src/quest.js`](src/quest.js), Szene in [`src/hope-trail.js`](src/hope-trail.js)): Eine kleine Schnitzeljagd über mehrere Gegenstände.
1. **Verschwunden:** Nach rund 50 Sekunden verschwindet Hope. Ihre Matte ist leer, kurz danach brummt das iPhone: Mira, die auf Hope aufpasst, fragt, ob sie noch da ist.
2. **Licht aus:** Hope hat in Katzenminze gewühlt. Bei ausgeschalteter Lampe leuchten ihre Pfotenabdrücke über den Tisch bis zu den Skizzenbüchern.
3. **Skizzenbuch:** Im obersten Buch ist sie über eine Doppelseite gelaufen und hat ihren Halsband-Anhänger verloren, mit Tracker-Nummer.
4. **«Wo ist?» im MacBook:** Die Nummer ortet sie beim Bücherregal (Raumplan), «Ton abspielen» lässt sie miauen; ein «Miau!» zeigt an, in welcher Richtung sie ist.
5. **Leckerli und Beweisfoto:** Im dunklen Regal (am Handy im Katzenbaum davor) glänzen zwei Augen. Ein Leckerli aus der Dose auf der Matte lockt Hope hervor. Mit der Kamera-App des iPhones (Sucher schwenken) Hope fotografieren und Mira schicken. Hope springt zurück auf ihre Matte, und wer das Foto selbst geschickt hat, erfährt, als wievielte Person (Zähler im Backend).

**Fünf Zwischenszenen** ([`src/hope-scenes.js`](src/hope-scenes.js), Fahrplan: [`docs/quest-roadmap.md`](docs/quest-roadmap.md)) erzählen die wichtigen Momente wie im Film: leere Matte, Pfotenspur, zwei Augen im Regal, Hope kommt hervor, Heimkehr. Es gibt keine Schnitte: Die Kamera fährt vom aktuellen Blick in die Szene und wieder zurück ([`src/film-camera.js`](src/film-camera.js)). Eine Szene startet nur am freien Tisch, nie während man einen Gegenstand anschaut, und lässt sich überspringen, ohne dass etwas verloren geht. Hopes Weg berechnet der Code zur Laufzeit um alles herum, was auf dem Tisch steht.

**Zeitplan** ([`src/story-clock.js`](src/story-clock.js)): Die Geschichte dauert rund fünf Minuten plus Szenen. Wer schneller ist, kommt schneller weiter. Wer nichts tut, bekommt von Mira pro Stufe zwei Tipps, danach hilft sich die Geschichte selbst weiter. So sehen alle das Ende. Fortschritt nur in `localStorage`, im Mac-Menü (Pfote) zurücksetzbar.

**Einstieg:** Das Ladebild mit dem NK-Logo füllt sich mit dem echten Fortschritt und wird zum Bildschirmschoner des MacBooks. Die Kamera fährt aus dem Bildschirm heraus an den Tisch, während der Mac-Schreibtisch erscheint (überspringbar).

**Zwei Layouts:** Am Desktop sieht man den ganzen Tisch, Hover hebt Objekte hervor, ein Klick fährt heran. Zieht man an einer leeren Stelle (oder mit A/D, Q/E, Trackpad, Randknöpfen), dreht man sich wie auf einem Drehstuhl im ganzen Zimmer um. Am Handy steht man näher am Tisch und schaut sich mit dem Bewegungssensor (360°) oder per Wischen um; ein Tipp wählt immer genau ein Objekt, auch knapp daneben.

## Screenshots
| | |
|---|---|
| ![Monitor mit Websites](docs/img/screens/monitor.jpg) | ![MacBook mit Lebenslauf](docs/img/screens/macbook.jpg) |
| Monitor: Video-Projekte im Browser-Tab | MacBook: Lebenslauf und Software-Widget |
| ![Arcade](docs/img/screens/arcade.jpg) | ![NK Reels](docs/img/screens/reels.jpg) |
| Monitor: Arcade mit Snake und Easy Ease | iPhone: NK Reels mit echten Likes |
| ![iPhone mit Apps](docs/img/screens/handy-kontakt.jpg) | ![Handy-Layout](docs/img/screens/mobile.jpg) |
| iPhone: Mira fragt nach Hope | Handy-Layout mit Wischen/Bewegung |
| ![Gästebuch](docs/img/screens/gaestebuch.jpg) | ![Leuchtende Pfoten](docs/img/screens/pfoten.jpg) |
| Gästebuch: auf dem Notizblock zeichnen | Quest: Licht aus, Hopes Pfoten leuchten |

![Umdrehen am Desktop: Sofa mit Fenstertür und die Bilderwand](docs/img/screens/drehstuhl.jpg)

![Einmal rundherum: das Zimmer am Handy in acht Blicken](docs/img/screens/raum-360.jpg)

Ältere Stände und Concept Art liegen in [`docs/img/`](docs/img/).

## Technologien
- **Frontend:** HTML, CSS, JavaScript (ES-Module), Vite
- **3D:** three.js r187 (WebGL), eigene Shader (Katzenfell als Shell-Fur, Lichtstrahlen, Dampf), Homografie (`matrix3d`), um echtes HTML auf die Bildschirme zu legen
- **Blender:** Szene zusammengestellt, Ambient Occlusion gebacken, Export als glTF mit Meshopt + WebP (gltf-transform), eigene Python-Skripte für Web- und Handy-Version
- **Backend:** Node.js 22 (Express 5) + PostgreSQL 17: REST-API, Kontakt mit Captcha, Rate-Limit und Mails (nodemailer), Streichel-Zähler
- **API:** Open-Meteo (Live-Wetter Zürich, ohne Key)
- **Betrieb:** Docker, GitHub Actions (Test + Image), Coolify auf eigenem Hetzner-Server, Domain nkstudios.ch
- **Tests:** `node --test` (92 Tests: API, Validierung, Captcha, Mailer, Quest, Zwischenszenen, Hopes Sprünge, Gästebuch, Spiele, Terminal, Skizzenbuch)

## Setup
```bash
npm install
cp .env.example .env   # lokale Einstellungen (wird nicht committet)
npm run db:up          # PostgreSQL lokal in Docker (Port 5433)
npm run dev:api        # Node-Server mit API: http://localhost:3000
npm run dev            # Website mit Hot Reload, leitet /api an den Server weiter
npm test               # Tests (ohne Datenbank)
npm run build          # Produktion: dist/
```
Ohne laufenden Server funktioniert die Website trotzdem: Videos kommen dann aus `src/content.js`, der Kontakt-Chat meldet einen Fehler.

Nützliche URL-Parameter: `?debug` (Bildrate, Zeichenaufrufe, Texturen), `?zeit=22:30` (Uhrzeit simulieren), `?lite` / `?full` (Handy- bzw. Desktop-Szene erzwingen), `?fur=0` (Katzenfell aus), `?alt` (alte, gecodete Szene), `?quest=0…5|reset` (Quest-Stufe setzen), `?cut=1…5` (Zwischenszene abspielen), `?tempo=6` (Quest schneller), `?q=high|medium|low` (Bildqualität erzwingen), `?fx=ao:0` (einzelne Effekte ausschalten), `?intro=0` (ohne Kameraflug am Anfang), `?liste` (alle Inhalte als normale Seite ohne 3D; erscheint von selbst, wenn WebGL fehlt).

## Aufbau
```
src/            Frontend: Szene, Kamera, Objekte, Inhalte, Chat, macOS/iOS-Oberflächen
src/games/      Arcade: Snake und Easy Ease (Logik getrennt vom Zeichnen, darum testbar)
src/models/     Laden der Blender-Szene, Deko, Katze, Skizzenbücher, Effekte
server/         Express-App, Datenbank, Captcha, Validierung, Mails
blender/        Skripte für Szene, Web-Export, Handy-Version, Deko (Blender-Dateien nicht im Git, zu gross)
scripts/sketches/  Skizzenbücher zuschneiden: Papier und Falz erkennen, drehen, Kontrast, Web-Export
public/         Modelle (.glb), Reels, Visitenkarte, Fensterbilder, Skizzen, Vorschaubilder, admin.html (Freigabe Gästebuch)
test/           Tests
docs/           Projektplan, Devlog, Deployment, Bilder
```

## Backend
| Endpunkt | Zweck |
|---|---|
| `GET /api/health` | Server und Datenbank erreichbar? |
| `GET /api/videos` | Video-Projekte für den Monitor (Tabelle `videos`) |
| `GET /api/captcha` | sagt, welche Prüfung gilt: Add Captcha oder als Ersatz eine signierte Rechenaufgabe (HMAC, 10 min gültig, nur einmal verwendbar) |
| `POST /api/contact` | Nachricht aus dem Kontakt-Chat (Tabelle `messages`): Validierung, Captcha, Honeypot, max. 5 pro 10 min und IP, Mail an mich + Bestätigung |
| `GET /api/cat`, `POST /api/cat/pet` | Wie oft die Katze gestreichelt wurde, über alle Besucher (Tabelle `counters`) |
| `POST /api/hope/found` | Quest gelöst: zählt mit und meldet, als wievielte Person man Hope gefunden hat (Tabelle `counters`) |
| `GET /api/reels/likes`, `POST`/`DELETE /api/reels/:id/like` | Likes der NK Reels, über alle Besucher (Tabelle `counters`), max. 40 pro 10 Min. und IP |
| `GET /api/messages` | Nachrichten lesen, nur mit `ADMIN_TOKEN` |
| `POST /api/notes` | Gästebuch: gezeichnete Notiz einreichen (Tabelle `notes`, Status `pending`), max. 4 pro 10 Min. pro IP |
| `GET /api/notes` | Freigegebene Notizen für die Pinnwand (neueste 40) |
| `GET /api/admin/notes?status=…`, `POST`/`DELETE /api/admin/notes/:id` | Notizen freigeben, ablehnen, löschen, nur mit `ADMIN_TOKEN` |

**Gästebuch freigeben:** `/admin.html` öffnen und das `ADMIN_TOKEN` eingeben (bleibt nur in diesem Tab gespeichert). Öffentlich sind nur freigegebene Notizen. Ist SMTP eingerichtet, kommt bei jeder neuen Notiz eine Mail.

**Assistent im Kontakt-Chat** ([`src/assistant.js`](src/assistant.js)): ein regelbasierter Chatbot ohne KI und ohne API. Er plaudert zuerst, erkennt rund 40 Themen an Stichwörtern, lässt Antworten antippen (die Tastatur erscheint nur, wenn ein eigener Text gefragt ist) und stellt je nach Anliegen passende Rückfragen. Vor dem Abschicken zeigt er die ganze Nachricht. Er sagt offen, dass er ein Bot ist und was er nicht weiss. Das Geplauder bleibt im Browser, nur die fertige Nachricht geht an den Server. Betreff und Bestätigungsmail passen zum Thema.

**Spam-Schutz im Kontakt-Chat:** Zuerst hilft man Hope, drei Fische zu fangen (Snake in ASCII, [`src/chat-game.js`](src/chat-game.js), überspringbar), dann ein Häkchen bei **Add Captcha**, der selbst gehosteten [Cap](https://capjs.js.org/)-Instanz von Add Use. Das Spiel ist nur Spass; sicher ist erst die Prüfung auf dem Server ([`server/cap.js`](server/cap.js)): Jedes Token gilt einmal, ohne gültiges Token wird nichts gespeichert.

Schema: [`server/schema.sql`](server/schema.sql). Zugangsdaten nur als Umgebungsvariablen (Coolify), nie im Repo; Abfragen mit Prepared Statements. Deployment: [docs/deploy.md](docs/deploy.md).

## Prozess
Skizze → Greybox mit Grundformen in three.js → Concept Art (Licht, Stimmung) → Blender-Szene mit echten Modellen → gebackene Web-Version → Feinschliff am Handy. Jeder Schritt ist im [Devlog](docs/devlog.md) mit Datum, Entscheid und Problem festgehalten.

![Skizze der Szene](docs/img/skizze-desk.jpg)

## Gestaltung
**Leitidee:** Die Seite soll sich wie mein Schreibtisch am Abend anfühlen: warm, ruhig, persönlich. Die Gegenstände sind die Navigation, die Oberfläche hält sich zurück.

| Concept A: warmer Abend | Concept C: Nachtstudio |
|---|---|
| ![Concept A](docs/img/concept/concept-a-warm-abend.jpg) | ![Concept C](docs/img/concept/concept-c-nacht.jpg) |

- **Erst die Richtung, dann die Modelle:** Ein erster Look direkt im Code fühlte sich nicht nach mir an und wurde verworfen. Danach entstanden drei Concept-Bilder derselben Szene (mit ChatGPT): warmer Abend, skandinavisches Tageslicht, Nachtstudio. Entscheid: A als Hauptlook, C als Nachtversion.
- **Farben:** Beige Wände, dunkles Holz und Leinen als ruhige Basis, dazu Terrakotta, Creme und Salbei bei Büchern und Deko. Die Oberfläche übernimmt das: Creme (`#f4efe6`) auf dunklem Braun (`#1b1714`), warmes Gelb (`#e0a04a`) als Akzent.
- **Licht als Erzähler:** Die Lampe setzt den warmen Mittelpunkt, das Fenster folgt Tageszeit und Wetter in Zürich. Ist die Lampe aus, tragen Mondlicht und Bildschirme die Szene. In der Quest wird das Licht selbst zum Werkzeug, weil Hopes Pfoten nur im Dunkeln leuchten.
- **Kamera:** Blick aus der Sitzposition statt von oben, damit man am Tisch sitzt und nicht auf ein Modell schaut. Am Handy steht man näher, weil die Gegenstände sonst zu klein zum Antippen sind.
- **Schrift:** Systemschrift für die Oberfläche: schnell, gut lesbar, und iPhone und MacBook wirken dadurch vertraut. Nur die Projekte und Skizzen dürfen laut sein.
- **Interaktion:** Ein Gegenstand reagiert zuerst (Umriss, Licht, Bewegung), dann fährt die Kamera heran. Der Weg zurück ist immer gleich: Knopf, Esc oder Browser-Zurück. iPhone und MacBook folgen bekannten Mustern von Apple, damit niemand etwas lernen muss.
- **Realistisch, aber leicht:** Für Holz, Leder, Leinen, Putz, Stein oder Messing gelten überall dieselben Regeln ([`src/models/finish.js`](src/models/finish.js)). Maserung und Rauheit kommen aus wenigen kleinen, gemeinsam genutzten Texturen statt aus Foto-Texturen pro Modell. Spiegelungen stammen aus dem eigenen Raum, das weiche Licht im Zimmer ist in Blender gebacken.
- **Bildeffekte nach Leistung:** Umgebungsverdeckung, Licht im Dunst und Bewegungsunschärfe (nur bei Kamerafahrten) laufen am Desktop. Das Handy bekommt eine leichte Stufe, langsame Rechner schalten von selbst zurück ([`src/quality.js`](src/quality.js)).
- **Comic-Effekte:** Handgezeichnete Wörter wie «KLICK», «PRRR» oder «FLIPP» und eine rote 1 am iPhone geben Rückmeldung direkt am Gegenstand.
- **Der Raum gehört dazu:** Man kann sich am Handy und am Desktop im ganzen Zimmer umdrehen. Der Tisch darf verspielt sein, der Rest ist ruhig: getäfelte Wände, Fischgrätparkett, wenige Möbel, eigene Zeichnungen in grossen Rahmen und eine Fenstertür mit Blick auf Zürich.
- **Zugänglichkeit:** weniger Bewegung bei `prefers-reduced-motion`, Bedienung per Tastatur, alle Inhalte auch ohne 3D (`?liste`).

| Abend, Lampe an | Nacht, Lampe aus |
|---|---|
| ![Abend](docs/img/stand-palette-abend.jpg) | ![Nacht](docs/img/stand-palette-nacht.jpg) |

Die beiden unteren Bilder sind ein Zwischenstand vom 12.12.2026, noch mit einfachen Formen. Den heutigen Stand zeigen die [Screenshots](#screenshots).

## Nutzertests
Während der Entwicklung haben Freunde, Mitstudierende und auch Eltern die Seite ausprobiert (informelle Tests, kein Coaching). Aus ihren Rückmeldungen kamen wichtige Entscheide:

| Rückmeldung | Was ich geändert habe |
|---|---|
| Bedienung am Handy: das wichtigste Thema der Tests | Zwei Arten, sich umzuschauen: Handy bewegen oder wischen. Man wählt beim Start und kann jederzeit umschalten |
| Es dürfte mehr sein als nur ein Portfolio | Hope verschwindet, und die Suche nach ihr führt über mehrere Gegenstände (Quest «Wo ist Hope?») |
| Reels auf dem Handy gewünscht | App «NK Reels» mit sechs eigenen Videos, Doppeltipp und echten Likes |
| Alles, was man sieht, soll auch anklickbar sein | Jedes Element in iPhone und MacBook führt irgendwohin; Attrappen wurden entfernt ([Audit](docs/macos-audit.md)) |

## Learnings
- **Performance ist am Handy die eigentliche Design-Aufgabe.** Die Blender-Szene hatte entpackt ≈ 700 MB Texturen; iOS Safari brach das Laden still ab. Lösung: eigene Handy-Szene (`desk-scene-mobile.glb`), einfarbige Texturen als Materialfarbe, kleinere Selbstverschattung, Grafikspeicher ≈ 146 → 89 MB (Stand vor der letzten Runde; seither lädt die Handy-Szene nochmals weniger Texturen). Messen (`?debug`) statt schätzen.
- **Zeichenreihenfolge schlägt Polygonzahl.** Das Katzenfell kostete Bildrate nicht wegen der Eckpunkte, sondern weil jede Schicht voll beleuchtet wurde. Aussen zuerst zeichnen → verdeckte Pixel fallen durch den Tiefentest.
- **Echtes HTML in 3D:** Bildschirme sind eine Canvas-Textur; in der Nahansicht liegt echtes HTML per CSS-`matrix3d` exakt auf denselben vier Ecken. Dafür müssen die Bildflächen auf den Millimeter stimmen.
- **Touch braucht andere Regeln als die Maus:** Trefferflächen nur um sichtbare Teile, Toleranzring für Finger, `touch-action: none`, damit Safari Wischen nicht als Scrollen nimmt; die Erlaubnis für den Bewegungssensor darf nur nach einem Antippen kommen.
- **Geschichte statt Liste:** Eine Schnitzeljagd verbindet die Gegenstände (Handy → Lampe → Skizzenbuch → MacBook → Kamera) und gibt einen Grund, alles anzufassen. Wichtig war, dass jede Stufe auch ohne Anleitung lösbar bleibt und nichts blockiert.
- **Moderation gehört zum Mitmachen:** Das Gästebuch speichert Striche statt Bilder (prüfbar, klein), nichts ist öffentlich vor der Freigabe, und eigene Notizen sieht man trotzdem sofort, aber nur lokal.
- **Kleine PRs, ein Thema pro Branch,** automatische Tests und Image-Build bei jedem Merge: Das hat Rückschritte schnell sichtbar gemacht.

## Schwierigkeiten
- iPhone zeigte nach dem Go-live die alten Modelle (Grafikspeicher) → leichte Handy-Szene, Rückfall auf gecodete Modelle bleibt.
- Vereinfachen in Blender zerriss UVs (glitchender Tisch) → nur noch sehr schwere Meshes, sanft.
- Fensterglas und Orchidee backten schwarz bzw. falsch → Glas im Export entfernt, Orchidee mit Farbe pro Fläche.
- Schnurrhaare lösten sich in Animationen von der Schnauze → an die Haut geskinnt, mit eigener Feder-Physik.
- Trefferbox des Monitors reichte ins Regal → Box nur noch um sichtbare Teile, mit Trefferkarte geprüft.
- Automatischer Deploy aus GitHub Actions ist noch nicht verbunden (Token in Coolify fehlt); Deploy per «Redeploy» in Coolify.
- Grenzen: In eingebetteten fremden Websites lässt sich der eigene Mauszeiger nicht setzen; das Fell zeigt aus nächster Nähe Stufen.

## Eigenleistung und KI-Einsatz
- **Eigen:** Konzept, Skizze, Objekt-Mapping, Art Direction, Auswahl und Anordnung der Modelle in Blender, alle Inhalte (Websites, Videos, Skizzen, Texte, Fotos der eigenen Katze als Vorlage), Tests am Gerät, Entscheide.
- **KI:** Code, Shader und Blender-Skripte entstanden mit Claude Code (Blender über MCP) nach meinen Vorgaben und Rückmeldungen; jeder Schritt ist im Devlog und in den PRs nachvollziehbar. Die Concept-Bilder entstanden mit ChatGPT. Die Fensterbilder und die Hintergrundbilder des MacBooks (Blick über die Zürcher Altstadt in Jahreszeit × Wetter × Tag/Nacht) sind mit Gemini aus einem Grundbild abgeleitet.
- **Nicht eigen:** die 3D-Modelle (siehe unten), three.js und die npm-Pakete.

## Ressourcen
**3D-Modelle** (alle von [BlenderKit](https://www.blenderkit.com/), Lizenz *Royalty Free*, ausser vermerkt; für die Website vereinfacht und neu texturiert):
1920s Wooden Office Desk (Mad Lobster Workshop) · Antique Bookcase (EN.Art) · Apple MacBook Pro 14 M4 (Yevheniy Romanenko) · Apple Studio Display (Ilyas Nugraha) · Bell Portable Moss Table Lamp (Vicky Nguyen) · Iphone 17 Pro Max (Seatla Morake) · White Cat Animated AAA (Kasit Studio) · Speckled Ceramic Mug (Ilyas Nugraha) · Snake Plant (Oliver Kučera) · Classical Window (Dal Roron) · Curtain Parametric (Joris LM) · Cutting Mat (Ahmed Salah El-Din) · Modern USM Bedside table (Bollengier Loris) · Classic Interior Door (Cambur theGrey) · Bonsai Pine (Hemase Adamik) · Individual Book Collection 1 (Maiz Abloh) · Binder Notebook (Poly Haven, CC0)

**Daten und Bibliotheken**
- Wetterdaten: [Open-Meteo.com](https://open-meteo.com/), CC BY 4.0 (Quellenangabe auch im Fenster-Panel)
- [three.js](https://threejs.org/) r187 · [Vite](https://vite.dev/) · [Express](https://expressjs.com/) · [node-postgres](https://node-postgres.com/) · [Nodemailer](https://nodemailer.com/) · [Cap](https://capjs.js.org/) (Captcha-Widget) · [gltf-transform](https://gltf-transform.dev/)
- [Blender](https://www.blender.org/) 5.2, BlenderKit-Add-on
