# Changelog

All notable changes to this project. Versions follow [Semantic Versioning](https://semver.org/).
The version number lives in `VERSION`.

## 0.4.0

- 8-hole ocarina (pendant with six holes in front and two for the thumbs): you need not know its notes. Close all holes and open one after the other; OcFlow finds out the notes. Fingerings for the notes between are calculated and marked with “?” until you have played them in. Fingerings can be measured again or changed by tapping the holes
- Song folder (Chrome and Edge): open a folder with `.abc` files; the editor saves straight into the file, also under a new title
- Library: genres as coloured tiles instead of a long list of checkboxes, sorting by title, difficulty or artist, number of songs found, and the list uses the whole window
- Library: filter by artist (composer or band); the search takes several words and ignores accents; difficulty is shown as a quarter, eighth or sixteenth note
- Private notes per song, shown under the practice tips; left out when you save a single song
- Editor: short help with the most important ABC signs and an example to try
- “Tune & train” fits on the screen without scrolling: note and pitch curve sit side by side, all exercises are in one row
- Less scrolling in small windows: editor help in two columns, more sheet in the editor, header and library filters in one row
- Calibration: starts listening right away, shows how long to hold, repeats only the note that does not fit and ends with a “Done” button
- Check intonation: uses the calibration to tell a flat note from a wrong fingering, shows deviations beyond 50 cents and what the calibration expects
- Follow mode: breath wavering right after the attack no longer counts as a second note
- The editor keeps comments, further titles and unknown settings of a song file
- Carol of the Bells: written with repeat signs, 17 bars instead of 27, sounds the same as before
- Lyrics under the notes for 17 songs, further verses below the sheet; Arirang and Sakura also in Latin letters
- Ornaments: under “Practice”, switch on “Add ornaments” and click a note for a trill, grace note, slide or vibrato. The buttons have a fixed place at the bottom and cover no notes. You hear it at once and see which finger moves. The song itself stays as it is; a version you like can be kept as your own song
- Vibrato is a wavy line over the whole note, slides are one clear stroke up to the note
- “Practice” lists the ornaments of a song and how to play them, with a button to remove each kind; slide and vibrato also in the editor
- Playback: notes under a slur now sound in one breath, only the fingers change
- Playback sounds softer: long notes swell and let go, with a little air in the tone and a little room around it
- Follow mode: tells you after a run when repeated notes sounded like one long note
- Fixed: a grace note on the same line as its main note was read with the accidental of the main note
- Lyrics: words on crowded lines no longer touch each other
- Fingerings under the notes: on wide screens and in the PDF a line holds as many bars as fit, so there is about a quarter less to scroll
- Fingerings under the notes have a more even size on phones
- Editor: the ABC text keeps its height when the ornaments are open; the keys for low A and B read ↓A and ↓B
- Follow mode: a long, soft last note no longer counts as the first note when the piece or a part starts again
- Follow mode: after a run only the close button is left, the others had no effect there
- Follow mode: finds you again when you leave out a repeat or a whole line, and keeps up with fast repeated notes
- Follow mode: practising a passage once more no longer makes it jump ahead; a missed note in the last bar no longer keeps the piece from ending
- Ties: the accidental holds over the bar line; the note after a tie into a second ending is played when its pitch differs
- Arrow keys on a slider move the slider, not the piece; the space bar on a focused checkbox switches it
- Songs with invisible rests, spacers, rests over whole bars or extra space between lines no longer leave the sheet empty
- The note being played stays in sight between the bars at the top and bottom, also on a phone held sideways
- Editor: a tempo line with words, or a tempo beyond the slider, is kept as it is; a renamed song keeps its key and tempo
- Ornaments you have not kept yet are no longer lost without a question
- Follow mode: trills and turns no longer run ahead; a missed last note no longer costs the next round of a loop; changing the key or jumping keeps it running; what was off stays on the sheet when you turn the phone
- Fingering quiz no longer hangs when only one note of an 8-hole ocarina is known
- Follow mode: keeps up when you pause for breath after every phrase; a trill may last as long as you like; a missed last note no longer stops the next round of a loop; another number of holes asks for the calibration
- Follow mode: goes back with you when you pause and start again from the top or from an earlier phrase; a tone still sounding when you jump to another note no longer counts there
- Chords: the top note counts in whatever order the chord is written
- Ornaments are added to the right note in tunes with spacers; opening a song folder or saving another song asks before ornaments you have not kept are lost
- Editor: a tempo typed there counts, not the one the slider was left at; a tempo in words stays
- Follow mode: knows where you are from everything you have played so far, not only from the last notes. It no longer jumps to the wrong one of two similar places, finds you sooner after mistakes, and goes back with you when you practise a passage once more, also after a slip
- Follow mode: blowing a little sharp, vibrato or a high note that is off no longer turns right notes red; written grace notes do not move it
- Repeats with endings such as “1,3” or a third ending are played in full
- Follow mode: works in rooms with a long echo, is not moved on by soft music or a second player in the background, finds you sooner after missed notes, and says so when the microphone delivers no sound
- Follow mode: the space bar no longer ends it by mistake; very high ocarinas are no longer heard an octave too low
- Printing with Ctrl+P: the sheet starts on the first page, no staff is cut at a page break, marks of a run stay off the paper
- Phone: two fingers zoom the sheet; held sideways, the library shows more than one row of songs
- Long titles break instead of widening the page; browser shortcuts such as Alt+arrow work again; switches are visible in high contrast mode; less movement if your system asks for it
- Editor: a whole tune pasted into the notes fills title, key and meter, and “Undo” brings everything back
- Songs without a meter (chant, free rhythm): no wrong bars, no beat accents, note lengths are not judged; “free” can be chosen in the editor
- Follow mode: the fingering under the current note stays in sight too, also with large fingerings; says so when you suddenly play so softly that it might be somebody else
- 8-hole ocarina: tells you when a fingering set by hand is another note
- Backup: songs that come with OcFlow no longer come back as older copies of your own; damaged browser storage gives back every song that is still whole
- Metronome: even clicks in 3/8, 5/8, 7/8 and 9/8, the accent is on every bar line, also after a long pickup
- Bar numbers as in printed music: the pickup is not counted, so “bar 13” in a practice tip is bar 13 on the sheet
- Play in: note lengths follow your own tempo, a new line every four bars, an open bar is continued, the cursor stays where you write
- Loop switched off shortly before the end: no further round; the last note rings out in the editor too
- Song files in old encodings (Latin-1) keep their umlauts; several versions of one tune in a file are all imported; the backup holds songs without a number too
- Best times and earlier intonation runs are kept apart for 12, 6 and 8 holes
- Library: the keyboard stays on the heart or filter just used
- A melody written on one endless line is broken into several
- Sound of the playback can be chosen under “Instrument”: clear (least battery), soft, or wide like in a church
- Playback of long pieces needs only a fraction of the computing power: sounds are made shortly before they are due
- PDF button: saves the sheet straight as a PDF file (A4) instead of opening the print dialog; page breaks fall between the staff lines. Printing still works with Ctrl+P

## 0.3.0

- Library: 28 more free songs, from “Ode to Joy” to “In the Hall of the Mountain King”; sources and years added, “The King of the Faeries” is now rated medium
- Key picker: all twelve keys at a glance, each with difficulty and whether it fits your ocarina
- Note names under the fingerings (can be switched off)
- Fingerings under the notes in three sizes: compact, normal, large
- Level, key, range and tempo under the song title
- Tuner: pitch curve of the last 10 seconds
- Follow mode: button back to the start of the piece or selection; note lengths can be switched off
- Follow mode: a slightly sharp or flat note no longer counts as the neighbouring one that follows
- Flat and sharp are measured against concert pitch; a held note is no longer reported as wrong.
- Follow mode: names notes that were clearly flat or sharp (with a calibrated ocarina); marks sit right above their own staff
- The “Microphone” menu is now called “Tune & train”
- Follow mode: shows how long you hold each note, measured against your own tempo; after a run, notes that were too short or too long are named
- Follow mode: one long note is no longer counted as two; a repeated note needs a short break
- Follow mode: soft notes count, and a note the microphone missed no longer stops you: it catches up with what you play, also after wrong notes or a repeated note that was too short
- Calibrations have a name and a date, are kept per ocarina and can be saved to and loaded from a file
- The Instrument panel and follow mode show which calibration is in use
- Choosing the ocarina while calibrating now also applies to the sheet and follow mode; before, follow mode kept asking for a calibration
- Calibration asks again when low C and G do not fit together; the reason stays on screen during the second try
- Calibration ends with the result: nothing is overwritten until you choose to replace the calibration, save a new one or discard the values
- Follow mode: a wrong tone turns the note red and shows on the staff what was heard

## 0.2.2

- Import asks before replacing your own songs and reports songs it had to skip

## 0.2.1

- iPhone and iPad: playback is also audible with the silent switch on (iOS 16.4 or later)
- “The River Is Flowing”: lyrics corrected to “carrying me”

## 0.2.0 – first public version

- Phones: scrolling while a song plays no longer stops it
- Sheet music with playback, moving cursor, loop, note selection, count-in, metronome, ornaments and tempo control
- Fingering diagrams for 12-hole ocarinas and 6-hole pendants; transposing to your instrument
- Follow mode: the song moves on when you play the right note
- Microphone tools: calibration, tuner, breath trainer, fingering quiz, intonation check, with a level meter and hints
- Song editor with live preview; play a song in and OcFlow writes the notes
- Library with search, difficulty, favourites, lyrics, import, export and backup
- A few free songs to start with
- Single offline HTML file, English and German, light and dark mode, works on phones, print to PDF
