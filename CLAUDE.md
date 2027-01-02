# OcFlow – notes for Claude

Practice app for the 12-hole, 8-hole and 6-hole ocarina. The result is a single offline HTML file (`python3 build.py`).

- Modules in `src/js/` are concatenated into one script in the order `ORDER` (build.py): no import/export.
  `main.js` starts last.
- `abc.js` format and parser · `app.js` sheet, playback, fingerings · `library.js` · `editor.js` · `theme.js` · `ui.js` ·
  `pitch.js` (pitch detection, pure) · `tuner.js`, `cal.js`, `wait.js` (microphone features)
- Always read notes from `ABCJS.parseOnly`, not with your own regular expressions.
- Everything from song files is untrusted input: pass it through `esc()` / `tipHtml()` before `innerHTML`.
- No runtime dependencies; the app must work offline via `file://`.
- Only free songs in `songs/`. `private/` is never committed and never used in tests.
- Run `python3 tests/test_app.py` before every commit.
- English everywhere. UI strings are `T("English text")` or fixed text in index.html, with German in `i18n.js`.
- Versions: a fix or small adjustment raises the last digit (0.5.1), a new feature the middle one (0.6.0), docs and
  cleanup none. Raise once per coherent change that goes into `main`, in `VERSION` and `CHANGELOG.md` together.
  Never add to a version that is already pushed.
- Commit messages start with the version from `VERSION`, e.g. `0.3.0: Add songs`; commits on a branch already carry
  the target version.
- Your own songs are in `private/songs/`, the handoff notes in `private/songs/HANDOFF.md`.

## Layout notes
- `folder.js`: song folder on disk (File System Access API); `%%oca:note` is private and must never get into `songs/` or single-song exports.
- `measure.js`: 8-hole ocarina with unknown notes. The basic row (`ROW8`, given by Benni) is played in; a model of the hole sizes yields the notes between; `?` in `COVER` marks calculated ones.
- `pdf.js`: writes the sheet as a PDF without a library; it reads the SVG that abcjs draws, so new SVG elements on the sheet must be known there.
- `record.js`: play a song in (microphone to ABC).
- `ornament.js`: ornaments and the fingers they move, adding them on the sheet to a copy of the song (`cur.from` is the original).
- Behaviour tests use `tests/fixtures/`, never `songs/`; `tests/check_songs.py` validates song folders.
