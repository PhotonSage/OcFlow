# <img src="docs/logo.svg" width="48" alt=""> OcFlow 🎶

**Practice app for 12-hole and 6-hole ocarinas** – sheet music, playback and fingering diagrams in a single offline HTML file.
[Deutsche Version](README.de.md)

![OcFlow](docs/screenshot.png)

**Play a song in:** open the editor, tap “Play in” and play. No need to read music.

## Features
- Follow mode: the song only moves on when you play the right note
- Calibration to your own ocarina
- Breath trainer: long tones with a live pitch curve
- Tuner, fingering quiz and intonation check via microphone (processed locally)
- Playback with cursor, loop, note selection, count-in, metronome and tempo control
- Fingering diagrams (Asian 12-hole system and English 6-hole pendant) under the notes, as a strip, or as a virtual ocarina
- Transposing: “as low as possible” and “easy fingering”; G4, F4, C and G2 instruments
- Song editor with live preview; songs are plain [ABC notation](docs/SONGFORMAT.md)
- Library with search, difficulty filter and favourites; import, export and backup
- Light and dark mode, works on phones, print to PDF

The interface is in English; the 🌐 button switches to German.

## Microphone: the note disappears?
Noise suppression treats a steady ocarina note as background noise. OcFlow asks the browser not to filter,
but a web page cannot switch off filters of the operating system or the audio driver.

- **Windows:** Settings → System → Sound → Input → your microphone → **Audio enhancements: Off**
  (also “Studio effects” or “Voice focus”, if shown). Restart the browser.
- Some laptops have their own noise suppression in a vendor app. Switch it off there, or use a headset or USB microphone.

## Build it yourself
You need [Python](https://www.python.org/downloads/) 3.9 or newer. Building needs no other packages.

```bash
python3 build.py --open           # -> dist/index.html, opens in your browser
```

On Windows, type `python` instead of `python3`.

**Your own songs:** put `.abc` files into a folder `private/` (ignored by git) and run
`python3 build.py --extra private`. The result is `dist/index-private.html`. An optional
`private/favorites.txt` with one title per line marks those songs as favourites.

### Tests
```bash
python3 -m venv .venv
source .venv/bin/activate         # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
playwright install chromium
python tests/test_app.py          # the app and all songs in songs/
python tests/check_songs.py private   # only check your own songs
```

The behaviour tests use their own songs in `tests/fixtures/`, so you can add and remove songs in `songs/`
freely. Every song there is still checked: ABC warnings, bar lengths, range and lyrics.

### VS Code
Open the folder and install the recommended Python extension. Then
**Terminal → Run Task** offers build, song check and tests; `Ctrl+Shift+B` (`Cmd+Shift+B`) builds.
For the tests, first create the environment above and pick it with **Python: Select Interpreter**.

## Publishing
The workflow in `.github/workflows/pages.yml` tests every change and publishes `main` to GitHub Pages
(repository **Settings → Pages → Source: GitHub Actions**).

## Layout
`src/` app code · `songs/` free songs (one file each) · `tests/` · `vendor/` [abcjs](https://abcjs.net) · `docs/` format and backlog

## Built with AI
Most of the code was written with generative AI (Claude), directed and tried out on a real ocarina by the maintainer.
Review and bug reports are very welcome.

## Contributing
See [CONTRIBUTING](CONTRIBUTING.md). Only add music you are allowed to share. Changes: [CHANGELOG](CHANGELOG.md).

## License
| What | License |
|---|---|
| Program code (`src/`, `tests/`, `build.py`, workflow) | [GNU AGPL 3.0 only](LICENSE) |
| Song arrangements, practice tips, docs, logo, screenshot | [CC BY-SA 4.0](LICENSE-CONTENT) |
| abcjs in `vendor/` | [MIT](vendor/abcjs-LICENSE.md) |

Not covered by CC BY-SA: “The River Is Flowing” (rights unclear).

Public-domain melodies stay in the public domain. Copyright © 2026 Benjamin Saft and OcFlow contributors.
