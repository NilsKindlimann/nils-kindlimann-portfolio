# PBR-Karten (`public/pbr`)

Alle Karten lassen sich aus den Quellen neu bauen. Die Website lädt sie nach dem ersten Bild (`src/models/pbr-maps.js`, `src/models/surface-detail.js`).

| Script | Quelle | Ergebnis |
|---|---|---|
| `tiles.py` | Scans von [ambientCG](https://ambientcg.com) (CC0), 1K-JPG | neun kachelnde Schichten (`*-512`, Handy `*-256`) und das Fischgrät-Parkett |
| `extract.py` | `desk-scene.blend` | Original-Karten von Tisch, Regal, Tasse, Monitor |
| `models.py` | Ordner aus `extract.py` + `git show 8fd8368:public/models/desk-scene.glb` | `<slug>-rm` (G Rauheit, B Metall), `<slug>-n` (Normalen) |

Scans: Wood026, Wood066, Leather037, Fabric030, PaintedPlaster017, Metal009, Plastic010, Paper001, Carpet016, Marble012.

Vergleichen: `?nopbr` lässt die Karten weg.

`globe.py` baut `public/pbr/globe.webp` (Küstenlinien: Natural Earth, gemeinfrei) für den Globus im Regal.
