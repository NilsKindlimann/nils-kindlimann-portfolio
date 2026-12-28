# «Nach neun»: der Vertrag, wie er gebaut ist

Die Geschichte ersetzt die Suche «Wo ist Hope?». Hier steht, wer wofür zuständig ist und was ein späteres Paket anfassen muss. Was erzählt wird, steht in den Texten selbst (`src/lang/*/story.js`).

## Wer macht was

| Datei | Aufgabe |
| --- | --- |
| `src/story-graph.js` | 26 Knoten und ihre Ausgänge. Es gibt nur diesen einen Graphen, `test/story-graph.test.js` läuft jeden Weg ab |
| `src/story-lines.js` | welche Zeile wann kommt, als Kennung mit Pause. Kein Text |
| `src/story-clock.js` | alle Zeiten, dazu `deskFree` und `createCalm` |
| `src/story.js` | Zustand, Uhr, Entscheidungen, Speichern. Kein DOM, kein 3D |
| `src/story-wire.js` | übersetzt zwischen Geschichte, Tür, Hope, Papier, Filmen und Mitteilungen. Der einzige Ort, an dem ein Platzhalter ersetzt wird |
| `src/story-tap.js` | Verzeichnis der Dinge zum Antippen samt Knopfleiste unten |
| `src/notice.js`, `src/notice-queue.js` | «Nils' iPhone» über dem Tisch, sechs Sekunden, eine nach der anderen |
| `src/story-title.js`, `src/wake-lock.js` | Titel am Schluss, Bildschirm wach halten |
| `src/story-furniture.js`, `src/story-find.js` | Möbel zum Öffnen (Schublade, Sideboard, Kissen, Plattenspieler, Globus) und die zwei Funde. Teile werden beim Laden aus den Modellen gelöst |
| `src/story-clips.js` | «hof.hinten»: fünf stille, gezeichnete Videos zwischen Nils' Reels, ab wann es sie gibt und wie sie aussehen |
| `src/audio/` | Ton der ganzen Seite: ein AudioContext, ein Schalter, Raumton, Musik des Plattenspielers. `story-sound.js` hängt sich dort ein |
| `src/stub/*.js` | Platzhalter mit der endgültigen Schnittstelle |

`main.js` reicht nur Kamera, Handy, Lampe und die Störungen (`blockers`) herein und ruft `tale.update(dt)`, `tale.film(dt)`, `tale.relayout()` und einmal `tale.start()`.

## Schnittstelle der Geschichte

```js
story = createStory(store, { hour, now, shortStart })
story.act(name, data)     // true = angenommen
story.can(name, id)       // darf er das jetzt?
story.tick(dt, where)     // jedes Bild
story.on(fn)              // → abmelden()
story.sceneDone(id, 'end' | 'skip' | 'later')
story.room()              // { hope, leaf, wedge, dot, rattles }, rein aus dem Zustand
story.thread('l'|'mira')  // [{ id, from, img }] in der Reihenfolge des Chats
story.unread(name), story.chips(), story.badge, story.lCalls()
story.node, t, flags, paper, log, done, next, playing, running
story.jump(node, flags), story.reset(), story.restore()
```

- **act:** `opened {id}`, `reply {id: self|nils|mat|here|yes|notyet|diet|mouse}`, `tracker`, `beep`, `fetchEnvelope`, `openEnvelope`, `letterBack`, `letterDown`, `sawPage`, `sendPage`, `layLetter`, `unlayLetter`, `takeMoney`, `returnMoney`, `haggle`, `sold`, `doorTried`, `doorClosed`, `doorOpened`, `turned`, `found {id: weighed|mouse}`, `liked`.
- **where:** `{ open, story, free, calm, visible, leafHeld, doorInView }`. `open` ist die Kennung dessen, was offen ist. `story` sagt, dass es zur Geschichte gehört: `l`, `mira`, `list`, `home`, `find`, `page`, `letter`. Ist `open` gesetzt und `story` leer, steht die Uhr.
- **Ereignisse:** `node {id, prev}`, `flag {name}`, `message {thread, id, from, plot, img}`, `read {thread}`, `typing {thread, on}`, `chips {ids}`, `unsend {thread, id}`, `scene {id, variant, quiet, max, later}`, `cue {id: pages|phone|arrow}`, `putDown {id: phone}`, `hint {id: desk}`, `paper {env, letter, money, turn}`, `title`, `done {end}`, `restore`.
- **Texte:** `tr('story.' + id)`; jede Kennung aus `message` und `chips` (`chip.…`) hat ihre Zeile in beiden Sprachen.

## Schnittstellen der Pakete

```js
door:   createDoor({ parts, camera, movable, calm, play, on: { tried, closed, opened }, turn, needsTurn })
        → { taps, set(leaf | { leaf, wedge }, snap), angle, push, grab, rattle, handle, latched, held, hit(x, y, tol), inView(camera), tick(dt) }
turn:   createDoorTurn({ rig, chair(), lookMode(), overview, seat(), mobile, calm }) → { turn(), home(), yaw() }
hope:   createHopeHome({ scene, camera, objects, onSound, reduced })
        → { place(id), walk(route, { speed, onMark }), clip(name, { from, speed }), flick, turnAway, dot(on), headAt(), relayout(), tick(dt) }
paper:  createPaper({ story, tap, scene, camera, objects })
        → { show({ env, letter, money, note, end }), envelope.slide(k, licht), cue(), chip(), view, putDown() }
props:  createProps({ scene, parts, door, calm, play, on }) → { taps, stair: { light(on), on, shadows(a, b, snap), glow(k, reichweite) }, curtain: { swing() }, tick(dt) }
sound:  createSound({ camera }) → { play(name, { at, level }), city(level), tick(türwinkel), stop(schnell), log, ready }; Namen und sichtbare Spuren: SOUNDS
scenes: createScenes({ hope, door, paper, props, stair, sound, …Kamera, onStart(id), onEnd(id, grund) })
        → { play({ id, variant, max, later }), cut(), tick(dt), active, moving, id }
filme:  FILMS[id](bühne, fassung) → { out, *run(s), finish(warum), drop() } (story-films.js), Bühne = stage in story-scenes.js
tap.add({ id, at(), radius, hit, label, enabled(), onTap(), drag: { start, move, end }, button }) → { remove() }
```

`parts` ist `roomDetail.door`. `chair` und `lookMode` kommen als Funktionen herein, weil `main.js` sie erst nach der Geschichte baut. `scenes.active` bleibt wahr, bis die Kamera wieder steht und die Balken weg sind: Daran hängen die Mitteilungen. Die Szenen laden `film.css` selbst. `paper.view` ist `null` oder der Name der offenen Nahansicht; bei `'letter'` zählt das Lesen als Teil der Geschichte.

## Regeln

- Das Portfolio geht vor: Solange etwas davon offen ist, steht die Uhr. Nichts schliesst sich, ausser dem Handy in `knock` (nach 12 s) und nach dem Verkauf.
- Dinge der Geschichte halten ihr eigenes Fenster auf, zusammen höchstens 40 s im ganzen Besuch. Das erste Lesen des Briefs zählt extra.
- Ein Film beginnt nur am freien, ruhigen Tisch. `knock` gilt nie ohne sein Bild, nur weil ein Chat offen ist.
- Nur «Überspringen», Escape oder Enter beenden einen Film. Ein Klick ins Bild hebt den Knopf hervor. In der ersten Sekunde heisst er «nicht jetzt», zweimal pro Szene. Zurück im Browser und ein Wechsel des Layouts beenden den Film, zählen aber nicht als Überspringen.
- Der Verkauf braucht immer den Besucher: Von selbst endet die Geschichte auf der Schwelle.
- Neu geladen wird am gleichen Ort. Ist die letzte Entscheidung gefallen, gilt der Schluss, und der nächste Besuch beginnt danach.
- Zwölf Mitteilungen erzählen die Handlung auch dem, der nichts öffnet. Jede hat höchstens 90 Zeichen.

## Testen

- `?story=<Knoten>` mit `who=self|nils|silent`, `read`, `page`, `told`, `lamp`, `money`, `mat`, `beep`, `end`, `next`; `?story=reset`
- `?cut=s1|knock|ret|s_closed|s4|s_across`, dazu `&v=open|sold` oder `&v=self|nils|silent`
- `?tempo=N`: Uhr, Filme und Mitteilungen N-mal so schnell
- In der Konsole: `__portfolio.story`, `.tale`, `.tap`, `.scenes`

## Offen für die nächsten Pakete

| Paket | Was noch der Platzhalter oder die alte Suche ist |
| --- | --- |
| 2 Handy und Mac | Fertig: `ios-threads.js` (Chats von L. und Mira) und `mac-find.js` («Wo ist?»), angeschlossen mit `fakeIos.connect(story, pictures)` und `fakeOs.connect(story)` vor `tale.start()`. Bilder nimmt der Chat aus `PICTURES` (`mira-lamp`, `page`); ohne `page` zeigt er die Doppelseite mit `clue: true` |
| 3 Papier | Zettel, Umschlag, Brief, Geld, Foto. Bis dahin holt und öffnet ein Knopf «Umschlag» den Brief ohne Bild. Die Doppelseite mit `clue: true` in `content.js` ist noch die mit dem Anhänger. Miras Bild kommt in `PICTURES` (`story-wire.js`) |
| 4 Zimmer | `src/stub/door.js` und `src/stub/props.js` ersetzen (nur die Importe in `story-wire.js`). `main.js` reicht `veto` und `extra` schon an `chair.js` und `look-mode.js`; dort fehlen sie noch |
| 5 Hope | `src/stub/hope.js` ersetzen. `hope-clues.js` braucht nur noch ein Test |
| 6 Film und Ton | Fertig. `story-films.js` zeigt den Umschlag über `paper.envelope.slide(k, licht)`: 0 = draussen, 0.5 = halb durch, 1 = liegt drinnen, licht 1 = der helle Türspalt fällt darauf. |

## Zugaben: Funde und Videos

- Kein neuer Knoten. Die Merkmale `weighed`, `mouse`, `liked` öffnen nur Zeilen und Antworten (`l.mouse`, `l.heart`, `me.diet`, `me.mouse`); ohne sie läuft die Geschichte wie vorher. Zum Ansehen: `?story=last&read=1&weighed=1&mouse=1`, `?story=door&liked=1`.
- Alle Möbel zählen am Anfang zusammen als ein geöffnetes Ding, sonst unterbricht der erste Film das Stöbern.
- Die Reels gehören zum Portfolio: dort steht die Uhr. «hof.hinten» ist die eine Ausnahme von der Regel, dass in den Reels nur Dinge vom Tisch sprechen. Herzen dafür bleiben im Browser, die Datenbank kennt sie nicht.
