# Projektplan – Desk Portfolio (IM5, HS26)

**Abgabe:** Fr 08.01.2027, 23:59 (GitHub-Repo + Projekt online + Moodle-Formular «Abgabe Projektarbeit»)
**Start:** Mi 09.12.2026 · **Einzelarbeit**

## Idee
Ein interaktives 3D-Portfolio aus der Ich-Perspektive am eigenen Schreibtisch. Jeder Gegenstand auf dem Tisch öffnet einen Bereich des Portfolios. Hover hebt das Objekt hervor, ein Klick fährt die Kamera heran und blendet den Inhalt ein. Es gibt zwei Layouts: Desktop (Blick über den ganzen Tisch) und Mobile (näherer Ausschnitt mit Wisch-/Tipp-Navigation).

**Fragestellung:** Wie lässt sich ein persönliches Portfolio als begehbarer 3D-Raum gestalten, der schnell lädt, auf Desktop und Mobile verständlich bleibt und über ein eigenes Backend gepflegt werden kann?

## Objekte → Inhalte

| Objekt (Skizze) | Inhalt | Interaktion |
|---|---|---|
| Monitor | Portfolio-Arbeiten & Websites | Browser mit Tabs: echte Websites live, Videos aus der Datenbank |
| MacBook | Skillset & CV | kleines macOS mit Lebenslauf, `skills.js`, Terminal |
| Smartphone | Kontakt & Socials | Kontakt-Chat mit Captcha (Node.js → PostgreSQL, Mails), Instagram/LinkedIn |
| Skizzenbücher | Galerie | drei Bücher, Doppelseiten mit echten Skizzen-Scans |
| Visitenkarte | Kurz-Intro «Wer bin ich» | Karte mit Schwung drehen |
| Lampe | Licht an/aus (Easter Egg, Tag/Nacht) | Toggle |
| Fenster | Live-Wetter Zürich | Ausblick nach Jahreszeit/Wetter/Tageszeit, Vorhang ziehen |
| Katze | Easter Egg | streicheln, Zähler über alle Besucher (DB) |

## Technik (mit Bezug zum Bewertungsraster)

| Baustein | Wofür | Raster |
|---|---|---|
| HTML/CSS/JavaScript (Vite) | Oberfläche, Overlays, Responsive | +2 |
| three.js / WebGL, glTF, gebackenes Licht aus Blender | 3D-Szene | +2 (nicht im IM besprochen) |
| Node.js + PostgreSQL | REST-API (Videos, Kontakt, Captcha, Katzen-Zähler), Nachrichten lesen mit Admin-Token (Raster nennt «PHP/DB»; Node + Postgres als gleichwertiges Backend mit DB, wird im Abgabeformular erwähnt) | +5 |
| externe API: Open-Meteo (Live-Wetter Zürich im Fenster) | | +2 |
| **Summe** | | **11 → Maximum 10** |

Hosting: eigener Hetzner-Server (Coolify), live auf https://nkstudios.ch.
Sicherheit: Zugangsdaten nur in `.env` bzw. Coolify (nicht im Repo), Prepared Statements, Validierung serverseitig, Captcha + Honeypot + Rate-Limit gegen Spam, Nachrichten nur mit Admin-Token.

## Bewertungsraster → was wir dafür tun

| Kriterium (Punkte) | Massnahmen |
|---|---|
| Technische Umsetzung & Tiefe (10) | saubere Modulstruktur (scene / interactions / ui / api), valides HTML, Eigenleistung im Devlog belegt |
| Funktionalität & Zuverlässigkeit (5) | alle 8 Objekte funktionieren, Fehlerfälle abgefangen (API offline → Fallback-Daten), Tests auf Chrome/Safari/iOS |
| UX & Usability (5) | Ladebildschirm mit Fortschritt, Hover-Labels, Zurück-Button + Esc, Formular-Feedback (Erfolg/Fehler), Tastaturbedienung, `prefers-reduced-motion`, 2D-Fallback ohne WebGL |
| Aufwand & Projekttiefe (10) | Blender-Szene mit gebackener Verschattung, eigene Handy-Szene, zwei Layouts, Backend mit DB und Mails, Performance-Optimierung (Meshopt + WebP) |
| Originalität (5) | eigenes Konzept nach eigener Skizze, keine Vorlage; Modelle von BlenderKit (Quellen im README), selbst ausgewählt, angeordnet und für das Web aufbereitet |
| Komplexität Technologien (10) | siehe Tabelle oben |

## Meilensteine

| # | Zeitraum | Ziel | Ergebnis |
|---|---|---|---|
| M0 | Mi 09.12. – Do 10.12. | Setup | Repo public, Plan, Vite + three.js, Deploy-Weg steht |
| M1 | Fr 11.12. – Di 15.12. | **Greybox-Demo** mit Grundformen | Tisch + 6 Objekte als Boxen, Hover/Klick, Kamerafahrten, Overlays, Mobile-Layout, online |
| M2 | Mi 16.12. – Mo 21.12. | **Blender-Szene** | Modelle, gebackenes Licht, glTF-Export (komprimiert), in Szene eingebaut |
| M3 | Di 22.12. – Mo 28.12. | **Inhalte + Backend** | Node-API + PostgreSQL, Kontaktformular, Admin, GitHub-API, echte Inhalte (Projekte, CV, Fotos) |
| M4 | Di 29.12. – Mo 04.01. | **Polish & UX** | Loader, Sound, Fallbacks, Accessibility, Performance, Browser-/Gerätetests |
| M5 | Di 05.01. – Do 07.01. | **Doku & Abgabe** | README final, Screenshots, Learnings, Moodle-Formular **aktiv abgeben** |
| Puffer | Fr 08.01. | – | Abgabe spätestens 23:59 (−3 P. pro angefangene 24 h Verspätung) |

## Aufgaben (laufend abhaken)
- [x] Idee + Skizze, Objekt-Mapping
- [x] Repo anlegen (public)
- [x] Vite-Projekt + three.js
- [x] erster Deploy (Hetzner/Coolify, nkstudios.ch) – 12.12.2026
- [x] Greybox: Tisch, Monitor, MacBook, Phone, Skizzenbücher, Visitenkarte, Lampe
- [x] Raycasting Hover/Klick, Kamerafahrt, Overlay-System, Zurück/Esc
- [x] Mobile-Layout (Kamera, Touch, Bewegungssensor/Wischen, UI)
- [x] Blender: Modelle, Verschattung backen, Export glTF (Meshopt + WebP) – 15.12.2026
- [x] Leichte Handy-Szene – 15./19.12.2026
- [x] Node-API + PostgreSQL-Schema (videos, messages, counters) – 10.12.2026
- [x] Kontakt als Chat mit Validierung, Captcha, Mails, Feedback – 13.12.2026
- [x] Fenster mit Live-Wetter Zürich (Open-Meteo)
- [x] Eigenes Tisch-Layout fürs Handy (Layouts als Daten)
- [x] Inhalte: Websites, Videos, Lebenslauf, Skizzen-Scans (Buch 1), Socials
- [x] Loader, Fallback ohne WebGL, reduced motion
- [x] Tests (API, Validierung, Captcha, Mailer) + Build in GitHub Actions
- [x] README final, Screenshots, Learnings, Schwierigkeiten, Ressourcen – 21.12.2026
- [x] Alle Skizzenbücher neu gescannt, automatisch zugeschnitten, 3 Bücher (Doppelseiten wie im Original) – 21.12.2026
- [x] iOS im iPhone und macOS-Überarbeitung nach Apple HIG, keine Sackgassen – 21.12.2026
- [x] Quest «Wo ist Hope?» (Handy → Katze → Visitenkarte → Terminal) – 21.12.2026
- [x] Quest neu als Schnitzeljagd: Hope verschwindet → Mira → Licht aus → Skizzenbuch → «Wo ist?» → Beweisfoto – 22.12.2026
- [x] Gästebuch: Notizblock zum Zeichnen, Pinnwand, Freigabe über `/admin.html` – 21.12.2026
- [x] Visitenkarte und sechs NK Reels – 26.12.2026
- [x] Letzter Ausbau: Gesten am iPhone, macOS, Zettelwand, Raumdetails, Arcade, Quest mit Leckerli – 27.12.2026
- [ ] Optional: Foto von Hope, Jahre im CV
- [x] `ADMIN_TOKEN` in Coolify gesetzt, Tabelle `notes` nach dem Deploy geprüft – 22.12.2026
- [x] Audit-Fehler behoben, Quest live – 26.12.2026
- [ ] Test auf echtem iPhone (`?debug`) und in Firefox/Android
- [ ] Moodle «Abgabe Projektarbeit» aktiv abgeben

**Gestrichen** (bewusst, Stand 21.12.2026): GitHub-API-Feed auf dem Monitor, Admin-Seite zum Pflegen der Inhalte (gebaut wurde nur die Freigabe fürs Gästebuch), Galerie aus der Datenbank, vCard- und CV-PDF-Download. Grund: Die Zeit ging in Blender-Szene, Handy-Leistung und Interaktion; das Technik-Raster ist mit Open-Meteo (API) und Node + PostgreSQL (DB) auch ohne diese Punkte erfüllt.

## Stand (27.12.2026)
M0–M3 erledigt, M4 bis auf den Gerätetest. Ab jetzt keine neuen Funktionen, nur noch Inhalte, Fehler und Doku. Eigenes Ziel: Abgabe am So 27.12.2026, offizielle Frist bleibt Fr 08.01.2027. Die Seite ist seit 12.12. live; nach jedem Merge wird das neue Image in Coolify ausgerollt.

## Entscheid Licht (M2)
Tisch ohne Objekte backen, jedes Objekt mit eigenem gebackenem Schatten. Kein vollständiger Licht-Bake der Szene: Lampe (an/aus) und Tageslicht aus dem Wetter-Fenster bleiben dynamische Lichter, sonst passen sie nicht mehr zusammen.
