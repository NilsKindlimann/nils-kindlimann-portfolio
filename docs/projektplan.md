# Projektplan – Desk Portfolio (IM5, HS26)

**Abgabe:** Fr 08.01.2027, 23:59 (GitHub-Repo + Projekt online + Moodle-Formular «Abgabe Projektarbeit»)
**Start:** Mi 09.12.2026 · **Einzelarbeit**

## Idee
Ein interaktives 3D-Portfolio aus der Ich-Perspektive am eigenen Schreibtisch. Jeder Gegenstand auf dem Tisch öffnet einen Bereich des Portfolios. Hover hebt das Objekt hervor, ein Klick fährt die Kamera heran und blendet den Inhalt ein. Es gibt zwei Layouts: Desktop (Blick über den ganzen Tisch) und Mobile (näherer Ausschnitt mit Wisch-/Tipp-Navigation).

**Fragestellung:** Wie lässt sich ein persönliches Portfolio als begehbarer 3D-Raum gestalten, der schnell lädt, auf Desktop und Mobile verständlich bleibt und über ein eigenes Backend gepflegt werden kann?

## Objekte → Inhalte

| Objekt (Skizze) | Inhalt | Interaktion |
|---|---|---|
| Monitor | Portfolio-Arbeiten & Websites | Screen zeigt Projektliste (aus Datenbank), Klick → Detail, Link live |
| MacBook | Skillset & CV | Screen mit Skills, Lebenslauf, CV-Download (PDF) |
| Smartphone | Kontakt & Socials | Kontaktformular (Node.js → PostgreSQL), Social-Links |
| Skizzenbücher | Fotogalerie | Blättern durch Bilder/Skizzen |
| Visitenkarte | Kurz-Intro «Wer bin ich» | Karte dreht sich, vCard-Download |
| Lampe | Licht an/aus (Easter Egg, Tag/Nacht) | Toggle |

## Technik (mit Bezug zum Bewertungsraster)

| Baustein | Wofür | Raster |
|---|---|---|
| HTML/CSS/JavaScript (Vite) | Oberfläche, Overlays, Responsive | +2 |
| three.js / WebGL, glTF, gebackenes Licht aus Blender | 3D-Szene | +2 (nicht im IM besprochen) |
| Node.js + PostgreSQL | REST-API für Projekte/Galerie, Kontaktformular speichert Nachrichten, kleines Admin zum Pflegen (Raster nennt «PHP/DB»; Node + Postgres als gleichwertiges Backend mit DB, wird im Abgabeformular erwähnt) | +5 |
| externe APIs: Open-Meteo (Live-Wetter Zürich im Fenster, umgesetzt) + GitHub REST API (Repos auf dem Monitor) | +2 |
| **Summe** | | **11 → Maximum 10** |

Hosting: eigener Hetzner-Server, Domain nkstudios.ch.
Sicherheit: Zugangsdaten nur in `.env` (nicht im Repo), Prepared Statements, Validierung serverseitig, Honeypot + Rate-Limit gegen Spam, Admin geschützt.

## Bewertungsraster → was wir dafür tun

| Kriterium (Punkte) | Massnahmen |
|---|---|
| Technische Umsetzung & Tiefe (10) | saubere Modulstruktur (scene / interactions / ui / api), valides HTML, Eigenleistung im Devlog belegt |
| Funktionalität & Zuverlässigkeit (5) | alle 6 Objekte funktionieren, Fehlerfälle abgefangen (API offline → Fallback-Daten), Tests auf Chrome/Safari/iOS |
| UX & Usability (5) | Ladebildschirm mit Fortschritt, Hover-Labels, Zurück-Button + Esc, Formular-Feedback (Erfolg/Fehler), Tastaturbedienung, `prefers-reduced-motion`, 2D-Fallback ohne WebGL |
| Aufwand & Projekttiefe (10) | eigene Blender-Szene mit gebackenem Licht, zwei Layouts, Backend + Admin, Performance-Optimierung (Draco/KTX2) |
| Originalität (5) | eigene Szene nach eigener Skizze, keine Vorlage, persönlicher Stil |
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
- [ ] erster Deploy (Hetzner)
- [x] Greybox: Tisch, Monitor, MacBook, Phone, Skizzenbücher, Visitenkarte, Lampe
- [x] Raycasting Hover/Klick, Kamerafahrt, Overlay-System, Zurück/Esc
- [x] Mobile-Layout (Kamera, Touch, UI)
- [ ] Blender: Modellieren, UV, Licht backen, Export glTF
- [x] Node-API + PostgreSQL-Schema (videos, messages, counters) – 10.12.2026
- [ ] Kontaktformular mit Validierung + Feedback
- [ ] Admin-Seite (geschützt) zum Pflegen
- [ ] GitHub-API-Feed auf dem Monitor
- [x] Fenster mit Live-Wetter Zürich (Open-Meteo)
- [x] Eigenes Tisch-Layout fürs Handy (Layouts als Daten)
- [ ] Inhalte: Projekte, CV-PDF, Fotos, Texte
- [ ] Loader, Fallback ohne WebGL, reduced motion
- [ ] Tests Chrome/Safari/Firefox, iOS/Android
- [ ] README final, Screenshots, Learnings, Schwierigkeiten, Ressourcen
- [ ] Moodle «Abgabe Projektarbeit» aktiv abgeben

## Entscheid Licht (M2)
Tisch ohne Objekte backen, jedes Objekt mit eigenem gebackenem Schatten. Kein vollständiger Licht-Bake der Szene: Lampe (an/aus) und Tageslicht aus dem Wetter-Fenster bleiben dynamische Lichter, sonst passen sie nicht mehr zusammen.
