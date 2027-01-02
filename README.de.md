# <img src="docs/logo.svg" width="48" alt=""> OcFlow 🎶

**Übe-App für 12-, 8- und 6-Loch-Ocarinas** – Noten, Ton und Griffbilder in einer einzigen HTML-Datei, die offline läuft.

**[▶ OcFlow im Browser öffnen](https://photonsage.github.io/OcFlow/)** · [English (main version)](README.md)

https://github.com/user-attachments/assets/e02d3b9f-3fe2-4078-8ab2-7becd7ec2b63

## Warum
Ich spiele Ocarina und keine App hat so richtig gepasst, also habe ich meine eigene gebaut. Kostenlos, ohne Konto,
nichts verlässt dein Gerät.

## Fokus
OcFlow hilft dir, nach Noten ein besserer Ocarina-Spieler zu werden.
Die App ist für Hobbyspieler, die besser werden und sich an schwerere Stücke wagen wollen.
- **Noten zuerst.** Die Griffbilder sind zum Nachschlagen da.
- **Schwere Stellen üben.** Stelle auswählen, langsamer stellen, wiederholen.
- **Ehrliche Rückmeldung.** Der Folgemodus hört zu und zeigt, was nicht gepasst hat.

**Bewusst nicht:**
- Kein Konto, keine Werbung, kein Tracking
- Kein reiner Tabulatur-Modus
- Keine Punkte oder Serien

## Schnellstart
1. [App öffnen](https://photonsage.github.io/OcFlow/) und ein Lied aus der Bibliothek wählen.
2. Unter **Instrument** deine Ocarina einstellen.
3. Abspielen und den Noten folgen; die virtuelle Ocarina zeigt den Griff.

Die Oberfläche ist zunächst englisch; der Knopf 🌐 schaltet auf Deutsch um.
Am Laptop oder Monitor haben die Noten am meisten Platz, das Handy ist praktisch für unterwegs.

![OcFlow](docs/screenshot.png)

## Funktionen
**Ein Stück lernen**
- Wiedergabe mit Cursor, Tempo, Einzähler und Metronom
- Schwere Stellen in Schleife: ein paar Töne auswählen und wiederholen
- Griffe als virtuelle Ocarina, als Griffleiste unten, unter den Noten (mit Notennamen, in drei Größen) oder ausgeblendet
- Asiatisches 12-Loch-System, englisches 6-Loch-System (Anhänger) und 8-Loch-Anhänger, deren Griffe an deiner Ocarina gemessen werden

**An dein Instrument anpassen**
- Transponieren, „Möglichst tief“ und „Leicht greifen“
- Instrumente in G4, F4, C und G2

**Spielen und Rückmeldung bekommen** (Mikrofon, Auswertung nur auf deinem Gerät)
- Folgemodus: Das Lied geht erst weiter, wenn du den richtigen Ton spielst
- Kalibrierung auf deine eigene Ocarina, für jedes Instrument eine eigene, als Datei speicher- und ladbar
- Stimmgerät, Atemtrainer, Griffe abfragen und Ocarina vermessen

**Dein Liederbuch**
- Editor mit Live-Vorschau; mit „Einspielen“ spielst du, und OcFlow schreibt die Noten
- Lieder sind schlichte [ABC-Notation](docs/SONGFORMAT.md), mit Liedtext
- Ordner mit deinen Liedern öffnen und Änderungen direkt in die Dateien speichern (Chrome und Edge)
- Private Notizen pro Lied
- Suche, Schwierigkeitsfilter, Favoriten, Import, Export und Sicherung
- Noten als PDF-Datei speichern, heller und dunkler Modus

## Das Mikrofon verliert den Ton?
Eine Rauschunterdrückung hält den gleichmäßigen Ocarina-Ton für ein Störgeräusch. OcFlow bittet den Browser,
nicht zu filtern, aber eine Webseite kann Filter von Betriebssystem oder Audiotreiber nicht abschalten.

- **Windows:** Einstellungen → System → Sound → Eingabe → dein Mikrofon → **Audioverbesserungen: Aus**
  (auch „Studioeffekte“ oder „Sprachfokus“, falls vorhanden). Danach den Browser neu starten.
- Manche Laptops haben eine eigene Rauschunterdrückung in einer Hersteller-App. Dort abschalten oder ein Headset bzw.
  USB-Mikrofon nehmen.

## iPhone und iPad
Nutze den [Weblink](https://photonsage.github.io/OcFlow/). Eine heruntergeladene HTML-Datei läuft in der
iOS-Dateivorschau nicht.

## Selbst bauen
Du brauchst nur [Python](https://www.python.org/downloads/) ab 3.9, keine weiteren Pakete.

```bash
python3 build.py --open           # -> dist/index.html, öffnet sich im Browser
```

Unter Windows `python` statt `python3`.

**Eigene Lieder:** `.abc`-Dateien in einen Ordner `private/songs/` legen (wird von git ignoriert) und
`python3 build.py --extra private/songs` ausführen. Ergebnis: `dist/index-private.html`. Eine optionale
`private/songs/favorites.txt` mit einem Titel pro Zeile markiert diese Lieder als Favoriten.

### Tests
```bash
python3 -m venv .venv
source .venv/bin/activate         # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
playwright install chromium
python tests/test_app.py          # App und alle Lieder in songs/
python tests/check_songs.py private/songs   # nur die eigenen Lieder prüfen
```

Die Verhaltenstests nutzen eigene Lieder in `tests/fixtures/`, du kannst `songs/` also frei ändern.
Jedes Lied dort wird trotzdem geprüft: ABC-Warnungen, Taktlängen, Tonumfang und Liedtext.

### VS Code
`OcFlow.code-workspace` öffnen und die empfohlenen Erweiterungen installieren. **Terminal → Run Task** bietet Bauen,
Liederprüfung und Tests; `Strg+Umschalt+B` (`Cmd+Shift+B`) baut. Für die Tests zuerst die Umgebung oben anlegen
und mit **Python: Select Interpreter** auswählen.

## Veröffentlichen
Der Workflow `.github/workflows/pages.yml` testet jede Änderung und veröffentlicht `main` auf GitHub Pages
(Repository **Settings → Pages → Source: GitHub Actions**).

## Aufbau
`src/` App-Code · `songs/` freie Lieder (je eine Datei) · `tests/` · `vendor/` [abcjs](https://abcjs.net) · `docs/` Format und Backlog

## Mit KI gebaut
Der Code wurde größtenteils mit generativer KI (Claude) geschrieben, gelenkt und an einer echten Ocarina
ausprobiert vom Maintainer.

## Mitmachen
Fehlermeldungen, Ideen und Lieder sind willkommen: siehe [CONTRIBUTING](CONTRIBUTING.md). Bitte nur Musik
beitragen, die du teilen darfst. Änderungen: [CHANGELOG](CHANGELOG.md).

## Lizenz
| Was | Lizenz |
|---|---|
| Programmcode (`src/`, `tests/`, `build.py`, Workflow) | [nur GNU AGPL 3.0](LICENSE) |
| Liedarrangements, Übetipps, Doku, Logo, Screenshot | [CC BY-SA 4.0](LICENSE-CONTENT) |
| abcjs in `vendor/` | [MIT](vendor/abcjs-LICENSE.md) |

Nicht unter CC BY-SA: „The River Is Flowing“ (Rechte ungeklärt).

Gemeinfreie Melodien bleiben gemeinfrei. Copyright © 2026 Benjamin Saft und OcFlow-Mitwirkende.
