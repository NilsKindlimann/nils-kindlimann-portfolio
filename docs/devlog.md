# Devlog

Laufende Dokumentation (neueste oben): was gemacht wurde, Entscheidungen, Probleme, Learnings.

## 28.12.2026 – Geschichte: Möbel zum Öffnen, mehr Ton, stille Videos
- **Wunsch (Nils):** Mehr Abwechslung, von Anfang an mehr Dinge zum Anfassen (Möbel öffnen), Botschaften auch über Reels oder sonst kryptisch, mehr Sounddesign.
- **Möbel:** Schublade im USM-Möbel, vier Türen am Sideboard, Kissen im Sessel, Plattenspieler, Globus. Die Teile werden beim Laden aus den fertigen Modellen gelöst, neu gebacken wurde nichts. Impfbüchlein und Filzmaus geben später im Chat etwas zu sagen.
- **Videos:** Das Konto «hof.hinten» zeigt zwischen Nils' Reels fünf kurze, stumme, gezeichnete Clips aus dem zweiten Zuhause. Für die Handlung braucht man sie nicht.
- **Ton:** Die Musik-Engine aus dem liegen gebliebenen Branch `swarm/sound` läuft jetzt am Plattenspieler, dazu Raumton nach Wetter, Geräusche am Tisch und neue in der Geschichte. Ein Schalter oben rechts stellt alles stumm. Alles ist im Browser berechnet, ohne Audiodateien.
- **Learning:** Drei geöffnete Möbel starteten sofort den ersten Film. Sie zählen jetzt zusammen nur als eines.
- **Offen:** Mit den Ohren prüfen (nur Pegel gemessen), echtes iPhone, Safari.
- KI-Einsatz: Umsetzung mit Claude Code.

## 27.12.2026 – Kontakt-Chat: Assistent mit Smalltalk
- **Idee (Nils):** Der Chat soll mehr können und zuerst plaudern. Er heisst jetzt «Assistent von Nils», damit klar ist, dass man mit einem Bot schreibt.
- **Umsetzung:** Vorbereitete Antworten statt KI-Schnittstelle (`src/assistant.js`), dazu Antworten zum Antippen; das Textfeld erscheint nur für Name, Nachricht und E-Mail. Bei einem Projekt fragt er nach Art und Termin, vor dem Abschicken zeigt er alles nochmals.
- **Entscheid:** Nur Angaben, die auf der Seite belegt sind. Bei Preisen, Terminen und Unbekanntem verweist er an Nils. Lange Texte bietet er zum Weiterleiten an, damit keine Nachricht verloren geht.
- **Bestätigung:** Die Mail an die Person gab es schon; neu passt ein Satz zum Thema. Häufige Tippfehler in der E-Mail-Adresse fallen auf, bevor die Mail ins Leere geht.
- **Geprüft:** 130 Tests, ganzer Ablauf in iPhone, MacBook und Seite ohne 3D (Headless Chrome, lokaler Cap-Server).
- KI-Einsatz: Umsetzung mit Claude Code.

## 27.12.2026 – Zweite Runde: edler Raum, realistisches Bild, Drehstuhl, Quest nach Zeitplan
Rückmeldung von Nils auf die erste Runde: Raum grösser und edler, Gitarre und Kleinkram weg, realistischer bei guter Leistung, Zwischenszenen ohne Schnitte.
- **Raum:** halbe Breite 3,4 → 4,8 m, Rückwand 2,6 → 4,2 m, Decke 2,1 → 2,7 m. Täfelung, Parkett, Fenstertür mit Balkon, Sofa, Sessel, Sideboard mit Plattenspieler. Lampenlicht, Tageslicht und Verschattung sind in Blender getrennt gebacken, darum folgen sie weiterhin Schalter und Uhrzeit. Wer Möbel verschiebt, muss neu backen (`blender/README.md`).
- **Bild:** Der Entscheid «keine Normal- und Rauheitstexturen» aus der ersten Runde ist zurückgenommen, aber mit wenigen gemeinsamen Kacheltexturen. Dazu Spiegelungen aus dem eigenen Raum, Umgebungsverdeckung, weichere Schatten, Licht im Dunst, durchscheinende Vorhänge, Blätter und Ohren, Farbstimmung, Vignette und Bewegungsunschärfe nur bei Fahrten. Drei Qualitätsstufen in `quality.js`.
- **Drehstuhl:** Am Desktop kann man sich jetzt auch rundherum umschauen (`chair.js`, `swivel.js`).
- **Quest:** Zeitplan in `story-clock.js`, durchgehende Kamera in `film-camera.js`. Szenen warten, bis der Tisch frei ist.
- **Geprüft:** 120 Tests, Build, alle Richtungen am Desktop und im Handy-Layout in Headless Chrome ohne Fehler, Desktop mit 60 Bildern pro Sekunde. Offen: echtes iPhone, Safari, Firefox, echtes Trackpad.
- **Später:** Nils will die Quest nochmals neu schreiben.
- KI-Einsatz: Umsetzung mit Claude Code (mehrere Agenten) nach Notizen von Nils.

## 27.12.2026 – Letzte Runde: Einstieg, Raum, Materialstil, Zwischenszenen
Vier Teile entstanden parallel in eigenen Branches und wurden danach zusammengeführt und gemeinsam geprüft.
- **Einstieg (`src/intro.js`):** Ladebild mit dem echten NK-Logo, das zum Bildschirmschoner des MacBooks wird. HTML-Ladebild und 3D-Bildschirm liegen genau übereinander, darum sieht man den Wechsel nicht. Danach fährt die Kamera an den Tisch. Der frühere Handy-Einstieg von oben fällt weg.
- **Raum (`room*.js`):** Hinter dem Betrachter war es fast schwarz und die Wände leer. Jetzt sind alle vier Seiten eingerichtet. Sieben Lampen sind im Shader nur vorgetäuscht, kein zusätzliches echtes Licht, damit es am Handy flüssig bleibt. Alle Bilder an den Wänden liegen in einer einzigen Datei.
- **Tisch:** Ladekabel des MacBooks entfernt, Tasse weg von Hope, Handy-Layout neu geordnet, damit Hope ganz im Bild ist.
- **Materialstil (`finish.js`):** Entscheid von Nils: die genauen Formen aus Blender behalten, aber einfache Materialien für alles. `blender/strip-maps.mjs` wirft unbenutzte Bilder aus den Dateien: Desktop 11,1 → 6,4 MB, Handy 6,8 → 5,6 MB.
- **Comic-Effekte (`fx-pop.js`):** Wörter und Zeichen in 2D über der 3D-Szene, zum Beispiel «KLICK» an der Lampe, Z beim Schlafen und eine rote 1 am iPhone.
- **Quest:** fünf Zwischenszenen (`docs/quest-roadmap.md`). Der Endzustand wird genau einmal gesetzt, egal ob man zuschaut oder überspringt. Hopes Sprünge laufen neu über die Knochen: ducken, abstossen, strecken, vorne landen, dann hinten.
- **Geprüft:** 92 Tests; alle Gegenstände, die ganze Quest und der Kontakt-Chat in Headless Chrome am Desktop und im Handy-Layout. Offen: echtes iPhone und Safari.
- KI-Einsatz: Umsetzung mit Claude Code (mehrere Agenten) nach Notizen von Nils.

## 27.12.2026 – Kontakt-Chat: Snake und Add Captcha statt Rechenaufgabe
- **Idee (Nils):** Der Spam-Schutz soll Spass machen: kurz Snake spielen, dann das Häkchen des eigenen Add Captcha, danach geht die Nachricht von selbst raus.
- **Umsetzung:** Die Spielregeln kommen aus der Arcade, das Feld ist kleiner und langsamer. Es startet mit der ersten Eingabe, ein Crash kostet nichts. Steuerung mit Wischen, Tippen oder Pfeiltasten, in allen drei Chats (iPhone, MacBook, Seite ohne 3D).
- **Gestaltung:** Die rote Schlange aus der Arcade passte nicht in den Chat. Jetzt ist es Hope in ASCII (`^.^###~`), die Fische (`<><`) fängt, in den Farben des Zimmers: dunkles Braun, Creme, Lampengelb.
- **Entscheid:** Ein Spiel statt drei, weil man sonst drei Regeln lernen müsste, nur um eine Nachricht zu schicken. «Überspringen» bleibt immer da, damit niemand ausgeschlossen wird.
- **Sicherheit:** Das Spiel läuft im Browser und lässt sich fälschen. Darum zählt nur das Token von Add Captcha, das der Server prüft.
- **Fehler beim Testen:** Die Antwort des Servers für Add Captcha wurde im Browser verworfen, weil nur Rechenaufgaben erwartet waren. Behoben.
- **Geprüft:** 80 Tests; ganzer Ablauf in Headless Chrome auf allen drei Oberflächen gegen einen lokalen Cap-Server. Offen: echtes iPhone.
- KI-Einsatz: Umsetzung mit Claude Code.

## 27.12.2026 – README: Gestaltung und Nutzertests
- Gestaltung (Leitidee, Farben, Licht, Kamera, Schrift) und Rückmeldungen aus den Nutzertests im README zusammengefasst. Getestet haben Freunde, Mitstudierende und Eltern; daraus kamen die zwei Umschau-Arten am Handy, die Quest, die Reels und die Regel «alles Sichtbare ist anklickbar».
- Kontakt-Mails über SMTP eingerichtet, neue Version live.

## 27.12.2026 – Letzter Ausbau vor der Abgabe
Mehrere Teile entstanden parallel, je in einem eigenen Branch, und wurden danach zusammengeführt und gemeinsam geprüft.
- **iPhone:** Gesten folgen dem Finger, Apps zoomen aus ihrem Symbol, Dynamic Island und Kontrollzentrum. Alle Lichtschalter zeigen den Zustand der echten Lampe.
- **MacBook:** Suche, Kontextmenüs, Fenster in der Grösse ändern, heller und dunkler Modus, Terminal mit kleinem Dateisystem. Das Bild auf dem Tisch wird aus dem echten HTML gezeichnet, darum stimmen beide überein.
- **Zettelwand:** Notizen abnehmen, verschieben, gross lesen, aufräumen. Die Positionen bleiben nur auf dem eigenen Gerät.
- **Skizzenbuch:** Seiten rollen über einen wandernden Falz und folgen dem Finger; beim Loslassen blättern sie um oder fallen zurück.
- **Raum:** Kontaktschatten, gefülltes Regal, Parkett, lebendigeres Fenster.
- **Arcade:** neuer Tab auf dem Monitor mit Snake und Easy Ease. Die Spiellogik ist vom Zeichnen getrennt und hat eigene Tests.
- **Quest:** Im dunklen Regal glänzen Hopes Augen, ein Leckerli lockt sie hervor, das Foto bleibt als Andenken.
- **Visitenkarte:** Vorder- und Rückseite mit NK-Logo und QR-Code, nach dem Layout der ANK-Karte.
- **Weggelassen:** Plattenspieler und neue Gesten-Hinweise. Beide änderten dieselben Dateien; so kurz vor der Abgabe war das Risiko zu gross.
- **Geprüft:** 77 Tests, Build, alle Ansichten in Headless Chrome (Desktop und Handy-Layout) ohne Konsolenfehler. Offen: echtes iPhone, Safari, Firefox.
- KI-Einsatz: Umsetzung mit Claude Code, Richtung und Auswahl von Nils.

## 26.12.2026 – Handy: Zeigerpunkt sprang beim Halten weg

- **Fehler:** Hielt man die Maustaste auf dem Handy gedrückt, sass der runde Zeiger bis zu 110 px neben der Maus. Ursache: Position über `transform`, Verkleinern über `scale`. Der Browser wendet `scale` ausserhalb von `transform` an und verkleinerte so auch die Verschiebung. Jetzt läuft die Position über `translate` (Punkt und Spur), gemessen 0 px Abstand.
- **Dazu:** Der Punkt bleibt unter der Maus, wenn sich das Handy bewegt, löst sich bei abgebrochenem Druck und erscheint nicht bei Fingerberührung am Laptop. Am Touchscreen sitzt der Fingerpunkt nun genau unter dem Finger (vorher 9 px zu hoch).

## 26.12.2026 – NK Reels mit echten Videos, Likes und Kommentaren
- **Videos:** sechs eigene Reels statt Vorschaubilder, auf 1080 × 1920 und unter 8 MB verkleinert (Originale bis 261 MB, nicht im Repo). Geladen wird erst der sichtbare Reel.
- **Likes sind echt:** Doppeltipp oder Herz, gezählt in PostgreSQL (`counters`), zurücknehmbar. Der Browser merkt sich die eigenen Likes. Speichert der Server nicht, springt das Herz zurück.
- **Kommentare:** Es kommentieren nur Dinge vom Schreibtisch (Hope, Lampe, Kaffee …), damit niemand sie für echte Personen hält.
- **Einfacher Tipp** schaltet den Ton, wie auf Instagram.
- **Geprüft:** Headless Chrome am Desktop und im Handy-Layout (Doppeltipp, Wischen, Ton, Herz an/aus, erneut öffnen), SQL gegen ein lokales PostgreSQL, 77 Tests. Offen: echtes iPhone.
- KI-Einsatz: Umsetzung und Texte mit Claude Code, Auswahl der Videos und Idee von Nils.

## 26.12.2026 – MacBook: Hintergrundbild, Dock, Mac-Zeiger, Lebenslauf, Software-Widget
- **Dock:** Beim Vergrössern überlappten sich die Icons, weil sie nur per `transform: scale` wuchsen. Jetzt werden sie wirklich breiter, die Nachbarn rücken zur Seite und das Dock wächst mit. Gerechnet wird mit den Plätzen in Ruhe, und das Dock verschiebt sich so, dass die Stelle unter dem Zeiger liegen bleibt; sonst springen die Icons unter der Maus. Kein Fenster liegt beim Öffnen mehr über dem Dock.
- **Hintergrund:** Blick über Zürich bei Nacht (aus den Fensterbildern), über «Darstellung» wechselbar: Herbst, Frühling, warmer Verlauf.
- **Zeiger wie am Mac:** schwarzer Pfeil auch auf Knöpfen und Titelleisten, Hand nur auf Links. Gilt auch für den Zeiger im Monitor.
- **Lebenslauf neu gestaltet:** Foto, grosse Schrift, viel Weiss, Blau nur für Links. Beim Öffnen steht nur er da, `skills.js` liegt im Dock.
- **Software-Widget:** 12 Programme, Klick öffnet die Liste. Stunden und Balken erscheinen erst, wenn in `TOOLS` (`src/content.js`) echte Schätzungen stehen.
- **Übersicht:** Der gezeichnete Bildschirm zeigt dasselbe Bild, darum springt beim Heranfahren nichts.
- KI-Einsatz: Umsetzung mit Claude Code, Richtung von Nils.

## 26.12.2026 – Quest und Audit-Fixes live, erfundene Angaben entfernt
- **Live:** Quest «Wo ist Hope?» und die neun Audit-Fixes gemergt (#46) und ausgerollt; Favicon, 404 und API-Endpunkte auf nkstudios.ch geprüft.
- **Nur noch belegbare Angaben:** Like-Zahlen der Reels und die GitHub-Beitragsgrafik waren per Formel erzeugt, das Herz ist jetzt ein reiner Schalter (mit `aria-pressed`). `gefunden-game` stand als «Public» da, ist aber nicht öffentlich. Kaffee-Zähler gestrichen.
- **Einheitlich:** Rolle und Ort kommen in der GitHub-App aus `CV`, die gezeichnete Visitenkarte nennt Wald (ZH) statt Zürich. Stationen ohne Jahr lassen im Lebenslauf keine leere Spalte mehr.
- **Aufgeräumt:** Code der alten Quest auf der Visitenkarte entfernt.
- **Fehler behoben:** Beim Überfahren der Knöpfe unten klebte das Namensschild des Objekts oben links über dem Namen.
- KI-Einsatz: Umsetzung mit Claude Code, Entscheide von Nils.

## 23.12.2026 – Fehler aus dem eigenen Audit behoben
Am 23.12. die Live-Seite wie ein Fremder geprüft (Tastatur, schmales Fenster, Netz weg) und neun Punkte notiert. Alle behoben:
- **Kontakt-Chat blieb nach einem Netzfehler tot:** Der Ablauf setzte sich bei jedem Fehler auf «fertig». Jetzt bleibt die Nachricht erhalten; ein «nochmal» holt eine neue Rechenaufgabe (jede gilt nur einmal) und schickt erneut. Geprüft mit einem `fetch`, das erst scheitert und dann antwortet.
- **Ladebalken war unecht:** Er sprang am Ende des Skripts von 0 auf 100 %. Jetzt zählt `src/loader.js` die geladenen Bytes der glTF-Dateien. Bleibt das Laden 25 s stehen oder bricht das Skript ab, erscheinen «Neu laden» und ein Link zur Ansicht ohne 3D.
- **Ohne WebGL nicht bedienbar:** Die Liste lag unter der fixierten Zeichenfläche. Jetzt ist es eine eigene, scrollbare Seite mit Arbeiten, Skills, Lebenslauf und funktionierendem Kontakt-Chat, auch über `?liste` erreichbar.
- **Browser-Zurück verliess die Seite:** Jede Nahansicht ist nun ein Eintrag im Verlauf (`pushState`), Zurück führt zum Tisch, Vorwärts öffnet wieder. Stolperstein: Klicks in einer eingebetteten Website (iframe auf dem Monitor) erzeugen eigene Verlaufseinträge, das eigene `history.back()` landet dann im iframe. Ein kurzer Timer erkennt das und entwertet den Eintrag von Hand.
- **Gästebuch-Leiste über der Kopfzeile:** Im schmalen Fenster wird die Kopfzeile beim Zeichnen ausgeblendet.
- **Halbe Bildrate durch Glas:** Vier Materialien am iPhone nutzten Transmission; three.js zeichnet dafür die ganze Szene zweimal. Ersetzt durch einen dünnen, spiegelnden Film, sieht in der Nahansicht gleich aus.
- **Kleineres:** Fehlende Dateien liefern 404 statt der Startseite (Test ergänzt), Favicon, Hinweistext oben mit dunklem Grund.
- Learning: Ein Audit mit etwas Abstand findet andere Fehler als das Testen beim Bauen, vor allem bei allem, was schiefgeht (Netz weg, kein WebGL, falsche Taste).
- KI-Einsatz: Audit und Umsetzung mit Claude Code, Auswahl und Abnahme durch Nils.

## 22.12.2026 – Quest neu: Hope verschwindet, Schnitzeljagd über fünf Gegenstände
- **Idee (Nils):** Hope soll verschwinden, während man abgelenkt ist, und jemand fragt per Nachricht, wo sie ist. Daraus eine Schnitzeljagd im Stil eines Foxtrails: Mira (passt auf Hope auf) schreibt → Licht aus, Katzenminze-Pfoten leuchten → Skizzenbuch-Doppelseite mit Halsband-Anhänger → «Wo ist?» im MacBook ortet sie beim Bücherregal, «Ton abspielen» miaut → Beweisfoto mit der iPhone-Kamera → Hope springt zurück, Zähler «die wievielte Person».
- **Verschwinden ohne Trick zu sehen:** Hope (nur das Katzenmodell, die Matte bleibt) wechselt ins Versteck, wenn weder Matte noch Versteck im Bild sind, also in einer Nahansicht. Die Nachricht kommt erst 1.4 s nach der Rückkehr zur Übersicht, damit man zuerst die leere Matte sieht.
- **Versteck pro Layout:** Am Desktop liegt sie neben den Büchern im Regal (von der Übersicht aus sichtbar, für Aufmerksame eine Abkürzung). Am Handy sieht man das Regal von der Stirnseite, die Seitenwand verdeckt die Bretter und oben drauf liegt ausserhalb des Kamerabilds; dort liegt sie auf dem Tisch direkt vor dem Regal, neben der Tasse. Gefunden durch Umschauen oder das «Miau! →» am Bildrand.
- **Foto-Prüfung mit Sichtlinie:** Vorher zählte jedes Foto, in dessen Rahmen ihr Mittelpunkt lag, auch durch eine Regalwand hindurch. Jetzt prüft ein Strahl von der Kamera, ob etwas Sichtbares dazwischen steht.
- **Keine Sackgassen:** Stufen gehen nur vorwärts, spätere Aktionen sind jederzeit erlaubt (Hope antippen, Nummer kennen, direkt fotografieren). Nach 60/120/180 s ohne Fortschritt schreibt Mira deutlichere Tipps (bis zur Lösung).
- **Entfernt:** «Geheimprojekt» im MacBook (war nur Platzhalter), Code auf der Visitenkarte, `unlock` im Terminal. Neu im Mac: App «Wo ist?», Finder › Programme, `ping hope`.
- **Umsetzung:** Quest-Kern + Szene selbst, iPhone (Mira-Unterhaltung) und MacBook («Wo ist?») parallel durch zwei Agenten mit fester Dateizuteilung. Doppelseite mit Pillow generiert (`scripts/sketches/quest_pages.py`). Ganze Kette auf Desktop (Maus) und Handy (Touch) durchgespielt, jeweils bis Hope zurück auf der Matte ist. 47 Tests.
- KI-Einsatz: Umsetzung mit Claude Code, Story-Idee und Richtung von Nils.

## 21.12.2026 – Quest «Wo ist Hope?», macOS nach HIG, Gästebuch, Doku
- **Ziel:** Besucher sollen mehr erreichen als nur schauen. Die Quest verbindet die Gegenstände: Nachricht von «Unbekannt» aufs iPhone (nach 3 Objekten oder 2 Min. aktiver Zeit) → Hope streicheln und mit der Kamera-App finden (Sucher lässt sich schwenken) → Code auf der Rückseite der Visitenkarte → im MacBook-Terminal eingeben → «Geheimprojekt». Zustand in `src/quest.js`, nur `localStorage`; 11 Tests.
- **iPhone:** Nachrichten mit Liste, Thread «Unbekannt», Mitteilung auf dem Sperrbildschirm, Banner, Badge. Die 3D-Bildfläche hat jetzt runde Ecken (vorher ragten die eckigen über den Rahmen). Kamera-Sucher nachts aufgehellt.
- **MacBook:** gleiche Gestaltung wie das iPhone, Regel «jedes Element führt irgendwohin oder fliegt raus» (Liste in `docs/macos-audit.md`), Esc schliesst nur das Oberste, Quest-Menü mit Zurücksetzen.
- **Gästebuch:** Notizblock mit Stiftbecher auf dem Tisch (Desktop und Handy). Gezeichnet wird per Raycast direkt in die Textur des obersten Zettels; gespeichert werden Striche (JSON, Koordinaten 0–255), nicht Pixel, damit der Server sie vollständig prüfen kann. «Ankleben» schickt die Notiz an `/api/notes` (Status `pending`, Rate-Limit, Obergrenze 300) und hängt sie sofort an die Pinnwand, aber nur auf dem eigenen Gerät. Freigabe über `/admin.html` mit `ADMIN_TOKEN`. Die zwei leeren «bald»-Rahmen sind weg (hingen hinter dem Betrachter).
- **Arbeitsweise:** mehrere Claude-Agenten parallel mit strikter Datei-Zuteilung (Quest-Kern, iPhone, MacBook, Inhalts-Audit; danach Backend + 3D-Gästebuch), ein unabhängiger Review, Fehler daraus behoben. Quest auf Desktop und Handy mit echten Eingaben durchgespielt.
- **Doku:** README (Quest, Gästebuch, neue Screenshots), Projektplan, Platzhalterliste im Vault.
- **Offen:** echte Inhalte (Karte, Reels, Hope, CV-Jahre, Belohnung), SQL der Tabelle `notes` erst beim Deploy geprüft, Push (fehlende Rechte), Test auf echtem iPhone.
- KI-Einsatz: Umsetzung mit Claude Code.

## 21.12.2026 – Skizzenbücher: Doppelseiten bleiben zusammen, kein Spalt, mehr Kontrast
- **Ein Scan = eine Doppelseite.** Vorher wurden quer gezeichnete Seiten einzeln über das ganze Buch gezogen und von ihrer Nachbarseite getrennt. Jetzt liegen beide Seiten eines Scans nebeneinander wie im echten Buch; Zeichnungen über den Bund bleiben ganz. Das Buch dreht sich nicht (kurz ausprobiert, wieder verworfen): quer gezeichnete Seiten bleiben quer wie im echten Skizzenbuch, wichtig ist nur, dass beide Seiten eines Scans zusammenbleiben.
- **Kein Spalt mehr im Bund:** Die Blätter sassen in der Höhe gestaffelt (bis 1 cm Abstand bei 100 Seiten) und der Deckel deutlich tiefer. Jetzt laufen die Seiten im Bund zum Rücken hinunter (Viertelkreis über 3 cm) und stossen links und rechts nahtlos aneinander; der offene Deckel liegt auf Rückenhöhe.
- **Kontrast:** Weisspunkt = Papierhelligkeit (90. Perzentil), Gamma 1.6 auf die Mitteltöne → Bleistift deutlich dunkler, Papier weiss bzw. creme. Farbseiten sanfter (1.25), Einband/Collage unverändert. Gilt auch für die Zuschnitte in voller Auflösung.

## 21.12.2026 – Alle Skizzenbücher neu gescannt, zugeschnitten und in drei Bücher geteilt
- 80 neue Scans (A4, 600 dpi, je eine offene Doppelseite, Rücken waagrecht). Vier Bücher erkannt: weisses Skizzenbuch (001–032), Moleskine creme (034–053), Sketchbook 2026 orange (054–078, Einband = gefalteter Flyer des Museums für zeitgenössische Kunst Belgrad) und ein liniertes To-do-Notizbuch (079–087).
- **Zuschnitt automatisch** (`scripts/sketches/`): Papier = alles, was nicht Scannerdeckel ist; als Hintergrund zählt nur, was mit dem Bildrand verbunden ist (sonst frassen dunkle Striche das Papier an). Weisser Deckel ist leicht bläulich, Papier neutral bis warm, daran trennt es sich. Falz = schmales Schattental nahe der Mitte. 4 Scans von Hand korrigiert. Rand 1.2 %, am Falz 3.5 % weg.
- **Drehung pro Seite** von Hand festgelegt (`pages.txt`): Die Bücher sind hochformatig, aber oft quer bemalt. Hochformatige Seiten eines Scans bilden im 3D-Buch eine echte Doppelseite, quer gezeichnete füllen randlos eine ganze Doppelseite (`wide`, jetzt ohne Rand).
- **Weggelassen** im Web: leere Seiten, Seiten mit privaten Notizen/To-dos/Telefonnummern, das linierte Notizbuch, der Museumsflyer. Für Nils liegen alle 134 Zuschnitte in voller Auflösung lokal (`~/Pictures/Sketchbook-Scans/2026-12-21/zugeschnitten/<Buch>/`).
- Web: 111 Bilder, 14 MB (Hochformat 640 × 896, quer 1280 × 896). Geladen wird weiterhin nur das Buch, das gerade offen ist. Die 27 alten Zuschnitte (`sb-*.jpg`) und `scripts/sketch-export.py` sind ersetzt.
- Stapel: Sketchbook 2026 (Titelbild + Innenseite als Scan), darunter das weisse Skizzenbuch (50 Doppelseiten) und das Moleskine (17). Die Fotos-App im iPhone zeigt alle Seiten.

## 21.12.2026 – Feinschliff: Katze, Visitenkarte, Monitor-Tabs, iOS im iPhone, macOS ohne Sackgassen, Kabel
- **Katze:** Hover zeigt «Hope · Sibirische Waldkatze – streicheln?», Streicheln meldet Name und Rasse. Kein Umriss mehr beim Hover (schien durchs Fell), Flag `outline: false` in `SECTIONS`.
- **Visitenkarte:** frei um alle Achsen drehbar (Quaternion; Ziehen dreht um die Hoch- bzw. Querachse der Kamera), Schwung läuft sanft aus, die Karte bleibt liegen, wo man sie loslässt. Öffnen = eine Umdrehung, landet mit der Vorderseite oben. Hover hebt sie 1.2 cm an (wie das iPhone). Eigenes Design: `public/card/front.png` und `back.png` (85:55) ersetzen die gezeichnete Karte; Kamera zielt auf die angehobene Karte.
- **Monitor:** NK Studios · Watch ist der erste Tab. Tabs schliessen (×) und öffnen (+); ein neuer Tab zeigt Lesezeichen für alle Seiten, auch geschlossene. Letzter Tab zu → neuer Tab bleibt.
- **iPhone (`src/fake-ios.js`):** echtes HTML wie beim macOS, per Homographie auf den Bildschirm gelegt; die Canvas zeigt nur noch den Sperrbildschirm (Übersicht, Kameraflug). Sperrbildschirm mit grosser Uhr, Mitteilung und «Zum Entsperren nach oben wischen» (beim ersten Mal animiert; danach entsperrt das Handy von selbst, wie Face ID). Zwei Home-Seiten zum Wischen, Widgets (Uhr Zürich, NK Reels, Hope, Wetter, Projekt), Dock mit Milchglas. Apps bleiben im Handy: Nachrichten (Kontakt-Chat, vorher Popup), **NK Reels** (senkrecht scrollen, Doppeltipp = Herz, Videos laden erst, wenn sichtbar), Instagram/LinkedIn/GitHub als Nachbau, Fotos (Skizzen), Wetter, Notizen, Kontakte, Hope, Kamera (Sucher = Blick auf den Tisch), Safari, Einstellungen (Dunkelmodus). Mit Maus wird der Zeiger über dem Handy zu einem runden «Finger», der beim Ziehen eine Spur zieht.
- **HIG:** Die Seiten der Apple Human Interface Guidelines werden erst im Browser gerendert und liessen sich nicht abrufen; Masse daher nach iOS-Gewohnheiten (Icons 62 pt, 4 Spalten, Widgets 2×2 mit 22 pt Radius, Systemschrift, Milchglas mit `backdrop-filter`). Eigene Icons, keine Apple-Grafiken.
- **MacBook ohne Sackgassen:** Menüleiste mit echten Menüs (Über diesen Mac, Ruhezustand, Neustart mit Boot-Balken, Dunkelmodus, Hintergrund, Fensterliste, Hilfe), WLAN/Batterie/Uhr mit Menü, Finder mit Ordnern (Schreibtisch, Dokumente, Projekte, Papierkorb), Projekte öffnen eine Übersicht mit «Auf dem Monitor ansehen», Papierkorb mit kleinen Geschichten, Nachrichten als eigenes Fenster statt Sprung zum Handy.
- **Kabel (`src/models/cables.js`):** weisse Kabel vom Monitor und MacBook über die hintere Tischkante zum Boden, ein Mesh (ein Zeichenaufruf), werden neu gebaut, wenn das Layout Objekte verschiebt. Die Lampe hat keins (Akku-Lampe).
- **Geprüft** (Headless Chrome, echte Maus- und Touch-Eingaben per CDP, Desktop 1600 × 900 und Handy 390 × 844): Entsperren per Wischen vom Home-Balken, Seiten wischen, Reels und Listen per Finger scrollen (eigenes Scrollen, weil natives Scrollen im gekippten Handy nicht ankam), Finger-Zeiger mit Spur, Karte um beide Achsen ziehen, hält, wird ohne Fokus wieder flach; ganze Kontakt-Unterhaltung im Handy und im Mac-Fenster gegen einen nachgebauten Server (Captcha + Senden), Unterhaltung bleibt beim Schliessen der App erhalten; Kamera öffnet ohne Wartezeit. 20 Tests grün, Build ok. **Nicht geprüft:** echter Server lokal (Docker aus), echtes iPhone/Android (Tastatur im 3D-Handy), Safari, Firefox.
- KI-Einsatz: Umsetzung mit Claude Code.

## 19.12.2026 – Katze auf der Schneidematte, Antippen, Handy-Szene schlanker
- **Feedback (Nils, Sprachnachricht):** Katze soll direkt auf der Schneidematte sitzen, nicht auf dem gefalteten Hoodie. Antippen prüfen: ein Tipp wählt genau ein Objekt, auch wenn er knapp daneben liegt. Am iPhone hält die realistische Szene nicht mit (Texturen laden). Offen gelassen: ob der Stil insgesamt geändert werden soll.
- **Katze:** Hoodie in Blender nach «Alt (ersetzt)», Katze 4.5 cm tiefer. Im Code wird der Hoodie nicht mehr zur Katze gezählt; die Katze steht auf Tischhöhe, die Matte hängt an ihr und wandert im Handy-Layout mit.
- **Antippen, mit Trefferkarte geprüft** (Raster über den Bildschirm, pro Punkt gefragt, welches Objekt gewählt würde):
  - Problem: Die unsichtbare Trefferbox des Monitors reichte über einen Teil des Bücherregals und der Wand, die des Fensters weit nach links. Ursache: Die Box wurde um *alles* im Objekt gelegt, auch um unsichtbare Träger (gecodetes Modell unter dem Blender-Modell) und den Ausblick hinter der Wand. → Box nur noch um sichtbare, antippbare Teile. Monitor-Fläche im Raster 1584 → 613 Punkte.
  - Toleranz: Trifft der Tipp nichts, werden zwei Ringe um den Punkt abgefragt (Finger 26 px, Maus 6 px); das Objekt mit den meisten Treffern gewinnt, der innere Ring zählt doppelt. Es wird immer genau ein Objekt gewählt. In der Nahansicht bleibt es genau, dort heisst daneben «zurück».
  - Vorhang: Ein Druck auf Lampe oder MacBook vor dem Vorhang startete einen Vorhang-Zug. Jetzt gilt, was vorne liegt.
- **Handy-Szene** (`blender/slim-lite.mjs`, ohne neu zu backen): praktisch einfarbige Texturen werden zu einem Farbwert im Material (16), Rauheit/Metall ausserhalb der Hauptobjekte zu Mittelwerten (32), Selbstverschattung auf 128 px (108 Texturen). 221 → 184 Texturen, Grafikspeicher ≈ 146 → 89 MB, Datei 7.5 → 6.8 MB. Nicht gebrauchte Teile der Szene (Hoodie) geben ihren Speicher nach dem Laden frei.
- **Messen am Handy:** `?debug` zeigt oben links jede Sekunde Bildrate, Zeichenaufrufe, Dreiecke und Texturen. `?fur=0` (bis 36) stellt die Zahl der Fell-Schalen ein, um zu sehen, wie viel das Fell kostet.
- **Geprüft:** Trefferkarte vorher/nachher (Desktop-Layout), Katze auf der Matte in beiden Layouts, schlanke Handy-Szene lädt und sieht gleich aus, keine Konsolenfehler, Tests und Build. **Nicht geprüft:** echtes iPhone; die Ursache des Problems dort ist noch nicht bekannt.
- **Offen:** Raum und Tisch in Blender weiter ausbauen (was genau, ist noch zu klären); Stilfrage erst nach der Messung am iPhone entscheiden.

## 18.12.2026 – Raum-Deko aus Blender: Tür, Sofa, Teppich und Kleinteile
- **Ausgangslage:** Nils hat neue Modelle in die Blender-Szene gelegt (Flügeltür, Chesterfield-Sofa, grüner Schrank mit Orchidee, Beistelltisch, Zeichentisch, Perserteppich, Ringbuch, Stiftebecher, Bücher, Schneidematte). Vorgabe: Leistung am Handy und Desktop bleibt hoch, Deko darf grob sein.
- **Platzierung:** Die Wände des Raums stehen im Code (`room.js`: ±3.4 m seitlich, 2.6 m hinter dem Tisch, Boden −0.75). In Blender gibt es dafür jetzt eine Drahtbox «Raum-Hülle (Code)». Tür an die Rückwand (auf 2.33 m Höhe skaliert, vorher 3.35 m), Sofa an die linke Wand mit Beistelltisch daneben, Zeichentisch an die rechte Wand, Schrank rechts an die Rückwand, Teppich unter Tisch und Stuhl. Mehrere Modelle standen 13 cm unter dem Boden oder auf Tischhöhe.
- **Eigene, leichte Datei:** `blender/decor-prep.py` erzeugt `public/models/room-decor.glb` (804 KB). Pro Gegenstand: alle Teile zu einem Gitter, stark vereinfacht, eine kleine Farbtextur. Die Farbe aller Materialien und die Selbstverschattung werden vom Original auf das vereinfachte Gitter gebacken (Cycles, «selected to active»). Keine Normal-, Rauheits- oder Metall-Texturen, keine Schatten von der Deko.

  | Gegenstand | Dreiecke vorher → nachher | Textur |
  |---|---|---|
  | Tür | 11 927 → 2 498 | 512 px |
  | Sofa | 45 556 → 5 995 | 512 px |
  | Schrank | 18 467 → 3 496 | 512 px |
  | Orchidee | 49 310 → 1 499 | keine (Farbe pro Fläche) |
  | Beistelltisch | 49 493 → 1 799 | 256 px |
  | Zeichentisch | 12 010 → 2 494 | 256 px |
  | Teppich | 758 → 60 | 1024 px |
  | Ringbuch | 9 052 → 700 | 256 px |
  | Stiftebecher | 318 454 (mit Unterteilung) → 2 500 | 256 px |
  | Bücher | 2 768 → 700 | 256 px |
  | Schneidematte | 472 → 8 | 512 px |

  Zusammen 21 749 Dreiecke und 10 Texturen.
- **Probleme:** Der Stiftebecher ist ein Drahtgitter aus tausenden Einzelteilen und liess sich nicht vereinfachen → jedes Teil wird durch seine konvexe Hülle ersetzt (Becher = Zylinder, Stifte = Stäbe), das Gitter landet in der Textur. Die Orchidee backte schwarz (Blätter zu dünn für die Strahlen) → eigener Gegenstand mit Materialfarbe pro Fläche statt Textur. Das Glas des Beistelltischs hat keinen Principled-Shader → vor dem Backen durch eine helle Fläche ersetzt.
- **In der Seite:** `src/models/room-decor.js` lädt die Datei parallel zur Szene. Möbel stehen fest im Raum (Desktop und Handy gleich). Bücher hängen am Regal, die Schneidematte an der Katze, damit sie im Handy-Layout mitwandern. Ringbuch und Stiftebecher gibt es nur im Desktop-Layout (der Handy-Tisch ist schmaler). Die gecodeten Platzhalter (Tür, Sideboard mit Pflanze, roter Teppich) verschwinden, sobald die Deko geladen ist; ohne Datei bleiben sie.
- **Gemessen** (lokal, `?full` und `?lite`, Blick vom Handy-Standpunkt nach hinten, links, rechts): +3 bis +6 Zeichenaufrufe und +6 000 bis +10 000 Dreiecke pro Blick (von ≈ 1.1 Mio. voll bzw. ≈ 0.42 Mio. leicht; das meiste davon ist das Katzenfell). Bildrate in der Desktop-Übersicht mit Deko 25.5, ohne 24–25 Bilder/s (gleiche Maschine wie am 17.12.). Keine Konsolenfehler.
- **Geprüft:** Ansichten bei Tag (13 Uhr) und Nacht (22 Uhr); Skizzenbuch öffnen und blättern, Katze streicheln; Wechsel ins Handy-Layout (Fenstergrösse per Skript auf 500 × 950 gesetzt, das Browserfenster liess sich nicht schmal ziehen): Ringbuch und Stiftebecher verschwinden, Bücher bleiben im Regal, Matte bleibt unter der Katze. **Nicht geprüft:** echtes Handy.
- **Nacht:** Tür und Sofa waren nachts fast schwarz (dunkles Holz und Leder, schwaches Raumlicht). Die Farbe wird jetzt beim Backen angehoben (Tür ×1.9, Sofa ×1.7, Schrank und Zeichentisch ×1.5), das kostet zur Laufzeit nichts. Sofa und Zeichentisch stehen am Rand der Reichweite des Raumlichts und bleiben nachts dunkel.
- **Offen:** Die Möbel werfen keinen Schatten und stehen dadurch etwas lose auf dem Boden. In Blender wurden Sofa (0.53 → 0.8) und Tür (1 → 0.687) skaliert; Sicherung vor den Änderungen: `desk-scene-backup-1218.blend`. Die Sammlung «Classic Interior Door» in Blender ist leer, nur die «Mansion Door» ist angekommen. Die zwei «bald»-Rahmen hängen noch.
- **Export:** `web-prep.py` überspringt die Deko-Sammlungen und die Drahtbox, damit sie nicht doppelt in der Hauptszene landen (Änderung noch nicht ausgeführt, die Hauptszene wurde nicht neu gebacken).
- KI-Einsatz: Umsetzung mit Claude Code (Blender über MCP, Backen per Skript).

## 17.12.2026 – Katze: Sibirisches Fell, Haar-Physik, Schnurrhaare, Streichel-Sperre
- **Fell nach Rassestandard (Sibirische Waldkatze):** dreifaches Fell = zwei Haar-Raster im Shader, dichte kurze Unterwolle plus weniger, lange Deckhaare. Länger an Halskrause (jetzt rund um den Hals), Brust, Bauch, «Hosen» an den Hinterbeinen und Schwanz; kürzer über den Schulterblättern; Büschel an den Pfoten. Lange Stellen sind ungleich lang (zottiger Umriss), Haare neigen sich zur Spitze. Fell insgesamt ≈ 30 % länger, am Desktop 36 statt 24 Schalen (Handy weiter 14). Gesicht bleibt so kurz wie vorher, damit Augen und Zeichnung frei bleiben.
- **Ohren:** «Luchspinsel» an der Spitze und helle Büschel im Ohr als einzelne Haare (die Schalen lassen das Ohr-Innere aus). Die Ohrspitze wird im Mesh gesucht.
- **Haar-Physik:** Die Katze steht still, nur das Skelett bewegt sich. Drei Punkte auf der Haut (Schnauze, Rücken, Schwanz) werden pro Bild verfolgt; an jedem hängt eine gedämpfte Feder. Der Rückstand der Feder lenkt die äusseren Schichten aus (wächst mit dem Quadrat der Höhe): das Fell bleibt hinter der Bewegung zurück und federt nach. Dazu ein leises Wogen im Sitzen und beim Streicheln eine Welle, die vom Kopf zum Schwanz das Fell flachdrückt.
- **Schnurrhaare:** spitz zulaufend, 11 statt 7 pro Seite. Bleiben an die Haut geskinnt, aber biegen sich jetzt: Wurzel steif, Spitze weich; zwei Federn mit verschiedener Frequenz, damit sie nicht im Gleichtakt schwingen. Stellung nach Stimmung (Drehung um die Wurzel): schlafend leicht angelegt, beim Putzen/Gähnen nach vorn gestellt; ab und zu zuckt eine Seite. Quelle für die Stellungen sind Ratgeber zur Körpersprache, keine Messung; fürs Gähnen fand ich keine Angabe.
- **Streichel-Sperre:** Solange die Antipp-Animation läuft (plus Überblenden zurück), wird ein weiterer Klick ignoriert und auch nicht in der Datenbank gezählt. `pet()` gibt `true`/`false` zurück. Geprüft: drei Aufrufe direkt nacheinander → eine Animation, eine Anfrage an `/api/cat/pet`.
- **Problem:** Mit 36 Schalen fiel die Bildrate (auf meinem Rechner von etwa 25 auf 20 Bilder/s; ohne Fell 31). Ursache gemessen: nicht die Eckpunkte und kaum die Fellfarbe, sondern die Beleuchtung je Bildpunkt, weil die Schalen von innen nach aussen gezeichnet wurden und jede Schicht voll beleuchtet wurde. Lösung: aussen zuerst zeichnen (`renderOrder`), dann fällt alles Verdeckte durch den Tiefentest → wieder etwa 25 Bilder/s, gleich wie vorher mit 24 Schalen (je 3 × 4 s gemessen, alt 24.4–26, neu 24.7–25.7). Zusätzlich: ein gemeinsames Shader-Programm für alle Schalen, Haar-Test vor der Fellfarbe, Körperfarbe je Eckpunkt (nur der Kopf je Bildpunkt).
- **Geprüft:** Auslenkung der Schnurrhaare live mitgelesen: im ruhigen Sitzen praktisch null (nur Zittern und Zucken), während Putzen/Gähnen im Schnitt etwa 10–15 % der Haarlänge, in schnellen Momenten bis zur Grenze von 45 %. Form der Biegung und die Stellungen mit festen Testwerten angeschaut. In der Übersicht ist die Katze klein, dort sieht man vor allem das Fell schwingen; die Schnurrhaare sieht man aus der Nähe (Handy).
- **Offen:** Ein gesperrter Klick gibt keine Rückmeldung; Zeigehand und «streicheln?» bleiben stehen.
- **Grenze:** Aus nächster Nähe sieht man die Schalen weiter als Stufen/Plättchen; einzelne lange Strähnen gehen mit dieser Technik nicht. Am Handy (14 Schalen) wirkt das längere Fell aussen etwas durchscheinender.

## 16.12.2026 – Eigener Mauszeiger, Finger-Blob am Handy
- Ein Zeiger-Set (Pfeil, Zeigehand, Greifhand) einmal als Pfad gezeichnet (`src/cursor-art.js`) und zweimal gebraucht: als CSS-Zeiger über der ganzen Seite (Szene, Leisten, Panel, Chat, macOS auf dem MacBook) und als Textur für den Zeiger im Monitor. Vorher: System-Zeiger überall, im Monitor ein unscharfes 128-px-Bild.
- Technik: echter CSS-`cursor` mit Bild (1x und 2x, `image-set`), kein nachgezogenes DOM-Element → keine Verzögerung, funktioniert auch über Dialogen. Nur mit Maus (`hover` + `pointer: fine`); sonst gelten die System-Zeiger.
- Grenze: In eingebetteten fremden Seiten (ankstudios.ch, motion.add-use.ch, YouTube) bestimmt die fremde Seite den Zeiger; von aussen lässt er sich nicht setzen, ohne die Klicks zu blockieren. Für die eigenen Seiten ginge es nur, wenn sie denselben Zeiger selbst einbinden.
- Handy: Der Punkt der Gesten-Hinweise ist jetzt ein Blob, der dem Finger folgt (zieht leicht nach, streckt sich in Wischrichtung) und nach dem Loslassen zum Hinweis zurückgleitet. Nach 7 s ohne Berührung in einer Nahansicht macht er die passende Geste nochmals still vor (ohne Text), höchstens zweimal pro Objekt.
- Entscheid: kein zweites Element, sondern derselbe Punkt für «Geste vormachen» und «Finger folgen»; so lernt man ihn als den eigenen Finger lesen.

## 16.12.2026 – Drei Skizzenbücher, immer Doppelseite
- Aus einem Buch mit zwei Attrappen wurden drei gleich gebaute Bücher (`SKETCH_BOOKS` in `content.js`). Ein durchgesehenes Buch schliesst sich und legt sich neben den Stapel, das nächste hebt ab und öffnet sich; zurückwischen am Anfang holt das vorige Buch wieder. In der Übersicht öffnet ein Tipp auf ein bestimmtes Buch genau dieses.
- Die Kamera bleibt immer auf der ganzen Doppelseite; die Schritte «erst links, dann rechts» sind weg. Entscheid: am Desktop klar besser (kein Springen). Am Handy wird jede Seite dadurch nur etwa halb so breit; noch lesbar, aber klein.
- Bücher 2 und 3 haben noch keine Scans: sie bleiben geschlossen im Stapel und werden übersprungen. Zum Testen füllt `?buecher` sie mit Platzhaltern.
- Speicher: Seitentexturen (je ≈ 2 MB) werden erst geladen, wenn ein Buch angefasst wird, und nach dem Schliessen freigegeben. Geschlossene Bücher zeigen einen Block statt der einzelnen Blätter.
- Stolperstein: `main.js` klont beim Start alle Materialien für den Hover; Texturen werden deshalb über `mesh.material` getauscht, nicht über die ursprüngliche Referenz.

## 16.12.2026 – Katze mit langem Fell (Norwegische Waldkatze)
- Vorlage: Foto einer Norwegischen Waldkatze. Das Fell bleibt «shell fur» (24 Schalen, Handy 10), die Animationen laufen unverändert.
- Länge je Körperstelle aus der Ruhepose berechnet: Halskrause und Schwanz lang, Gesicht, Ohren und Pfoten kurz. Äussere Schichten sinken nach unten ab, damit das Fell hängt statt absteht.
- Farbe im Shader statt als Textur: getigerter Rücken (Rauschen + Streifen), Brust, Bauch, Pfoten und Schnauze weiss. Augen und Nase behalten die Originaltextur.
- Problem: erste Version war durchscheinend und fast weiss → mehr Haare bis in die äusseren Schichten, kürzere Länge, Weiss-Bereiche enger gefasst.
- Grenze der Technik: von der Seite sieht man die Schichten als feine Stufen; einzelne lange Strähnen wie im Foto gehen damit nicht.
- Danach auf meine eigene Katze umgefärbt (blue tabby point): cremefarbener Körper mit grau-beigem Rücken, graue Gesichtsmaske, weisse Schnauze und Halskrause, dunkelgrauer Schwanz, blaue Augen.
- Problem: Farben wirkten fast weiss → das Originalmaterial leuchtete weiss (Emission) und das Szenenlicht hellt stark auf; Emission entfernt, Farbwerte deutlich dunkler gewählt.
- Problem: Augen blieben schwarz → die Augen-Texel sind schwarz und halb durchsichtig; Iris wird jetzt im Shader an der gemessenen Augenposition gezeichnet und deckend gemacht.
- Kopf nach Nahaufnahme überarbeitet: rundum längeres Fell mit Wangenmähne, kurz nur um Augen, Nase und Maul; Maske mit Stirnstreifen, dunkler Augenumrandung, hellem Fleck über den Augen, braunem Nasenrücken. Problem: hängendes Fell verdeckte die Augen → am Kopf sinkt das Fell kaum ab.
- Augen neu: Mandelform mit dunklem Lidrand, Iris mit feinen Strahlen und dunklem Rand, runde Pupille, Schatten unter dem Oberlid, Glanzpunkt. Problem: Pupille war schräg verzerrt, weil die Augenfläche schief im Kopf liegt → Mittelpunkt und Achsen des Auges werden beim Laden aus dem Mesh gemessen (Hauptachsen der dunklen Augen-Vertices).
- Schnurrhaare und Tasthaare über den Augen als dünne Röhren. Problem: an einem einzelnen Kopfknochen befestigt lösten sie sich in Animationen von der Schnauze → jedes Haar übernimmt die Knochengewichte des nächsten Hautpunkts und läuft als SkinnedMesh am selben Skelett mit.
- Gesichtszeichnung nach Nahaufnahme verfeinert: getickte Maske mit Haarstrich von der Nase weg, Brauenlinien über den Augen, helle «Brille» und heller Fleck über jedem Auge, Tränenstrich, zwei Wangenstreifen, beiger Nasenrücken, Punkte am Schnurrhaarkissen; Augen graublau mit braunem Rand. Problem: feine Linien verschwanden → das Fell verschiebt die Farbe bei schrägem Blick (Parallaxe der Schalen); Fell auf der Maske gekürzt, Linien breiter und dunkler. Mit Debugfarben geprüft, dass die Marken an der richtigen Stelle liegen.

## 16.12.2026 – Fenster aus Blender, Ausblick mit Tiefe, Fell, Dampf
- Fenster und Vorhang kommen jetzt aus der Blender-Szene (Rundbogenfenster, Stoffbahnen). Die gecodete Logik bleibt: Wetterbild, Vorhang ziehen/klicken. Zum Öffnen wird jede Stoffbahn zur Aussenkante hin zusammengeschoben.
- Problem: Das Fensterglas war nur über den Alpha-Kanal durchsichtig, das geht beim Backen verloren → Glasflächen im Export-Skript gelöscht.
- Ausblick mit Parallaxe: Das Foto liegt auf einem gewölbten Gitter hinter der Wand (Dächer nah, Horizont weit), vom Blickpunkt der Übersicht aus projiziert. Eine unsichtbare Fläche in der Fensteröffnung schreibt nur Tiefe, damit die Wand den Ausblick dort nicht verdeckt. Pro Layout (Desktop/Handy) wird neu projiziert.
- Lichtstrahlen: statt harter Streifen 16 fast durchsichtige Schichten mit weichen Rändern und langsam ziehendem Dunst (Shader).
- Katze: Fell als «shell fur» – 14 Schalen über dem Körper (Handy 7), die dem Skelett folgen; ein Rauschmuster lässt einzelne Haare stehen. Problem: Der Hover-Code klonte die Materialien und verlor dabei den Fell-Shader → Effekt-Meshes werden übersprungen.
- Dampf über der Tasse: eine zur Kamera gedrehte Fläche mit aufsteigendem Rauschen.
- Bonsai entfernt (kippte, Nadeln schwarz), dafür Bogenhanf von BlenderKit. Gefalteter Hoodie unter der Katze selbst modelliert (BlenderKit hat nur getragene). Mac Studio auch aus dem Export entfernt.
- Szene neu gebacken: 11.1 MB (voll), 7.5 MB (Handy).
- Vorhang hing in der Blender-Datei 4.5 cm neben der Fenstermitte → wird beim Laden auf den Rahmen zentriert.
- Handy: Kamera näher an den Tisch (Katze und Skizzenbuch am Bildrand, Lampe und Tasse ausserhalb). So bringt das Umsehen neue Objekte ins Bild, statt ins Leere zu führen.
- KI-Einsatz: Umsetzung mit Claude Code (Blender über MCP, Shader in three.js).

## 16.12.2026 – Bildschirme exakt eingepasst, Mac Studio entfernt
- Bildflächen in Blender gemessen statt geschätzt: MacBook am Material «SCREAN IMAGE» (98.7 % der Deckelbreite, 92.6 % der Höhe, Unterkante 6.5 % über dem Scharnier), iPhone am Material «Touch screen» (96.05 % × 98.14 % des Glases). Der Monitor hat nur ein Material, dort gelten die Masse des Studio Display (Bild 59.67 cm von 62.3 cm Breite, mittig im Gehäuse).
- Die Bildfläche des MacBook schwebte vorher ~7 mm vor dem Glas (Vorderkante des Deckels = Scharnierwulst). Jetzt liegt sie auf Glastiefe, damit verschiebt sich beim Schwenken nichts mehr.
- Mac Studio aus der Szene genommen (wird nicht mehr aus der Datei gelöst).

## 15.12.2026 – Leichte Szene fürs Handy
- Am iPhone erschienen nach dem Go-live die alten gecodeten Modelle. Vermutung: Grafikspeicher. Die Szene hat ~240 Texturen, entpackt ≈ 700 MB; iOS Safari bricht das Laden ab, die Seite fällt still auf die gecodeten Modelle zurück.
- Zweite Datei `desk-scene-mobile.glb` (`blender/shrink-textures.mjs`, dann gltf-transform): Farbtexturen 512 px, Rauheit/Metall/AO 256 px, Tisch/Skizzenbuch/Karte doppelt so gross. ≈ 160 MB Grafikspeicher, 9.4 MB Download. Touch-Geräte laden diese Datei (`?lite` / `?full` erzwingt eine Variante).
- Am Handy zusätzlich: kein Schatten vom Lampen-Punktlicht (sechs Schattenkarten), Sonnenschatten 1024 statt 2048.
- `?debug` zeigt unten eine Statuszeile: welche Szene geladen wurde, Ladefehler, verlorener WebGL-Kontext.

## 15.12.2026 – Neuer Look live: Blender-Szene, Lichtstrahlen, Zürich im Fenster
- Die gebackene Blender-Szene ersetzt die gecodeten Modelle (`src/models/blender-scene.js`). Jedes Objekt wird aus der Szene gelöst und normalisiert, seine Blender-Lage wird zum Desktop-Layout. Monitor, MacBook und Handy behalten die gecodete Logik; nur deren Bildschirm wird auf den Bildschirm des Blender-Modells gesetzt (der MacBook-Deckel hängt im gecodeten Deckel und klappt weiter auf, das iPhone hebt sich beim Antippen).
- Ursache für den «glitchenden» Tisch: `web-prep.py` hat jedes Mesh über 4000 Dreiecke vereinfacht (Tisch 7608 → 3000), das hat die UVs zerrissen. Jetzt nur noch über 15 000 und sanft.
- Ambient Occlusion pro Objekt gebacken (nur Selbstverschattung, sonst gäbe es am Handy Geisterschatten, weil die Dinge dort anders stehen). Kompression mit gltf-transform (Meshopt + WebP): 28.8 → 13.4 MB.
- Licht: dunkler und wärmer, Sonne scheint durchs Fenster (hinten links), Umgebung nur für Spiegelungen. Die Lichtstrahlen gibt es jetzt auch tagsüber und in der Dämmerung (warm), nachts als Mondlicht, mit schwebendem Staub. Vorhang zu = kein Strahl.
- Fenster: 26 geplante Fotos vom Blick über die Altstadt (Grossmünster, See, Alpen), mit Gemini aus einem Grundbild abgeleitet, damit der Ausschnitt gleich bleibt. Jahreszeit × Wetter × Tag/Nacht; Tag und Nacht werden nach Tageslicht überblendet, in der Dämmerung kommt warmes Licht dazu. Regen und Schnee fallen weiterhin animiert davor. Alle vier Jahreszeiten sind da; fehlt ein Paar, nimmt das Fenster den Sommer.
- Rückfall: `?alt` zeigt die alte gecodete Szene; fehlt die Datei, bleibt sie automatisch.

## 15.12.2026 – Blender Phase 2: lokale Vorschau
- Nils hat die Modelle ersetzt; Grössen auf echte Masse gebracht, Bonsai und Tasse von BlenderKit, alte Modelle in «Alt (ersetzt)».
- `blender/web-prep.py`: leichte Web-Kopie aus der .blend (ersetzte Modelle und Rig-Hilfen raus, Katze nur 4 Animationen, Bonsai-Nadeln 700 statt 5000, Unterteilung aus, schwere Teile vereinfacht, Texturen ≤ 1024 px als WebP, Texturen ohne Bild entfernt). Ergebnis ≈ 314 000 Dreiecke, 23 MB.
- `preview.html` (nur lokal): Szene mit Abendlicht, Umschauen per Maus/Finger, Katze sitzt/schläft, putzt sich oder gähnt beim Antippen.
- Noch offen für Phase 2: Licht backen, Materialien (Regal-Rauheit, Nadeln, Katzenfell, Vorhang-Shape-Keys), Teile benennen, Nachbau in der echten Szene.

## Idee (Nils, 15.12.2026): Startauswahl am Handy
- Vor der 3D-Szene ein Startbildschirm mit zwei Karten: «Handy bewegen» und «Wischen», je mit kleiner Animation (Handy dreht sich / Finger zieht), damit sofort klar ist, wie man sich umschaut.
- Tippt man «Handy bewegen», kommt sofort die Abfrage von Safari/Chrome für die Bewegungssensoren (statt spät, wenn die Szene schon sichtbar ist). Abgelehnt → automatisch Wischen.
- Ersetzt die heutige Karte «Schau dich um» (#29).

## 14.12.2026 – Blender-Szene zum Weiterbauen
- `blender/scene/desk-scene.blend`: das Desktop-Layout der Website als Blender-Szene (aus three.js mit GLTFExporter exportiert, nicht nachmodelliert). Sammlungen Interaktiv / Deko / Neu / Raum / Licht, Kamera = Website-Blick (16 mm, gleiches Sichtfeld).
- Regeln für den Nachbau in `blender/README.md` (auch als Textblock «LIESMICH» in der Datei): ein oberstes Objekt pro Ding mit festem Namen, Ursprung unten Mitte, Meter, nur um Z drehen, Teilnamen, die der Code braucht (`screen`, `keys`, `cap`, `card`).
- Rückweg `blender/export.py`: `layout.json` (three.js-Achsen) + jedes Objekt als eigenes GLB in `blender/out/`. Round Trip geprüft: unveränderte Szene ergibt exakt das Layout der Website.
- `.blend`/`.glb` (≈ 28 MB) nicht im Git; `__portfolio.exportScene()` (nur Dev-Server) erzeugt den Export neu.

## 13.12.2026 – Handy: Frage nach dem Bewegungssensor beim Start
- iPhone/Safari gibt die Ausrichtung des Handys erst nach einer Erlaubnis frei, und fragen darf eine Seite nur nach einem Antippen. Darum erscheint beim Start eine Karte «Schau dich um» mit «Bewegung erlauben» und «Lieber wischen».
- Erlaubt → der erste Blick folgt der Handy-Bewegung. Abgelehnt oder «Lieber wischen» → sofort Wischen, die Wahl wird gemerkt (localStorage), beim nächsten Besuch kommt keine Frage mehr. Umstellen geht jederzeit über den Umschalter unten (der fragt bei Bedarf erneut).
- Android und andere Geräte brauchen keine Erlaubnis: keine Karte, direkt Handy bewegen; ohne Sensordaten nach 2 s Wischen.
- Solange die Karte offen ist, warten Leuchten und Gesten-Hinweise.

## 13.12.2026 – Kontakt als Chat (Nachrichten) mit Mails und Captcha
- Die Mail-App auf dem MacBook heisst jetzt **Nachrichten** (grün). Kontakt läuft als Chat im iMessage-Stil (`src/chat.js`): Nils fragt nacheinander nach der Nachricht, dem Namen, der E-Mail und einer Rechenaufgabe. Prüfung direkt im Chat, Fehler kommen als Antwort von Nils. Das Handy und das Info-Panel öffnen denselben Chat.
- **Captcha** wie bei Add Motion (`server/captcha.js`): `GET /api/captcha` gibt eine signierte Aufgabe (HMAC-SHA256, 10 min gültig), der Server speichert nichts ausser benutzten Antworten (keine Wiederverwendung). Dazu weiterhin der Honigtopf und max. 5 Nachrichten pro 10 min und IP.
- **Mails** (`server/mailer.js`, nodemailer 10.6; die ältere 7.x hat bekannte Lücken): Benachrichtigung an `CONTACT_TO` mit «Antworten» an die Person, Bestätigung an die Person mit ihrer Nachricht. Zugangsdaten nur als Umgebungsvariablen (Coolify), nie im Code. Ohne SMTP wird nur gespeichert. Es reicht, wenn Speichern oder Mail klappt.
- Lokal getestet mit Mailpit (Mail-Fänger, schickt nichts raus): beide Mails kommen an, falsche Rechenaufgabe → neue Aufgabe. 5 neue Tests (Captcha, Mailer, API).

## 13.12.2026 – Echte Skizzen im Skizzenbuch
- 19 Drucker-Scans (PDF, A4) mit pdftoppm in PNG umgewandelt. Jeder Scan ist eine offene Doppelseite, quer aufgelegt: obere Hälfte = rechte Seite, untere = linke. Das Buch (ca. 13 × 21 cm) ist breiter als A4, darum hat der Scanner unten an jeder Seite einen Streifen abgeschnitten; zugeschnitten wird oben bündig.
- Pro Seite: Papier erkannt, am Falz geteilt, in Buchrichtung gedreht. Quer gezeichnete Skizzen (Strohhut-Gruppe, Stadt, «Catch Use» …) aufrecht gedreht und aufs Papier gesetzt (`fit`), der Rest füllt das Blatt (`full`). Kontrast nur in der Helligkeit verstärkt, damit das Papier nicht verfärbt. 27 JPGs, zusammen 3.2 MB. Skript: `scripts/sketch-export.py`.
- Deckel aussen: das «Sketchbook 2026»-Titelbild, Rückseite und Kanten orange wie das echte Buch. Innenseite des Deckels: die eingeklebte Fotocollage, rechts daneben der violette Titel.
- Leere Seiten (`blank`) werden beim Durchgehen übersprungen. Doppelseiten für zusammengehörige Paare (Katzen, Porträts, Stadt), sonst einzeln.
- Nicht verwendet: Scan 06 (doppelt), 17 (schwarz, leer), 18/19 (Lederhülle).
- **Gross über beide Seiten:** Quer gezeichnete und einzeln gescannte Skizzen (Strohhut-Gruppe, Figur am Tisch, Federmantel, Platz, Altstadt, violette Skizze, «Catch Use», Raum) bekommen je eine eigene Doppelseite. Das Bild wird auf zwei Leinwänden gezeichnet, jede zeigt ihre Hälfte, der Rücken läuft durch die Mitte. Inhalt neu als Liste von Doppelseiten (`SKETCH_SPREADS`: `{ wide }`, `{ view, left, right }`).
- Die rohen Scans liegen in `sketch-scans/` (nicht in git).

## 13.12.2026 – Skizzenbuch: Doppelseiten und Einzelseiten
- Beide Seiten eines Blatts tragen jetzt eine Skizze (vorher war die Rückseite leer). Seite 1 liegt allein rechts, danach Doppelseiten 2+3, 4+5, …
- Pro Doppelseite wählbar in `src/content.js` (`SKETCH_VIEWS`): `'double'` zeigt die ganze Doppelseite, `'single'` zuerst die linke Seite nah, nach einem Wischen die rechte, dann weiter zur nächsten Doppelseite. Entschieden wird, wenn die echten Skizzen da sind. Zurzeit: Seite 1 → Doppelseite → links/rechts → Doppelseite → links/rechts.
- Die Kamera rahmt jeden Schritt neu (Seite oder ganze Doppelseite), beim Umblättern etwas langsamer.
- Nach dem Schritt zeigt das System die nächste Geste: «Wischen: rechte Seite» bzw. «Wischen: nächste Doppelseite» (jede einmal).
- Antippen: rechte Hälfte des sichtbaren Bereichs = weiter, linke = zurück. Die Rückseiten sind um 180° gedreht, damit sie nach dem Umblättern aufrecht stehen.
- Leere Seiten zeigen einen gestrichelten Rahmen «Skizze folgt».
- **Seiten biegen sich:** Jede Seite ist ein Gitter mit 28 Streifen, die Punkte werden auf einen Kreisbogen ab dem Rücken gelegt. Beim Umblättern hängt die Aussenkante nach (Krümmung ∝ sin des Drehwinkels, bis ~80° Biegung), in Ruhe wölbt sich die Kante leicht nach oben wie echtes Papier. Umblättern etwas langsamer, damit man es sieht.

## 13.12.2026 – Handy: Umschalter «Handy bewegen / Wischen» und 360°-Raum
- **Umschalter** unten in der Übersicht (grosse Pille, in Nahansichten ausgeblendet). **Handy bewegen** (Start): der Blick folgt der echten Drehung des Handys, rundherum 360°. **Wischen**: Blick mit dem Finger ziehen, mit leichtem Schwung, ebenfalls 360°.
- **Gyro-Rechnung** (`src/look-mode.js`): Ausrichtung des Geräts als Quaternion → Blickrichtung der Rückkamera → Himmelsrichtung + Höhenwinkel. Damit springt nichts, wenn man das Handy aufrecht hält (mit Euler-Winkeln kippt es dort um). Die Himmelsrichtung wird aufsummiert, so geht es über 180° hinaus ohne Sprung. Gemessen wird relativ zum Moment des Einschaltens, der Blick bleibt beim Umschalten stehen. In Node mit simulierten Werten geprüft (Drehung 90°/180°, Neigen, Haltung knapp um 90°).
- **Kamera:** Im freien Blick werden die Winkel geglättet, nicht der Blickpunkt. Sonst würde eine schnelle 180°-Drehung durch die Kamera schneiden.
- **Kein Sensor** (Desktop-Browser) oder Erlaubnis abgelehnt: nach 2 s automatisch «Wischen».
- Ziehen öffnet kein Objekt, Antippen schon. «Zurück zum Tisch» richtet den Blick wieder nach vorn.
- **Raum** (`src/models/room.js`): Seitenwände, Wand hinter dem Betrachter mit Tür, zwei leeren Bilderrahmen («bald»), Sideboard mit Pflanze, Decke mit Leuchte, Teppich. Ein schwaches Licht ohne Schatten nur hinten. Alles Deko ohne Klick, Inhalte kommen später. Seitenwände bei ±3.4 m, damit sie in der Desktop-Ansicht nicht auftauchen.
- Prüfskript Antippen: unverändert (Handy MacBook 97 %, Desktop Inhalte 100 %), der Umschalter verdeckt nichts.

## 13.12.2026 – Nichts blockiert mehr das Antippen
- **Problem:** Am Handy liess sich das MacBook kaum antippen, die Katze war im Weg.
- **Ursache 1:** Jedes Objekt hat eine unsichtbare, grössere Trefferbox (damit kleine Dinge leicht zu treffen sind). Der erste Treffer gewann, auch wenn es nur die Box der Katze vor dem MacBook war. Jetzt gewinnt sichtbare Geometrie. Die Boxen zählen nur, wenn man knapp daneben tippt, und dann die kleinste.
- **Ursache 2:** Die schwebenden «z» der schlafenden Katze sind Sprites und fingen Klicks ab. Sie liegen genau vor dem MacBook. Jetzt ohne Raycast.
- **Ursache 3:** Der Hinweistext unten am Handy lag als volle Breite über der Szene. Jetzt `pointer-events: none`.
- **Prüfung:** Ein Skript nimmt pro Objekt bis zu 300 Punkte auf der sichtbaren Oberfläche, projiziert sie auf den Bildschirm und prüft, ob ein Tippen dort das Objekt trifft und kein HTML-Element darüber liegt. Handy: MacBook 98 %, Handy/Karte/Katze/Skizzenbuch 100 %, Lampe 96 %. Desktop: alle Inhaltsobjekte 100 %. Rest sind echte Überdeckungen (Monitorfuss hinter dem MacBook, Stadt hinter dem Fenster).
- **Handy-Layout:** Handy weg von der Katze, Skizzenbuch vor die Lampe, Katze vorne links.
- **Katze und Fenster am Handy:** keine Nahansicht und keine Karte über der Szene. Die Katze schnurrt, das Fenster öffnet/schliesst direkt den Vorhang. Das Wetter bleibt oben im Knopf.

## 12.12.2026 – Handy: Gesten und Gesten-Hinweise
- **Visitenkarte:** Wischen/Ziehen dreht die Karte um die Längsachse, mit Schwung, und sie rollt flach auf eine Seite aus. Neue Rückseite (dunkel, «NK», nkstudios.ch). Beim Öffnen hebt sie sich 5 cm an, damit sie beim Drehen nicht in den Tisch taucht.
- **MacBook am Handy:** Kamera steht genau gerade vor dem Bildschirm (entlang der Bildschirm-Normalen), Bildschirm Kante an Kante. Vorher schräg, weil das MacBook auf dem Tisch gedreht steht.
- **Skizzenbuch am Handy:** nur die rechte Seite (aktuelle Skizze) füllt das Bild statt der ganzen Doppelseite. Wischen blättert. Grund, warum Wischen am iPhone nicht ging: Der Canvas hatte `touch-action: manipulation`, Safari nahm horizontales Wischen als eigenes Scrollen und brach die Pointer-Events ab. Jetzt `touch-action: none`.
- **Zurück per Hochwischen:** In der Nahansicht am Handy nach oben wischen = zurück zum Tisch, wie die Home-Geste. Ein Griff mit «Nach oben wischen» über der Leiste lädt dazu ein. Nicht vom untersten Rand aus (dort gehört die Geste dem System).
- **Gesten-Hinweise:** `src/gesture-hint.js`, ein weisser Berührungspunkt mit Animation (antippen, wischen, ziehen) und kurzem Text direkt beim Objekt: «Antippen» beim leuchtenden Gegenstand, «Wischen zum Drehen/Blättern», «Fenster ziehen», «App antippen», «Tab wechseln» (am Handy über der Leiste). Einmal pro Objekt, verschwindet bei der ersten Berührung.

## 12.12.2026 – Handy: tiefer sitzen, ein Leuchten, «Zurück zum Tisch»
- **Feedback:** Umschauen fühlt sich gut an. Statt wechselnd pulsierender Objekte nur ein leuchtendes. Ein klar beschrifteter Weg zurück aus der Nahansicht. Hoch/runter neigen soll stärker wirken, die Kamera viel tiefer sitzen (knapp alles im Bild), das Fenster nach ganz links.
- **Leuchten:** Pro Besuch leuchtet ein zufälliger Gegenstand, als warmer Lichtfleck flach auf dem Tisch darunter (atmet ruhig). Erst als Schein hinter dem Objekt versucht: der schnitt als harte Kante in den Tisch oder lag als Schleier über dem Objekt. Nach dem ersten Antippen verschwindet er.
- **Zurück:** Das ✕ in der Leiste heisst jetzt «← Zurück zum Tisch» (Handy und Desktop).
- **Kamera:** Augenhöhe gesenkt (y 0.34 statt 0.62). Hoch/runter jetzt ±16° statt ±8°: hoch sieht man Fenster und Regal, runter den Tisch.
- **Fenster:** im Handy-Layout ganz links statt mittig hinter dem Monitor.
- **Cache:** Der Server schickte `index.html` mit 1 h Cache. Darum zeigte das iPhone nach dem Deploy noch «Tour starten». HTML kommt jetzt mit `no-cache`, die Assets bleiben lange gecacht (Dateinamen mit Hash).

## 12.12.2026 – Handy: entdecken statt Tour
- **Feedback:** Kein «Tour starten». Stattdessen sollen Besucher selbst einen Gegenstand antippen, aus der Augenhöhe starten und mit dem Handy umschauen. Entscheidungen per Rückfrage geklärt.
- **Einladung:** Unten steht nur «Tippe auf einen Gegenstand». Dazu pulsiert alle ~3 s ein anderer zufälliger Gegenstand (8 % grösser, 2 cm angehoben), damit klar ist, was antippbar ist. Stoppt, sobald etwas geöffnet ist.
- **Nächstes Objekt:** Am Handy keine Pfeile, Punkte oder Wischen mehr zwischen Objekten. Mit ✕ zurück zum Tisch und den nächsten Gegenstand antippen.
- **Neigen in der Nahansicht:** nur ein Hauch (±2,5° seitlich, ±1,5° hoch/runter), damit es lebendig wirkt und Text lesbar bleibt. In der Übersicht bleibt das volle Umschauen.
- **Start:** Die Kamera beginnt von oben über dem Tisch und gleitet in 2,4 s auf Augenhöhe, sobald der Ladebalken weg ist. `rig.fly` hat dafür eine Verzögerung bekommen. Vorher zog das normale Umschauen die Kamera schon während des Ladens nach unten, sodass vom Gleiten nichts zu sehen war.

## 12.12.2026 – Handy: Blick aus Augenhöhe
- **Feedback:** Neigen funktionierte, aber die Handy-Übersicht war von schräg oben. Gewünscht war ein Blick wie am Tisch sitzend.
- **Kamera:** Hochformat-Übersicht auf Augenhöhe (y 0.62 über dem Tisch, 72° Sichtfeld). Neuer Modus `pov`: Neigen und Drehen des Handys dreht den Blick (18° seitlich, 8° hoch/runter), die Kamera bleibt sitzen und lehnt sich nur leicht mit. Am Desktop bleibt der Orbit.
- **Drehen:** `tilt.js` nimmt jetzt auch die Kompassrichtung (alpha) dazu, also das Drehen um die Hochachse wie bei 360°-Videos. Der Sprung bei 0/360° wird über aufsummierte Differenzen abgefangen.
- **Layout:** Im Hochformat schneidet ein Blick von vorne an den Seiten ab. Deshalb stehen vorne Handy, Karte und Tasse näher an der Mitte, hinten darf es breiter sein (Pflanze und Lampe zeigen sich beim Umschauen).
- **Getestet** in einem 390×844-Rahmen im Browser, mit der Maus als Ersatz für das Neigen.

## 12.12.2026 – Handy neigen bewegt die Kamera
- **Idee:** Am Handy gibt es kein Hover, die Übersicht wirkte starr. Jetzt kreist die Kamera mit, wenn man das Handy neigt, wie bei 360°-Videos, aber nur in einem kleinen Bereich.
- **Technik:** `src/tilt.js` liest `deviceorientation` (beta/gamma, im Querformat getauscht) und gibt Werte -1…1 an denselben `rig.setParallax` wie die Maus. Die Begrenzung macht der bestehende Orbit (11° seitlich, 5° hoch/runter). ±18° bzw. ±12° Neigung reichen bis zum Rand.
- **Ruhelage:** Die erste Haltung gilt als Mitte und wandert langsam (ca. 4 s) mit. So passt es egal wie man das Handy hält, und die Ansicht bleibt nie am Rand hängen.
- **iOS:** Safari verlangt eine Erlaubnis aus einer Geste, deshalb wird sie beim ersten Antippen angefragt. Ohne Erlaubnis bleibt alles wie vorher. Der Sensor funktioniert nur über HTTPS, also auf nkstudios.ch, nicht über die LAN-Adresse.
- Nahansichten bleiben ruhig, damit Text lesbar bleibt.
## 12.12.2026 – Mauszeiger im Monitor
- **Effekt:** Fährt die Maus über den Monitor-Bildschirm, verschwindet der echte Zeiger und ein gezeichneter Zeiger erscheint direkt auf der Bildschirmfläche, perspektivisch mit dem Monitor. Pfeil im Normalfall, Zeigehand über Tabs und Video-Karten. Beim Verlassen kommt der normale Zeiger zurück.
- **Technik:** `src/screen-cursor.js`. Ein kleines Plane-Mesh als Kind des Bildschirms, Position aus der UV-Koordinate des Raycast-Treffers, Hotspot genau auf dem Treffer. Weil sich die Kamera in der Übersicht bewegt (Orbit, Hover-Gleiten), wird der Zeiger jedes Bild neu unter die Maus gelegt.
- **Grenze:** In der Nahansicht liegt über der Seite ein echtes iframe. Dort zeigt der Browser seinen eigenen Zeiger, weil fremde Seiten den Mauszeiger selbst bestimmen.
- **Fehler unterwegs:** Beim Umbau des `pointermove`-Handlers erwischte das Ersetzen den ersten von zwei Handlern (Vorhang ziehen) und löschte ihn. Gemerkt an der Konsole (`curtainAnim is not defined`), wiederhergestellt.

## 12.12.2026 – 16-mm-Übersicht, Goldener Schnitt, Orbit
- **Kamera:** Übersicht mit 16-mm-Weitwinkel (Kleinbild) statt 40° Sichtfeld. Die Brennweite wird je nach Fensterformat in ein Sichtfeld umgerechnet (wie `setFocalLength` in three.js). Die Kamera steht dafür viel näher am Tisch: mehr Raumgefühl, der Tisch wirkt tiefer.
- **Anordnung:** Tisch schmaler (2.15 statt 2.6 m), Objekte enger zusammen und nach dem Goldenen Schnitt platziert. Linien bei 0.382/0.618 der Tischbreite und -tiefe (Hauptlinien) und bei 0.146/0.854 (äussere Linien). Monitor und Tastatur auf der rechten Hauptlinie, Lampe und Handy auf der linken, Pflanze/Katze/Tasse auf der äusseren linken, Skizzenbuch auf der äusseren rechten. Die Linien stehen als Konstanten in `layout.js` (`GX`, `GZ`).
- **Orbit:** In der Übersicht kreist die Kamera mit der Maus um den Tisch (±11° seitlich, ±5° in der Höhe) statt sich nur leicht zu verschieben.
- **Hover-Blick:** Fährt die Maus über ein Objekt, gleitet die Kamera langsam seitlich zu ihm hin (Kamera und Blickpunkt verschieben sich gleich weit, nur ein Hauch Schwenk). Erster Versuch war ein Schwenk zum Objekt: mit 16 mm zu heftig und unruhig. Der Versatz wird separat gedämpft und beim Kameraflug zurückgesetzt. Der Blick bleibt beim Objekt, bis die Maus ein Stück über leeren Raum fährt, sonst pendelt die Kamera.
- **Handy-Layout** unverändert.

  ![16 mm, Goldener Schnitt](img/stand-16mm-goldener-schnitt.jpg)
## 12.12.2026 – macOS auf dem MacBook (Skills & CV)
- **Idee:** Statt einer Code-Grafik läuft auf dem MacBook ein kleines macOS: Lebenslauf als PDF in «Vorschau», `skills.js` im Editor, Terminal (`whoami`, `skills`, `cv`, `kontakt`), Dateien-Fenster, Dock mit Vergrösserung, Mail öffnet das Kontaktformular.
- **Technik:** Gleicher Trick wie die Websites auf dem Monitor. In der Nahansicht wird ein HTML-Element per CSS-`matrix3d` (Homographie aus den vier Bildschirmecken) genau auf den 3D-Bildschirm gelegt. Die Mathematik liegt jetzt in `src/homography.js` und wird von Monitor und MacBook geteilt. Fenster lassen sich ziehen: die Mausposition wird über die umgekehrte Homographie auf den schrägen Bildschirm zurückgerechnet.
- **Vorlage:** Aufbau und Masse (Menüleiste 24–26 px, Fenster mit Ampel, Dock) aus meinem Screen-Prop «Edu Zone» übernommen, aber ohne React und ohne Apple-Logo (eigenes «NK»-Zeichen). Hintergrund in den Farben des Zimmers.
- **Übersicht:** Die Bildschirm-Textur ist eine verkleinerte Kopie desselben Desktops, damit beim Einblenden nichts springt. Die Nahansicht zoomt jetzt näher an den Bildschirm.
- **Daten:** Skills und Lebenslauf stehen einmal in `content.js` (`SKILLS`, `CV`) und füllen macOS, Textur und Info-Panel. Jahre bei den Arbeitsstationen fehlen noch.
## 12.12.2026 – Live auf nkstudios.ch (Coolify)
- **Hosting:** Eigenes Coolify der Agentur (`coolify.add-use.ch`), Projekt «nkstudios», Service «portfolio». App und Datenbank laufen zusammen als Docker-Compose-Stack: Image von GHCR + Postgres 17. Datenbank-Passwort und `ADMIN_TOKEN` erzeugt Coolify selbst, sie stehen nirgends im Repo.
- **Ablauf:** zuerst Testdeploy auf der Coolify-Testadresse (`/api/health` mit `db: true`, Videos aus der Datenbank), erst danach DNS umgestellt.
- **DNS bei Hostpoint:** `A` für `nkstudios.ch` und neu `www` auf den Server, `AAAA` der Hauptdomain gelöscht (Server hat kein IPv6). Mail-Einträge (MX, SPF, autoconfig) unverändert, Wildcard-Einträge für andere Subdomains bleiben.
- **Problem:** Traefik zeigte nach der Umstellung sein Standard-Zertifikat, weil der erste Let's-Encrypt-Versuch vor der DNS-Änderung lief. Ein Neustart des Service hat das Zertifikat sofort geholt.
- **Offen:** automatischer Deploy bei jedem Merge (braucht API-Zugriff in Coolify und Token als GitHub-Secret). Bis dahin: in Coolify «Redeploy».

## 12.12.2026 – Raumfarben nach Concept A, Nacht nach Concept C
- **Raum:** Wand von fast Schwarz auf warmes Beige, Boden warmes Holz, Tisch hellere Eiche, Fensterrahmen und Vorhangstange aus Holz, Vorhang Leinen statt Rot. Regal in warmem Holz, Bücher in der Concept-Palette (Terrakotta, Creme, Salbei, Braun).
- **Licht:** Der Hintergrund folgt der Tageszeit (Tag/Abend warm wie A, Nacht dunkles Navy wie C). Die Nacht entsteht ohne eigene Farben: gleiche Materialien, nur blaues Mondlicht und die leuchtenden Bildschirme. Belichtung leicht erhöht, weil helle Wände sonst bräunlich wirken.
- **Ergebnis:** Abends mit Lampe kommt die Szene nah an Concept A, nachts mit Lampe aus nah an C. Tagsüber ist sie noch etwas flach; das wird mit den Blender-Modellen und gebackenem Licht besser.

  ![Tag](img/stand-palette-tag.jpg)
  ![Abend, Lampe an (Concept A)](img/stand-palette-abend.jpg)
  ![Nacht, Lampe aus (Concept C)](img/stand-palette-nacht.jpg)

## 12.12.2026 – Art Direction mit Concept Art, erstes Blender-Modell
- **Erst die Richtung, dann die Modelle.** Der Look-Pass vom 9.12. ging direkt von einem Referenzbild in Code und fühlte sich nicht nach mir an. Diesmal zuerst drei Concept-Richtungen derselben Szene mit ChatGPT (gleiche Kamera, gleiches Layout): A warmer Abend, B skandinavisches Tageslicht, C Nachtstudio.
- **Entscheid:** A als Hauptlook, C als Nachtversion. Die Seite wechselt ohnehin mit der Tageszeit, so passt beides zusammen und jedes Objekt wird nur einmal modelliert.

  ![Concept A](img/concept/concept-a-warm-abend.jpg)
  ![Concept C](img/concept/concept-c-nacht.jpg)

- **Referenzblätter** pro Objekt (Vorder-, Seiten-, Draufsicht, 3/4) als Vorlage zum Modellieren: [Lampe](img/concept/ref-lampe.jpg), [Katze](img/concept/ref-katze.jpg), [Stuhl und Monitor](img/concept/ref-stuhl-monitor.jpg).
- **Lampe in Blender** (`blender/lamp.py`): per Python-Skript headless modelliert, nicht von Hand. Vorteil: Proportionen sind Zahlen im Skript, jede Änderung ist ein neuer Export in Sekunden, und das Modell ist im Git nachvollziehbar. Profil gedreht (Lathe), Kuppel als Superellipse, weich gerundeter Rand, Stiel leicht konisch.
- **Einbau:** `src/models/gltf.js` lädt `public/models/lamp.glb` vor dem Aufbau der Szene. Das Licht kommt im Code dazu (sitzt im Schirm, der Schirm wirft Schatten nach unten). Benannte Teile wie vorher (`cap` leuchtet und wird vom Lichtschalter gedimmt), darum mussten Interaktion und Layout nicht angepasst werden. Fehlt die Datei, bleibt die gecodete Lampe.
- **Gelernt:** Der Sheen-Anteil aus Blender wird im glTF exportiert und lässt den Schirm in three.js lila glänzen; ohne Sheen stimmt die Farbe. Im Abendlicht wirkt der Schirm noch zu dunkel, weil der Raum noch die alte dunkle Palette hat. Das löst der nächste Schritt (Raumfarben nach Concept A).
## 10.12.2026 – Backend: Node.js + PostgreSQL, Deployment über Coolify
- Vorher alle PRs (#1–#8, #10) einzeln per Squash auf `main` gemergt; #9 (Look-Pass) bleibt offen, weil ich ihn verworfen habe.
- **Server** (`server/`): Express-App mit JSON-API, PostgreSQL über `pg` mit parametrisierten Abfragen. Das Schema wird beim Start angelegt (`CREATE TABLE IF NOT EXISTS`), die Videos beim ersten Start aus `content.js` übernommen. Danach sind sie in der Datenbank pflegbar.
- **Kontaktformular:** Die Mail-App im Handy öffnet ein echtes Formular (`<dialog>`) über der Szene. Server prüft Name, E-Mail, Länge; Honigtopf-Feld gegen Bots; höchstens 5 Nachrichten pro 10 Minuten und IP. Lesen nur mit Admin-Token.
- **Katzen-Zähler:** Jedes Streicheln wird in der Datenbank gezählt, die Gesamtzahl aller Besucher erscheint kurz oben. Kleine Funktion, zeigt aber Lesen und Schreiben in der DB direkt im Erlebnis.
- **Ohne Server** läuft die Seite weiter (Daten aus `content.js`). Wichtig, weil die 3D-Szene nicht von der API abhängen soll.
- **Tests:** `node --test` mit einer Fake-Datenbank im Speicher, damit sie in GitHub Actions ohne Postgres laufen. Zusätzlich lokal gegen echtes Postgres in Docker geprüft.
- **Deployment:** Docker-Image (mehrstufig, läuft als Nicht-Root-User, Healthcheck) → ghcr.io → Coolify-Webhook. Gleiches Muster wie im Projekt WanderKrimi. Anleitung: [deploy.md](deploy.md).
- Raster: Das Kriterium nennt «PHP/DB». Node.js + PostgreSQL erfüllt denselben Zweck (serverseitige Logik mit Datenbank); das begründe ich im Abgabeformular.

## 10.12.2026 – Monitor mit Browser-Tabs, echte Links
![Monitor mit zwei Tabs](img/stand-monitor-tabs.jpg)
- Der Monitor zeigt jetzt einen Browser mit zwei Tabs: meine beiden Agenturen **ANK Studios** (ankstudios.ch) und **Add Motion** (motion.add-use.ch). Die Seiten sind Screenshots (`public/sites/`), der Browser-Rahmen wird auf ein Canvas gezeichnet. Daten in `SITES` (`content.js`).
- Ohne Fokus wechseln die Tabs alle 6 s. In der Nahansicht: Klick auf einen Tab wechselt, Klick auf die Seite öffnet die echte Website in einem neuen Tab.
- LinkedIn und Instagram im Handy und im Info-Panel sind jetzt die echten Profile (von ankstudios.ch übernommen).
- **Bug gefunden:** Die Link-Buttons im Handy haben nie etwas geöffnet. `createObject` kopiert die Hooks des Modells an die äussere Group, `main.js` setzt `onAction` aber erst danach und nur dort; das Modell rief sein eigenes, leeres `userData` auf. Lösung: Modelle holen Callbacks über `g.parent.userData`.
- Look-Pass (PR #9) vorerst zurückgestellt, Stand ist wieder die Version davor.

## 10.12.2026 – Tisch neu geordnet
![Neue Anordnung](img/stand-layout-neu.jpg)
- Lampe steht wieder hinten zwischen MacBook und Monitor. Vorher stand sie mitten im Vordergrund und verdeckte den Blick.
- Handy, Visitenkarte und Skizzenbuch liegen als Gruppe vorne Mitte bis rechts. So gibt es zwei klare Zonen: hinten «Arbeit» (MacBook, Monitor), vorne «Persönliches».
- Nur Daten in `layout.js` (Desktop); das Handy-Layout bleibt.

## 10.12.2026 – Videos spielen auf dem Monitor
![YouTube-Player auf dem Monitor](img/stand-monitor-youtube.jpg)
- Neues Projekt im Video-Tab: «Nachts im Medienhaus» (Short). Hermès läuft jetzt ebenfalls über YouTube.
- Projekte mit YouTube-ID (`yt` in `VIDEOS`) spielen direkt auf dem Monitor: «Ansehen» legt den YouTube-Player (`youtube-nocookie.com/embed`) als iframe auf den Bildschirm, gleiche Technik wie bei den Websites. «← Übersicht» in der Adressleiste schliesst ihn; beim Schliessen wird das iframe entfernt, damit kein Ton weiterläuft. Projekte ohne ID öffnen weiterhin den Link.
- Die Karten teilen sich die Breite, damit auch sechs und mehr Projekte in die Reihe passen.

## 10.12.2026 – Dunkle Szene: nur Bildschirme, Mond und Katzenaugen
![Nacht, Lampe aus, Vorhang offen](img/stand-dunkel.jpg)
- Nachts mit ausgeschalteter Lampe wird es jetzt wirklich dunkel: Grundlicht fast auf null, Hintergrund schwarz. Ein Wert `dark` (Nacht × Lampe aus) steuert alles in `updateLighting()`.
- **Bildschirme beleuchten die Szene:** je ein Punktlicht an Monitor (kühl), MacBook (blau) und Handy (rosa), das am Objekt hängt und so jedem Layout folgt.
- **Tastaturbeleuchtung:** externe Tastatur und MacBook bekommen eine `emissiveMap` mit leuchtenden Tastenrändern.
- **Mondstrahl:** Lichtschacht aus halbtransparenten, additiven Flächen ab dem Fenster, mit Verlauf als `alphaMap`. Nur nachts; Breite und Stärke folgen dem Vorhang, Wolken dämpfen ihn.
- **Easter Egg:** im Dunkeln öffnet die schlafende Katze die Augen einen Spalt, sie leuchten und blinzeln.
- Testen: `?zeit=22:30`, dann Lampe aus und Vorhang auf.

## 10.12.2026 – Echte Websites auf dem Monitor
![Live-Website auf dem Monitor, gescrollt](img/stand-monitor-live.jpg)
- Frage: Kann man die Agentur-Seiten im Portfolio wirklich bedienen (scrollen, klicken)? Ja: meine beiden Seiten senden weder `X-Frame-Options` noch `frame-ancestors`, lassen sich also einbetten (anders als Instagram und LinkedIn).
- Umsetzung (`src/live-site.js`): In der Nahansicht liegt ein echtes `<iframe>` über der Bildschirmfläche. Die vier Ecken der Fläche werden jedes Bild auf Bildschirm-Pixel projiziert und das iframe per `matrix3d` (Homographie) perspektivisch genau darauf gelegt. Tab- und Adressleiste bleiben gezeichnet und klickbar.
- Das iframe lädt erst, wenn jemand den Monitor öffnet. Pro Seite ein eigenes iframe, damit die Scroll-Position beim Tab-Wechsel bleibt. Die Screenshots bleiben als Ansicht aus der Ferne.
- Der Pfeil ↗ in der Adressleiste öffnet die Seite in einem neuen Browser-Tab.

## 10.12.2026 – Video-Tab im Streaming-Stil, Profile im Handy
![Video-Tab](img/stand-monitor-watch.jpg)
<img src="img/stand-handy-instagram.png" width="260"> <img src="img/stand-handy-linkedin.png" width="260">
- **Dritter Monitor-Tab «NK Studios · Watch»:** statt einer Projektliste eine Streaming-Ansicht. Grosses Projekt oben (Poster, Kategorie, Text, «Ansehen»), darunter eine Reihe mit allen Videos. Maus über einer Karte oder Klick zeigt das Projekt oben, «Ansehen» öffnet das Video. Ohne Eingabe blättert die Ansicht von selbst. Daten in `VIDEOS` (`content.js`), Poster in `public/videos/`. Eigenes Design, keine Kopie einer bestehenden Plattform.
- **Instagram und LinkedIn im Handy:** Einbetten geht nicht, beide Seiten verbieten es (`X-Frame-Options: DENY` bzw. `sameorigin`), und der Handy-Bildschirm ist ohnehin eine Canvas-Textur. Darum sind die Profile nachgebaut (Profilbild, Zahlen, Beiträge bzw. Titel, Ort, Info) mit einem Button zum echten Profil. Daten in `PROFILE`; die Zahlen sind eine Momentaufnahme.
- **Handy-Ansicht:** Die Tabs sind dort zu klein zum Antippen. Darum wechselt die Unterzeile der Fokus-Leiste («… · Tab ⇄») den Tab; das geht auch am Desktop.
- Bilder: Screenshots meiner eigenen Profile und Poster von ankstudios.ch. Beiträge mit anderen Personen habe ich weggelassen.

## 10.12.2026 – Hover-Umriss
- Interaktive Objekte bekommen beim Hover einen dezenten warmen Umriss (three.js `OutlinePass` über `EffectComposer`, mit MSAA). Die unsichtbare Trefferbox wird ausgeschlossen, sonst hätte sie einen eigenen Rahmen.
- Nur auf Geräten mit Maus aktiv; Touch-Geräte rendern weiter direkt (kein Hover, mehr Leistung). Das frühere Aufleuchten ist schwächer eingestellt.

## 10.12.2026 – Panel fast weg: Fokus aufs Objekt
- Feedback: Das grosse Panel/Sheet lenkt ab; der Inhalt soll auf dem Objekt selbst stehen.
- Neu: schmale **Fokus-Leiste** unten (← Titel/Punkte → · i · ✕) auf Desktop und Handy. Das Objekt steht in der Bildmitte und ist grösser, weil kein Platz mehr für ein Panel reserviert wird.
- Zusatztext nur noch auf Wunsch über «i». Skizzenbuch zeigt die Seitenzahl in der Leiste, geblättert wird direkt am Buch.

## 09.12.2026 – Szene aufgewertet: bessere Modelle, Katze, Regal, bedienbares Handy, Skizzenbuch
- Desktop-Layout bleibt gleich. Alle Greybox-Klötze durch **prozedurale Modelle** ersetzt (`src/models/`): runde Kanten, Rotationskörper (Tasse, Topf, Lampe), Holzmaserung und Bildschirme als Canvas-Texturen. Die Fabrik und die Layout-Daten blieben unverändert, nur die Builder wurden getauscht.
- **Neu:** Bücherregal im Hintergrund (Bücher per festem Zufall, Globus dreht sich), externe Tastatur, **schlafende Katze** links auf dem Tisch (atmet, «z z z», wacht beim Anklicken auf und schnurrt per WebAudio).
- **Animationen:** jedes Modell kann `tick(dt, t, {focused, hovered})` anbieten. MacBook klappt beim Hover auf und tippt Code, Monitor wechselt Projekte, Pflanze wiegt sich, Kaffee dampft.
- **Handy:** hebt sich beim Fokus und dreht sich zur Kamera. Der Screen ist eine Canvas-Textur mit Sperr- und Homescreen und Apps (Mail, Instagram, GitHub, LinkedIn, Wetter live, Notizen, Nachrichten, Kamera). Klicks werden per Raycast über die **UV-Koordinaten** auf die Icons umgerechnet. Links stehen in `LINKS` (content.js).
- **Skizzenbuch:** hebt sich, klappt auf, Seiten blättern per Klick (rechts/links), Wischen oder Buttons im Panel. Seiten kommen aus `SKETCHES` (Bild in `public/sketches/` oder gezeichneter Platzhalter).
- **Easter Eggs:** Kamera-App speichert einen Screenshot der Szene, Notizen-App verrät den Konami-Code (Lampe wird bunt, Katze wacht auf).
- Problem: Nahansicht für angehobene Objekte passte auf dem Handy nicht ins Bild → Objekte melden ihr Ziel selbst (`focusBox`), Distanz wird aus Höhe und Breite berechnet.
- Offen: echte Skizzen und Links eintragen; App-Icons sind auf kleinen Handys knapp gross genug.

## 09.12.2026 – Vorhang, Wetter-Anzeige, Licht nach Tageszeit
- Feedback: Wetter soll **kein Tour-Punkt** sein → Fenster aus Tour und Navigation genommen. Stattdessen:
  - Chip «📍 Zürich 1°» oben rechts; Klick öffnet eine kleine Wetter-Karte (Temperatur, Wetter, Wind, Sonnenzeiten, Quelle).
  - Kleines Display auf der Fensterbank mit Ort, Uhrzeit, Temperatur und Wettersymbol (Canvas-Textur).
- **Vorhang:** zwei Stoffbahnen, mit Maus/Finger zur Seite ziehen. Antippen öffnet/schliesst ganz, ausserdem Button in der Wetter-Karte (Tastatur). Beim Öffnen werden die Falten tiefer (Vertices werden pro Bahn gestaucht). Wischen der Tour und Klick werden beim Ziehen unterdrückt.
- **Licht nach Tageszeit:** Farbe und Stärke von Umgebungslicht, Fensterlicht und Hintergrund folgen Tag → Dämmerung (orange) → Nacht (blau). Der Vorhang dämpft das Fensterlicht. Lampe ist tagsüber beim Start aus, abends an und nachts die Hauptlichtquelle.
- Zum Testen und für Screenshots: `?zeit=19:30` simuliert eine Uhrzeit in Zürich.

## 09.12.2026 – Fenster mit Live-Wetter aus Zürich
- Neues Objekt: Fenster an der Wand. Der Ausblick ist eine animierte Canvas-Textur (Himmel, Wolken, Hügel, Dächer, Grossmünster-Türme) und zeigt Regen, Schnee, Nebel oder Gewitter.
- Daten: **Open-Meteo API**, ohne API-Key, CORS offen, feste Koordinaten Zürich (keine Standortabfrage beim Besucher). Wettercodes (WMO) werden auf sechs Zustände reduziert.
- Tag/Nacht: Sonnenauf- und -untergang aus derselben Antwort. Verglichen wird mit `current.time` (Zürcher Ortszeit), nicht mit der Uhr des Besuchers, sonst stimmt der Himmel im Ausland nicht.
- Robustheit: Timeout 6 s, Cache 15 min in localStorage, Fallback-Himmel nach Zürcher Uhrzeit, wenn die API nicht antwortet.
- Licht: eine Funktion `updateLighting()` für Lampe + Tageslicht + Bewölkung (vorher hat der Lampen-Schalter feste Werte gesetzt).
- Panel zeigt Temperatur, gefühlte Temperatur, Wind, Bewölkung, Sonnenzeiten und die Quellenangabe (CC BY 4.0).
- Fenster ist Teil der Tour (letzte Station) und steht in beiden Layouts an der Wand.

## 09.12.2026 – Eigenes Tisch-Layout fürs Handy (datengetrieben)
- Feedback beim Test auf dem Handy: Objekte trotz Wisch-Tour zu klein → doch ein eigenes Layout fürs Hochformat, zusätzlich zur Tour.
- Architektur so umgebaut, dass spätere Blender-Modelle automatisch in beiden Layouts funktionieren:
  - `objects.js` = **Objekt-Fabrik**: erzeugt jedes Objekt (jetzt Greybox, später glTF) mit fester **Modell-Konvention**: Ursprung unten Mitte auf der Tischplatte, Vorderseite +Z, Meter, keine Transformation auf dem Root, benannte Teile `screen`, `cap`, `card`.
  - `layout.js` = **Layouts als Daten**: pro Gerät Position, Drehung, Skalierung jedes Objekts plus Tischgrösse und Kamera-Übersicht. Mobile: schmaler, tiefer Tisch, Objekte in Reihen, kleine Objekte grösser, Maus weggelassen.
  - Kamera-Nahansichten werden aus der **Bounding Box** berechnet statt aus festen Koordinaten → stimmen nach Umplatzieren oder Modell-Tausch automatisch.
  - Unsichtbare, grössere **Trefferboxen** für kleine Objekte (Phone, Karte) → besser antippbar.
  - Hover-Hervorhebung nur bei Materialien mit Emissive → robust gegen gebackene/unbeleuchtete glTF-Materialien.
- Wechsel über den Breakpoint (Fenster ziehen, Tablet drehen) baut den Tisch um, auch wenn gerade ein Objekt offen ist.
- Problem: flache Objekte (Phone) füllten in der Nahansicht den ganzen Screen → eigener Füllfaktor für flache Objekte.

## 09.12.2026 – Mobile: Wisch-Tour statt zweitem Layout
- Frage: eigenes Tisch-Layout fürs Handy (Objekte anders angeordnet) oder gleiche Szene mit anderer Navigation?
- Entscheid: **gleiche Szene, eigene Interaktion pro Gerät.** Auf dem Handy sind sechs Objekte auf einem Bildschirm zu klein zum Antippen, auch wenn man sie umstellt. Ein zweites Layout hätte ausserdem zwei Lichtbakes in Blender bedeutet (gebackene Schatten unter verschobenen Objekten).
- Umsetzung Mobile: Übersicht mit «Tour starten», danach führt die Kamera von Objekt zu Objekt (Monitor → MacBook → Phone → Skizzenbücher → Visitenkarte). Wischen links/rechts, Pfeile oder Punkte wechseln das Objekt. Das Bottom-Sheet zeigt zuerst eine Vorschau (Titel, Teaser, «Mehr anzeigen») und lässt sich auf den ganzen Inhalt vergrössern. Licht-Schalter als eigener Button oben rechts.
- Desktop bleibt freies Erkunden mit Maus; zusätzlich Pfeiltasten für die gleiche Reihenfolge.
- Problem: Kamerafahrten blockierten sich beim schnellen Wischen → eine neue Fahrt bricht die laufende ab.
- Problem: Pfeile unten im Vorschau-Sheet wurden abgeschnitten → Tour-Steuerung oben ins Sheet verschoben.
- Für M2 vorgemerkt: Tisch ohne Objekte backen, jedes Objekt mit eigenem gebackenem Schatten → Objekte bleiben pro Layout verschiebbar.

## 09.12.2026 – M1 Greybox gestartet
- Vite + three.js aufgesetzt, Code in Module aufgeteilt: `scene.js` (Szene), `camera.js` (Kamera, Layouts), `content.js` (Inhalte), `main.js` (Interaktion, Panels).
- Tisch mit allen Objekten aus Grundformen: Monitor, MacBook, Smartphone, Skizzenbücher, Visitenkarte, Pilz-Lampe, dazu Deko (Pflanze, Tasse, Maus).
- Interaktion: Hover hebt das Objekt hervor und zeigt ein Label, Klick fährt die Kamera heran und öffnet das Panel. Zurück per Button, Esc oder Klick ins Leere. Die Lampe schaltet das Licht an/aus.
- Zwei Layouts: Desktop (Panel rechts, Kamera seitlich versetzt) und Mobile (Kamera steiler von oben, Panel als Bottom-Sheet).
- Barrierefreiheit: Navigation zusätzlich als Buttons (Tastatur, Screenreader, Touch), `prefers-reduced-motion` ohne Kamerafahrten, Fallback-Liste ohne WebGL.
- Problem: In three.js r187 sind `THREE.Clock` und `PCFSoftShadowMap` veraltet → auf `THREE.Timer` und `PCFShadowMap` umgestellt.
- Problem: Auf Mobile war der Tisch an den Rändern abgeschnitten → eigene Kameraposition mit grösserem Sichtfeld fürs Hochformat.
- Entscheid Hosting: eigener Hetzner-Server (Domain nkstudios.ch), Backend mit Node.js + PostgreSQL statt PHP, weil ich damit arbeite und das Portfolio langfristig weiterbetreiben will.
- Skizze der Szene als Prozessdokument: `docs/img/skizze-desk.jpg`.

## 09.12.2026 – Kick-off des Projekts
- Idee festgelegt: interaktives 3D-Portfolio am Schreibtisch (Desk-POV), zwei Layouts für Desktop und Mobile.
- Handskizze der Szene und Objekt-Mapping aus meinen Notizen (siehe `docs/img/notizen-plan.png`).
- Anforderungen und Bewertungsraster aus den IM5-Semesterinformationen gegen die Idee geprüft → Technik-Mix so gewählt, dass alle Kriterien abgedeckt sind (three.js + PHP/MySQL + GitHub-API).
- Projektplan mit 5 Meilensteinen erstellt: [projektplan.md](projektplan.md).
- Arbeitsweise: erst Greybox mit Grundformen, dann Blender-Szene mit gebackenem Licht, dann Inhalte und Feinschliff.
- KI-Einsatz: Planung und Code mit Unterstützung von Claude Code; wird hier laufend dokumentiert.
