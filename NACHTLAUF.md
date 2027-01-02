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

- Round 2 C/D and round 3 F/G/H: breath pauses, going back after a pause, trills held long, ringing tone after a jump; metronome accents, bar numbers, chords, spacers, damaged storage, backup marks, old encodings, duplicate titles, playing in (tempo, long breaks); reverb, soft background music, silent microphone, octave error above 3400 Hz; Ctrl+P, phone sideways, pinch zoom, long titles, keyboard shortcuts, high contrast, pasted tunes, no meter.

- Round 4: follow mode now tracks the place over the whole piece (`locate` in wait.js: points per note). Fuzz (480 runs, 8 % slips, dist/night/fuzz.py): ahead by more than 4 notes 19 to 48 -> 0 runs; stuck for more than 8 right notes 54 to 79 -> 23 runs, 21 of them in the four-note pattern of Carol of the Bells, where nobody can know the round; it is right again with the first new tone. User journeys: undo after pasting a tune, songs without M:, difficulty menu growing, fingering out of sight at 200 %, German key names, third endings.
- Round 5: a reviewer read the whole diff (playing in with lyrics, built-in songs edited from a backup, private notes lost when pasting, bar numbers with a pickup, calibration on full storage); an independent tester attacked the tracking (soft playing after loud, one looped note, long grace notes).
- Round 6: microphone stayed on after quiz and report; wrong first calibration note; interrupted 8-hole measurement; sheet follows when playing in; library header with large text; focus after dialogs; song folder lost tunes of joined files or saved the wrong one of two alike; build.py with old encodings and odd signs.
- Round 7: upgrade from 0.3.0 and main (old backups, 6-hole records); all 34 songs in 1224 combinations without an error.
- Round 8: tempo and meter changes inside a piece (printed in the wrong place, ignored by playback, metronome and bar check).
- Round 9: review of the night's last hours: tips removed from a built-in song were not saved (made tonight), wrong letter marked in the editor after a Q: line, note lengths judged wrongly after a tempo change. Follow mode ends the piece after a slip near the end; unwritten ornaments no longer lead away.

## Ideas / taste (for Benni)
- Backup file without favourites, tempo and key: include them, or say so?
- Library "Nothing found": a button that clears the filters. Tempo slider ends at 140 (Swallowtail is written faster).
- "Back to the original" (ornaments) returns to the old key and tempo. Colours below the contrast rule (white on orange 2.4, white on blue in dark mode 3.2).
- PageUp/PageDown for page-turning pedals; a left-handed view of the fingerings; selecting a passage by keyboard.

- Renaming a browser song leaves the old copy: wanted?
- Small tap targets on the phone (24 to 30 px), landscape phone: note keys of the editor and "Start microphone" in calibration below the edge, white on orange only 2.4:1, search placeholder cut off.
- Library: say on the card when a song does not fit the chosen ocarina ("Easy" songs that a 6-hole pendant cannot play).
- Bar numbers on sheet, PDF and paper (a tip may speak of "bar 5"). Key per ocarina instead of per song. One typo in the search finds nothing.
- New behaviour to judge: after about 5 right notes follow mode goes back with a player who practises a passage once more. After a pause (from 1.2 s) already after 4 notes.
- 8 holes: a calculated ("?") note that is off by more than .75 semitones never counts in follow mode (simulated: 14 % of them if single holes stray by .2). Wider tolerance for "?" notes? Needs a test with the real ocarina.
- Repeats: after a pause in the second pass, should the app take the second pass or the first?
- Text after a tune in a collection ("prose") becomes notes when that tune is edited.

## Open
- Last note but one wrong: with a wrong tone equal to the note before it, 10 of 34 songs still wait for the last note (looks the same as a player who pauses before it). Other wrong tones: fixed.
- Songs with [M:] only inside the notes count as free rhythm; playing in after a meter change uses the first meter.
- Sixteenths at 140 to 160 BPM with slow frames (50 ms) can stall follow mode.
- Known limit: very strong waver (dips under 40 %) on long notes counts as a new attack (A7).
- Known limit: a missed note inside a melody that came before in the same form (Star of the County Down) waits until the melodies differ.
- record.js: four sixteenths are rounded to eighths.
- Sweep numbers (sweep.py, 17 ways of playing times 12 songs): all but one of 204 runs reach the end, 4 notes lost (Star of the County Down, 5 wrong notes in a row); before the night about 600 lost.
- Repeats: who pauses in the second pass and plays the part again is taken to the first pass (the place is the same music; needs 3 notes after the repeat).
- Grace notes that are not written and last .12 s or more can move the app on.

## Performance (measured, phone emulation on this PC)
- Playback: computing time per second of music, Theme Vannetaise: soft 191 ms -> about 21, clear 97 -> about 5 (sounds are made 12 s ahead instead of all at once). Estimated from a 24-note part, not measured on a real phone.
- Follow mode: pitch detection 0.17 ms and one step 0.13 ms per frame (every 30 ms): nothing to gain. Memory 26 MB. Redraw 7 ms, with fingerings 35 ms.
- Still possible: the room effect costs 12 ms per second of music.

## Done of Benni's wishes
Sound switchable (Instrument: clear, soft, wide), performance.

## Next
Benni tests the branch (real microphone, phone); then merge into main.
