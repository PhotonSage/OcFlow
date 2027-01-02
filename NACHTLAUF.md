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

## Ideas / taste (for Benni)
- Follow mode could follow back to the start when the player starts over (today: button).

- Renaming a browser song leaves the old copy: wanted?
- Small tap targets on the phone (24 to 30 px), landscape phone: note keys of the editor and "Start microphone" in calibration below the edge, white on orange only 2.4:1, search placeholder cut off.
- 8-hole: "flat/sharp" is judged against concert pitch, so 23 of 31 simulated own ocarinas are called off for their own correct pitch.
- Starting over from the top while in the middle: wait (today) or go back?
- Double-click, arrow left, Home, Esc, "Whole piece" close follow mode.

## Open (round 1, tester A, repros in dist/night/result-a.md and ta_repro.py)
A10 quiz freezes with one playable note; A1 selection of rests only; A3 trill and turn run ahead; A8 practising again jumps (score counts confirmed notes); A6 loop seam; A9 tap in second pass, Done bar stays; A12 two features listen at once, Undo in record; A5 summary lost on redraw; A4 key change closes follow mode; A2 skip before first tone; A7 strong waver
Wishes from Benni during the night (01:10): measure performance (CPU, memory) and optimise only where it pays, detection must not get worse; flute sound switchable, maybe several options (implement, keep it simple; old sound = light option).
