# Night run 2027-01-02 (branch nachtlauf)

Tools (git-ignored): `dist/night/lab.py` (synthetic ocarina + recordings), `sweep.py`, `vid.py`, `ptest.py` (all tests, parallel), `cases-N.md`, `result-*.md`.
Roles: inventor writes cases, testers run them, lead reproduces, fixes, adds permanent tests.

## Fixed
- Follow mode: leaving out a repeat or a line stopped it for good (11 of 12 songs in the lab); now it finds the player again.
- Follow mode: fast repeated notes (Bear Dance at the written tempo) got stuck, now followed.
- Follow mode: practising a passage once more made it jump ahead.
- Ties: accidental carries over the bar line; a tie to another pitch (second ending) no longer swallows the note.
- Keyboard: arrow keys on a slider moved the piece; Space on a focused checkbox started playback.

## Ideas / taste (for Benni)
- Follow mode could follow back to the start when the player starts over (today: button).

## Open
