# Skizzenbücher zuschneiden

Scans: A4, 600 dpi, je eine offene Doppelseite quer aufgelegt (Rücken waagrecht in der Mitte). Die Rohscans liegen nicht im Repo.

1. `detect.py <kontrollblatt.jpg>` findet pro Scan das Papier (Scannerdeckel weg, nur Hintergrund, der mit dem Rand verbunden ist) und den Falz (schmales Schattental nahe der Mitte). Ergebnis: `boxes.json`. Ausreisser von Hand nachgetragen (023, 032, 049, 087).
2. `pages.txt`: pro Seite das Buch, die Drehung (Grad gegen den Uhrzeigersinn) und ob sie gezeigt wird. `x` = leer; `privat` = Notizen, To-dos, Telefonnummern (nur lokal); `useronly` = Einband/Flyer.
3. `export.py <scans> [public/sketches]` schneidet aus (Rand 1.2 %, am Falz 3.5 %), dreht, hebt den Kontrast nur in der Helligkeit an und schreibt
   - volle Auflösung nach `<scans>/zugeschnitten/<Buch>/`,
   - Web-Versionen nach `public/sketches/b<Buch>-NN.jpg` (640 × 896) und `spreads.json`.

Jeder Scan wird im 3D-Buch genau eine Doppelseite (links/rechts wie im echten Buch). Ist sie quer bemalt, bekommt sie `turn: ±90` und das offene Buch dreht sich. Eine einzelne Seite quer zur Nachbarseite wird eingepasst (`fit`). Die Listen `B1`–`B3` in `src/content.js` sind aus `spreads.json` erzeugt.

Benötigt: Python 3 mit Pillow, NumPy, SciPy.
