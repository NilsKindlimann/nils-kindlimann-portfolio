# Quest «Wo ist Hope?»: Ablauf und Zwischenszenen

Fünf kurze Zwischenszenen erzählen die wichtigen Momente. Die Regeln der Quest stehen in `src/quest.js`, die Szenen in `src/hope-scenes.js`, die Regie (Ablauf, Kinobalken, Überspringen) in `src/cutscene.js`.

| Stufe | Was der Besucher tut | Was ihn weiterbringt | Zwischenszene |
| --- | --- | --- | --- |
| 0 → 1 | schaut sich drei Dinge an | kommt zum Tisch zurück | **1 «Wo ist Hope?»** Die Kamera gleitet zur leeren Matte, nur ein paar Haare liegen noch da. Schnitt aufs iPhone: Es vibriert, Mira schreibt. |
| 1 → 2 | liest Miras Nachricht | macht die Lampe aus | **2 «Pfoten. Sie leuchten!»** Es wird dunkel. Pfote um Pfote leuchtet auf, die Kamera schwebt ihnen nach bis zu den Skizzenbüchern. |
| 2 → 3 | blättert im Skizzenbuch | findet den Anhänger | keine. Der Anhänger rutscht aus dem Buch auf den Tisch. |
| 3 → 4 | tippt die Nummer in «Wo ist?» | Ortung auf dem MacBook | **3 «Da ist doch jemand …»** Die Kamera fährt zum dunklen Regal. Zwei Augen gehen auf. Am Handy lauert Hope auf ihrem Kratzbaum und schaut über die Tischkante. |
| 4 (hervorgelockt) | gibt ein Leckerli | Hope traut sich | **4 «Ein Leckerli wirkt immer»** Das Leckerli fliegt herein. Hope läuft hinter der Regalwand hervor (Handy: springt vom Kratzbaum auf den Tisch), setzt sich und miaut. |
| 4 → 5 | schickt Mira ein Foto | Mira antwortet | **5 «Ab nach Hause»** Hope springt über den Tisch auf ihre Matte, die Kamera folgt. Das Licht wird warm, sie schnurrt. Danach steht das Foto als Andenken an ihrem Fundort. |

**Der nächste Schritt ist immer klar.** Nach den Szenen 1 bis 4 sagt ein kurzer Hinweis oben, was jetzt dran ist. Wer hängen bleibt, bekommt zuerst ein stilles Zeichen vom richtigen Gegenstand und nach 60, 120 und 180 Sekunden einen Tipp von Mira. Mira reagiert auch auf Funde (Stift, Haare auf der Tastatur, Dose) und auf das Leckerli.

**Regeln für alle Szenen**
- Höchstens 6 Sekunden, mit schmalen Kinobalken. Klick, Tippen, Escape, Enter oder «Überspringen» beendet sie sofort. Andere Eingaben sind so lange gesperrt.
- Übersprungen oder fertig: Der Endzustand ist gleich, denn nur `finish()` verändert etwas, und das läuft genau einmal. Die Quest hängt nie an einer Szene.
- Jede Szene läuft einmal, nicht beim Neuladen und nicht mit `?quest=0…5`.
- Ist gerade etwas offen: Szene 2, 3 und 5 kehren nach kurzer Zeit selbst zum Tisch zurück. Schaut der Besucher inzwischen etwas anderes an, wartet die Szene, bis er zurückkommt. Szene 4 fällt dann weg, Hope sitzt einfach schon da.
- Browser-Zurück und das Drehen des Handys beenden die Szene.
- «Bewegung reduzieren»: ruhige Bilder mit Schnitt statt Kamerafahrt.

**Hopes Sprünge** (`src/hope-moves.js` plant, `src/hope-rig.js` stellt die Knochen)
- Der Weg wird jedes Mal aus dem berechnet, was gerade auf dem Tisch steht. Höchstens 98 cm pro Satz, sonst mit Zwischenstopp.
- Blick und Gewicht nach hinten, Abstoss aus den Hinterbeinen, Wurfparabel, Vorderpfoten zuerst, Hinterpfoten gleich danach, einfedern. Eine Pfote, die steht, bewegt sich nicht (`test/hope-moves.test.js`).

**Testen:** `?cut=1` bis `?cut=5` spielt eine Szene über das echte Ereignis ab.
