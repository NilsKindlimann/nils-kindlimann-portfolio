# Nils Kindlimann, Media Engineer – Portfolio

Interaktives 3D-Portfolio aus der Ich-Perspektive am Schreibtisch. Jeder Gegenstand auf dem Tisch öffnet einen Teil des Portfolios: der Monitor die Arbeiten, das MacBook Skills und CV, das Smartphone den Kontakt, die Skizzenbücher eine Fotogalerie.

Projekt im Modul **Interaktive Medien V** (FHGR, Multimedia Production, HS26).

> 🚧 In Arbeit – Abgabe 08.01.2027. Stand und Fortschritt: [Projektplan](docs/projektplan.md) · [Devlog](docs/devlog.md)

## Projektidee
- **Desk-POV:** Die Kamera schaut auf einen Schreibtisch. Hover hebt Objekte hervor, ein Klick fährt heran und öffnet den Inhalt.
- **Zwei Layouts:** Desktop (ganzer Tisch) und Mobile (angepasster Ausschnitt, Touch).
- **Eigenes Backend:** Projekte und Galerie kommen aus einer Datenbank, das Kontaktformular speichert Nachrichten.

| Objekt | Inhalt |
|---|---|
| Monitor | Portfolio-Arbeiten & Websites |
| MacBook | Skillset & CV |
| Smartphone | Kontakt & Socials |
| Skizzenbücher | Fotogalerie |
| Visitenkarte | Kurz-Intro |

## Technologien
- HTML, CSS, JavaScript (Vite)
- three.js (WebGL), Blender (Modelle, gebackenes Licht, glTF)
- Node.js + PostgreSQL (REST-API, Kontaktformular, Admin) auf eigenem Server (Hetzner)
- Open-Meteo API (Live-Wetter Zürich im Fenster, ohne Key)
- GitHub REST API

## Setup
```bash
npm install
cp .env.example .env   # lokale Einstellungen (wird nicht committet)
npm run db:up          # PostgreSQL lokal in Docker (Port 5433)
npm run dev:api        # Node-Server mit API: http://localhost:3000
npm run dev            # Website mit Hot Reload, leitet /api an den Server weiter
npm test               # API- und Validierungstests (ohne Datenbank)
npm run build          # Produktion: dist/
```
Ohne laufenden Server funktioniert die Website trotzdem; Videos kommen dann aus `src/content.js`, das Kontaktformular meldet einen Fehler.

## Backend
Node.js (Express) + PostgreSQL in `server/`. Derselbe Server liefert in Produktion auch die gebaute Website aus.

| Endpunkt | Zweck |
|---|---|
| `GET /api/health` | Server und Datenbank erreichbar? |
| `GET /api/videos` | Video-Projekte für den Monitor (Tabelle `videos`) |
| `POST /api/contact` | Kontaktformular aus der Mail-App im Handy (Tabelle `messages`), mit Validierung, Spam-Schutz und Rate-Limit |
| `GET /api/cat`, `POST /api/cat/pet` | Wie oft die Katze schon gestreichelt wurde, über alle Besucher (Tabelle `counters`) |
| `GET /api/messages` | Nachrichten lesen, nur mit `ADMIN_TOKEN` |
| `POST /api/notes` | Gästebuch: gezeichnete Notiz einreichen (Tabelle `notes`, Status `pending`), max. 4 pro 10 Min. pro IP |
| `GET /api/notes` | Freigegebene Notizen für die Pinnwand (neueste 40) |
| `GET /api/admin/notes?status=…`, `POST`/`DELETE /api/admin/notes/:id` | Notizen freigeben, ablehnen, löschen, nur mit `ADMIN_TOKEN` |

**Gästebuch freigeben:** `/admin.html` öffnen und das `ADMIN_TOKEN` eingeben (bleibt nur in diesem Tab gespeichert). Öffentlich sind nur freigegebene Notizen. Ist SMTP eingerichtet, kommt bei jeder neuen Notiz eine Mail.

Schema: [`server/schema.sql`](server/schema.sql). Deployment über Coolify auf Hetzner: [docs/deploy.md](docs/deploy.md).

## Prozess
![Skizze der Szene](docs/img/skizze-desk.jpg)

## Screenshots
_Folgen._

## Learnings · Schwierigkeiten · Ressourcen
_Werden laufend im [Devlog](docs/devlog.md) gesammelt und hier zur Abgabe zusammengefasst._

**Ressourcen**
- Wetterdaten: [Open-Meteo.com](https://open-meteo.com/), Lizenz CC BY 4.0 (Quellenangabe auch im Fenster-Panel)
- [three.js](https://threejs.org/) r187
