#!/usr/bin/env python3
"""Checks song files and names what is wrong with each.

  python tests/check_songs.py            # the public songs in songs/
  python tests/check_songs.py private/songs    # your own songs
"""
import pathlib, sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import song_text  # noqa: E402

CHECK = r"""text=>{const out=[];
 for(const tune of splitTunes(text)){const s=parseSong(tune),r=readBars(s.abc),say=m=>out.push(s.title+": "+m);
  r.warnings.forEach(w=>say("ABC warning: "+w));
  if(!r.bars.some(b=>b.some(n=>n.midi!==null))){say("no notes");continue}
  (s.free?[]:wrongBars(r.bars,s.meter)).forEach(i=>say("wrong length in bar "+barNumbers(r.bars,s.meter,s.firstBar)[i]));
  const high=r.bars.flat().filter(n=>n.midi!==null&&(n.midi<57||n.midi>79)).length;
  if(high)say(high+" notes outside the 12-hole ocarina (low A to high G)");
  // lyrics: a w: line must not have more syllables than the music line above it has notes
  let notes=0,row=0;
  for(const line of s.abc.slice(s.abc.search(/^K:/m)).split("\n").slice(1)){
   if(/^w:/.test(line)){const n=line.slice(2).trim().replace(/\\-/g,"~").split(/\s+|(?<=-)/).filter(x=>x&&x!=="|").length;
    if(n>notes)say("music line "+row+": "+n+" syllables for "+notes+" notes")}
   else if(!/^([A-Za-z]:|%)/.test(line)){row++;
    notes=(line.replace(/![^!]*!|"[^"]*"|\{[^}]*\}|\[[A-Z]:[^\]]*\]/g,"").match(/[A-Ga-g]/g)||[]).length}}}
 return out}"""


def check_folder(page, folder):
    """page must show a built app. Returns a list of problems."""
    public = pathlib.Path(folder).resolve() == ROOT / "songs"
    problems = []
    for f in sorted(pathlib.Path(folder).glob("*.abc")):
        text = song_text(f)
        if public and "%%oca:note" in text:
            problems.append(f"{f.name}: private note (%%oca:note) in a public song")
        try:
            found = page.evaluate(CHECK, text)
        except Exception as e:  # a broken file must not stop the others
            found = [str(e).splitlines()[0]]
        problems += [f"{f.name}: {x}" for x in found]
    return problems


if __name__ == "__main__":
    from build import build

    folder = ROOT / (sys.argv[1] if len(sys.argv) > 1 else "songs")
    if not any(folder.glob("*.abc")):
        sys.exit(f"No .abc files found in {folder}.")
    url = build(out=ROOT / "dist" / "check.html", songs_dir=ROOT / "tests" / "fixtures").as_uri()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.goto(url)
        problems = check_folder(page, folder)
        browser.close()
    print("\n".join(problems) or f"All songs in {folder.name}/ look fine.")
    sys.exit(1 if problems else 0)
