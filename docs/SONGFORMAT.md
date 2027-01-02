# Song format

A song is [ABC notation](https://abcnotation.com/wiki/abc:standard:v2.1) in an `.abc` file; one file may hold many tunes
(each starts with `X:`). App extras are `%%oca:` lines, which other ABC tools ignore.

```abc
X:1
T:Title
C:Composer
S:Source
%%oca:artist Band or collection
%%oca:arranger Name
%%oca:year 1824
%%oca:genre Classical
%%oca:swing 1
%%oca:firstbar 1
%%oca:order 0-7,0-3
%%oca:tip **Bold** is the only formatting.
%%oca:tip_de **Fett** ist die einzige Formatierung.
%%oca:title_de Deutscher Titel
M:4/4
L:1/4
Q:1/4=96
K:C
E E F G | G F E D |]
```

| Line | Meaning |
|---|---|
| `T:` | title; together with `C:` the key under which an import replaces a song |
| `Q:` | tempo (40–140 quarter notes per minute) |
| `%%oca:tip`, `%%oca:tip_de` | practice tips, English and German; one language alone is shown in both |
| `%%oca:note` | private note, one per line; only for you, not allowed in `songs/` |
| `%%oca:order` | play order of the bars, counted from 0; without it `\|:` `:\|` `[1` `[2` apply |
| `%%oca:firstbar` | number of the first full bar if it is not 1 (an excerpt); a pickup is not counted |
| `%%oca:swing` | eighths long-short |

**Limits:** one voice; in chords the top note counts. Music is written as for a C ocarina
(low A = `A,` to high G = `g`).

**Ornaments** that are played back: grace notes `{d}`, `!trill!`, `!mordent!`, `!pralltriller!`, `!turn!`, `!slide!`,
`"^vib."` (vibrato), `.` (staccato) and `!fermata!`.

## Lyrics
Standard ABC `w:` lines below a line of music, one syllable per note (`-` splits a word, `_` holds, `*` skips a note).
Further verses go into `W:` lines at the end of the tune; they appear as a text block below the music.
Lyrics can be switched off under “View”.

## Difficulty
`%%oca:level 1` (easy), `2` (medium) or `3` (hard). Without it, the app estimates the level.
