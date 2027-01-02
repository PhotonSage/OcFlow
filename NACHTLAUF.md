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

## Next
1. Flute sound switchable. 2. Measure performance. 3. Round 2: ask the inventor (agent "erfinder", or a new one) for cases-2.md, other roles and areas.
Wishes from Benni during the night (01:10): measure performance (CPU, memory) and optimise only where it pays, detection must not get worse; flute sound switchable, maybe several options (implement, keep it simple; old sound = light option).
