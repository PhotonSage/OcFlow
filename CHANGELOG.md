# Changelog

All notable changes to this project. Versions follow [Semantic Versioning](https://semver.org/).
The version number lives in `VERSION`.

## 0.5.2

- The About window opens with a picture: an arm holding an ocarina, and what OcFlow is for

## 0.5.1

- The percent figure beside the tempo is gone. As soon as you change the tempo, “BPM” is coloured and underlined; click or tap it to return to the song's own tempo

## 0.5.0

- The playback bar is tidier: volume is just the speaker, its slider opens when you point at it or click it, and the tempo slider, percent and BPM stand together
- 8-hole ocarina (pendant with six holes in front and two for the thumbs): you need not know its notes. Close all holes and open one after the other; OcFlow finds out the notes. Fingerings for the notes between are calculated and marked with “?” until you have played them in. Fingerings can be measured again or changed by tapping the holes
- Follow mode knows where you are from everything you have played so far, not only from the last notes. It no longer jumps to the wrong one of two similar places, finds you sooner after mistakes, missed notes, a left-out repeat or line, and goes back with you when you practise a passage once more or start again after a pause
- Follow mode works in rooms with a long echo and is not moved on by soft music or a second player in the background. It says so when the microphone delivers no sound, or when you suddenly play much softer
- Follow mode: blowing a little sharp, vibrato, trills, grace notes and a wavering breath no longer turn right notes red or run ahead; fast repeated notes are kept apart, and after a run it tells you which ones sounded like one long note
- Follow mode: loops start again cleanly even if the last note was missed; changing the key, jumping or the space bar no longer end it; another number of holes asks for the calibration; very high ocarinas are no longer heard an octave too low
- Follow mode: the last note is shown and measured until you stop, instead of ending the run as soon as it begins
- Follow mode: “flat” and “sharp” compare a note with the notes around it. An ocarina that sounds lower as a whole no longer gets “flat” over every note; it is said once at the end
- Follow mode: its window is one flat line, beside the playback bar where there is room, and keeps its height whatever it says, so the sheet no longer moves while you play
- Follow mode: the line being played always stands at the top, with the next one readable below it; it moves up as soon as its first note is due, also for repeats, jumps and the last lines
- Calibration says so when the browser cannot save it. A wrong low C no longer leads into a dead end
- Song folder: joined files and old line ends keep every tune when one of them is saved; of two tunes with the same title the one shown is saved; one unreadable file no longer keeps the folder shut
- Ornament buttons have a fixed place at the bottom and cover no notes
- Vibrato is a wavy line over the whole note, slides are one clear stroke up to the note
- “Practice” has a button to remove each kind of ornament from the song
- Playback sounds softer: long notes swell and let go, with a little air in the tone. Under “Instrument” you can choose clear (least battery), soft, or wide like in a church
- OcFlow asks before ornaments you have not kept are lost
- Editor: a tempo in words or beyond the slider is kept; a renamed song keeps its key and tempo; playing in goes on before the lyrics, not inside them
- Fingerings under the notes: on wide screens and in the PDF a line holds as many bars as fit, so there is about a quarter less to scroll
- Ties: the accidental holds over the bar line; the note after a tie into a second ending is played when its pitch differs
- Arrow keys on a slider move the slider, not the piece; the space bar on a focused checkbox switches it
- Songs with invisible rests, spacers, rests over whole bars or extra space between lines no longer leave the sheet empty
- The note being played and its fingering stay in sight between the bars at the top and bottom, also on a phone held sideways
- Chords: the top note counts in whatever order the chord is written
- Repeats with endings such as “1,3” or a third ending are played in full
- Printing with Ctrl+P: the sheet starts on the first page, no staff is cut at a page break, marks of a run stay off the paper
- Phone: two fingers zoom the sheet; held sideways, the library shows more than one row of songs
- Long titles break instead of widening the page; browser shortcuts such as Alt+arrow work again; switches are visible in high contrast mode; less movement if your system asks for it
- Editor: a whole tune pasted into the notes fills title, key and meter, and “Undo” brings everything back
- Songs without a meter (chant, free rhythm): no wrong bars, no beat accents, note lengths are not judged; “free” can be chosen in the editor
- Backup: songs that come with OcFlow no longer come back as older copies of your own; damaged browser storage gives back every song that is still whole
- Tempo and meter changes inside a piece count for playback, metronome and the bar check in the editor, and the tempo stands above the bar where it changes
- Metronome: even clicks in 3/8, 5/8, 7/8 and 9/8, the accent is on every bar line, also after a long pickup
- Bar numbers as in printed music: the pickup is not counted, so “bar 13” in a practice tip is bar 13 on the sheet
- Play in: note lengths follow your own tempo, a new line every four bars, an open bar is continued, the cursor stays where you write
- Loop switched off shortly before the end: no further round; the last note rings out in the editor too
- Song files in old encodings (Latin-1) keep their umlauts; several versions of one tune in a file are all imported; the backup holds songs without a number too
- Tune & train: the microphone is off as soon as the report is shown; “End” in the middle shows the result so far; an interrupted 8-hole measurement can be continued
- Best times and earlier intonation runs are kept apart for 12, 6 and 8 holes
- Library: the keyboard stays on the heart or filter just used; on phones the search has its own line and the on-screen keyboard no longer covers the list right away
- Keyboard and screen reader: the focus returns to where you were after a dialog, a key or “Done”; Escape closes the menu; difficulty and messages are read out
- Play in: the sheet follows the notes you play
- A melody written on one endless line is broken into several
- Playback of long pieces needs only a fraction of the computing power: sounds are made shortly before they are due
- PDF button: saves the sheet straight as a PDF file (A4) instead of opening the print dialog; page breaks fall between the staff lines. Printing still works with Ctrl+P

## 0.4.0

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
- Ornaments: under “Practice”, switch on “Add ornaments” and click a note for a trill, grace note, slide or vibrato. You hear it at once and see which finger moves. The song itself stays as it is; a version you like can be kept as your own song
- “Practice” lists the ornaments of a song and how to play them; slide and vibrato also in the editor
- Playback: notes under a slur now sound in one breath, only the fingers change
- Follow mode: tells you after a run when repeated notes sounded like one long note
- Fixed: a grace note on the same line as its main note was read with the accidental of the main note
- Lyrics: words on crowded lines no longer touch each other
- Fingerings under the notes have a more even size on phones
- Editor: the ABC text keeps its height when the ornaments are open; the keys for low A and B read ↓A and ↓B
- Follow mode: after a run only the close button is left, the others had no effect there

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
