# Desk-Szene in Blender

Hier baust du den Tisch nach deiner Vorstellung um: Objekte verschieben, eigene Modelle bauen oder ersetzen, neue Dinge dazustellen. Danach liest `export.py` alles aus, und Claude baut es in three.js nach.

## Szene öffnen

`blender/scene/desk-scene.blend` öffnen. Die Datei ist aus der Website exportiert und zeigt genau das Desktop-Layout von nkstudios.ch. Die Kamera «Kamera Übersicht» ist der Blick der Website: `Numpad 0` schaut durch sie.

Neu erzeugen, falls sich die Website geändert hat: `npm run dev`, Browserfenster breit (Desktop-Layout), in der Konsole `__portfolio.exportScene()`. Die zwei Downloads (`desk-scene.glb`, `layout-live.json`) nach `blender/scene/` legen, dann:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python blender/build-scene.py
```

## Sammlungen

| Sammlung | Inhalt | Was du tun kannst |
|---|---|---|
| Interaktiv | monitor, macbook, phone, sketchbook, card, window, lamp, cat | verschieben, drehen, skalieren; Form frei umbauen, siehe Regeln unten |
| Deko | plant, mug, mouse, keyboard, shelf | alles, auch löschen oder ersetzen |
| Neu (eigene Modelle) | leer | hier kommen deine neuen Objekte hin, ein Objekt (oder Empty mit Kindern) pro Ding |
| Raum | floor, wall, desk, room | als Bezug; Änderungen hier baue ich von Hand nach |
| Licht | Lichter der Website | nur als Bezug |

## Regeln, damit der Nachbau klappt

1. **Ein oberstes Objekt pro Ding**, benannt wie oben (`monitor`, `lamp` …). Teile hängen als Kinder darunter. Nicht umbenennen.
2. **Ursprung unten in der Mitte**, Masse in **Metern**. Die Tischplatte liegt auf Höhe 0, der Boden auf −0.75.
3. **Nur um Z drehen** (Hochachse). Kippen geht beim Modell selbst, aber nicht beim Platzieren auf dem Tisch.
4. **Diese Teile werden im Code angesprochen.** Wenn du ein interaktives Objekt neu modellierst, gib den Teilen dieselben Namen:
   - `monitor` → `screen` (Fläche, auf der die Website läuft)
   - `macbook` → `screen` (macOS-Bildschirm), `keys` (Tastatur, leuchtet nachts)
   - `keyboard` → `keys`
   - `phone` → `screen`
   - `lamp` → `cap` (leuchtender Schirm), Licht kommt im Code dazu
   - `card` → `card` (das Kärtchen, das sich dreht)
   - Skizzenbuch, Fenster (Vorhänge) und Katze haben Animationen im Code: Form gern ändern, Bewegung baue ich nach.
5. **Materialien**: Principled BSDF mit Farbe, Rauheit, Metall, Emission. Texturen als Bild (PNG/JPG). Keine Prozedur-Nodes, die gehen nicht ins Web.
6. **Polygone sparsam**: das Ganze läuft auch auf dem Handy. Richtwert unter 20 000 Dreiecke pro Objekt.

## Zurückgeben

Speichern, dann:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b blender/scene/desk-scene.blend --python blender/export.py
```

Das legt in `blender/out/` ab:

- `layout.json`: Position, Drehung und Grösse jedes Objekts
- `<name>.glb`: jedes Objekt einzeln

Dann sag Claude Bescheid. Die Szene gilt fürs Desktop-Layout; das Handy-Layout leite ich daraus ab.

## Kleinteile auf dem Tisch (Bücher, Matte, Ordner)

Neue Deko-Modelle einfach in die Szene legen, eine Sammlung pro Gegenstand. Die Drahtbox «Raum-Hülle (Code)» zeigt die Wände, den Boden (−0.75) und die Decke der Website. Damit ein Modell ins Web kommt, braucht es einen Eintrag in `PROPS` in `blender/decor-prep.py` (Name, Dreiecke, Texturgrösse) und in `src/models/room-decor.js`. Dann:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b blender/scene/desk-scene.blend --python blender/decor-prep.py -- /tmp/decor-raw.glb
npx @gltf-transform/cli optimize /tmp/decor-raw.glb public/models/room-decor.glb --compress meshopt --texture-compress webp --texture-size 1024 --simplify false --join false --flatten false --instance false --palette false --weld false
```

Dauert rund eine Minute. Das Skript vereinfacht jedes Modell stark und backt eine kleine Farbtextur; die .blend-Datei bleibt unverändert.

Danach fehlt in der Datei der Raum: den nächsten Abschnitt ausführen, er setzt ihn wieder ein.

## Raum und gebackenes Licht

Der Raum rund um den Tisch wird in Node gebaut und in Blender gebacken. Masse stehen in `src/models/room-size.js`, Lampen in `src/models/room-light.js`, Möbel in `blender/room/furniture.mjs`. Nach einer Änderung an einer dieser Dateien (`$M` = `blender/scene/assets/models`, `$W` = irgendein leerer Ordner):

```bash
B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b --factory-startup --python blender/room/parts.py -- $M/classic-interior*/*.blend $W/tuer.json   # Zimmertür (nur beim ersten Mal)
$B -b --factory-startup --python blender/room/bonsai.py -- $M/bonsai-pine*/*.blend $W/bonsai.glb       # Bonsai (nur beim ersten Mal)
node blender/room/build.mjs $W/tuer.json $W/bonsai.glb $W                                              # Gitter bauen
$B -b --factory-startup --python blender/room/bake.py -- $W 1024 1024                                  # Licht backen (Cycles, einige Minuten)
node blender/room/pack.mjs $W $PWD                                                                     # → room-decor.glb, room-light.webp
# nur wenn sich die Bücher auf dem Regal ändern (Titel als 1024-px-Textur):
$B -b blender/scene/desk-scene.blend --python blender/decor-prep.py -- $W/books.glb "Individual Book Collection 1"
node blender/room/books.mjs $W/books.glb $PWD write                                                     # tauscht sie in room-decor.glb aus
```

`pack.mjs` braucht `@gltf-transform/{core,extensions,functions}`, `meshoptimizer` und `sharp` (keine Abhängigkeiten der Website). Gebacken werden drei getrennte Teile: Lampenlicht, Tageslicht und Verdeckung. Darum lässt sich die Lampe ausschalten und die Tageszeit ändern, ohne neu zu backen. Jede Oberfläche ist ein Material namens `room-<oberfläche>-<was>` mit UV in Metern.
