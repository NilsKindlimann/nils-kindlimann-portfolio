# Quest «Wo ist Hope?»: Ablauf und Zwischenszenen

Fünf kurze Zwischenszenen erzählen die wichtigen Momente. Die Regeln der Quest stehen in `src/quest.js`, die Szenen in `src/hope-scenes.js`, die Regie (Ablauf, Kinobalken, Überspringen) in `src/cutscene.js`.

| Stufe | Was der Besucher tut | Was ihn weiterbringt | Zwischenszene |
| --- | --- | --- | --- |
| 0 → 1 | schaut sich drei Dinge an oder ist 50 Sekunden da | Hope verschwindet | **1 «Wo ist Hope?»** Wer am Tisch sitzt, sieht Hope mit einem Satz vom Tisch springen. Wer etwas anderes angeschaut hat, findet die leere Matte. Die Kamera gleitet hin und weiter zum iPhone: Es vibriert, Mira schreibt. |
| 1 → 2 | liest Miras Nachricht | macht die Lampe aus | **2 «Pfoten. Sie leuchten!»** Es wird dunkel. Pfote um Pfote leuchtet auf, die Kamera schwebt ihnen nach bis zu den Skizzenbüchern. |
| 2 → 3 | blättert im Skizzenbuch | findet den Anhänger | keine. Der Anhänger rutscht aus dem Buch auf den Tisch. |
| 3 → 4 | tippt die Nummer in «Wo ist?» | Ortung auf dem MacBook | **3 «Da ist doch jemand …»** Die Kamera fährt zum dunklen Regal. Zwei Augen gehen auf. Am Handy lauert Hope auf ihrem Kratzbaum und schaut über die Tischkante. |
| 4 (hervorgelockt) | gibt ein Leckerli | Hope traut sich | **4 «Ein Leckerli wirkt immer»** Das Leckerli fliegt herein. Hope läuft hinter der Regalwand hervor (Handy: springt vom Kratzbaum auf den Tisch), setzt sich und miaut. |
| 4 → 5 | schickt Mira ein Foto | Mira antwortet | **5 «Ab nach Hause»** Hope springt über den Tisch auf ihre Matte, die Kamera folgt. Das Licht wird warm, sie schnurrt. Danach steht das Foto als Andenken an ihrem Fundort. |

## Die Uhr der Geschichte

Die Quest läuft nach einem Fahrplan. Wer selbst handelt, ist schneller. Wer nur zuschaut, sieht die ganze Geschichte in rund fünf Minuten. Alle Zeiten stehen oben in `src/story-clock.js`.

| Abschnitt | Zeitfenster | Tipps von Mira nach | Was am Ende von selbst passiert |
| --- | --- | --- | --- |
| Umschauen | 50 s | – | Hope springt vom Tisch, Mira schreibt |
| Lampe | 50 s | 18 und 34 s | Mira schaltet die Lampe über Nils’ Lampen-App aus |
| Anhänger | 55 s | 20 und 38 s | Er rutscht klimpernd aus dem Skizzenbuch |
| Nummer | 55 s | 20 und 38 s | Mira gibt sie selbst in «Wo ist?» ein |
| Leckerli | 45 s | 16 und 31 s | Hope traut sich von allein hervor |
| Foto | 45 s | 16 und 31 s | Mira startet den Selbstauslöser am iPhone |

- Mira kündigt jede Hilfe an, 3.5 Sekunden später passiert sie.
- Geholfen wird nur am ruhigen Tisch. Wer gerade etwas offen hat, in den letzten 6 Sekunden etwas angetippt oder den passenden Gegenstand erst geschlossen hat, dem nimmt die Geschichte nichts ab.
- Es zählt nur Zeit im sichtbaren Tab. Während einer Szene und solange eine fällig ist, steht die Uhr. Nach 6 Minuten ohne Eingabe hält sie an.
- Stand und Uhr überstehen ein Neuladen.
- Den Zähler «Du bist die x. Person» gibt es nur, wenn der Besucher das Foto selbst geschickt hat.

## Regeln für alle Szenen

- **Keine Schnitte.** Die Kamera fliegt aus genau der Ansicht los, die der Besucher gerade hat, durch die Szene und zurück auf die Übersicht, die im Hintergrund weiterlebt (Maus, Wischen, Gyro). Ort, Richtung, Tempo und Bildwinkel springen nie (`src/film-camera.js`, geprüft in `test/film-camera.test.js`). Hat sich das Handy um mehr als 180° gedreht, nimmt sie den kurzen Weg.
- **Nur am Tisch.** Eine Szene beginnt, wenn nichts geöffnet ist, keine Kamerafahrt, kein Dialog und keine Geste läuft, der Drehstuhl am Desktop stillsteht, der Tab sichtbar ist und 1.5 Sekunden Ruhe war. Bis dahin wartet sie. Es wartet immer nur die neuste. Ist noch etwas offen, erscheint dort die Belohnung und nach 5 Sekunden ein leiser Hinweis, zum Tisch zurückzukehren.
- **Aus jeder Blickrichtung.** Wer sich am Desktop mit dem Drehstuhl oder am Handy mit dem 360°-Blick abgewandt hat, wird von dort abgeholt und nach der Szene genau dorthin zurückgebracht.
- Höchstens 9 Sekunden samt An- und Rückflug, mit schmalen Kinobalken. Klick, Tippen, Escape, Enter oder «Überspringen» beendet sie: Der Endzustand gilt sofort, die Kamera gleitet in 0.6 Sekunden zurück.
- Übersprungen oder fertig: Der Endzustand ist gleich, denn nur `finish()` verändert etwas, und das läuft genau einmal. Die Quest hängt nie an einer Szene.
- Jede Szene läuft einmal, nicht beim Neuladen und nicht mit `?quest=0…5`. Öffnet der Besucher das iPhone, bevor Szene 1 oder 4 begonnen hat, fällt sie weg: Die Nachricht ist dann schon da, und Hope sitzt bereit fürs Foto.
- Browser-Zurück beendet die Szene. Beim Drehen des Handys endet sie ohne Rückflug, weil es die alte Ansicht nicht mehr gibt.
- «Bewegung reduzieren»: stille Bilder mit kurzer Überblendung statt Kamerafahrt.

**Hopes Sprünge** (`src/hope-moves.js` plant, `src/hope-rig.js` stellt die Knochen)
- Der Weg wird jedes Mal aus dem berechnet, was gerade auf dem Tisch steht. Höchstens 98 cm pro Satz, sonst mit Zwischenstopp.
- Blick und Gewicht nach hinten, Abstoss aus den Hinterbeinen, Wurfparabel, Vorderpfoten zuerst, Hinterpfoten gleich danach, einfedern. Eine Pfote, die steht, bewegt sich nicht (`test/hope-moves.test.js`).

**Testen:** `?cut=1` bis `?cut=5` spielt eine Szene über das echte Ereignis ab. `?tempo=N` lässt die Uhr N-mal so schnell laufen (höchstens 20), zum Beispiel `?intro=0&tempo=6`.
