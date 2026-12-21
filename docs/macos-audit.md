# macOS-Audit (MacBook-Bildschirm, `src/fake-os.js`)

Die Bildfläche ist leicht kleiner als das Display des Modells und hat gerundete Ecken, damit nichts über Glas und Rahmen ragt.

Regel: Jedes sichtbare Element ist klickbar oder öffnet ein Menü. Jedes Fenster und jedes Menü hat einen Weg zurück (Ampel, Esc, Klick daneben), jeder Weg endet wieder auf dem Schreibtisch. Gestaltung wie am iPhone: Systemschrift, Blau `#007aff`, gleiche Nachrichten-Blasen.

## Wege zurück
- **Menüs:** gleicher Knopf, Klick irgendwo daneben (auch ausserhalb des Macs) oder Esc.
- **Fenster:** rote Ampel. Kurze Einblendungen (Über diesen Mac, Übersicht, Papierkorb-Notiz, Geheimprojekt) schliessen auch mit Esc. Ohne offene Einblendung bringt Esc zurück zum Tisch (main.js).
- **Ruhezustand:** Klick oder Esc weckt. **Neustart:** läuft 2 s und kehrt selbst zurück.
- **Meldungen (Toast):** verschwinden nach 2.6 s oder per Klick.

## Menüleiste
| Element | Wirkung |
|---|---|
| NK | Über diesen Mac · Ruhezustand · Neustart |
| App-Name (fett) | Finder: Neues Finder-Fenster, Alle Fenster schliessen · andere Apps: «App beenden» (schliesst ihre Fenster) |
| Ablage | Neues Finder-Fenster · Lebenslauf öffnen · Projektplan öffnen · Link zu nkstudios.ch kopieren · Fenster schliessen (wenn eins offen ist) |
| Darstellung | Dunkler/Heller Modus · Vollbild (wenn ein Fenster offen ist) · Hintergrundbild wechseln (nach der Quest auch Hope) |
| Gehe zu | Schreibtisch, Dokumente, Projekte, Papierkorb (Finder) · nkstudios.ch, GitHub, LinkedIn (neuer Tab) |
| Fenster | Liste der offenen Fenster (holt nach vorne) · Alle schliessen · ohne Fenster: Neues Finder-Fenster |
| Hilfe | Was kann ich hier tun? (Tipps) · Terminal-Befehle (öffnet Terminal mit `help`) · Nils schreiben |
| Pfote | Quest «Wo ist Hope? · n/3». Stufe 0: Hope streicheln (Katze schnurrt, Meldung) · 1: zum iPhone · 2: Visitenkarte ansehen / Code im Terminal eingeben · 3: Geheimprojekt öffnen · ab Stufe 1: Quest zurücksetzen. Roter Punkt = es gibt etwas Neues, orange = geschafft |
| Uhr | Datum und Abgabe IM5 mit Resttagen → öffnet Projektplan |

Hover über die Leiste wechselt das offene Menü (wie am Mac).

## Schreibtisch und Dock
| Element | Wirkung |
|---|---|
| Lebenslauf.pdf, skills.js, Projekte | öffnen Vorschau, Code, Finder › Projekte |
| Geheimprojekt (nur nach der Quest) | öffnet das Geheimprojekt |
| Dock: Finder, Code, Vorschau, Terminal, Nachrichten | öffnen bzw. holen ihr Fenster nach vorne. Punkt = App hat ein offenes Fenster |
| Dock: Papierkorb | Finder › Papierkorb |

## Fenster
| Fenster | Elemente |
|---|---|
| Alle | Ampel: rot schliessen · gelb ablegen (schrumpft zum Dock, Dock-Icon holt zurück) · grün Vollbild. Titelleiste ziehen, Doppelklick = Vollbild. Fenster ohne Dock-App haben nur Rot. |
| Vorschau (Lebenslauf) | Links nkstudios.ch, GitHub, LinkedIn · «Nachricht schreiben» → Nachrichten |
| Code (skills.js) | skills.js und Tab: Code neu eintippen · Lebenslauf.pdf, Projektplan.md öffnen |
| Finder | Seitenleiste: 4 Ordner · Projekte → Übersicht · Papierkorb → Notiz · Dateien öffnen ihr Fenster |
| Übersicht (Quick Look) | «Auf dem Monitor ansehen» schliesst die Übersicht und fliegt zum Monitor (`onGo`) |
| Papierkorb-Notiz | OK (schliesst) |
| Nachrichten | Unterhaltung mit Nils (Fokus ins Eingabefeld), Kontakt-Chat aus `chat.js` |
| Terminal | Befehle: whoami, skills, ls, open <datei>, projekte, kontakt, hope, clear, exit; ab Stufe 2 unlock <code> (auch nur der Code, z. B. «hope 2511»), ab Stufe 3 geheim. Pfeil hoch/runter = Verlauf |
| Über diesen Mac | Lebenslauf · Nils schreiben |
| Geheimprojekt | Als Hintergrund setzen · Schliessen · Nils schreiben (Platzhalter-Karten sind beschriftet und nicht klickbar) |

## Entfernt (und warum)
- **Menü «Bearbeiten»:** «Rückgängig» und «Emoji» taten nichts Sinnvolles. «Link kopieren» ist jetzt unter Ablage.
- **WLAN und Batterie:** nur Deko, Menüs ohne Funktion.
- **Uhr-Eintrag «Heute: Portfolio polieren»:** reiner Text ohne Aktion.
- **«Über <App>» im App-Menü:** öffnete nur «Über diesen Mac», doppelt.
- **Vorschau-Werkzeugleiste** (Seite 1 von 1, 100 %): sah klickbar aus, war es nicht.
- **«▾ src» im Code-Editor:** Ordner ohne Funktion.
- **Gelbe/grüne Ampel bei kurzen Einblendungen:** dort nur Schliessen.
- **Totes `action: 'contact'` im Dock-Code.**
- **«Zurücklegen» im Papierkorb:** tat nur so (Witz-Meldung). OK schliesst die Notiz.

## Platzhalter (Material liefern)
- `FINALE.video` / `FINALE.poster`: Making-of-Video fürs Geheimprojekt
- `FINALE.wallpaper`: Hope-Hintergrundbild zum Herunterladen
- `FINALE.note`: persönliche Notiz an alle, die Hope gefunden haben
- «Über diesen Mac»: Angaben (Speicher, Seriennummer, Kaffee) prüfen
- «Als Hintergrund setzen» im Geheimprojekt nutzt vorerst nur die warmen Hope-Farben (Verlauf wie am iPhone), kein Foto von Hope
- Papierkorb-Geschichten (`TRASH`): echte Anekdoten/Dateinamen?
- Projektplan: Daten und Häkchen sind fest eingetragen, vor der Abgabe nachführen
