# Papier und Bilder von «Nach neun»

Alles hier und die vier Seiten in `public/sketches/hinten-*` lässt sich austauschen, indem man die Datei unter **demselben Namen** ersetzt. Im Code ist nichts zu ändern.

## Das liefert Nils

### Doppelseite «Von hinten» (rotes Skizzenbuch), `public/sketches/`

640 × 896 px, WebP, Qualität etwa 80, je unter 120 kB. Zugeschnitten wie die anderen Scans (`scripts/sketches/README.md`).

| Datei | Inhalt |
| --- | --- |
| `hinten-l.webp` | linke Seite: Hope von hinten an der Tür (heute: leeres Blatt) |
| `hinten-r.webp` | rechte Seite: die Woche und «Wo geht sie hin?», ohne Antworten |
| `hinten-r-1.webp` | dieselbe Seite, dazu bei Donnerstag «Waschmaschine.» |
| `hinten-r-2.webp` | wie `-1`, dazu «Hof, Tür mit dem Rosmarin.» |

Am besten die rechte Seite einmal scannen, dann die erste Antwort dazuschreiben, wieder scannen, dann die zweite. So liegen alle drei deckungsgleich. Unten auf der Seite liegt auf dem Bildschirm der Knopf «Seite an L schicken»: im untersten Zehntel nichts Wichtiges.

### Zettel auf Häuschenpapier, `public/story/`

Heute 1 × 1 px gross: dann setzt die Website den Text selbst. Ein grösseres Bild gilt als Scan und wird gezeigt. WebP, Qualität etwa 80, alle **1200 px breit**.

| Datei | Höhe | Text |
| --- | --- | --- |
| `zettel-1.webp` | etwa 850 px | der ganze erste Zettel |

Der zweite Zettel wird aus Streifen zusammengesetzt, von oben nach unten ohne Abstand. Darum: gleicher Massstab, gleicher linker Rand, oben und unten auf einer Häuschenlinie geschnitten (Höhe je Zeile etwa 100 px). Gezeigt werden die Scans erst, wenn alle Streifen da sind, die ein Zettel braucht.

| Datei | Wann |
| --- | --- |
| `zettel-2-hi.webp` | immer, oben |
| `zettel-2-a-closed.webp`, `-a-opened`, `-a-sold`, `-a-across` | je nach Schluss |
| `zettel-2-b-lamp.webp` | der Brief lag unter der Lampe |
| `zettel-2-b-page.webp` | L. hat die Seite bekommen |
| `zettel-2-b-unread.webp` | der Umschlag blieb zu |
| `zettel-2-money.webp`, `zettel-2-sign.webp` | immer |
| `zettel-2-ps-nils.webp`, `zettel-2-ps-self.webp` | je nachdem, als wer man geschrieben hat |

Die genauen Sätze stehen in `src/lang/de/story.js` unter `note1` und `note2`. Auf Englisch steht die Übersetzung unter dem Scan.

## Schon fertig

- `mira-lamp.webp`: Miras Foto, 900 × 1200 px, gerechnet mit `scripts/story/mira-lamp.py` (Blender).
- `print-closed.webp`, `-opened`, `-sold`, `-across`: 960 × 720 px. Ersatz, falls der Browser das Foto der Plattenkamera nicht selbst machen oder speichern kann.

Platzhalter neu erzeugen: `node scripts/story/placeholders.mjs <browser.mjs>` (überschreibt Scans).
