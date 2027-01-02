# <img src="docs/logo.svg" width="48" alt=""> OcFlow 🎶

**Practice app for 12-hole, 8-hole and 6-hole ocarinas** – sheet music, sound and fingerings in a single HTML file that works offline.

**[▶ Open OcFlow in your browser](https://photonsage.github.io/OcFlow/)** · [Deutsche Version](README.de.md)

https://github.com/user-attachments/assets/e02d3b9f-3fe2-4078-8ab2-7becd7ec2b63

## Why
I play the ocarina and no app quite fit, so I built my own. Free, no account, nothing leaves your device.

## Focus
OcFlow helps you become a better ocarina player, straight from sheet music.
It is for hobby players who want to improve and take on harder pieces.
- **Sheet music first.** Fingerings are there to look things up.
- **Practise the hard parts.** Select a passage, slow it down, repeat it.
- **Honest feedback.** Follow mode listens and shows what was off.

**Deliberately not:**
- No accounts, ads or tracking
- No tab-only mode
- No points or streaks

## Quick start
1. [Open the app](https://photonsage.github.io/OcFlow/) and pick a song from the library.
2. Choose your ocarina under **Instrument**.
3. Press play and follow the notes; the virtual ocarina shows the fingering.

A laptop or monitor gives the sheet the most room; the phone is handy on the go.

![OcFlow](docs/screenshot.png)

## Features
**Learn a tune**
- Playback with cursor, tempo control, count-in and metronome
- Loop the hard part: select a few notes and repeat them
- Fingerings as a virtual ocarina, as a bar at the bottom, under the notes (with note names, three sizes), or hidden
- Asian 12-hole system, English 6-hole pendant, and 8-hole pendants with fingerings measured on your own ocarina

**Fit it to your instrument**
- Key picker with all twelve keys (difficulty and fit), transpose, “as low as possible” and “easy fingering”
- G4, F4, C and G2 instruments

**Play and get feedback** (microphone, processed on your device only)
- Follow mode: the song only moves on when you play the right note
- Calibration to your own ocarina, one for each instrument, saved and loaded as a file
- Tuner, breath trainer, fingering quiz and intonation check

**Your songbook**
- Editor with live preview; with “Play in” you play and OcFlow writes the notes
- Songs are plain [ABC notation](docs/SONGFORMAT.md), lyrics included
- Open a folder with your songs and save edits straight into the files (Chrome and Edge)
- Private notes per song
- Search, difficulty filter, favourites, import, export and backup
- Save the sheet as a PDF file, light and dark mode

The interface is in English; the 🌐 button switches to German.

## The microphone loses the note?
Noise suppression treats a steady ocarina note as background noise. OcFlow asks the browser not to filter,
but a web page cannot switch off filters of the operating system or the audio driver.

- **Windows:** Settings → System → Sound → Input → your microphone → **Audio enhancements: Off**
  (also “Studio effects” or “Voice focus”, if shown). Restart the browser.
- Some laptops have their own noise suppression in a vendor app. Switch it off there, or use a headset or USB microphone.

## iPhone and iPad
Use the [web link](https://photonsage.github.io/OcFlow/). A downloaded HTML file opened in the iOS file preview cannot run.

## Build it yourself
You need [Python](https://www.python.org/downloads/) 3.9 or newer, no other packages.

```bash
python3 build.py --open           # -> dist/index.html, opens in your browser
```

On Windows, type `python` instead of `python3`.

**Your own songs:** put `.abc` files into a folder `private/songs/` (ignored by git) and run
`python3 build.py --extra private/songs`. The result is `dist/index-private.html`. An optional
`private/songs/favorites.txt` with one title per line marks those songs as favourites.

### Tests
```bash
python3 -m venv .venv
source .venv/bin/activate         # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
playwright install chromium
python tests/test_app.py          # the app and all songs in songs/
python tests/check_songs.py private/songs   # only check your own songs
```

The behaviour tests use their own songs in `tests/fixtures/`, so you can add and remove songs in `songs/`
freely. Every song there is still checked: ABC warnings, bar lengths, range and lyrics.

### VS Code
Open `OcFlow.code-workspace` and install the recommended extensions. Then
**Terminal → Run Task** offers build, song check and tests; `Ctrl+Shift+B` (`Cmd+Shift+B`) builds.
For the tests, first create the environment above and pick it with **Python: Select Interpreter**.

## Publishing
The workflow in `.github/workflows/pages.yml` tests every change and publishes `main` to GitHub Pages
(repository **Settings → Pages → Source: GitHub Actions**).

## Layout
`src/` app code · `songs/` free songs (one file each) · `tests/` · `vendor/` [abcjs](https://abcjs.net) · `docs/` format and backlog

## Built with AI
Most of the code was written with generative AI (Claude), directed and tried out on a real ocarina by the maintainer.

## Contributing
Bug reports, ideas and songs are very welcome: see [CONTRIBUTING](CONTRIBUTING.md). Only add music you are allowed to share.
Changes: [CHANGELOG](CHANGELOG.md).

## License
| What | License |
|---|---|
| Program code (`src/`, `tests/`, `build.py`, workflow) | [GNU AGPL 3.0 only](LICENSE) |
| Song arrangements, practice tips, docs, logo, screenshot | [CC BY-SA 4.0](LICENSE-CONTENT) |
| abcjs in `vendor/` | [MIT](vendor/abcjs-LICENSE.md) |

Not covered by CC BY-SA: “The River Is Flowing” (rights unclear).

Public-domain melodies stay in the public domain. Copyright © 2026 Benjamin Saft and OcFlow contributors.
