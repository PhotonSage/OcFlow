# <img src="docs/logo.svg" width="48" alt=""> OcFlow 🎶

**Übe-App für 12- und 6-Loch-Ocarinas** – Noten, Wiedergabe und Griffbilder in einer einzigen HTML-Datei, die offline läuft.
[English (main version)](README.md)

![OcFlow](docs/screenshot.png)

## Funktionen
- Folgemodus: Das Lied geht erst weiter, wenn du den richtigen Ton spielst
- Kalibrierung auf deine eigene Ocarina
- Atemtrainer: lange Töne mit Tonhöhenkurve
- Stimmgerät, Griffe abfragen, Ocarina vermessen per Mikrofon (Auswertung nur lokal)
- Wiedergabe mit Cursor, Schleife, Notenauswahl, Einzähler, Metronom und Tempo
- Griffbilder (asiatisches 12-Loch-System und englisches 6-Loch-System), Transponieren
- Lied-Editor mit „Einspielen“: du spielst, OcFlow schreibt die Noten
- Liedtexte, Schwierigkeit, Favoriten, PDF-Druck

## Mikrofon: Der Ton verschwindet?
Eine Rauschunterdrückung hält den gleichmäßigen Ocarina-Ton für Störgeräusch. Eine Webseite kann Filter von
Betriebssystem oder Treiber nicht abschalten. **Windows:** Einstellungen → System → Sound → Eingabe → dein Mikrofon →
**Audioverbesserungen: Aus**, danach den Browser neu starten.

Die Oberfläche ist englisch; der Knopf 🌐 schaltet auf Deutsch um.

Selbst bauen: `python build.py --open` (nur Python nötig, unter Linux/macOS `python3`).

Tests, VS Code, Mitmachen und Lizenzen: siehe [README](README.md). Code: AGPL-3.0, Inhalte: CC BY-SA 4.0.
Der Code wurde größtenteils mit generativer KI (Claude) geschrieben.
