# macOS-Audit (MacBook-Bildschirm, `src/fake-os.js`)

Die Bildfläche ist leicht kleiner als das Display des Modells und hat gerundete Ecken, damit nichts über Glas und Rahmen ragt.

Regel: Jedes sichtbare Element ist klickbar oder öffnet ein Menü. Jedes Fenster und jedes Menü hat einen Weg zurück (Ampel, Esc, Klick daneben), jeder Weg endet wieder auf dem Schreibtisch. Gestaltung wie am iPhone: Systemschrift, Blau `#007aff`, gleiche Nachrichten-Blasen.

## Wege zurück
- **Menüs:** gleicher Knopf, Klick irgendwo daneben (auch ausserhalb des Macs) oder Esc.
- **Fenster:** rote Ampel. Kurze Einblendungen (Über diesen Mac, Übersicht, Papierkorb-Notiz, Software) und «Wo ist?» schliessen auch mit Esc. Ohne offene Einblendung bringt Esc zurück zum Tisch (main.js).
- **Ruhezustand:** Klick oder Esc weckt. **Neustart:** läuft 2 s und kehrt selbst zurück.
- **Meldungen (Toast):** verschwinden nach 2.6 s oder per Klick.

## Menüleiste
| Element | Wirkung |
|---|---|
| NK | Über diesen Mac · Ruhezustand · Neustart |
| App-Name (fett) | Finder: Neues Finder-Fenster, Alle Fenster schliessen · andere Apps: «App beenden» (schliesst ihre Fenster) |
| Ablage | Neues Finder-Fenster · Lebenslauf öffnen · Projektplan öffnen · Link zu nkstudios.ch kopieren · Fenster schliessen (wenn eins offen ist) |
| Darstellung | Dunkler/Heller Modus · Vollbild (wenn ein Fenster offen ist) · Hintergrundbild wechseln (nach der Quest, Stufe 5, auch Hope) |
| Gehe zu | Schreibtisch, Dokumente, Projekte, Programme, Papierkorb (Finder) · nkstudios.ch, GitHub, LinkedIn (neuer Tab) |
| Fenster | Liste der offenen Fenster (holt nach vorne) · Alle schliessen · ohne Fenster: Neues Finder-Fenster |
| Hilfe | Was kann ich hier tun? (Tipps) · Terminal-Befehle (öffnet Terminal mit `help`) · Nils schreiben |
| Pfote | Quest «Wo ist Hope?»: aktueller Schritt als Zeile (0 Hope schläft auf ihrer Matte · 1 verschwunden, Mira hat geschrieben · 2 leuchtende Pfoten · 3 Anhänger mit Tracker-Nummer · 4 Hope im Regal, Beweisfoto · 5 gefunden) · «Wo ist?» öffnen · ab Stufe 1: Quest zurücksetzen (Meldung). Roter Punkt = Stufe 1–4 (Hope verschwunden), orange = geschafft |
| Uhr | Datum und Abgabe IM5 mit Resttagen → öffnet Projektplan |

**Ergänzt am 26.12.2026:** Suche (⌘K), Kontextmenüs, Menüs per Tastatur, Einstellungen (heller/dunkler Modus, Hintergrundbilder), Fenster in der Grösse ändern und an den Rand andocken, Terminal mit kleinem Dateisystem (`help`, `ls`, `cat`, `open`, `theme` …).

Hover über die Leiste wechselt das offene Menü (wie am Mac).

## Schreibtisch und Dock
| Element | Wirkung |
|---|---|
| Lebenslauf.pdf, skills.js, Projekte | öffnen Vorschau, Code, Finder › Projekte |
| Dock: Finder, Code, Vorschau, Terminal, Nachrichten, Wo ist? | öffnen bzw. holen ihr Fenster nach vorne. Punkt = App hat ein offenes Fenster |
| Dock: Papierkorb | Finder › Papierkorb |
| Widget «Software» | Programm antippen → Fenster «Software» mit markierter Zeile · «Alle anzeigen» → ganze Liste. Schliesst mit der roten Ampel oder Esc |

## Fenster
| Fenster | Elemente |
|---|---|
| Alle | Ampel: rot schliessen · gelb ablegen (schrumpft zum Dock, Dock-Icon holt zurück) · grün Vollbild. Titelleiste ziehen, Doppelklick = Vollbild. Fenster ohne Dock-App haben nur Rot. |
| Vorschau (Lebenslauf) | Links nkstudios.ch, GitHub, LinkedIn · «Nachricht schreiben» → Nachrichten |
| Code (skills.js) | skills.js und Tab: Code neu eintippen · Lebenslauf.pdf, Projektplan.md öffnen |
| Finder | Seitenleiste: 5 Ordner · Projekte → Übersicht · Programme → alle Dock-Apps (als App-Kachel, öffnen die App) · Papierkorb → Notiz · Dateien öffnen ihr Fenster |
| Übersicht (Quick Look) | «Auf dem Monitor ansehen» schliesst die Übersicht und fliegt zum Monitor (`onGo`) |
| Papierkorb-Notiz | OK (schliesst) |
| Nachrichten | Unterhaltung mit Nils (Fokus ins Eingabefeld), Kontakt-Chat aus `chat.js` |
| Terminal | Befehle: whoami, skills, ls, open <datei>, projekte, kontakt, hope (Text je Quest-Stufe), ping hope / find hope (Stufe 1–4: Bluetooth-Signal, öffnet «Wo ist?»; sonst: liegt auf der Matte), clear, exit. Etwas wie «hope 2511» öffnet «Wo ist?» mit der Nummer im Feld. `open wo ist` öffnet die App. Pfeil hoch/runter = Verlauf |
| Über diesen Mac | Lebenslauf · Nils schreiben |
| Wo ist? | Liste: «Hope · Halsband-Tracker» (Formular: Fokus ins Feld · Karte: Punkt neu zeigen). Formular «Tracker-Nummer» + «Suchen» (auch Enter); falsche Nummer → Hinweis unter dem Feld, kein Alert. Karte (Grundriss von oben, pulsierender Punkt, ohne Puls bei «Bewegung reduzieren»): Stufe 4 Bücherregal · oberes Fach, Stufe 0 (Nummer zu früh) und 5 zuhause auf der Matte. «Ton abspielen» → `onPing` + Statuszeile · «Zum Schreibtisch» → `onBack` (Knopf fehlt, wenn main.js kein `onBack` übergibt). Ab Stufe 4 direkt die Karte |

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
- **Geheimprojekt** (Fenster, Schreibtisch-Icon, Terminal `geheim` / `unlock <code>`): gehörte zur alten Quest und bestand fast nur aus Platzhaltern. Die neue Quest endet mit dem Foto an Mira; im Mac bleibt «Wo ist?».
- **Pfoten-Einträge «Hope streicheln», «Visitenkarte ansehen»:** alte Quest. Das Menü zeigt jetzt nur den Schritt, «Wo ist?» und Zurücksetzen.

## Platzhalter (Material liefern)
- «Über diesen Mac»: Angaben (Speicher, Seriennummer, Kaffee) prüfen
- Hintergrund «Hope» (Darstellung, nach der Quest) nutzt nur die warmen Hope-Farben, kein Foto von Hope
- Papierkorb-Geschichten (`TRASH`): echte Anekdoten/Dateinamen?
- Projektplan: Daten und Häkchen sind fest eingetragen, vor der Abgabe nachführen
