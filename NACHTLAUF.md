# Night run 2027-01-02 (branch nachtlauf)

Tools (git-ignored): `dist/night/lab.py` (synthetic ocarina + recordings), `sweep.py`, `vid.py`, `ptest.py` (all tests, parallel), `cases-N.md`, `result-*.md`.
Roles: inventor writes cases, testers run them, lead reproduces, fixes, adds permanent tests.

## Fixed
- Follow mode: leaving out a repeat or a line stopped it for good (11 of 12 songs in the lab); now it finds the player again.
- Follow mode: fast repeated notes (Bear Dance at the written tempo) got stuck, now followed.
- Follow mode: practising a passage once more made it jump ahead.
- Ties: accidental carries over the bar line; a tie to another pitch (second ending) no longer swallows the note.
- Keyboard: arrow keys on a slider moved the piece; Space on a focused checkbox started playback.

- Sheet stayed empty (and blocked the start) for x, X, y, Z, %%vskip.
- Current note hidden behind the bottom bar (phone sideways, small laptop).
- Editor changed tempo lines; renamed song and ornamented version lost key and tempo; ornaments lost without a question.
- Songs without notes, damaged settings, wrong-note label with double sign, name of the play button.
- Round 1 A: trill/turn ahead, loop seam, rests-only selection, second pass tap, redraw loses summary, key change/jump/double-click/Esc keep follow mode, starting follow mode cancelled by stop(), quiz freeze, typing ends "Play in", 8-hole judged by its own pitch.

## Ideas / taste (for Benni)
- Follow mode could follow back to the start when the player starts over (today: button).

- Renaming a browser song leaves the old copy: wanted?
- Small tap targets on the phone (24 to 30 px), landscape phone: note keys of the editor and "Start microphone" in calibration below the edge, white on orange only 2.4:1, search placeholder cut off.
- Starting over from the top while in the middle: wait (today) or go back?

## Open
- Known limit: very strong waver (dips under 40 %) on long notes counts as a new attack (A7).
- Known limit: a missed note inside a melody that came before in the same form (Star of the County Down) waits until the melodies differ.
- record.js: four sixteenths are rounded to eighths.
- Sweep numbers (sweep.py, lost notes): plain 0, miss5 36, wrong5 4, mix 0, skip16 0; before the night about 600 in all.

## Performance (measured, phone emulation on this PC)
- Playback: computing time per second of music, Theme Vannetaise: soft 191 ms -> about 21, clear 97 -> about 5 (sounds are made 12 s ahead instead of all at once). Estimated from a 24-note part, not measured on a real phone.
- Follow mode: pitch detection 0.17 ms and one step 0.13 ms per frame (every 30 ms): nothing to gain. Memory 26 MB. Redraw 7 ms, with fingerings 35 ms.
- Still possible: the room effect costs 12 ms per second of music.

## Done of Benni's wishes
Sound switchable (Instrument: clear, soft, wide), performance.

## Next
Running since 01:27: tester-c and tester-d (cases-2.md), they append to dist/night/result-c.md and result-d.md. Fixed already from reading: holes change asks for calibration (C1), room of the last note not cut off (C2), paused flag resets (C3).
From 4:00 (Benni's wish): helpers on Sonnet for playing test cases, layout and phone checks, song checks, simple fixes; Opus for pitch detection, follow mode logic, writing cases and independent checks of findings.
Then fix findings, tests (dist/night/ptest.py), commit; round 3 with other roles. Before 7:00 the morning overview (found, fixed, open, what Benni must test, PowerShell start command).
