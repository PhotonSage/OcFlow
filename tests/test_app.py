#!/usr/bin/env python3
"""End-to-end tests of the built app. Needs: pip install playwright && playwright install chromium
Run: python3 tests/test_app.py"""
import math, pathlib, re, shutil, struct, sys, tempfile, wave, zlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import build  # noqa: E402
sys.path.insert(0, str(ROOT / "tests"))
from check_songs import check_folder  # noqa: E402

# The behaviour tests use their own fixed songs, so that songs/ can be changed freely
URL = build(out=ROOT / "dist" / "test.html", songs_dir=ROOT / "tests" / "fixtures").as_uri()
FAILED = []


def check(name, cond):
    print(("ok   " if cond else "FAIL ") + name)
    if not cond:
        FAILED.append(name)


def melody_wav(path, notes, octave, bpm=90, rate=48000):
    """A synthetic ocarina: sine tones (fingered MIDI number, beats) with short gaps.
    octave is the sounding pitch of fingered C4 as set in the instrument menu."""
    data = [0.0] * rate
    for midi, beats in notes:
        freq, n = 440 * 2 ** ((midi + octave - 69) / 12), int((beats * 60 / bpm - 0.06) * rate)
        data += [0.4 * min(1, i / 900, (n - i) / 900) * math.sin(2 * math.pi * freq * i / rate) for i in range(n)]
        data += [0.0] * int(0.06 * rate)
    data += [0.0] * (rate * 8)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes(b"".join(struct.pack("<h", int(x * 32767)) for x in data))


with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []
    page = browser.new_page(viewport={"width": 1200, "height": 900}, locale="en-US")
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.on("dialog", lambda d: d.accept())
    page.goto(URL)
    count = page.evaluate("SONGS.length")
    check("free songs loaded", count >= 4)
    check("every note has an element in the sheet", page.evaluate(
        "SONGS.every((s,i)=>{loadSong(i);return flat.length>0&&flat.every(n=>n.el)&&els.length===flat.length})"))
    check("all bars of all songs are complete", page.evaluate(
        "SONGS.every(s=>{const b=readBars(s.abc).bars;return b.slice(1,-1).every(x=>Math.abs(barLen(x)-s.meter)<.01)})"))
    check("the editor does not change notes", page.evaluate("""SONGS.every(s=>{openEditor(s);const t=parseSong(editorText());$('editor').close();
        const f=x=>{const b=readBars(x.abc).bars;return JSON.stringify([b,playOrder(b,x.order),x.tempo,x.tips])};return f(s)===f(t)})"""))
    check("repeat with 1st/2nd ending", page.evaluate("""(()=>{const b=readBars('X:1\\nM:4/4\\nL:1/4\\nK:G\\n|: CDEF |1 G4 :|2 A4 |]\\n').bars;
        return JSON.stringify([playOrder(b),b[0].map(n=>n.midi)])})()""") == "[[0,1,0,2],[60,62,64,66]]")
    page.evaluate("pos=2;$('bpm').focus()"); page.keyboard.press("ArrowRight")
    check("arrow keys on the tempo slider move the slider, not the piece", page.evaluate("pos") == 2)
    page.evaluate("loadSong(0)")
    evil = "X:1\nT:<img src=x onerror=window.pwned=1>\nC:<b>x</b>\n%%oca:tip <script>window.pwned=1</script>\nM:4/4\nL:1/4\nK:C\nCDEF|\n"
    check("import works", page.evaluate("t=>addSongs(t)", evil) == 1)
    check("song files cannot inject HTML", page.evaluate("!window.pwned && !document.querySelector('main img, #tips img')"))
    page.reload()
    check("own songs survive a reload", page.evaluate("SONGS.length") == count + 1)
    bad = "X:1\nT:Bad keys\n%%oca:tips x\n%%oca:text x\n%%oca:meter x\n%%oca:order 0-300000000\nK:C\nCDEF|\n"
    page.evaluate("t=>addSongs(t)", bad)
    page.reload()
    check("hostile song file cannot break the app", page.evaluate("SONGS.some(s=>s.title==='Bad keys'&&Array.isArray(s.tips)&&playOrder(readBars(s.abc).bars,s.order).length===1)"))
    page.evaluate("saveTexts(userTexts().filter(t=>!t.includes('Bad keys')));loadLibrary();loadSong(0)")
    n = page.evaluate("userTexts().length")
    page.evaluate("addSongs(BUILTIN.join('\\n'))")
    check("importing a backup does not copy built-in songs", page.evaluate("userTexts().length") == n)
    check("all built-in songs fit the 12-hole ocarina", page.evaluate(
        "SONGS.filter(s=>!s.user).every(s=>readBars(s.abc).bars.flat().every(n=>n.midi===null||n.midi>=57&&n.midi<=79))"))
    check("built-in songs: no warnings, complete bars, nothing out of range in the original key", page.evaluate(
        "SONGS.filter(s=>!s.user).every(s=>{const r=readBars(s.abc);return !r.warnings.length&&r.bars.slice(1,-1).every(b=>Math.abs(barLen(b)-s.meter)<.01)&&r.bars.flat().every(n=>n.midi===null||n.midi>=57&&n.midi<=79)})"))
    r = page.evaluate("""(()=>{loadSong(1);transpose(2);$('bpm').value=60;$('bpm').oninput();loadSong(0);loadSong(1);const a=[trans,+$('bpm').value];
        transpose(0);$('orig').click();a.push(+$('bpm').value===cur.tempo);return a})()""")
    check("transposition and tempo are remembered per song", r == [2, 60, True])
    check("nonsense is rejected", page.evaluate("addSongs('hallo')") == 0)
    # Note test: detection with synthetic signals, scoring with given frequencies
    check("pitch accurate to 3 cents", page.evaluate("""[44100,48000].every(sr=>[165,330,392,523.25,880,1175,1760,2349].every(f=>{
        const b=Float32Array.from({length:4096},(_,i)=>.3*Math.sin(2*Math.PI*f*i/sr)+.06*Math.sin(4*Math.PI*f*i/sr)+.01*Math.sin(i*i));
        const g=detectPitch(b,sr);return g&&Math.abs(1200*Math.log2(g/f))<3}))"""))
    check("silence and noise give no pitch", page.evaluate("""(()=>{let s=1;const n=Float32Array.from({length:4096},()=>{s=(s*16807)%2147483647;return (s/2147483647-.5)*.3});
        return detectPitch(new Float32Array(4096),48000)===null&&detectPitch(n,48000)===null})()"""))
    res = page.evaluate("""(()=>{$('test').click();tm={mode:'measure',running:true,queue:[60,62,64],i:0,results:[],recent:[],quiet:0};newNote();
        const play=(m,c)=>{for(let k=0;k<40;k++)tunerStep(freqOf(m)*2**(c/1200),.05);for(let k=0;k<10;k++)tunerStep(null,.05)};
        play(60,3);play(62,-30);play(67,0);return {r:tm.results.map(x=>[x.m,Math.round(x.cents),x.wrong]),done:!$('t_report').hidden}})()""")
    flat = page.evaluate("""(()=>{const oct=$('t_oct').value,was=store.get(calKey(oct)),play=(m,c)=>{for(let k=0;k<40;k++)tunerStep(freqOf(m)*2**(c/1200),.05);for(let k=0;k<10;k++)tunerStep(null,.05)},
        go=cal=>{store.set(calKey(oct),cal);tm={mode:'measure',running:true,queue:[60,62,72,76,77],i:0,results:[],recent:[],quiet:0};$('t_report').hidden=true;newNote();
          play(60,42);play(62,42);play(72,-65);play(76,-100);play(76,0);return [tm.results.map(x=>x.wrong),tm.results.map(x=>Math.round(x.cents)),$('t_report').textContent.includes('Low notes +42 cents'),document.querySelectorAll('#t_report line.cal').length]},
        out=[go('{"60":0.15,"67":-0.32,"72":-0.58}'),go('{}')];store.set(calKey(oct),was||'{}');return out})()""")
    check("intonation check: flat high notes of a calibrated ocarina are no wrong fingering", flat[0] == [[False, False, False, False, False], [42, 42, -65, -100, -100], True, 5])
    check("intonation check: without calibration they are", flat[1][0] == [False, False, True, True, True] and flat[1][3] == 0)
    check("scoring: good, flat, wrong fingering", res == {"r": [[60, 3, False], [62, -30, False], [64, 300, True]], "done": True})
    page.evaluate("$('tuner').close()")
    page.click("#play")
    page.wait_for_selector("#score .now", state="attached")
    check("playback highlights a note", page.evaluate("document.querySelectorAll('#score .now').length") == 1)
    page.click("#play")
    page.set_viewport_size({"width": 390, "height": 844})
    page.wait_for_timeout(600)
    check("no sideways scrolling on phones", page.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    page.evaluate("loadSong(SONGS.findIndex(s=>s.title==='All My Little Ducklings')); openEditor(cur)")
    page.click("#eabc"); page.click("#f_body"); page.keyboard.press("End"); page.keyboard.press("Space")
    check("space in the editor does not start the main player", page.evaluate("!playing"))
    page.wait_for_timeout(400)  # the preview is redrawn with a delay
    page.locator("#preview .hit").nth(1).scroll_into_view_if_needed()
    a, b = [page.locator("#preview .hit").nth(i).bounding_box() for i in (1, 4)]
    page.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2); page.mouse.down()
    page.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2, steps=5); page.mouse.up()
    check("editor: dragging selects notes", page.evaluate("JSON.stringify(esel)") == "[1,4]")
    page.click("#eplay"); page.wait_for_timeout(400)
    check("editor: current note of the selection highlighted", page.evaluate("enotes.findIndex(n=>n.el.classList.contains('now'))") in range(1, 5))
    page.click("#eplay")
    check("editor: stop removes the highlight", page.evaluate("!document.querySelector('#preview .now')"))
    page.click("#enew")
    check("New empties the editor", page.evaluate("$('f_title').value===''&&$('f_body').value===''"))
    page.evaluate("$('f_body').value='C2 D2 |]'; $('f_body').setSelectionRange(8,8)")
    page.locator("#keys button").nth(4).click()
    check("editor: a key inserts in front of the closing bar", page.evaluate("$('f_body').value") == "C2 D2 E2 |]")
    page.click("#edel"); page.click('[data-dur="4"]'); page.click("#edot"); page.locator("#keys button").nth(2).click()
    check("editor: delete and dotted length", page.evaluate("$('f_body').value") == "C2 D2 C6 |]")
    page.evaluate("$('editor').close()")
    r = page.evaluate("""(()=>{$('holes').value='6';$('holes').dispatchEvent(new Event('change'));
        const r=[Object.keys(COVER).length,HI,bad(0).length>=0,COVER[61]===undefined,[...$('dockkeys').children].filter(b=>!b.hidden).length];
        $('holes').value='12';$('holes').dispatchEvent(new Event('change'));return [...r,HI,Object.keys(COVER).length]})()""")
    check("6-hole mode: own fingerings and range, and back", r == [13, 76, True, True, 13, 79, 23])
    r = page.evaluate("""(()=>{openEditor(null);$('f_body').value='C D |]\\nw: la la';$('f_body').setSelectionRange(99,99);insert('E');const v=$('f_body').value;$('editor').close();return v})()""")
    check("editor: notes are inserted before the closing bar, not into the lyrics", r == "C D E |]\nw: la la")
    r = page.evaluate("""(()=>{openEditor(null);$('f_title').value='Level test';$('f_level').value='3';$('f_body').value='C D E F|]';
        const t=editorText(),s=parseSong(t);$('editor').close();return [t.includes('%%oca:level 3'),level(s)]})()""")
    check("editor: difficulty can be set by hand", r == [True, 2])
    r = page.evaluate("""(()=>{cur={...cur,abc:'X:1\\nK:C\\nC D |]\\nW: two\\nW:\\nW: three'};$('lyrics').checked=true;showVerses();
        const a=[...$('verses').children].map(p=>p.textContent).join('\\n');$('lyrics').checked=false;showVerses();const b=$('verses').textContent;$('lyrics').checked=true;loadSong(0);return [a,b]})()""")
    check("further verses appear below the music and can be switched off", r == ["two\nthree", ""])
    r = page.evaluate("""(()=>{openEditor(null);const n=(m,on,off)=>({m,on,off});
        const a=transcribe([n(62,0,.9),n(66,1,1.45),n(67,1.5,1.95),n(69,2,3.9),n(70,4,4.9)],{tempo:60,meter:4,key:'D'});
        const got=[];const tr=noteTracker(x=>got.push(x.m));for(let i=0;i<20;i++)tr.step(60,.2,.03);tr.step(60,.05,.03);for(let i=0;i<10;i++)tr.step(60,.2,.03);tr.step(64,.2,.03);for(let i=0;i<10;i++)tr.step(62,.2,.03);tr.end();
        $('editor').close();return [a,got,readBars('X:1\\nL:1/8\\nK:D\\n'+a).bars.flat().filter(x=>x.midi).map(x=>x.midi)]})()""")
    check("play in: notes become correct ABC with key and bar lines", r[2] == [62,66,67,69,70] and r[0].endswith("|]"))
    check("play in: tonguing splits notes, short glitches are ignored", r[1] == [60,60,62])
    r = page.evaluate("""(async()=>{loadSong(0);start(false);const keys=[...$('rail').children];const out=[];
        for(const b of [keys[1],keys[2],keys[3]]){b.click();await new Promise(r=>setTimeout(r,500));out.push(playing&&!!document.querySelector('#score .now'))}
        $('under').click();await new Promise(r=>setTimeout(r,500));out.push(playing&&!!document.querySelector('#score .now'));$('under').click();stop();return out})()""")
    check("playback continues when switching panels or view", r == [True, True, True, True])
    orn = page.evaluate("""(()=>{const n=readBars('X:1\\nL:1/4\\nK:C\\n{d}c !mordent!G !pralltriller!G !turn!G | .C !fermata!C !trill!E |]\\n').bars.flat();
        return [n[0].grace, n[1].orn, n[1].lo, n[2].orn, n[2].up, n[3].orn, n[4].staccato, n[5].fermata, n[6].trill]})()""")
    check("ornaments are parsed", orn == [[74], "mordent", 65, "prall", 69, "turn", True, True, True])
    orn = page.evaluate("""(()=>{const n=readBars('X:1\\nL:1/4\\nK:C\\n{f}^f !slide!G "^vib."A C|\\n').bars.flat();return [n[0].grace,n[0].midi,n[1].slide,n[1].lo,n[2].vib,n[3].vib]})()""")
    check("a grace note does not take the accidental of its main note; slide and vibrato are parsed", orn == [[77], 78, True, 65, True, False])
    page.evaluate("loadSong(SONGS.findIndex(s=>s.title==='Ornament Study'))")
    page.click("#play"); page.wait_for_timeout(600)
    ends = page.evaluate("[events.at(-1).e - events.at(-1).s, 4*60/+$('bpm').value]")
    check("fermata is held longer", ends[0] > ends[1] * 1.6)
    page.click("#play")
    page.evaluate("$('under').checked=false; $('under').click(); $('under').checked||$('under').click()")
    page.reload()
    check("settings survive a reload", page.evaluate("$('under').checked"))
    # PDF: one click, one file, and nothing on screen changes
    page.evaluate("""()=>{addSongs('X:1\\nT:아리랑 Für Zoë\\nM:4/4\\nL:1/4\\nK:G\\n'+'CDEF|GABc|\\nw:아- 리- 랑 é *~ a b (c)\\n'.repeat(20)+'W:Zweite Strophe\\nW:\\nW:Dritte\\n');
        window.printed=false;window.print=()=>printed=true;$('under').checked||$('under').click();start(false);window.before=[$('score').innerHTML.length,flat[0].el]}""")
    with page.expect_download() as d:
        page.click("#more"); page.click("#pdf")
    pdf = pathlib.Path(d.value.path()).read_bytes()
    check("the PDF button downloads a file named after the song, without the print dialog",
          d.value.suggested_filename == "아리랑 Für Zoë.pdf" and not page.evaluate("printed"))
    check("saving a PDF leaves the sheet and the playback alone", page.evaluate(
        "playing&&flat[0].el===before[1]&&before[1].isConnected&&document.querySelectorAll('#score').length===1"))
    page.evaluate("stop()")
    xref = int(re.search(rb"startxref\n(\d+)", pdf)[1])
    offsets = [int(x) for x in re.findall(rb"(\d{10}) 00000 n ", pdf[xref:])]
    check("the PDF is well formed", pdf.startswith(b"%PDF-1.4") and pdf[xref:xref + 4] == b"xref" and len(offsets) > 5 and
          all(pdf[o:].startswith(b"%d 0 obj" % (i + 1)) for i, o in enumerate(offsets)))
    streams = [(m[1], zlib.decompress(pdf[m.end():m.end() + int(m[2])])) for m in re.finditer(rb"<<([^\n]*)/Filter/FlateDecode/Length (\d+)>>\nstream\n", pdf)]
    sheets = [s.decode() for d_, s in streams if b"/Image" not in d_]
    hexed = lambda t: "<" + t.encode("cp1252").hex() + "> Tj"
    check("the PDF has several pages with notes, fingerings, lyrics and verses", len(sheets) == pdf.count(b"/Type/Page/") > 1 and
          all(" cm " in s and " B Q" in s for s in sheets[:-1]) and hexed("é") in sheets[0] and hexed("Dritte") in sheets[-1])
    check("Korean is in the PDF as a picture that is not empty", any(b"/DeviceGray" in d_ and any(s) for d_, s in streams))
    check("nothing in the PDF lies outside the page", all(-1 < float(y) < 842 for s in sheets for y in re.findall(r"q \S+ \S+ \S+ \S+ \S+ (\S+) cm /P", s)))
    page.evaluate("document.documentElement.dataset.theme='dark'; dispatchEvent(new Event('beforeprint'))")
    check("printing is always light", page.evaluate("document.documentElement.dataset.theme") == "light")
    page.evaluate("dispatchEvent(new Event('afterprint')); openEditor(cur)")
    page.fill("#f_title", "Ungespeichert")
    page.evaluate("window.confirm=()=>false")
    page.click("#eclose")
    check("editor asks before discarding", page.evaluate("$('editor').open"))
    page.evaluate("window.confirm=()=>true")
    page.click("#eclose")
    page.evaluate("$('under').checked=false; $('under').onchange()")
    w = page.evaluate("""(()=>{loadSong(SONGS.findIndex(s=>s.title==='All My Little Ducklings'));$('loop').checked=false;pos=0;wm={close(){}};waitBegin();
        const hz=m=>440*2**((m+ +$('oct').value-69)/12),play=(m,k=5)=>{for(let i=0;i<k;i++)waitStep(m?hz(m):null,m?.2:0,.05)},r=[];
        play(62,10);r.push(pos,wm.missed);play(60);r.push(pos);play(62);play(64);play(65);play(67);r.push(pos);play(67);r.push(pos);play(0,2);play(67);r.push(pos);waitStop();return r})()""")
    check("follow mode: wrong note waits, right one advances, repeated note needs a new attack", w == [0, True, 1, 5, 5, 6])
    w = page.evaluate("""(()=>{pos=0;wm={close(){}};waitBegin();const hz=m=>440*2**((m+ +$('oct').value-69)/12),
        play=(m,level,k)=>{for(let i=0;i<k;i++)waitStep(m?hz(m):null,level,.035)},r=[];
        play(62,.2,6);play(60,.2,6);play(62,.2,6);play(64,.2,6);play(65,.2,6);play(67,.2,6);r.push(pos);
        play(67,.11,5);play(0,.2,3);play(67,.2,10);play(67,.13,5);play(67,.2,5);r.push(pos);   // wavering breath, lost pitch
        play(67,.03,1);play(67,.2,5);r.push(pos);                                             // tongued
        play(72,.2,14);r.push(!!document.querySelector('#score .miss text'),!!document.querySelector('#score .wrong'));
        waitStop();r.push(!!document.querySelector('#score .miss,#score .wrong'));return r})()""")
    check("follow mode: a held note is not counted twice, a tongued one is", w[:3] == [5, 5, 6])
    check("follow mode: a wrong tone is shown on the sheet and cleared", w[3:] == [True, True, False])
    w = page.evaluate("""(()=>{pos=0;wm={close(){}};waitBegin();const hz=m=>440*2**((m+ +$('oct').value-69)/12),r=[];
        const note=(s,gap=.08)=>{const m=waitNote().midi+trans;for(let i=0;i<Math.round((s-gap)/.04);i++)waitStep(hz(m),.2,.04);for(let i=0;i<Math.round(gap/.04);i++)waitStep(null,0,.04)};
        const beats=()=>lengths(seq()[pos]).full,run=(spb,k,f=1)=>{for(let i=0;i<k;i++)note(beats()*spb*f)};
        const marks=c=>[...wm.off.values()].filter(v=>v.verdict===c).length;
        run(.8,6);r.push(wm.inTime,wm.off.size,Math.round(60/ownSpb()));
        run(.8,1,2);run(.8,1,.45);run(.8,1);r.push(marks('long'),marks('short'));waitStop();r.push(document.querySelectorAll('#score .dur').length);return r})()""")
    check("follow mode: note lengths follow the player's own tempo", w[0] >= 2 and w[1] == 0 and 70 <= w[2] <= 80)
    check("follow mode: too long and too short notes are marked", w[3:] == [1, 1, 0])
    w = page.evaluate("""(()=>{pos=0;wm={close(){}};waitBegin();const hz=m=>440*2**((m+ +$('oct').value-69)/12);
        const note=(s,wobble)=>{const m=waitNote().midi+trans,k=Math.round((s-.08)/.04);for(let i=0;i<k;i++){const dip=wobble&&i>k/3&&i<k/3+3;waitStep(hz(m),dip?.04:.2,.04)}for(let i=0;i<2;i++)waitStep(null,0,.04)};
        const beats=()=>lengths(seq()[pos]).full;for(let i=0;i<5;i++)note(beats()*.8);note(beats()*.8,true);note(beats()*.8);
        const a=wm.off.size;if(document.querySelectorAll('#score g.dur').length>2)return ['too many bars'];note(beats()*1.8);note(beats()*.8);durSummary();
        const words=[...document.querySelectorAll('#score .dur.word')].map(t=>t.textContent);const r=[a,words,document.querySelectorAll('#score g.dur').length];waitStop();return r})()""")
    check("follow mode: a wavering breath does not cut a note short", w[0] == 0)
    p_ = page.evaluate("""(()=>{pos=0;wm={close(){}};waitBegin();const hz=m=>440*2**((m+ +$('oct').value-69)/12);
        for(let n=0;n<9;n++){const m=waitNote().midi+trans,k=Math.round(lengths(seq()[pos]).note*.8/.04)-2;
          for(let i=0;i<k;i++)waitStep(hz(m),.2,.04);for(let i=0;i<20;i++)waitStep(null,0,.04)}
        const r=[Math.round(60/ownSpb()),wm.off.size];waitStop();return r})()""")
    check("follow mode: pauses between notes do not slow down the expected tempo", 68 <= p_[0] <= 82 and p_[1] == 0)
    check("follow mode: after a run only the notes that were off are named", w[1] == ["long"] and w[2] == 0)
    w = page.evaluate("""(async()=>{$('loop').checked=false;pos=0;$('waitbar').hidden=false;wm={close(){}};waitBegin();setCursor(3);dispatchEvent(new Event('pointerup'));await new Promise(r=>setTimeout(r,30));
        const r=[$('w_note').textContent];for(let i=0;i<200&&wm;i++)waitAdvance();r.push($('w_msg').textContent.startsWith('Done'),wm,$('waitbar').hidden);waitStop();r.push($('waitbar').hidden);return r})()""")
    check("follow mode: click jumps, end shows summary, the close button closes", w == ["F", True, None, False, True])
    w = page.evaluate("""(()=>{loadSong(SONGS.findIndex(s=>s.title==='All My Little Ducklings'));pos=0;wm={close(){}};waitBegin();
        for(let i=0;i<5;i++)waitStep(440*2**((60.65+ +$('oct').value-69)/12),.2,.05);const p=pos;waitStop();return p})()""")
    check("follow mode: 65 cents off still counts", w == 1)
    w = page.evaluate("(()=>{const r=[];for(const on of[false,true,false]){$('vo').checked=on;$('vo').dispatchEvent(new Event('change'));r.push($('dkeys').disabled)}return r})()")
    check("key pad switch is greyed out without virtual ocarina", w == [True, False, True])
    r = []
    for val in ("110", "999", ""):
        page.fill("#pbv", val); page.press("#pbv", "Enter"); r.append(page.evaluate("[$('bpm').value,$('pbv').value]"))
    check("typing BPM: apply, clamp, discard empty", r == [["110"]*2, ["140"]*2, ["140"]*2])
    page.evaluate("$('bpm').value=cur.tempo+15;$('bpm').oninput()"); on = page.is_enabled("#orig"); page.focus("#orig"); page.keyboard.press("Enter")
    check("tempo: BPM leads back to the original tempo", on and page.evaluate("+$('bpm').value===cur.tempo&&+$('pbv').value===cur.tempo&&$('orig').disabled"))
    opened = lambda: page.is_visible("#vol")
    was = page.viewport_size
    page.set_viewport_size({"width": 1200, "height": 900})
    r = [opened()]
    page.hover("#volbtn"); r.append(opened())
    page.mouse.move(2, 400); page.wait_for_timeout(450); r.append(opened())
    page.click("#volbtn"); page.mouse.move(2, 400); page.wait_for_timeout(450); r.append(opened())
    page.mouse.click(2, 400); r.append(opened())
    page.focus("#volbtn"); page.keyboard.press("Enter"); r.append(page.evaluate("document.activeElement.id"))
    page.keyboard.press("Escape"); r.append((opened(), page.evaluate("document.activeElement.id")))
    check("volume opens on hover, click and keyboard, and closes again", r == [False, True, False, True, False, "vol", (False, "volbtn")])
    page.set_viewport_size(was)
    r = page.evaluate("""(()=>{$('test').click();document.querySelector('[data-mode=long]').click();tm={mode:'long',running:true,quiet:0};longReset();
        const hold=(c,s)=>{for(let k=0;k<s/.05;k++)tunerStep(freqOf(67)*2**(c(k*.05)/1200),.05);for(let k=0;k<10;k++)tunerStep(null,.05);return $('t_msg').textContent},
        out=[hold(()=>2,3),hold(()=>25,3),hold(t=>t<2?0:-30,3),hold(t=>Math.sin(t*9)*30,3),$('t_step').textContent.includes('s')];tm.running=false;$('tuner').close();return out})()""")
    check("breath trainer: steady, sharp, sagging, wobbly", "Steady and in tune" in r[0] and "sharp" in r[1] and "Sagged" in r[2] and "Wobbly" in r[3] and r[4] is True)
    r = page.evaluate("""(async()=>{let n=0;Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{n++;return{release:async()=>{n--},addEventListener(){}}}}});
        const w=()=>new Promise(r=>setTimeout(r,30)),out=[];start(false);await w();out.push(n);stop();await w();out.push(n);return out})()""")
    check("screen stays on during playback and is released", r == [1, 0])
    r = page.evaluate("""(()=>{$('test').click();document.querySelector('[data-mode=cal]').click();const oct=+$('t_oct').value;store.set('cal-'+oct,'{}');
        const hz=m=>440*2**((m+oct-69)/12),blow=(m,s)=>{for(let k=0;k<s/.05;k++)calStep(m===null?null:hz(m),.05)};tm={mode:'cal',running:true};calBegin();
        blow(58.6,2);const a=tm.cal[60];blow(null,.6);blow(66.0,2);blow(null,.6);blow(71.2,2);calEnd();const c=calLoad(oct),out=[a,c[67],c[72]];
        out.push(Math.round(fingered(hz(58.6),oct)*10)/10,Math.round(fingered(hz(66),oct)*10)/10,Math.round(fingered(hz(71.2),oct)*10)/10);
        tm={mode:'free',running:false};$('tuner').close();out.push(Math.round(fingered(hz(58.6),oct)));store.set('cal-'+oct,'{}');return out})()""")
    check("calibration: measure three notes, offset compensated everywhere", r == [-1.4, -1, -0.8, 60, 67, 72, 60])
    r = page.evaluate("""(async()=>{const oct=$('oct').value;store.set('cal-'+oct,'{}');calSkipped=false;$('wait').click();const a=[!$('w_ask').hidden,!!wm];
        $('wait').click();a.push($('waitbar').hidden);$('test').click();a.push(tm.mode);$('tuner').close();store.set('cal-'+oct,'{"60":0}');$('test').click();a.push($('t_cal').querySelector('button')===null);$('tuner').close();store.set('cal-'+oct,'{}');return a})()""")
    check("uncalibrated: offer calibration first", r == [True, False, True, "cal", True])
    # Languages: every T() text has a German entry, English is the default even with a German browser
    used = {m for f in (ROOT / "src" / "js").glob("*.js") for m in re.findall(r'\bT\("((?:[^"\\]|\\.)*)"', f.read_text(encoding="utf-8"))}
    check("all texts translated", not page.evaluate("k=>k.filter(x=>!Object.hasOwn(DE,x)&&!['Editor','Genre','Swing','Tempo','Instrument','Mordent','Staccato'].includes(x))", sorted(used)))
    other = browser.new_page(viewport={"width": 1200, "height": 900}, locale="de-DE")
    other.on("pageerror", lambda e: errors.append(str(e)))
    other.goto(URL)
    check("English by default", other.evaluate("LANG") == "en")
    collect = """(()=>{let t=document.body.innerText;$('pick').click();t+=$('lib').innerText;$('lib').close();openEditor(cur);t+=$('editor').innerText;$('editor').close();
        $('about').click();t+=$('info-dlg').querySelector('h2').innerText+$('info-dlg').querySelectorAll('.hero p, :scope>p')[0].innerText+$('info-dlg').querySelector(':scope>p').innerText;$('info-dlg').close();$('test').click();t+=$('tuner').innerText;$('tuner').close();for(const id of ['p-key','p-inst','p-view','tips','p-info']){openPanel(id);t+=$(id).innerText}
        return t+[...document.querySelectorAll('[title],[placeholder],[aria-label],option')].map(e=>[e.title,e.placeholder,e.getAttribute('aria-label'),e.tagName==='OPTION'?e.text:''].join(' ')).join(' ')})()"""
    german = re.findall(r"\w*[äöüÄÖÜß]\w*|\b(?:und|der|das|Takt|Lied|Noten|Griff|wie|nicht)\b", other.evaluate(collect).replace("Für Elise", ""))  # a title, not German UI
    check(f"no German left in English {sorted(set(german))[:8]}", not german)
    other.click("#lang")
    other.wait_for_load_state()
    check("switching to German persists", other.evaluate("LANG") == "de")
    text = other.evaluate(collect)
    check("German interface and tips", "Bibliothek" in text and "Übetipps" in text)
    check("no console errors", not errors)
    # --- further behaviour ---
    page.goto(URL); page.evaluate("localStorage.clear()"); page.reload()
    check("public test build has no default favourites", page.evaluate("DEFAULT_FAVS.length===0&&favs().size===0"))
    r = page.evaluate("""(()=>{const a=parseSong('X:1\\nT:a\\nQ:1/4=999\\nM:2/4\\nK:C\\nCD|'),b=parseSong('\\uFEFFX:1\\r\\nT:b\\r\\nQ:1/8=60\\r\\nK:C\\r\\nCD|'.replace(/^\\uFEFF/,''));
        const c=splitTunes('\\uFEFFX:1\\r\\nT:c\\r\\nK:C\\r\\nCD|');return [a.tempo,a.abc.includes('L:1/16'),b.tempo,b.meter,c.length,parseSong(c[0]).title]})()""")
    check("parser: tempo limits, default note length, Windows files with BOM", r == [140, True, 40, 4, 1, "c"])
    r = page.evaluate("""(()=>{const keys=keyAccidentals('Dm'),bar={};const a=[writeNote(70,keys,bar),writeNote(71,keys,bar),writeNote(71,keys,bar),writeNote(70,keys,bar),writeNote(57,{},{}),writeNote(79,{},{})];
        openEditor(null);$('f_meter').value='3/4';const t=transcribe([{m:60,on:0,off:1},{m:62,on:1,off:2},{m:64,on:2,off:4},{m:65,on:4,off:5}],{tempo:60,meter:3,key:'C'});$('editor').close();return [a,t]})()""")
    check("play in: accidentals per key and bar, ties across bar lines", r[0] == ["B", "=B", "B", "_B", "A,", "g"] and r[1] == "C2 D2 E2- | E2 F2 z2 |]")
    r = page.evaluate("""(()=>{loadSong(SONGS.findIndex(s=>s.title==='All My Little Ducklings'));const low=()=>Math.min(...notes().map(n=>n.midi+trans));
        $('low').click();const a=low();transpose(12);const out=bad(trans).length>0&&$('range').classList.contains('warn');$('fit').click();const b=bad(trans).length;transpose(0);return [a,out,b]})()""")
    check("transposing: lowest note, range warning, easy fingering", r == [60, True, 0])
    r = page.evaluate("""(()=>{const s=SONGS.findIndex(s=>s.title==='Amazing Grace');loadSong(s);const k=songKey(cur);$('pick').click();
        const fav=()=>[...document.querySelectorAll('#songs .song')].find(c=>c.textContent.includes('Amazing Grace')).querySelector('.fav');
        fav().click();const a=favs().has(k);$('favonly').checked=true;cards();const n=document.querySelectorAll('#songs .song').length;$('favonly').checked=false;
        $('search').value='zzzz';cards();const none=document.querySelectorAll('#songs .song').length;$('search').value='';cards();fav().click();const b=favs().has(k);$('lib').close();return [a,n,none,b]})()""")
    check("library: favourites, filter and search", r == [True, 1, 0, False])
    r = page.evaluate("""(()=>{const all=SONGS.length,n=()=>document.querySelectorAll('#songs .song').length;
        addSongs('X:1\\nT:No genre\\nK:C\\nCDEF|\\nX:2\\nT:Odd\\n%%oca:genre <img src=x onerror=window.pwned=1>\\n%%oca:level 3\\nK:C\\nCDEF|');$('pick').click();
        const tiles=[...document.querySelectorAll('.tile')],sum=tiles.slice(1).reduce((a,t)=>a+ +t.querySelector('small').textContent,0);
        const press=t=>[...document.querySelectorAll('.tile')].find(x=>x.textContent.startsWith(t)).click();
        press('Folk song');const folk=n(),want=SONGS.filter(s=>s.genre==='Folk song').length;press('Folk song');const back=n();
        $('sort').value='hard';$('sort').onchange();const first=document.querySelector('#songs .head').firstChild.textContent;$('sort').value='title';$('sort').onchange();
        const safe=!window.pwned&&!document.querySelector('#lib img');
        const L=$('lib').getBoundingClientRect(),s=$('songs').getBoundingClientRect(),row=$('new').getBoundingClientRect();$('lib').close();
        saveTexts(userTexts().filter(t=>!/T:(No genre|Odd)/.test(t)));loadLibrary();loadSong(0);
        return [sum===all+2,folk===want&&folk>0,back===all+2,first,safe,row.top-s.bottom<30&&s.height>L.height*.4]})()""")
    check("library: genre tiles and sorting, the list fills the window", r == [True, True, True, "Odd", True, True])
    r = page.evaluate("""(()=>{const shown=()=>[...document.querySelectorAll('#songs .head')].map(h=>h.firstChild.textContent).join(),find=q=>{$('search').value=q;cards();return shown()};
        addSongs('X:1\\nT:Artist test\\nC:Zoë Dvořák\\n%%oca:artist The <b>Band</b>\\n%%oca:genre Jazz\\nK:C\\nCDEF|\\nX:2\\nT:Other tune\\nC:Zoë Dvořák\\n%%oca:genre Pop\\nK:C\\nCDEF|');$('pick').click();
        const a=[find('zoe DVORAK'),find('artist dvorak'),find('dvorak nope')];$('search').value='';
        const pick=v=>{$('f-artist').value=v;$('f-artist').onchange();return shown()},names=()=>[...$('f-artist').options].map(o=>o.textContent);
        a.push(pick('Zoë Dvořák'),pick('The <b>Band</b>'),names().includes('Zoë Dvořák (2)')&&!$('lib').querySelector('#f-artist b'));
        const tile=t=>[...document.querySelectorAll('.tile')].find(x=>x.textContent.startsWith(t)).click();
        tile('Jazz');a.push(names().join('|'),shown());tile('Pop');a.push($('f-artist').value,shown());tile('Pop');a.push(document.querySelectorAll('#songs .song').length===SONGS.length);
        $('lib').close();saveTexts(userTexts().filter(t=>!t.includes('Dvořák')));loadLibrary();loadSong(0);return a})()""")
    check("library: search without accents, filter by artist within a genre", r == ["Artist test,Other tune", "Artist test", "", "Artist test,Other tune", "Artist test", True,
          "All artists|The <b>Band</b> (1)|Zoë Dvořák (1)", "Artist test", "", "Other tune", True])
    r = page.evaluate("""(()=>{const n=SONGS.length;addSongs('X:1\\nT:Delete me\\nK:C\\nCDEF|');const a=SONGS.length-n;$('del').disabled=false;$('del').click();return [a,SONGS.length-n]})()""")
    check("own songs can be deleted", r == [1, 0])
    with page.expect_download() as dl:
        page.evaluate("$('backup').onclick()")
    text = pathlib.Path(dl.value.path()).read_text(encoding="utf-8")
    check("backup contains every song", text.count("\nT:") == page.evaluate("SONGS.length"))
    r = page.evaluate("""(()=>{const w=x=>{const r=readBars('X:1\\nM:4/4\\nL:1/4\\nK:C\\n'+x);return wrongBars(r.bars,4)};
        return [w('CDEF|CDE :: F|CDEF|C|'),w('CDEF|CDE|FGAB|CDEF|')]})()""")
    check("bar lengths: a bar split by a repeat sign is fine, a short bar is not", r == [[], [1]])
    page.evaluate("loadSong(SONGS.findIndex(s=>s.title==='Amazing Grace'));$('grips').checked=true;panel()")
    check("fingering strip shows a staff and a diagram per note", page.evaluate(
        "[...document.querySelectorAll('#chart .grip')].length>3&&[...document.querySelectorAll('#chart .grip')].every(g=>g.querySelectorAll('svg').length===2&&g.querySelector('svg').getBoundingClientRect().height>40)"))
    page.screenshot(path=str(ROOT / "dist" / "strip.png"))
    page.evaluate("$('grips').checked=false;panel()")
    check("no errors in further behaviour", not errors)

    # --- the songs that will be published ---
    page.goto(URL)
    problems = check_folder(page, ROOT / "songs")
    for x in problems:
        print("     " + x)
    check("songs/: no warnings, complete bars, in range, lyrics fit", not problems)

    # --- which song opens ---
    first = browser.new_context().new_page()
    first.goto(build(out=ROOT / "dist" / "public.html").as_uri())
    want = "The River Is Flowing"
    has = first.evaluate("t=>SONGS.some(s=>s.title===t)", want)
    check("first visit opens the default song", first.evaluate("cur.title") == (want if has else first.evaluate("SONGS[0].title")))
    first.evaluate("loadSong(SONGS.length-1)")
    last = first.evaluate("cur.title")
    first.reload()
    check("later visits open the last song", first.evaluate("cur.title") == last)
    first.context.close()

    # --- the About window ---
    de = browser.new_context().new_page()
    de.goto(URL); de.click("#lang"); de.wait_for_load_state(); de.click("#about")
    r = de.evaluate("async()=>{const i=[...document.querySelectorAll('.hero img')];await Promise.all(i.map(x=>x.decode()));return [i.length,document.querySelector('.hero p').textContent]}")
    check("about: picture and logo load offline, the line is translated", r == [2, "Hilft dir, die Ocarina besser zu spielen."])
    de.context.close()

    # --- private songs and favourites stay out of the public build ---
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        (tmp / "mine.abc").write_text("X:1\nT:Only Mine\nK:C\nCDEF|\n", encoding="utf-8-sig")
        (tmp / "favorites.txt").write_text("Only Mine\n", encoding="utf-8-sig")
        private = build(extra=tmp, out=tmp / "p.html", songs_dir=ROOT / "tests" / "fixtures")
        public = build(out=tmp / "o.html")
        check("public build contains nothing private", "Only Mine" not in public.read_text(encoding="utf-8"))
        page.goto(private.as_uri()); page.evaluate("localStorage.clear()"); page.reload()
        a = page.evaluate("favs().has('only mine|')")
        page.evaluate("store.set('favs','[]')"); page.reload()
        check("personal build: favourite set once, removing it lasts", a and not page.evaluate("favs().has('only mine|')"))
        (tmp / "empty").mkdir()
        try:
            build(out=tmp / "e.html", songs_dir=tmp / "empty"); ok = False
        except SystemExit:
            ok = True
        check("build refuses an empty song folder", ok)
        try:
            build(extra=tmp / "empty", out=tmp / "e.html"); ok = False
        except SystemExit:
            ok = True
        check("personal build refuses a folder without songs", ok)

        # --- real microphone path with a synthetic recording ---
        melody_wav(tmp / "mel.wav", [(60, 1), (62, 1), (64, 1), (65, 1), (67, 2), (67, 2), (69, .5), (69, .5), (71, 1), (72, 2), (67, 4)], int(page.evaluate("$('oct').value")))
        mic = p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
                                      f"--use-file-for-fake-audio-capture={tmp / 'mel.wav'}%noloop", "--autoplay-policy=no-user-gesture-required"])
        rec = mic.new_context(permissions=["microphone"]).new_page()
        rec.goto(URL)
        rec.evaluate("openEditor(null)"); rec.click("#erec"); rec.wait_for_timeout(13500); rec.click("#erec")
        got = rec.evaluate("$('f_body').value")
        check(f"play in through the microphone: {got}", got == "C2 D2 E2 F2 | G4 G4 | AA B2 c4 | G8 |]")
        mic.close()

        # --- calibration by clicking, as a user does it; also with a very weak signal ---
        for label, level, want in (("normal", 0.4, True), ("quiet", 0.008, True), ("silent", 0.0005, False)):
            octave = int(page.evaluate("$('oct').value"))
            with wave.open(str(tmp / "c.wav"), "wb") as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(48000)
                f = 440 * 2 ** ((60 + octave - 69) / 12)
                w.writeframes(b"".join(struct.pack("<h", int(level * 32767 * math.sin(2 * math.pi * f * i / 48000)))
                                       for i in range(48000 * 10)))
            mic = p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
                                          f"--use-file-for-fake-audio-capture={tmp / 'c.wav'}%noloop",
                                          "--autoplay-policy=no-user-gesture-required"])
            cal = mic.new_context(permissions=["microphone"]).new_page()
            cal.goto(URL)
            cal.click("#test"); cal.click("#t_start"); cal.wait_for_timeout(4500); cal.click("#t_start")
            saved = cal.evaluate("isCal($('t_oct').value)")
            hint = cal.evaluate("$('t_mic').className") == "warn"
            check(f"calibration via microphone, {label} signal", saved == want and hint == (not want))
            mic.close()
    # --- phone: scrolling with a finger must not stop playback; a tap still moves the cursor ---
    phone = browser.new_context(viewport={"width": 390, "height": 700}, has_touch=True, is_mobile=True).new_page()
    phone.goto(URL)
    phone.evaluate("loadSong(SONGS.findIndex(s=>s.title==='Ornament Study'))")
    phone.evaluate("$('under').checked=true;$('under').onchange()")  # fingerings under the notes: a page long enough to scroll
    phone.click("#play")
    phone.wait_for_timeout(400)
    box = phone.locator("#score .hit").nth(6).bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    cdp = phone.context.new_cdp_session(phone)
    finger = lambda kind, pts: cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": pts})
    finger("touchStart", [{"x": x, "y": y}])
    for i in range(1, 21):
        finger("touchMove", [{"x": x + i, "y": y - 12 * i}]); phone.wait_for_timeout(16)
    finger("touchEnd", [])
    phone.wait_for_timeout(600)
    check("phone: scrolling keeps the song playing", phone.evaluate("playing&&scrollY>50"))
    phone.evaluate("scrollTo(0,0)"); phone.click("#play")
    box = phone.locator("#score .hit").nth(3).bounding_box()
    phone.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    check("phone: a tap on a note moves the cursor", phone.evaluate("curNote()") == 3)
    # --- import: report skipped songs, ask before replacing own ones ---
    imp = browser.new_page()
    seen, answer = [], [True]
    imp.on("dialog", lambda d: (seen.append(d.message), d.accept() if answer[0] else d.dismiss()))
    imp.goto(URL)
    mine = "X:1\nT:My Tune\nK:C\nCDEF|\n"
    upload = lambda text: (imp.set_input_files("#file", files=[{"name": "a.abc", "mimeType": "text/plain", "buffer": text.encode()}]), imp.wait_for_timeout(300))
    stored = lambda: imp.evaluate("userTexts().join('')")
    upload(mine + "X:2\nT:Empty\nK:C\n")
    check("import reports skipped songs", "CDEF" in stored() and len(seen) == 1 and "1" in seen[0])
    answer[0] = False
    upload(mine.replace("CDEF", "GABc"))
    check("import keeps own song when replacing is declined", "CDEF" in stored() and "My Tune" in seen[-1])
    answer[0] = True
    upload(mine.replace("CDEF", "GABc"))
    check("import replaces own song after confirmation", "GABc" in stored() and "CDEF" not in stored())
    before = len(seen)
    upload(mine.replace("CDEF", "GABc"))
    check("import of an identical song asks nothing", len(seen) == before)
    imp.close()

    # --- editor help: the signs are drawn, the example opens as a new song, unsaved changes are safe ---
    he = browser.new_page()
    said, go = [], [False]
    he.on("pageerror", lambda e: errors.append(str(e)))
    he.on("dialog", lambda d: (said.append(d.message), d.accept() if go[0] else d.dismiss()))
    he.goto(URL); he.click("#edit"); he.click("#ehelp")
    signs_ok = """(()=>{const d=n=>readBars('X:1\\nL:'+unit+'\\nK:C\\n'+n).bars.flat().map(x=>x.d).join();
        return [$('h_abc').rows.length===8&&[...$('h_abc').rows].every(r=>{const s=r.querySelector('svg'),q=s.getBoundingClientRect(),n=[...s.querySelectorAll('.abcjs-note,.abcjs-rest')];return n.length&&n.every(x=>x.getBoundingClientRect().right<=q.right)})&&signs().every(([a])=>!readBars('X:1\\nL:'+unit+'\\nK:C\\n'+a).warnings.length),d(signs()[3][0])]})()"""
    check("help: every sign is drawn, free of warnings, lengths as described", he.evaluate(signs_ok) == [True, "0.5,1,1.5,2,4"])
    he.evaluate("$('help').close();unit='1/4';$('ehelp').click()")
    check("help: lengths fit a song with another unit", he.evaluate(signs_ok) == [True, "0.5,1,1.5,2,4"])
    he.keyboard.press("Escape")
    he.set_viewport_size({"width": 390, "height": 844}); he.click("#ehelp")
    check("help: no sideways scrolling on phones", he.evaluate("$('help').scrollWidth<=$('help').clientWidth"))
    he.set_viewport_size({"width": 1200, "height": 900}); he.keyboard.press("Escape")
    check("help: Esc closes only the help", he.evaluate("!$('help').open&&$('editor').open"))
    he.evaluate("$('f_title').value='Changed'"); he.click("#ehelp"); he.click("#h_try")
    check("help: the example asks before it replaces unsaved changes", len(said) == 1 and he.evaluate("$('f_title').value") == "Changed")
    go[0] = True; he.click("#h_try")
    r = he.evaluate("[$('f_title').value,$('f_body').hidden,edSong,$('help').open,$('emsg').className,editorText()===clean,userTexts().length]")
    check("help: the example opens with its text and is not saved", r == ["Example", False, None, False, "", True, 0])
    he.close()

    # --- song folder: edits go straight into the files (a folder inside the browser stands in for a real one) ---
    html = (ROOT / "dist" / "test.html").read_text(encoding="utf-8")
    # a profile on disk: in a private window Chromium crashes when it reads a remembered folder of this kind
    profile = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
    fo = p.chromium.launch_persistent_context(profile.name, accept_downloads=True, locale="en-US").new_page()
    asked, yes = [], [True]
    fo.on("pageerror", lambda e: errors.append(str(e)))
    fo.on("dialog", lambda d: (asked.append(d.message), d.accept() if yes[0] else d.dismiss()))
    fo.route("http://localhost/**", lambda r: r.fulfill(body=html, content_type="text/html; charset=utf-8"))
    fo.goto("http://localhost/")
    fo.evaluate("""async()=>{const d=await(await navigator.storage.getDirectory()).getDirectoryHandle('mysongs',{create:true});
        window.put=async(n,t)=>{const w=await(await d.getFileHandle(n,{create:true})).createWritable();await w.write(t);await w.close()};
        await put('one.abc','X:7\\r\\nT:One\\r\\nT:Second title\\r\\n% my comment\\r\\n%%oca:future x\\r\\nK:C\\r\\nCDEF|\\r\\n');
        await put('two.abc','X:1\\nT:First\\nK:C\\nCDEF|\\n\\nX:2\\nT:Other\\nK:C\\n  GABc|\\n');await put('readme.txt','X:1\\nT:No\\nK:C\\nC|')}""".replace("\\\\", "\\"))
    READ = "async n=>{const d=await(await navigator.storage.getDirectory()).getDirectoryHandle('mysongs');const o={};for await(const h of d.values())o[h.name]=await(await h.getFile()).text();return o}"
    WRITE = "async([n,t])=>{const d=await(await navigator.storage.getDirectory()).getDirectoryHandle('mysongs');const w=await(await d.getFileHandle(n,{create:true})).createWritable();await w.write(t);await w.close()}"
    PICK = "window.showDirectoryPicker=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle('mysongs')"
    edit = lambda title, js: (fo.evaluate("t=>{openEditor(SONGS.find(s=>s.title===t));" + js + "}", title), fo.evaluate("$('esave').onclick()"))

    def opened():  # the page forbids eval, so wait_for_function cannot be used
        for _ in range(50):
            if fo.evaluate("!!folder.dir"):
                return
            fo.wait_for_timeout(100)
        raise SystemExit("The song folder did not open.")

    fo.evaluate(PICK); fo.click("#pick"); fo.click("#folder"); opened()
    check("folder: songs are read, other files are not", fo.evaluate("SONGS.filter(s=>s.file).map(s=>s.title).sort().join()") == "First,One,Other")
    fo.evaluate("$('lib').close()")
    fo.evaluate("store.set('favs',JSON.stringify(['one|']))")
    edit("One", "$('f_title').value='Uno';$('f_notes').value='breathe <b>early</b>'")
    got = fo.evaluate(READ)
    check("folder: saving changes the same file, also with a new title", sorted(got) == ["one.abc", "readme.txt", "two.abc"] and "T:Uno" in got["one.abc"] and not fo.evaluate("$('editor').open"))
    check("folder: number, comments, unknown settings and line ends stay", all(x in got["one.abc"] for x in ("X:7\r\n", "T:Second title\r\n", "% my comment\r\n", "%%oca:future x\r\n")) and "\n" not in got["one.abc"].replace("\r\n", ""))
    check("folder: nothing goes to browser storage, favourite follows the new title", fo.evaluate("userTexts().length===0&&favs().has('uno|')&&!favs().has('one|')"))
    check("private notes are shown, without HTML", fo.evaluate("!$('mynotes').hidden&&$('mynotes').textContent.includes('<b>early</b>')"))
    with fo.expect_download() as dl:
        fo.evaluate("$('export').onclick()")
    single = pathlib.Path(dl.value.path()).read_text(encoding="utf-8")
    with fo.expect_download() as dl:
        fo.evaluate("openEditor(cur);$('edl').onclick();$('editor').close()")
    single2 = pathlib.Path(dl.value.path()).read_text(encoding="utf-8")
    with fo.expect_download() as dl:
        fo.evaluate("$('backup').onclick()")
    check("private notes: left out of a single song, kept in the backup", "T:Uno" in single and "T:Uno" in single2 and "oca:note" not in single + single2
          and "%%oca:note breathe" in pathlib.Path(dl.value.path()).read_text(encoding="utf-8"))
    edit("First", "$('f_body').value='C4|]'")
    got = fo.evaluate(READ)["two.abc"]
    check("folder: other tunes in the same file stay untouched", "C4|]" in got and got.endswith("\n\nX:2\nT:Other\nK:C\n  GABc|\n"))
    edit("First", "$('f_title').value='Other'")
    check("folder: a title that is taken is refused", "T:First" in fo.evaluate(READ)["two.abc"] and fo.evaluate("$('editor').open&&$('emsg').className==='warn'"))
    fo.evaluate("$('editor').close()")
    outside = got.replace("C4|]", "D4|]")
    fo.evaluate(WRITE, ["two.abc", outside]); yes[0] = False; asked.clear()
    edit("First", "$('f_body').value='E4|]'")
    check("folder: a file changed elsewhere is not overwritten without asking", fo.evaluate(READ)["two.abc"] == outside and len(asked) == 1)
    fo.evaluate("$('editor').close()"); yes[0] = True
    fo.evaluate("openEditor(null);$('f_title').value='One';$('f_body').value='CDEF|]'"); fo.evaluate("$('esave').onclick()")
    got = fo.evaluate(READ)
    check("folder: a new song gets its own new file", "T:Uno" in got["one.abc"] and "T:One" in got.get("one-2.abc", ""))
    asked.clear()
    fo.set_input_files("#file", files=[{"name": "a.abc", "mimeType": "text/plain", "buffer": b"X:1\nT:One\nK:C\nGGGG|\n"}]); fo.wait_for_timeout(300)
    check("folder: import does not create a hidden copy", fo.evaluate("userTexts().length") == 0 and len(asked) == 1)
    fo.reload(); opened()
    check("folder: opened again after a reload, with the last song", fo.evaluate("cur.title+cur.file") == "Oneone-2.abc")
    fo.evaluate(WRITE, ["joined.abc", "X:1\rT:Mac A\rK:C\rCDEF|]\r\rX:2\rT:Mac B\rK:C\rGABc|]\r\n\ufeffX:3\nT:Mac C\nK:C\nc4|]\n"])
    fo.evaluate(WRITE, ["twins.abc", "X:1\nT:Twin\nK:C\nCDEF|]\n\nX:2\nT:Twin\nK:C\nGABc|]\n"])
    fo.evaluate("useFolder(folder.dir)"); asked.clear()
    edit("Mac A", "$('f_body').value='E4|]'"); edit("Twin", "$('f_body').value='D4|]'")
    got = fo.evaluate(READ)
    check("folder: no tune gets lost in joined files with old line ends, and the shown one of two alike is saved",
          all(x in got["joined.abc"] for x in ("E4|]", "GABc|]", "c4|]")) and "CDEF|]" in got["twins.abc"] and "D4|]" in got["twins.abc"] and "GABc" not in got["twins.abc"] and not asked)
    check("folder: names Windows does not allow", fo.evaluate("newFile('Con')") == "con-song.abc")
    fo.evaluate("$('folder').onclick()")
    check("folder: closing hides its songs and keeps the files", fo.evaluate("!SONGS.some(s=>s.file)") and len(fo.evaluate(READ)) == 6)
    fo.context.close(); profile.cleanup()
    with tempfile.TemporaryDirectory() as tmp:   # the check itself: a note must not get into songs/
        import check_songs
        fake = pathlib.Path(tmp).resolve()
        (fake / "songs").mkdir(); (fake / "songs" / "a.abc").write_text("X:1\nT:A\n%%oca:note x\nK:C\nCDEF|\n", encoding="utf-8")
        real, check_songs.ROOT = check_songs.ROOT, fake
        found = check_folder(page, fake / "songs"); check_songs.ROOT = real
        from build import build as make
        (fake / "b.abc").write_bytes("X:1\nT:Gr\u00fc\u00dfe\n%%oca:tip <!-- <script> /*APP*/ {{NAME}}\nK:C\nCDEF|]\n".encode("cp1252"))
        make(None, fake / "odd.html", fake); odd = browser.new_page(); odd.goto((fake / "odd.html").as_uri())
        check("build: an old encoding and odd signs in a song do no harm", odd.evaluate("[cur.title,cur.tips[0]]") == ["Gr\u00fc\u00dfe", "<!-- <script> /*APP*/ {{NAME}}"]); odd.close()
        check("a private note in songs/ is reported", len(found) == 1 and "private note" in found[0])

    # --- key picker, facts line, names and size of the fingerings ---
    kp = browser.new_page()
    kp.on("pageerror", lambda e: errors.append(str(e)))
    kp.goto(URL)
    r = kp.evaluate("""(()=>{openPanel('p-key');const b=[...$('keygrid').children];
        const other=b.find(x=>!x.classList.contains('cur')),s=+other.dataset.s;other.click();
        return [b.length,new Set(b.map(x=>x.querySelector('b').textContent)).size,trans===s,
          $('keygrid').querySelector('.cur b').textContent,$('facts').textContent]})()""")
    check("key picker: twelve different keys, click transposes", r[0] == 12 and r[1] == 12 and r[2])
    check("facts line names the chosen key and tempo", r[3] in r[4] and "BPM" in r[4])
    r = kp.evaluate("""(()=>{$('under').checked=true;$('under').onchange();const n=()=>document.querySelectorAll('#score .ug text').length,
        w=()=>+document.querySelector('#score .ug').getAttribute('width');const a=n(),m=w();
        $('gsize').value='s';$('gsize').onchange();const small=w();$('names').checked=false;$('names').onchange();return [a,n(),small<m]})()""")
    check("note names under fingerings can be switched off", r[0] > 0 and r[1] == 0)
    check("compact fingerings are smaller", r[2])
    kp.close()

    # --- follow mode: intonation hint and position of the marks ---
    ph = browser.new_page()
    ph.on("pageerror", lambda e: errors.append(str(e)))
    ph.goto(URL)
    r = ph.evaluate("""(()=>{const go=cal=>{store.set('cal-'+$('oct').value,cal);pos=0;wm={close(){}};waitBegin();const ys=[];
        for(const o of[0,0,0,0,-.45,.45,0]){const m=waitNote().midi+trans,f=440*2**((m+o+ +$('oct').value-69)/12);
          for(let i=0;i<12;i++)waitStep(f,.2,.04);for(let i=0;i<2;i++)waitStep(null,0,.04)}
        const found=[...wm.off.values()].map(e=>e.pitch).filter(Boolean);durSummary();
        const gaps=[...document.querySelectorAll('#score .dur.word.sum')].map(t=>{const w=document.querySelector('#score .abcjs-top-line').getBBox().y;return w-t.getAttribute('y')});
        waitStop();return [found,gaps.every(g=>g<40)]};
        return [go('{}'),go('{"60":0}')]})()""")
    check("follow mode: a flat or sharp note is named, only with a calibration", r[0][0] == [] and r[1][0] == ["low", "high"])
    check("follow mode: the words sit just above their own staff", r[1][1])
    r = ph.evaluate("""(()=>{store.set('cal-'+$('oct').value,'{"60":0.4}');pos=0;wm={close(){}};waitBegin();
        const m=waitNote().midi+trans,f=440*2**((m+ +$('oct').value-69)/12);for(let i=0;i<12;i++)waitStep(f,.2,.04);
        for(let i=0;i<2;i++)waitStep(null,0,.04);
        // play on until a different note is due, then keep the last one ringing with a wobbly breath
        let g,n;for(let k=0;k<6&&(k<1||waitNote().midi+trans===n);k++){n=waitNote().midi+trans;g=440*2**((n+ +$('oct').value-69)/12);
          waitStep(null,0,.04,0);for(let i=0;i<12;i++)waitStep(g,.2,.04)}
        const due=waitNote().midi+trans,flags=[...wm.off.values()].map(e=>e.pitch).filter(Boolean);
        for(let i=0;i<10;i++){waitStep(g,.05,.04,.01);waitStep(g,.2,.04)}const msg=$('waitbar').dataset.cls;
        waitStop();return [flags,due!==n,msg]})()""")
    check("follow mode: the calibration does not move the intonation marks", r[0] == [])
    check("follow mode: a note that rings on is not called wrong", r[1] and r[2] != "bad")
    ph.close()

    # --- follow mode: soft and missed notes, catching up, uneven calibration ---
    cu = browser.new_page()
    cu.on("pageerror", lambda e: errors.append(str(e)))
    cu.goto(URL)
    r = cu.evaluate("""(()=>{loadSong(SONGS.findIndex(s=>s.title==='All My Little Ducklings'));store.set(calKey($('oct').value),'{"60":0}');
        const hz=m=>440*2**((m+ +$('oct').value-69)/12),play=(m,lv=.2)=>{for(let i=0;i<6;i++)waitStep(hz(m),lv,.04);waitStep(null,0,.04,0)},
          go=f=>{pos=0;wm={close(){}};waitBegin();f();const p=pos;waitStop();return p};
        return [go(()=>{play(60);play(62,.03);play(64)}),              // a soft note right after a loud one
          go(()=>{play(60);play(64);play(65)}),                        // D missing: two tones are not enough
          go(()=>{play(60);play(64);play(65);play(67)}),               // D missing: three in a row catch up
          go(()=>{play(60);for(const m of [65,69,64,72,60,71])play(m)}), // trying out fingerings
          go(()=>{play(60);play(62);for(let k=0;k<3;k++){play(65);play(67)}}),
          go(()=>{play(60);play(62);play(63);play(65);play(67);play(69)}), // one wrong note, then on with the piece
          go(()=>{for(const m of [60,62,64,65,67])play(m);waitStep(hz(67),.03,.04,.03);waitStep(null,0,.04,0);play(69)}),
          go(()=>{for(const m of [60,62,64,65])play(m);for(const dip of [.2,.2,.2,.02,.2,.2,.2,.2])waitStep(hz(67),.2,.035,dip)})]})()""")  # last: second G far too short
    check("follow mode: a soft note counts", r[0] == 3)
    check("follow mode: catches up after a missed note, not before three tones in a row", r[1:3] == [1, 5])
    check("follow mode: trying out other notes does not move on", r[3] == 1 and r[4] == 2)
    check("follow mode: goes on after a wrong note", r[5] >= 6)
    check("follow mode: a repeated note played too short does not stop it, the next one counts at once", r[6] == 7)
    check("follow mode: breath wavering right after the attack is no second note", r[7] == 5)
    check("ties: the accidental holds over the bar line, another pitch is played anew", cu.evaluate("""(()=>{addSongs('X:1\\nT:Ties\\nM:2/4\\nL:1/4\\nK:C\\n|: C ^F- |1 F F- :|2 G E |]\\n');loadSong(SONGS.length-1);
        const at=[...Array(SONGS.length).keys()].find(i=>SONGS[i].title==='Ties');loadSong(at);return JSON.stringify([seq().map(i=>flat[i].midi),seq().map((_,p)=>waitable(p))])})()""")
        == "[[60,66,66,65,60,66,67,64],[true,true,false,true,true,true,true,true]]")
    r = cu.evaluate("""(()=>{const out=[];for(const b of['C D x2|E F G2|]','C D y E F|G4|]','C D E F|Z|G4|]','C D E F|G4|\\n%%vskip 3\\nC D E F|G4|]','x4|C4|]']){addSongs('X:1\\nT:Odd signs\\nM:4/4\\nL:1/4\\nK:C\\n'+b+'\\n');
        loadSong(SONGS.findIndex(s=>s.title==='Odd signs'));$('under').checked=true;redraw();$('under').checked=false;redraw();const g=flat.findLast(n=>n.midi!==null);out.push(flat.length>0&&flat.every(n=>n.el)&&g.el.classList.contains('abcjs-note')&&g.el===[...document.querySelectorAll('#score .abcjs-note')].at(-1))}return out})()""")
    check("invisible rests, spacers, bar rests and %%vskip do not break the sheet", r == [True] * 5)
    check("the editor keeps a tempo line it cannot show", cu.evaluate("""(()=>{const s=parseSong('X:1\\nT:Fast\\nM:4/4\\nL:1/4\\nQ:"Allegro" 1/4=180\\nK:C\\nC D E F|]\\n');fill(s);const a=editorText().includes('\\nQ:"Allegro" 1/4=180\\n');$('f_tempo').value=100;
        return[s.tempo,a,editorText().includes('\\nQ:1/4=100\\n')]})()""") == [140, True, True])
    check("a song without notes does not play, and nothing is undefined", cu.evaluate("""(()=>{const i=songIndex;SONGS.push(parseSong('X:1\\nT:Empty\\nK:C\\n'));loadSong(SONGS.length-1);$('play').click();$('low').click();const r=[playing,$('srange').textContent.includes('undefined')];SONGS.pop();loadSong(i);return r})()""") == [False, False])
    cu.evaluate("""()=>{window.H=(m,s,l=.2)=>{for(let t=0;t<s;t+=.034)waitStep(m?440*2**((m-57)/12):null,m?l:0,.034,m?l:0)};
        window.S=(body,bpm=90,loop=false)=>{if(wm)waitStop();addSongs(`X:1\nT:Case\nM:4/4\nL:1/4\nQ:1/4=${bpm}\nK:C\n${body}\n`);loadSong(SONGS.findIndex(s=>s.title==='Case'));$('oct').value='12';store.set(calKey('12'),'{"60":0,"67":0,"72":0}');$('loop').checked=loop;trans=0;show();sel=null;pos=0;wm={};$('waitbar').hidden=false;waitBegin()};
        window.P=(l,d=.5)=>{for(const m of l){H(m,d);H(0,.06)}}}""")
    check("follow mode: a trill does not run ahead", cu.evaluate("(()=>{S('!trill!D4 | E4 | D4 | G4 |]',72);H(0,.3);for(let i=0;i<6;i++){H(64,.14);H(62,.14)}const a=pos;H(0,.06);H(64,1);return[a,pos]})()") == [1, 2])
    check("follow mode: a missed last note of a round does not stop the next round", cu.evaluate("(()=>{S('C D E F | G A B c |]',90,true);P([60,62,64,65,67,69,71, 60,62,64,65,67]);return pos})()") == 5)
    check("follow mode: selecting only rests goes on with the next note", cu.evaluate("(async()=>{S('C D z2 | E4 |]');setSel(2,2);dispatchEvent(new PointerEvent('pointerup'));await new Promise(r=>setTimeout(r,50));return[sel,pos]})()") == [None, 3])
    check("follow mode: changing the key, jumping and a tap in the second pass keep it running", cu.evaluate("""(async()=>{S('|: C D E F | G A B c :|]');P([60,62,64,65,67,69,71,72,60,62]);setCursor(seq()[pos]);waitMoved(true);const a=pos;$('up').click();const b=[pos,!!wm&&waitNote().midi+trans];
        P([65]);const c=pos;jump(pos+1);const d=[pos,waitLive()];loadSong(0);return[a,b,c,d,!!wm,$('waitbar').hidden]})()""") == [10, [10, 65], 11, [12, True], False, True])
    check("follow mode: what was off stays on the sheet when it is drawn again", cu.evaluate("(()=>{S('C D E F | G A B c |]');P([60.5,62.5,64]);redraw();P([65,67,69,71,72]);H(0,.4);const n=document.querySelectorAll('#score .dur.sum').length;redraw();return[n>1,n===document.querySelectorAll('#score .dur.sum').length]})()") == [True, True])
    r = cu.evaluate("""(()=>{const low=[60,62,64,65,67,69,71,72].map(m=>m-.5);S('C D E F | G A B c | C4 |]');P(low);H(59.5,1.5);const mid=[!!wm,pos,wm.cur.sound>1.4,+[...document.querySelectorAll('#score g.dur .fill')].at(-1).getAttribute('width')>10];H(0,.5);
        const done=[!wm,lastRun.filter(([,e])=>e.pitch).length,/50 cents below/.test($('w_msg').textContent)];
        S('C D E F | G A B c | C4 |]');P(low.map((m,k)=>k===4?m+.5:m));H(59.5,1);H(0,.5);return[mid,done,lastRun.filter(([,e])=>e.pitch).map(([i,e])=>[i,e.pitch])]})()""")
    check("follow mode: the last note is shown and measured until it ends", r[0] == [True, 8, True, True] and r[1][0])
    check("follow mode: an ocarina that is low as a whole is said once, only the note that stands out is marked", r[1][1:] == [0, True] and r[2] == [[4, "high"]])
    check("follow mode: one looped note is judged too; skipping before the first tone works", cu.evaluate("""(()=>{S('G4 | A4 |]',60,true);setSel(0,0);pos=0;waitMoved(true);H(66.55,3);H(0,.15);H(66.55,1);const a=document.querySelectorAll('#score .dur.word').length>0;S('C C G G |]');H(0,.5);$('w_skip').click();H(0,.5);H(60,.6);const b=pos;loadSong(0);$('loop').checked=false;return[a,b]})()""") == [True, 2])
    check("follow mode: a slip near the end does not keep the piece from ending; small notes that are not written do not lead away", cu.evaluate("""(()=>{S('C D E F | G A B c | A2 G2 | F4 |]');P([60,62,64,65,67,69,71,72,69,64]);H(65,1);H(0,2.5);let a=!wm;S('C D E F | G G |]');P([60,62,64,65,69]);H(67,.6);H(0,3);a=a&&!!wm;H(0,1);a=a&&!wm;S('C D E F | G G |]');P([60,62,64,65,67]);H(0,5);a=a&&!!wm;
        S('C D E F|c B A G|g f e d|c2 C2|]');P([60,62,64,65]);for(const m of[79,77,76])H(m,.12);P([72]);return[a,pos]})()""") == [True, 5])
    check("follow mode: from loud to very soft it follows again after a few seconds; one looped note held counts once", cu.evaluate("""(()=>{S('C D E F | G A B c | C D E F | G A B c |]');P([60,62,64,65,67,69]);for(let i=0;i<60&&pos<7;i++){H(71,.5,.01);H(0,.06)}const a=pos===7,soft=m=>{H(m,.6,.01);H(0,.06)};for(const m of[72,60,62,64])soft(m);const b=pos===11;S('C4 |]',60,true);H(60,4);return[a,b,wm.done]})()""") == [True, True, 1])
    check("follow mode that is still starting ends with another song", cu.evaluate("(()=>{wm={};$('waitbar').hidden=false;loadSong(0);return[wm,$('waitbar').hidden]})()") == [None, True])
    # the room is made of random noise, anew for every rendering: one alone may come out the other way round, so take the mean of twelve
    r = cu.evaluate("""(async()=>{const out=[],real=ctx;audio();const keep=ctx;for(const k of['clear','soft','wide']){$('sound').value=k;const runs=[];for(let n=0;n<12;n++){const off=new OfflineAudioContext(2,48000*3,48000);ctx=off;master=off.createGain();master.connect(off.destination);breath([part(flat.find(n=>n.midi),m=>440*2**((m-57)/12),1,false)],.1);
          const d=(await off.startRendering()).getChannelData(0),rms=(a,b)=>Math.sqrt(d.slice(a*48000,b*48000).reduce((s,x)=>s+x*x,0)/((b-a)*48000));runs.push([rms(.4,.9),rms(1.3,1.6)])}out.push([0,1].map(j=>runs.reduce((s,x)=>s+x[j],0)/12))}ctx=keep;master=null;$('sound').value='soft';return out})()""")
    check("sound: clear, soft and wide all sound; only clear has no room, wide has the most", all(x[0] > .05 for x in r) and r[0][1] == 0 < r[1][1] < r[2][1])
    check("tempo and meter may change inside a piece: playback, metronome, bar check", cu.evaluate("""(()=>{addSongs('X:1\\nT:Changes\\nM:4/4\\nL:1/4\\nQ:1/4=120\\nK:C\\nCDEF|\\nQ:1/4=60\\nGABc|[M:3/4][Q:1/4=120]cBA|GFE|]\\n');loadSong(SONGS.findIndex(s=>s.title==='Changes'));
        const was=tone,on=$('metro').checked,len=()=>{audio();master=ctx.createGain();events=[];due=[];const high=[];tone=(f,t)=>{if(f===1800)high.push(Math.round((t-9)*100)/100)};const e=schedule(9,0,false);makeDue(Infinity);tone=was;const s=events.map(x=>Math.round((x.s-9)*100)/100);events=[];due=[];master=null;return[s,high,Math.round((e-9)*100)/100]};
        $('metro').checked=true;$('bpm').value=120;const r=[...len(),wrongBars(bars,cur.meter).length];$('metro').checked=on;loadSong(0);return r})()""")
          == [[0, .5, 1, 1.5, 2, 3, 4, 5, 6, 6.5, 7, 7.5, 8, 8.5], [0, 2, 6, 7.5], 9, 0])
    check("editor: a clicked note marks its own letter, also after a tempo line", cu.evaluate("""(()=>{openEditor(SONGS.find(s=>s.title==='Changes'));const t=$('f_body').value,r=enotes.map(n=>t.slice(n.from,n.to).replace(/[^A-Ga-g]/g,'')).join('');clean=editorText();$('editor').close();return r})()""") == "CDEFGABccBAGFE")
    check("playback makes its sounds shortly before they are due", cu.evaluate("(()=>{loadSong(0);$('cnt').checked=false;$('bpm').value=40;$('play').click();const a=due.length,last=Math.max(...due.map(x=>x[0]));makeDue(Infinity);const b=due.length;$('play').click();return a>0&&last>ctx.currentTime+12&&b===0})()"))
    fo = browser.new_page(viewport={"width": 375, "height": 812}, has_touch=True)
    fo.goto(URL)
    check("phone: library opens without the keyboard, focus returns to the menu button, a chosen key keeps it", fo.evaluate("""(async()=>{const wait=()=>new Promise(r=>setTimeout(r,60)),out=[];$('pick').click();out.push(document.activeElement.id);$('libclose').click();
        $('more').click();$('test').focus();$('test').click();$('tuner').close();await wait();out.push(document.activeElement.id);if($('keygrid').offsetParent===null)document.querySelector('[data-p=key]')?.click();
        const b=$('keygrid').querySelectorAll('button')[3];b.focus();const on=document.activeElement===b;b.click();out.push(!on||$('keygrid').contains(document.activeElement));return out})()""") == ["lib", "more", True])
    r = fo.evaluate("""()=>{const mine=()=>SONGS.filter(s=>s.user).length,n=mine(),b=BUILTIN.find(t=>/^w:/m.test(t)||/^%%oca:tip/m.test(t)),old=b.replace(/^(w:|%%oca:tip).*\\n/gm,'');addSongs(old);const a=mine()-n;
        addSongs(old.replace(/^K:.*$/m,'K:F'));const c=mine()-n;addSongs(old,true);const d=!SONGS.some(s=>!s.user&&plainTune(s.text)===plainTune(b))&&SONGS.some(s=>s.user&&plainTune(s.text)===plainTune(old));store.set('split','');store.set('set-holes','6');store.set('long-12-60','6.5');store.set('tuneruns','{"12/440/measure":{"60":4}}');return[old!==b,a,c,d]}""")
    fo.reload()
    check("upgrade: old copies of built-in songs stay built-in, changed ones do not; 6-hole records are taken over", r == [True, 0, 1, True] and fo.evaluate("[store.get('long-6h-12-60'),history_()['6h-12/440/measure'][60]]") == ["6.5", 4])
    check("a private note with an odd line separator stays out of a shared song", fo.evaluate("withoutNotes('T:A\\n%%oca:note one\\u2028two\\nK:C\\n')") == "T:A\nK:C\n")
    check("vibrato beside another text is known", fo.evaluate("""readBars('X:1\\nL:1/4\\nK:C\\n"^hi""^vib."C D|]').bars[0].map(n=>!!n.vib).join()""") == "true,false")
    fo.close()
    lay = browser.new_page(viewport={"width": 852, "height": 393})
    lay.goto(URL)
    check("the current note stays in sight between the bars, also on a phone held sideways", lay.evaluate("""(async()=>{const wait=()=>new Promise(r=>setTimeout(r,500)),bad=[];$('grips').checked=true;panel();$('vo').checked=true;$('vo').onchange();loadSong(0);wm={};$('waitbar').hidden=false;waitBegin();
        for(const p of[0,9,18,24]){pos=waitFrom(Math.min(p,seq().length-3));waitShow();await wait();await wait();const q=waitNote().el.getBoundingClientRect();if(q.bottom>innerHeight-$('bottom').offsetHeight+2||q.top<$('transport').getBoundingClientRect().bottom-2)bad.push(p)}return bad})()""") == [])
    lay.close()
    r = cu.evaluate("""(()=>{addSongs(`X:1\\nT:Two Parts\\nM:4/4\\nL:1/4\\nQ:1/4=120\\nK:C\\n|: C E G c | A F D C | E/E/ D/D/ C2 :| G A B c | d B G E | F A G F | E D C2 |]\\n`);loadSong(SONGS.findIndex(s=>s.title==='Two Parts'));
        store.set(calKey($('oct').value),'{"60":0}');const hz=m=>440*2**((m+ +$('oct').value-69)/12),s=seq(),N=s.map(i=>flat[i].midi),
          play=(ps,len=.4)=>{for(const p of ps){for(let i=0;i<Math.round((N[p]===N[p+1]||flat[s[p]].d<1?.12:len)/.034);i++)waitStep(hz(N[p]),.2,.034);waitStep(null,0,.034,0)}},R=(a,b)=>Array.from({length:b-a},(_,i)=>a+i),
          go=f=>{sel=null;pos=0;wm={close(){}};waitBegin();f();const p=wm?pos:'end';waitStop();return p};
        const part=N.length-15,len=part/2;
        return [len,part,go(()=>play(R(0,len))),go(()=>{play(R(0,len));play(R(part,part+9))}),go(()=>{play(R(0,len+3));play(R(0,len))})]})()""")
    check("follow mode: sixteenths-like repeated notes count", r[2] == r[0])
    check("follow mode: finds the player again when a repeat is left out", r[3] == r[1] + 9)
    check("follow mode: waits while a passage from before is practised again", r[4] == r[0] + 3 or r[4] == 2 * r[0])
    r = cu.evaluate("""(()=>{loadSong(SONGS.findIndex(s=>s.title==='All My Little Ducklings'));const hz=m=>440*2**((m+ +$('oct').value-69)/12),loop=$('loop').checked;
        const s=seq(),last=s.findLastIndex((_,p)=>waitable(p)),m=flat[s[last]].midi+trans,out=[flat[s[0]].midi+trans===m];$('loop').checked=true;
        const play=(l,f=m)=>{for(const x of l)waitStep(f&&hz(f),x,.05,x)};
        for(const wave of[[.01,.06,.06,.06,.06,.06,.06,.06],[.06,.06,.06,.06,.022,.06,.06,.06],[.06,.06,.06,.06,.003,.06,.06,.06]]){
          sel=null;wm={close(){}};waitBegin();pos=last;waitArm();waitShow();play([.12,.12,.12,.12],m+2);play(wave);out.push(pos)}
        play([.003,.003]);play([.06,.06,.06,.06]);waitStop();$('loop').checked=loop;pos=0;return out})()""")
    check("follow mode: a long soft last note is not the first note of the next round, a tongued one is", r == [True, 0, 0, 1])
    r = cu.evaluate("""(()=>{const oct=$('oct').value,out=[];calSkipped=false;store.set(calKey(oct),'{"60":0.9,"67":0}');$('wait').click();
        out.push(!$('w_ask').hidden,$('w_msg').textContent.includes('90'));$('wait').click();
        $('test').click();document.querySelector('[data-mode=cal]').click();tm.running=true;calBegin();
        const hold=(m,o)=>{for(let i=0;i<50;i++)calStep(440*2**((m+o+ +oct-69)/12),.04);for(let i=0;i<12;i++)calStep(null,.04)};
        const why=()=>!$('t_why').hidden&&$('t_why').textContent.includes('C +90');
        hold(60,.9);hold(67,0);out.push(tm.i,why());hold(60,.1);out.push(tm.i,$('t_why').hidden,calLoad(oct)[60]);
        calEnd();out.push($('t_dvals').textContent.startsWith('C +10 (before +90)'));$('t_over').click();out.push(calLoad(oct)[60],calUneven(oct),calList().length);
        $('calopen').click();tm.running=true;calBegin();hold(60,.9);hold(67,0);hold(60,.9);hold(67,0);hold(72,0);$('t_over').click();out.push(calUneven(oct));
        $('calopen').click();tm.running=true;calBegin();hold(60,.7);hold(67,-.44);hold(72,0);out.push(tm.i,tm.cal[60]===undefined);hold(60,.17);out.push(tm.i);calEnd();$('t_drop').click();
        tunerStop();$('tuner').close();return out})()""")
    q = cu.evaluate("""(()=>{const oct=$('oct').value,out=[],keep=store.get(calKey(oct));store.set(calKey(oct),'{}');
        const hold=(m,s=2)=>{for(let i=0;i<s/.04;i++)calStep(440*2**((m+ +oct-69)/12),.04);for(let i=0;i<12;i++)calStep(null,.04)};
        $('calopen').click();tm.running=true;calBegin();hold(60,1);out.push($('t_msg').textContent===T('Hold the note a little longer.'));
        hold(72);out.push(tm.i);hold(67);hold(67);out.push(tm.cal[60]===undefined,tm.i);hold(60);hold(67);out.push(tm.cal[60],tm.cal[67]);
        document.querySelector('[data-mode=free]').click();out.push(calLoad(oct)[60]);tunerStop();$('tuner').close();store.set(calKey(oct),keep);return out})()""")
    check("calibration: a wrong first note is asked again, a short one is named, changing the exercise keeps it", q == [True, 1, True, 0, 0, 0, 0])
    check("follow mode: an uneven calibration is pointed out", r[:2] == [True, True])
    check("calibration: if C and G do not fit, only C is asked again, then G", r[2:] == [0, True, 2, True, 0.9, True, 0.1, False, 1, False, 0, True, 2])
    cu.close()

    # --- metronome, bar numbers, loop, files in old encodings, records per instrument, playing in ---
    n2 = browser.new_page(); n2.on("pageerror", lambda e: errors.append(str(e))); n2.goto(URL); n2.wait_for_function("flat.length>0")
    n2.evaluate("""window.S=(body,meter='4/4',bpm=90,loop=false)=>{if(wm)waitStop();stop();addSongs(`X:1\\nT:Case\\nM:${meter}\\nL:1/4\\nQ:1/4=${bpm}\\nK:C\\n${body}\\n`);loadSong(SONGS.findIndex(s=>s.title==='Case'));sel=null;pos=0;
        $('oct').value='12';store.set(calKey('12'),'{"60":0,"67":0,"72":0}');$('loop').checked=loop};
        window.follow=()=>{wm={close(){}};$('waitbar').hidden=false;waitBegin()};window.hold=(m,s)=>{for(let t=0;t<s&&wm;t+=.034)waitStep(m?440*2**((m-57)/12):null,m?.2:0,.034,m?.2:0)};window.pipe=(m,s)=>{hold(m,s-.06);hold(null,.06)};
        window.clicks=()=>{const out=[],was=tone,b=breath;tone=(f,t)=>out.push([+t.toFixed(3),f===1800]);breath=()=>{};events=[];due=[];audio();$('metro').checked=true;const end=schedule(100,0,true);makeDue(Infinity);tone=was;breath=b;$('metro').checked=false;events=[];out.sort((a,b)=>a[0]-b[0]);
         return{even:out.slice(1).every((x,i)=>Math.abs(x[0]-out[i][0]-(out[1][0]-out[0][0]))<.002),accents:out.filter(x=>x[1]).map(x=>x[0])}};0""")
    r = n2.evaluate("""()=>{const o={};for(const[m,body]of[['3/8','G/ | B3/2 | c d/ | G |]'],['7/8','C2 D3/2 | E2 F3/2 |]'],['9/8','C3/2 D3 | E3/2 F3 |]'],['4/4','C D E | F G A B | c |]'],['6/8','C3/2 D3/2 | E3 |]']]){S(body,m,60);const c=clicks(),bar=cur.meter;o[m]=c.even&&c.accents.length>2&&c.accents.slice(1).every((t,i)=>Math.abs(t-c.accents[i]-bar)<.002)}return o}""")
    check("metronome: even clicks, the accent on every bar line, in 3/8, 7/8, 9/8 and with a long pickup", all(r.values()))
    r = n2.evaluate("""()=>{const o=[];for(const b of['G | C D E F | G A B |]','C D E F | G4 |]','G | C D E F | G A B :| c | c B A G | C3 |]']){S(b);o.push(bars.map((_,i)=>nr(i)).join())}return o}""")
    check("bars: a pickup is not counted, a bar split by a repeat sign counts once", r == ["pickup,1,2", "1,2", "pickup,1,2,2,3,4"])
    r = n2.evaluate("""async()=>{S('C D E F |]','4/4',240,true);let n=0;const was=breath;breath=(...a)=>{n++;was(...a)};start(false);await new Promise(r=>setTimeout(r,300));$('loop').checked=false;for(let i=0;i<80&&playing;i++)await new Promise(r=>setTimeout(r,100));breath=was;return[n,playing]}""")
    check("loop switched off during the last round: no further round", r == [4, False])
    r = n2.evaluate("""()=>{const o=[];S('C D E F | G G |]','4/4',90,true);follow();hold(null,.2);for(const m of[60,62,64,65])pipe(m,.5);hold(67,1.1);for(const m of[60,62,64]){pipe(m,.5);o.push(pos)}waitStop();
        S('!trill!D2 E2 | G4 |]','4/4',60);follow();hold(null,.3);for(let i=0;i<20;i++){hold(62,.12);hold(64,.12)}o.push(pos);hold(62,.3);hold(64,.6);o.push(pos);waitStop();return o}""")
    check("follow mode: a missed repeated last note does not stop the next round; a trill may last as long as you like", r == [1, 2, 3, 1, 2])
    r = n2.evaluate("""()=>{const o=[];S('C D E F | G A B c |]');store.set(calKey('12','6'),'{}');follow();$('holes').value='6';$('holes').dispatchEvent(new Event('change'));o.push(!!wm,!$('w_ask').hidden);waitStop();$('holes').value='12';$('holes').dispatchEvent(new Event('change'));
        store.set('long-12-67','8.7');tm.target=67;$('t_oct').value='12';o.push(longBest());$('holes').value='6';o.push(longBest());$('holes').value='12';return o}""")
    check("another number of holes: follow mode asks for the calibration, records stay apart", r == [False, True, 8.7, 0])
    r = n2.evaluate("""()=>{const enc=s=>Uint8Array.from(s,c=>c.charCodeAt(0)).buffer,o=[songText(enc('T:F\xfcr')),songText(new TextEncoder().encode('T:Für').buffer)];
        addSongs('X:1\\nT:Twin\\nK:C\\nC2|]\\n\\nX:2\\nT:Twin\\nK:C\\nD2|]\\n');addSongs('T:NoX\\nK:C\\nE2|]\\n');o.push(SONGS.filter(s=>/^(Twin|NoX)/.test(s.title)).map(s=>s.title).join());
        let b;const d=download;download=(n,x)=>b=x;$('backup').onclick();download=d;o.push(splitTunes(b).length===SONGS.length);return o}""")
    check("song files: old encodings are read, versions with one title are kept, the backup holds every song", r == ["T:Für", "T:Für", "Twin,Twin (2),NoX", True])
    r = n2.evaluate("""()=>{const play=(f,d)=>{let t=0;return d.map((x,i)=>{const n={m:60+i%5,on:t,off:t+x*f*.9};t+=x*f;return n})},d=[2,1,1,3,1,2,2,4,1,1,2].concat([2,1,1,3,1,2,2,4,1,1,2]),len=s=>readBars('X:1\\nL:1/8\\nK:C\\n'+s).bars.flat();
        unit='1/8';const o=[1,1.06,.94].map(f=>{const r=len(transcribe(play(.5*f,d.map(x=>x*2)),{tempo:60,meter:4,key:'C'})),out=[];for(let i=0;i<r.length;i++){if(r[i].midi===null)continue;let x=r[i].d;while(r[i].tie)x+=r[++i].d;out.push(x*2)}return out.slice(0,-1).join()===d.map(x=>x*2).slice(0,-1).join()});
        rec={notes:play(2/3,[1,1,1]),base:'C2 D2 E2 F2 | G2 A2'};openEditor(null);const x=recText();rec.base='C2 D2 E2 F2';const y=recText();rec=null;$('editor').close();return[...o,x,y]}""")
    check("playing in: note lengths follow the player's tempo, an open bar is continued", r[:3] == [True] * 3 and "G2 A2 C2 ^C2 |" in r[3] and "F2 |\n" in r[4])
    r = n2.evaluate("""()=>{const o=[];const go=(body,rt)=>{S(body,'4/4',90);follow();hold(null,.3)};
        go('C D E F | G A B c |]');for(const m of[60,62,64,65])pipe(m,.5);const at=pos;for(const m of[67,69,71])for(let t=0;t<.5;t+=.034)waitStep(440*2**((m-57)/12),t<.44?.004:0,.034,.004);o.push(pos===at);pipe(67,.5);o.push(pos===at+1);waitStop();
        go('C D E F | G A B c |]');hold(null,5);o.push(/^Hardly/.test($('w_msg').textContent));pipe(60,.5);hold(null,.1);o.push(!/^Hardly/.test($('w_msg').textContent));hold(null,6);o.push(!/^Hardly/.test($('w_msg').textContent));waitStop();
        const x=Float32Array.from({length:4096},(_,i)=>.2*Math.sin(2*Math.PI*3839*i/48000));o.push(Math.abs(detectPitch(x,48000)-3839)<20);return o}""")
    check("follow mode: somebody else's soft melody does not move it, a silent microphone is named, very high notes", r == [True] * 6)
    r = n2.evaluate("""()=>{const o=[],A='C D E F|G A G E|c B A G|F E D C|',B='c d e f|g f e d|c A B G|c B c A|',play=(l,s=.5)=>{for(const m of l)pipe(m,s)},ms=(a,b)=>seq().slice(a,b).map(i=>flat[i].midi);
        S(A+B+A.slice(0,-1)+'|]');follow();hold(null,.3);play(ms(0,20));play([ms(20,21)[0]+1]);hold(null,2);play(ms(4,9));o.push(pos);waitStop();          // a slip, a pause, back to bar 2
        S(A+B+A.slice(0,-1)+'|]');follow();hold(null,.3);play(ms(0,16));play(ms(17,18));play(ms(19,24));o.push(pos);play(ms(24,34));o.push(pos);waitStop();   // two notes left out; the opening comes again at the end
        S(A+B+A.slice(0,-1)+'|]');follow();hold(null,.3);play(ms(0,12));hold(null,2);pos=32;waitMoved(true);play(ms(32,37));o.push(pos);waitStop();       // another place chosen after a pause
        return o}""")
    check("follow mode: knows the place: back after a slip, no wrong jump to a repeated phrase, a chosen place stays", r == [9, 24, 34, 37])
    r = n2.evaluate("""()=>{const o=[];for(const b of ['|: C D E F |1 G4 :|2 c4 :|3 d4 || A4 |]','|: C4 |1,3 D4 :|2,4 E4 :| F4 |]','|: C4 |1 D4 :|2 E4 |]','|: C4 :| D4 |]']){S(b);o.push(playOrder(bars,null).join(''))}return o}""")
    check("repeats: third ending, endings for several rounds", r == ["0102034", "010201023", "0102", "001"])
    r = n2.evaluate("""()=>{const o=[];S('C D E F G A|c d e|c B A G F E D C|]','none');const t=cur.abc;o.push([nr(0),nr(1),nr(2)].join(),problems(cur,readBars(t)).length);
        addSongs('X:1\\nT:'+'Donau'.repeat(24)+'\\nM:4/4\\nL:1/4\\nK:C\\nCDEF|]\\n');loadSong(SONGS.length-1);o.push(document.documentElement.scrollWidth<=innerWidth);
        openEditor(null);$('f_title').value='My jig';$('f_body').value='X:1\\nT:Other\\nM:6/8\\nL:1/8\\nK:G\\nGAB cBA|]\\n\\nX:2\\nT:Two\\nK:C\\nC|]\\n';preview();
        o.push($('f_title').value,$('f_body').value.trim(),$('f_key').value,/2 tunes/.test($('emsg').textContent));clean=editorText();$('editor').close();return o}""")
    check("no meter: bars as written; long titles break; a pasted tune fills the fields", r == ["1,2,3", 0, True, "My jig", "GAB cBA|]", "G", True])
    r = n2.evaluate("""()=>{const o=[],N=(b,m,f)=>barNumbers(readBars('X:1\\nL:1/4\\nM:4/4\\nK:C\\n'+b).bars,4,f).join();
        o.push(N('G|CDEF|GABc|]',4,5)==='4,5,6'&&N('G|CDEF|GABc|]',4,1)==='0,1,2'&&N('CDEF|GABc|]',4,5)==='5,6');
        o.push(readBars('X:1\\nL:1/4\\nM:4/4\\nK:C\\n^F-z3|F4|]').bars[1][0].midi===65);
        const q=t=>'X:1\\nT:Reel\\n%%oca:title_de Tanz\\nM:4/4\\nL:1/4\\nK:C\\n'+t+'\\n';
        addSongs(q('CDEF|]')+'\\n'+q('GABc|]'));const two=SONGS.filter(s=>/^Reel/.test(s.title));o.push(two.length===2&&two.some(s=>s.title==='Reel (2)'&&s.title_de==='Tanz (2)'));
        o.push(replacedBy([q('CDEF|]')+'\\n'+q('cBAG|]')]).length===1);
        openEditor(parseSong('X:1\\nT:Old\\n%%oca:builtin 1\\n%%oca:note mine\\nM:4/4\\nL:1/4\\nK:C\\nCDEF|]\\n'));o.push(!/builtin/.test(editorText()));
        remember();$('f_body').value='X:1\\nT:New\\nM:3/4\\nL:1/4\\nK:G\\nGAB|]';preview();o.push(/%%oca:note mine/.test(editorText())&&/^K:G/m.test(editorText()));
        $('f_body').value='T:Foo\\nM:3/4\\nK:';preview();o.push(/^T:Foo/.test($('f_body').value));clean=editorText();$('editor').close();return o}""")
    check("bar numbers, tie before a rest, numbered versions, editing built-in songs, pasting keeps notes", r == [True] * 7)
    r = n2.evaluate("""()=>{const o=[];addSongs('X:1\\nT:Mine\\nC:Me\\n%%oca:tip one\\n%%oca:note secret\\nM:3/4\\nL:1/4\\nQ:1/4=80\\nK:F\\nFGA|Bcd|]\\n');const s=SONGS.find(s=>s.title==='Mine');openEditor(s);const a=editorText(),put=t=>{remember();$('f_body').value=t;preview()};
        put('X:1\\nT:Jig\\nC:Trad\\nM:6/8\\nL:1/8\\nK:G\\nGAB c2B|]');const b=editorText();undo();o.push(b!==a,editorText()===a);redo();o.push(editorText()===b);undo();
        put('T:Typed\\nK:D\\n'+$('f_body').value);o.push(editorText()===a.replace('K:F','K:D'));undo();put('FGA|\\nX:9\\nT:In\\nGAB|]');o.push(splitTunes(editorText()).length===1);undo();
        const n=$('f_level').options.length;openEditor(null);openEditor(s);o.push($('f_level').options.length===n);clean=editorText();$('editor').close();
        addSongs('X:1\\nT:Chant\\nL:1/4\\nK:C\\nCDEFG|AGFEDC|C4|]\\n');loadSong(SONGS.findIndex(s=>s.title==='Chant'));o.push(cur.free&&!problems(cur,readBars(cur.abc)).length);openEditor(cur);o.push(/M:none/.test(editorText()));clean=editorText();$('editor').close();return o}""")
    check("editor: undo brings back what a pasted tune changed; typed lines change only what they name; no meter stays", r == [True] * 8)
    r = n2.evaluate("""()=>{S(Array(24).fill('C D E F').join('|')+'|]');follow();hold(61,.5);const lines=document.querySelectorAll('#score .abcjs-staff-wrapper').length;dispatchEvent(new Event('beforeprint'));const box=$('printsheet'),n=box.querySelectorAll('svg[viewBox]').length;
        const o=[n>1,n>=lines/2,box.querySelector('.now,.wrong,.miss,.dur,.hit,#cursor')===null,!!wm];dispatchEvent(new Event('afterprint'));o.push(!$('printsheet'),$('score').querySelector('svg')!==null);return o}""")
    check("Ctrl+P: one picture per staff line, without the marks of the run, which goes on", r == [True] * 6)
    n2.evaluate("document.activeElement.blur()"); n2.keyboard.press("Space"); r = [n2.evaluate("[!!wm,playing]")]; n2.evaluate("waitStop();jump(3)"); n2.keyboard.press("Alt+ArrowLeft"); r.append(n2.evaluate("pos"))
    check("keys: Space does not end follow mode, Alt+arrow is left to the browser", r == [[True, False], 3])
    r = n2.evaluate("""()=>{const meas={[FULL8]:60,bcdefst:62,cdefst:64};const a=ownCal(meas,{}),b=ownCal(meas,{69:FULL8});return['69'in b,Object.keys(a).every(k=>a[k]===b[k])]}""")
    check("8 holes: a fingering set to another note leaves the calibration alone", r == [False, True])
    r = n2.evaluate("""()=>{const o=[];S('C D E F | G2 A2 | c d e c | G4 |]');follow();hold(null,.2);for(const m of[60,62,64,65,67])pipe(m,.5);hold(null,2);for(const m of[60,62,64,65])pipe(m,.5);o.push(pos);
        for(const m of[67,69])pipe(m,1);o.push(pos);hold(72,.2);$('w_back').onclick();hold(72,.4);o.push(pos,wm.missed);waitStop();
        S('C D E F | C D E F | G A B c |]');follow();hold(null,.2);for(const m of[60,62,64,65])pipe(m,.5);hold(null,2);for(const m of[60,62,64,65])pipe(m,.5);o.push(pos);hold(67,.3);waitStop();
        S('C D E F | C4 |]');follow();hold(null,.2);pipe(60,.5);hold(62,.3);setCursor(1);waitMoved(true);hold(62,.5);o.push(pos);hold(null,.06);hold(62,.3);o.push(pos);waitStop();return o}""")
    check("follow mode: goes back with the player after a pause, not when a part is repeated; a tone still sounding does not count after a jump", r == [4, 6, 0, False, 8, 1, 2])
    r = n2.evaluate("""()=>{const o=[];S('[GEC]2 [CEG]2 | {d}[AFD]4 |]');o.push(flat.map(n=>n.midi).join(),new Set(flat.slice(0,2).map(n=>n.step)).size);
        o.push(ornamentAbc('X:1\\nL:1/4\\nK:C\\nC y D E|\\n',2,'trill').split('\\n')[3]);
        S('C D E F|A4|A4|A4|\\nx4|x4|x4|x4|\\nG A B c|]');o.push(new Set(flat.map(n=>lineOf(n.el))).size);
        o.push(parseSong('X:1\\nT:L\\nQ:"Largo"\\nK:C\\nC|').q);return o}""")
    check("chords: the top note counts in any order; spacers, lines of invisible rests and a tempo in words are kept apart", r == ["67,67,69", 1, 'C y D !trill!E|', 3, 'Q:"Largo"'])
    r = n2.evaluate("""()=>{const o=[],say=confirm;let asked=0;confirm=()=>{asked++;return false};S('C D E F |]');ornShow(ornamentAbc(cur.abc,1,'trill'));openEditor(null);$('f_title').value='Other';$('f_body').value='C4 |]';$('esave').onclick();o.push(asked,!!cur.from,$('editor').open);$('editor').close();
        confirm=()=>true;loadSong(SONGS.findIndex(s=>s.title==='Case'));$('bpm').value=80;keepTempo();openEditor(cur);$('f_tempo').value=60;$('esave').onclick();confirm=say;o.push(cur.tempo,+$('bpm').value);return o}""")
    check("editor: unsaved ornaments are asked about; a tempo typed in the editor counts", r == [1, True, True, 60, 60])
    r = n2.evaluate("""()=>{const raw=store.get('userSongs'),n=userTexts().length,o=[];store.set('userSongs',raw.slice(0,-5));o.push(userTexts().length===n-1,store.get('userSongs-damaged')===raw.slice(0,-5));store.set('userSongs',raw);
        const old=BUILTIN[0].replace(/^(X:.*)$/m,'$1\\n%%oca:tip old');let b;const d=download;download=(n,x)=>b=x;$('backup').onclick();download=d;const before=userTexts().length;
        const k=SONGS.filter(s=>s.user).length;addSongs(b.replaceAll('%%oca:builtin 1\\n','%%oca:builtin 1\\n%%oca:tip old\\n'));o.push(SONGS.filter(s=>s.user).length===k,!SONGS.some(s=>s.text.includes('oca:builtin')||s.tips.includes('old')));return o}""")
    check("damaged storage gives back the whole songs; an older backup does not bring back older versions of the app's own songs", r == [True] * 4)
    n2.evaluate("$('pick').click()"); n2.focus("#songs .song:nth-child(3) .fav"); n2.keyboard.press("Space")
    check("library: the keyboard stays on the heart that was switched", n2.evaluate("document.activeElement===document.querySelectorAll('#songs .fav')[2]"))
    r = n2.evaluate("""()=>{$('lib').close();$('under').checked=false;S('C D E F | '.repeat(24)+'|]');return document.querySelectorAll('#score .abcjs-staff-wrapper').length}""")
    check("a melody written on one line is broken into several", r > 3)
    n2.close()

    # --- calibrations: one instrument everywhere, saved list, file ---
    cl = browser.new_page()
    cl.on("pageerror", lambda e: errors.append(str(e)))
    asked = []
    cl.on("dialog", lambda d: (asked.append(d.message), d.accept("My <b>alto</b>") if d.type == "prompt" else d.accept()))
    cl.goto(URL)
    cl.evaluate("""window.calPlay=(c,g)=>{const oct=+$('t_oct').value;tm.running=true;calBegin();for(const[m,o]of[[60,c],[67,g]]){for(let i=0;i<50;i++)calStep(440*2**((m+o+oct-69)/12),.04);for(let i=0;i<12;i++)calStep(null,.04)}calEnd();$('tuner').close()};0""")
    r = cl.evaluate("""(()=>{const before=$('c_info').textContent;$('test').click();document.querySelector('[data-mode=cal]').click();$('t_oct').value='12';$('t_oct').dispatchEvent(new Event('change'));
        calPlay(.1,0);$('wait').click();const a=[$('oct').value,$('w_ask').hidden,$('w_cal_').textContent,$('c_info').textContent.startsWith('C +10'),before.startsWith('No calibration')];waitStop();return a})()""")
    check("calibration: the ocarina chosen while calibrating is used everywhere", r == ["12", True, "Calibration: C alto", True, True])
    cl.evaluate("""$('c_new').onclick();calPlay(-.2,-.2)"""); cl.evaluate("$('c_ren').onclick()")
    r = cl.evaluate("""(()=>{const names=()=>[...$('c_sel').options].map(o=>o.text.split(' · ')[0]),out=[names(),calLoad(12)[60]];$('c_sel').selectedIndex=1;$('c_sel').onchange();out.push(calLoad(12)[60]);
        $('c_sel').selectedIndex=0;$('c_sel').onchange();out.push(isCal(12),calList().length);$('c_sel').selectedIndex=1;$('c_sel').onchange();return out})()""")
    check("calibration: several can be kept, named, switched and turned off", r == [["none", "C alto", "My <b>alto</b>"], -0.2, 0.1, False, 2])
    r = cl.evaluate("""(()=>{const out=[],go=(g,b)=>{$('calopen').click();const oct=+$('t_oct').value;tm.running=true;calBegin();for(const[m,o]of[[60,g],[67,g]]){for(let i=0;i<50;i++)calStep(440*2**((m+o+oct-69)/12),.04);for(let i=0;i<12;i++)calStep(null,.04)}
          $('t_start').click();const open=!$('t_done').hidden&&$('t_live').hidden;if(b)$(b).click();out.push([open,calLoad(12)[60],calList().length,$('t_over').hidden&&!$('t_ok').hidden]);$('tuner').close()};
        const keep=calList(),id=calActive(12).id;go(.3,'t_drop');go(.3,null);go(.3,'t_asnew');out.push(calActive(12).name);store.set('cals',JSON.stringify(keep));calUse(12,keep.find(e=>e.id===id));calPanel();
        $('calopen').click();out.push(micStarting,$('t_done').hidden,$('t_live').hidden);$('tuner').close();return out})()""")
    check("calibration: discarding or closing keeps the old one, a new one is added", r == [[True, 0.1, 2, True], [True, 0.1, 2, False], [True, 0.3, 3, True], "C alto 2", True, True, False])
    with cl.expect_download() as d:
        cl.evaluate("$('c_save').onclick()")
    saved = pathlib.Path(d.value.path()).read_bytes()
    cl.reload()
    check("calibration: still in use after a reload", cl.evaluate("[calLoad(12)[60],$('c_sel').selectedIndex]") == [0.1, 1])
    cl.evaluate("localStorage.clear()"); cl.reload()
    load = lambda data: (cl.set_input_files("#c_file", files=[{"name": "c.json", "mimeType": "application/json", "buffer": data}]), cl.wait_for_timeout(200))
    load(saved)
    check("calibration: a file brings them back", cl.evaluate("calList().map(e=>[e.name,e.cal[60]])") == [["C alto", 0.1], ["My <b>alto</b>", -0.2]])
    load(saved)
    load(b'{"ocflow":"calibrations","cals":[{"name":"x","oct":"12","cal":{"60":"<img>"}},{"name":"y","oct":"99","cal":{"60":0}},{"name":"z","oct":"12","cal":{"60":1e9}},null]}')
    load(b"X:1")
    check("calibration: loading twice adds nothing, bad files are refused", cl.evaluate("calList().length") == 2 and sum("No calibrations" in a for a in asked) == 2)
    one = b'{"ocflow":"calibrations","version":1,"cals":[{"name":"Solo","oct":"19","six":false,"cal":{"60":0.3,"67":0.2},"at":"2027-01-01"}]}'
    load(one)
    check("calibration: a single one is used right away, with its ocarina", cl.evaluate("[$('oct').value,calLoad(19)[60],calActive(19).name]") == ["19", 0.3, "Solo"])
    cl.evaluate("localStorage.clear();store.set('cal-5','{\"60\":0.2}')"); cl.reload()
    check("calibration: one from an older version is taken over", cl.evaluate("[calActive(5).name,calLoad(5)[60]]") == ["F4 Tenor", 0.2])
    cl.evaluate("calUse(5,null)"); cl.reload()
    check("calibration: turned off stays off", not cl.evaluate("isCal(5)"))
    cl.close()

    # --- 8-hole ocarina: its notes come from playing it in ---
    ei = browser.new_page(viewport={"width": 1280, "height": 800})
    ei.on("pageerror", lambda e: errors.append(str(e)))
    ei.on("dialog", lambda d: d.accept())
    ei.goto(URL)
    # A simulated ocarina: open holes add up, a little less the more are open; the breath is off by up to 6 cents
    ei.evaluate("""window.hz=p=>440*2**((p-69)/12);window.sim=(low=74.35,k=.02)=>{let s=7;const area={a:.6,b:.7,c:.25,d:.45,e:.5,f:.2,s:.5,t:.4};
        return c=>{s=(s*16807)%2147483647;const o=[...FULL8].reduce((x,h)=>x+(c.includes(h)?0:area[h]),0);return low+6*Math.log2(1+o*(1-k*o))+(s/2147483647-.5)*.12}};
        window.blow=p=>{for(let i=0;i<45&&!ms.wait;i++)tunerStep(hz(p),.04);for(let i=0;i<12&&tm.running;i++)tunerStep(null,.04)};
        window.playIn=(pitch,max=80)=>{const seen=[];while(tm.running&&seen.length<max){seen.push(ms.now.c);blow(pitch(ms.now.c))}return seen};
        window.P=sim();window.holes=v=>{$('holes').value=v;$('holes').dispatchEvent(new Event('change'))};0""")
    r = ei.evaluate("""(()=>{$('under').checked=true;const was=$('oct').value;holes('8');const a=[document.querySelectorAll('.ug,#score .out').length,$('range').textContent.includes('does not know')];
        calSkipped=true;$('wait').click();a.push(!$('w_ask').hidden,$('w_nocal').hidden);$('wait').click();calSkipped=false;$('test').click();
        a.push(tm.mode,[...$('t_modes').children].filter(b=>!b.disabled).length);return a})()""")
    # the lowest note blown half a semitone sharp: the row is still the scale C D E F G A Bb B C. Saved by an older version, hand-set fingerings move along
    scale = ei.evaluate("""(()=>{const p=[77.55,79.4,81.19,82.27,84.01,85.97,86.98,87.73,88.83],meas=Object.fromEntries(ROW8.map((c,n)=>[c,p[n]])),g=ownGrips(meas),e={name:'x',holes:8,oct:'18.00',meas,pick:{62:'abcdefs'}};
        return[ROW8.map(c=>+Object.keys(g).find(m=>g[m].c===c)),ownValid(e),e.pick,ownValid(e)&&e.pick,ownText(e).startsWith('F5 to F6')]})()""")
    check("8 holes: opening one hole after the other gives the scale, also with a sharp lowest note", scale == [[60, 62, 64, 65, 67, 69, 70, 71, 72], True, {"63": "abcdefs"}, {"63": "abcdefs"}, True])
    check("8 holes: nothing is claimed before it is played in", r == [0, True, True, True, "cal", 1])
    r = ei.evaluate("""(()=>{begin();const seen=playIn(P),rows=ownGrips(ms.meas,ms.pick),sure=Object.values(rows).filter(r=>r.sure).length,all=Object.keys(rows).length;
        const off=Object.entries(rows).map(([m,r])=>Math.abs(P(r.c)-74.35+60-m));
        const given=ROW8.every((c,n)=>Object.values(rows).some(r=>r.c===c&&r.sure)||crowded(ms.meas).includes(n)&&$('t_dmsg').textContent.includes('left out: hole'));
        return [seen.length,seen.join()===['abcdefst','abcefst','abcfst','abcst','bcst','cst','st','s',''].join()&&given,all>12&&sure<all,Math.max(...off)<.8,Object.values(COVER).filter(c=>c.includes('?')).length===all-sure,document.querySelectorAll('#t_own .unsure').length===all-sure,$('t_done').hidden,(+$('oct').value-14.35).toFixed(1)]})()""")
    check("8 holes: the basic row opens hole after hole, notes between are calculated and marked", r[:7] == [9, True, True, True, True, True, False] and abs(float(r[7])) < .5)
    r = ei.evaluate("""(()=>{const meas={};for(const c of[FULL8,...[...FULL8].map(h=>toggled(FULL8,h)),'st'])meas[c]=P(c);const e={name:'old',holes:8,meas,pick:{}},ok=ownValid(e),g=Object.values(ownGrips(meas));
        return [ok,g.filter(r=>ROW8.includes(r.c)).length>6,g.filter(r=>ROW8.includes(r.c)&&r.sure).length]})()""")
    check("8 holes: a calibration with single open holes still works, the rest of the row is calculated", r == [True, True, 3])
    r = ei.evaluate("""(()=>{msPlan={round:'notes',queue:[],total:9};begin();const n=playIn(P).length,rows=Object.entries(ownGrips(ms.meas,ms.pick));
        const a=[n<25,rows.every(([m,r])=>r.sure),rows.every(([m,r])=>Math.abs(P(r.c)-tuning(ms.meas)-m)<.6),Object.values(COVER).every(c=>!c.includes('?')),$('t_more').hidden];$('t_ok').click();return a})()""")
    check("8 holes: playing in the calculated ones settles them", r == [True] * 5)
    # the sheet as a PDF: calculated fingerings keep their dashes, before calibrating nothing is marked as unplayable
    r = ei.evaluate("""(()=>{const ops=()=>pdfPages(withPaperSheet(pdfLines),900,1).pages.flat().join(' '),a=[/\\] 0 d /.test(ops())],was=COVER;
        COVER=Object.fromEntries(Object.entries(was).map(([m,c])=>[m,c+'?']));show();a.push(/\\] 0 d /.test(ops()));COVER={};a.push(withPaperSheet(s=>s.querySelectorAll('.out,.ug').length));COVER=was;show();return a})()""")
    check("8 holes: the PDF draws measured and calculated fingerings", r == [False, True, 0])
    ei.reload()
    r = ei.evaluate("[$('holes').value,calFor('').length,Object.keys(COVER).length>12,isCal(''),$('oct').closest('label').hidden]")
    check("8 holes: still there after a reload", r == ["8", 1, True, True, True])
    ei.evaluate("""window.hz=p=>440*2**((p-69)/12);window.blow=p=>{for(let i=0;i<45&&!ms.wait;i++)tunerStep(hz(p),.04);for(let i=0;i<12&&tm.running;i++)tunerStep(null,.04)};
        window.P=c=>calActive().meas[c];window.holes=v=>{$('holes').value=v;$('holes').dispatchEvent(new Event('change'))};0""")
    r = ei.evaluate("""(()=>{loadSong(SONGS.findIndex(s=>s.title==='All My Little Ducklings'));transpose(0);setSel(0,5);pos=0;wm={close(){}};$('loop').checked=false;waitBegin();const list=[...new Set(seq())].map(i=>flat[i].midi);
        for(const m of list){if(!wm)break;for(let i=0;i<8;i++)waitStep(hz(P(COVER[m])),.2,.04);for(let i=0;i<3;i++)waitStep(null,0,.04,0)}for(let i=0;i<8;i++)waitStep(null,0,.04,0);
        const a=[!wm,$('w_msg').textContent.includes(`${list.length} first time`)];waitStop();sel=null;transpose(12);a.push(document.querySelectorAll('#score .out').length===bad(12).length&&bad(12).length>0,
          flat.filter(n=>n.midi!==null&&COVER[n.midi+12]===undefined).length===bad(12).length);transpose(0);return a})()""")
    check("8 holes: follow mode knows its notes, unplayable ones are marked", r == [True] * 4)
    r = ei.evaluate("""(()=>{const a=[];$('calopen').click();a.push(micStarting,document.querySelectorAll('#t_own .grip').length>12);
        const was=COVER[64],tap=(m,h)=>document.querySelector(`#t_own [data-m="${m}"] circle[data-h="${h}"]`).dispatchEvent(new MouseEvent('click',{bubbles:true}));
        tap(64,'f');a.push(COVER[64].replace('?','')===toggled(was,'f'));msPlan={round:'one',queue:[{c:ms.pick[64],m:64}]};const low=ms.meas[FULL8];begin();blow(low+9);blow(low+9);
        a.push(tm.running,COVER[64]===was,$('t_dmsg').textContent.includes('was not kept'));$('tuner').close();return a})()""")
    check("8 holes: a fingering changed by hand; one that sounds like another note is not kept", r == [False, True, True, False, True, True])
    r = ei.evaluate("""(()=>{const keep=JSON.stringify(calActive().meas),low=74.35,a=[];$('calopen').click();msPlan=null;begin();blow(low+.6);const first=ms.now.c;blow(low+.2);a.push(ms.now.c===FULL8,!$('t_why').hidden);
        blow(low);a.push(ms.now.c===first,ms.meas[FULL8]===low);blow(low);a.push(ms.now.c===first);blow(low+2);a.push(ms.now.c!==first);$('t_again').click();a.push(ms.now.c===first);blow(low+2);
        $('t_skip').click();calEnd();a.push(!$('t_over').hidden,JSON.stringify(calActive().meas)===keep,Object.values(ownGrips(ms.meas,{})).every(r=>!/NaN/.test(r.off)));$('t_drop').click();a.push(calList().length);$('tuner').close();return a})()""")
    check("8 holes: a leaky first note is asked again, nothing is replaced unasked", r == [True] * 10 + [1])
    with ei.expect_download() as d:
        ei.evaluate("$('c_save').onclick()")
    saved = pathlib.Path(d.value.path()).read_bytes()
    r = ei.evaluate("""(()=>{holes('12');const a=[$('oct').value,$('oct').options.length,HI,isCal($('oct').value),COVER===COVER12,$('oct').closest('label').hidden];return a})()""")
    check("8 holes: back to 12 holes, everything as before", r == ["7", 5, 79, False, True, False])
    ei.evaluate("localStorage.clear()"); ei.reload()
    send = lambda data: (ei.set_input_files("#c_file", files=[{"name": "c.json", "mimeType": "application/json", "buffer": data}]), ei.wait_for_timeout(200))
    send(b'{"ocflow":"calibrations","cals":[{"name":"x","holes":8,"oct":"1","cal":{"60":0},"pick":{},"meas":{"abcdefst":"<img>"}},{"name":"y","holes":8,"pick":{"61":"<img>"},"meas":{"abcdefst":74}},{"name":"z","holes":8,"pick":{}}]}')
    none = ei.evaluate("calList().length")
    send(saved); send(saved)
    check("8 holes: saved to and loaded from a file, bad ones are refused", [none] + ei.evaluate("[calList().length,$('holes').value,Object.keys(COVER).length>12]") == [0, 1, "8", True])
    ei.evaluate("$('c_del').onclick()")
    check("8 holes: deleting it forgets its fingerings", ei.evaluate("[calList().length,Object.keys(COVER).length,unmeasured()]") == [0, 0, True])
    ei.set_viewport_size({"width": 1280, "height": 600})
    r = ei.evaluate("""(()=>{$('test').click();begin();tm.why='x '.repeat(60);msAsk();const d=$('tuner');const a=d.scrollHeight<=d.clientHeight;tunerStop();d.close();return a})()""")
    check("8 holes: playing in fits into a small window", r)
    ei.close()

    # --- follow mode: its window keeps its height ---
    for lang, size in (("en-US", (1490, 800)), ("de-DE", (1490, 800)), ("de-DE", (1000, 800)), ("en-US", (360, 740)), ("de-DE", (360, 740)), ("de-DE", (852, 393))):
        hb = browser.new_page(viewport={"width": size[0], "height": size[1]}, locale=lang)
        hb.on("pageerror", lambda e: errors.append(str(e)))
        hb.goto(URL)
        r = hb.evaluate("""(()=>{const h=new Set(),cut=[],see=n=>{h.add($('transport').offsetHeight);const b=$('waitbar').getBoundingClientRect();if($('w_msg').getBoundingClientRect().bottom>$('w_msg').parentNode.getBoundingClientRect().bottom+.5||$('w_note').scrollWidth>$('w_note').clientWidth+1||[...$('waitbar').querySelectorAll('button,#w_msg,#w_note')].some(e=>{const r=e.getBoundingClientRect();return r.width&&(r.bottom>b.bottom+.5||r.top<b.top-.5)}))cut.push(n)};
            waitAsk();see('ask');waitAskOff();store.set(calKey($('oct').value),'{"60":0}');$('waitbar').hidden=false;$('wait').setAttribute('aria-pressed',true);$('w_note').textContent=$('w_grip').innerHTML='';see('start');wm={};waitBegin();see('play');
            $('w_tempo').textContent=T('your tempo: {n} BPM',{n:120});for(const t of ["Hardly any sound arrives. Check the microphone.","Much softer than before. Play a little louder.","No fingering: skip it or change the key.","Last note: hold it."]){$('w_msg').textContent=T(t);see(t)}$('w_note').textContent=nname(78);see('long note');
            Object.assign(wm,{done:156,t:212,first:120,hard:{78:12,75:11,73:10},joined:12,rated:150,inTime:110,cur:null,tuned:Array.from({length:9},(_,i)=>({i,v:-.52}))});waitFinish();see('report');const bar=$('waitbar').getBoundingClientRect();return[h.size,cut,bar.height<=60,innerWidth<1400||bar.top<$('play').getBoundingClientRect().bottom]})()""")
        check(f"follow mode: its window is one flat line of the same height, beside the playback bar where there is room ({lang}, {size[0]})", r == [1, [], True, True])
        hb.close()

    # --- follow mode: the line being played stands at the top ---
    for size in ((1280, 800), (393, 852), (852, 393)):
        lt = browser.new_page(viewport={"width": size[0], "height": size[1]}, reduced_motion="reduce")
        lt.on("pageerror", lambda e: errors.append(str(e)))
        lt.goto(URL)
        r = lt.evaluate("""(()=>{addSongs('X:1\\nT:Lines\\nM:4/4\\nL:1/4\\nK:C\\n|: '+'C D E F | G A B c | '.repeat(9)+'|1 C4 :|2 D4 |]\\n');loadSong(SONGS.findIndex(s=>s.title==='Lines'));$('under').checked=true;redraw();$('loop').checked=true;$('waitbar').hidden=false;wm={};$('wait').setAttribute('aria-pressed',true);waitBegin();
            const line=()=>waitNote().el.closest('.abcjs-staff-wrapper'),all=[...new Set(flat.map(n=>n.el.closest('.abcjs-staff-wrapper')))],seen=new Set,at=new Set,bad=[];
            for(let k=0;k<seq().length+1;k++){const l=line(),bar=$('transport').getBoundingClientRect().bottom,low=innerHeight-$('bottom').offsetHeight,y=l.querySelector('.abcjs-top-line').getBoundingClientRect().top-bar,next=all[all.indexOf(l)+1];
              seen.add(l);at.add(Math.round(y/4));if(y<5||y>60||next&&next.querySelector('.abcjs-top-line').getBoundingClientRect().bottom>low)bad.push([pos,y]);waitAdvance(true)}
            waitStop();return[seen.size===all.length&&all.length>2,at.size<=2,bad]})()""")
        check(f"follow mode: the line being played stands at the top, the next one is in sight ({size[0]})", r == [True, True, []])
        lt.close()

    # --- follow mode: back to the start, note lengths can be hidden ---
    fb = browser.new_page()
    fb.on("pageerror", lambda e: errors.append(str(e)))
    fb.goto(URL)
    r = fb.evaluate("""(()=>{$('waitbar').hidden=false;wm={close(){}};pos=0;waitBegin();waitAdvance();waitAdvance();$('w_back').click();const a=[pos===waitFrom(0),wm.done];
        setSel(3,6);pos=2;$('w_back').click();a.push(curNote()===3);$('w_len').click();a.push(document.body.classList.contains('nolen'),localStorage.getItem('wlen'));waitStop();return a})()""")
    check("follow mode: back to the start of piece or selection", r[:3] == [True, 0, True])
    check("follow mode: note lengths can be switched off", r[3:] == [True, "0"])
    fb.close()

    # --- tuner: pitch curve ---
    pg = browser.new_page()
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto(URL)
    r = pg.evaluate("""(()=>{$('tuner').showModal();tm={mode:'free',running:true,recent:[],quiet:0};const hz=m=>440*2**((m+ +$('t_oct').value-69)/12),
        run=(m,k)=>{for(let i=0;i<k;i++)tunerStep(m?hz(m):null,.05)};run(60,10);run(0,3);run(67,10);
        const d=$('t_graph').querySelector('path').getAttribute('d'),a=[d.split('M').length-1,$('t_graph').textContent.includes('G')];run(67,400);a.push(tm.graph.length<=202);return a})()""")
    check("tuner: pitch curve with a gap at silence, keeps the last 10 s", r == [2, True, True])
    r = pg.evaluate("""(()=>{tm={mode:'free',running:false};tunerUi();const n=()=>$('t_graph').querySelectorAll('line').length,a=[n()>20];tm.running=true;tm.recent=[];tm.quiet=0;
        tunerStep(440*2**((79+ +$('t_oct').value-69)/12),.05);tunerStep(null,.05);a.push($('t_graph').querySelector('path').getAttribute('d'));return a})()""")
    check("tuner: grid is there before any sound, a stray reading is not drawn", r == [True, ""])
    # Every exercise fits into a small window (1080p screen at 150 % zoom) while the microphone is on
    pg.set_viewport_size({"width": 1280, "height": 600})
    r = pg.evaluate("""['free','cal','long','quiz','measure'].filter(mode=>{document.querySelector(`[data-mode=${mode}]`).click();begin();
        $('t_mic').textContent='Microphone: '+'long name '.repeat(20);const d=$('tuner'),bad=d.scrollHeight>d.clientHeight||d.scrollWidth>d.clientWidth;tunerStop();return bad})""")
    check("tuner: no scrolling in a small window", r == [])
    r = pg.evaluate("""(()=>{document.querySelector('[data-mode=measure]').click();const run=()=>{begin();while(tm.running){tm.values=[tm.i*9-45,tm.i*9-38];finishNote();nextNote()}};
        store.set(calKey($('t_oct').value),'{"60":0.1,"67":-0.3,"72":-0.6}');run();run();const d=$('tuner');return [$('t_report').hidden,d.scrollHeight<=d.clientHeight]})()""")
    check("tuner: the report of the intonation check fits into a small window", r == [False, True])
    pg.evaluate("$('tuner').close()")
    # Lyrics: every syllable under its note, words do not touch; each note with its own syllable
    r = pg.evaluate("""(()=>{const body='CDEF GABc|cBAG FEDC|CDEF GABc|C8|]\\nw: '+'strength through '.repeat(12)+'end';
        addSongs('X:1\\nT:Crowded\\nM:4/4\\nL:1/8\\nK:C\\n'+body+'\\n');
        const text=[...document.querySelectorAll('#score .abcjs-lyric')].filter(e=>e.textContent.trim()),box=text.map(e=>e.getBBox()),x=head(els[0]).getBBox();
        const word=text.map(e=>{const t=e.textContent;return e.getSubStringLength(0,t.trimEnd().length)});
        const gaps=box.slice(1).map((b,i)=>Math.abs(b.y-box[i].y)<2?b.x-box[i].x-word[i]:99);
        return [text[0].textContent.trim(),Math.abs(box[0].x+box[0].width/2-x.x-x.width/2)<12,text.length,Math.min(...gaps)>3]})()""")
    check("lyrics: in place, and words on a crowded line do not touch", r == ["strength", True, 25, True])
    # Editor with everything open: preview works, the text field keeps its height, key labels fit
    r = pg.evaluate("""(()=>{openEditor(cur);$('eabc').click();$('emore').click();const a=[enotes.length,$('emsg').className,$('f_body').offsetHeight>60,
        [...$('keys').children].every(b=>b.scrollWidth<=b.clientWidth)];$('editor').close();return a})()""")
    check("editor: text field and keys are readable in a small window", r == [25, "", True, True])
    r = pg.evaluate("""(()=>{const shown=()=>[...document.querySelectorAll('.w_btns button')].filter(b=>b.offsetParent).map(b=>b.id).join();
        $('waitbar').hidden=false;wm={};$('wait').setAttribute('aria-pressed',true);waitBegin();const a=[shown()];waitFinish();a.push(shown());waitStop();return a})()""")
    check("follow mode: after a run only the close button is left", r == ["w_hear,w_len,w_back,w_skip,w_stop", "w_stop"])
    pg.close()

    # --- Ornaments: added by hand on the sheet, the song itself stays as it is ---
    op = browser.new_page(viewport={"width": 1200, "height": 900}, locale="en-US")
    op.on("pageerror", lambda e: errors.append(str(e)))
    op.goto(URL)
    op.set_default_timeout(5000)
    oe = op.evaluate
    r = oe("""(()=>{const main=a=>JSON.stringify(readBars(a).bars.map(b=>b.map(n=>[n.midi,n.d,n.tie,n.slur]))),bad=[];
        for(const s of SONGS){const n=readBars(s.abc).bars.flat();n.forEach((x,i)=>{if(x.midi===null)return;for(const k of[...OFFERED,null]){
          const t=parseSong(versionText(s,ornamentAbc(s.abc,i,k))),r=readBars(t.abc),y=r.bars.flat()[i],want=k?[k]:[];
          if(main(t.abc)!==main(s.abc)||r.warnings.length>readBars(s.abc).warnings.length||String(melodic(y))!==String(want)||k==='grace'&&y.grace[0]!==x.up||y.staccato!==x.staccato||t.tips.join()!==s.tips.join())bad.push([s.title,i,k])}})}return bad})()""")
    check("ornaments: every kind on every note, the melody stays", r == [])
    r = oe("""(()=>{trans=0;return[moving(67,69),moving(69,70),moving(60,62),moving(72,74),moving(76,77)]})()""")
    w = oe("""(()=>{const was=[cur,bars,els,flat,rects],out=[];for(const abc of['"^vib."C4 c4|c8|','"^vib."c4 !slide!E4|(C4 "^Vibrato"D4)|']){cur=parseSong('X:1\\nT:w\\nM:4/4\\nL:1/8\\nK:C\\n'+abc+'\\n');layout();
        for(const n of flat.filter(n=>n.vib)){const b=n.el.wave.getBBox(),h=head(n.el).getBBox(),x=flat[flat.indexOf(n)+1],r=x?head(x.el).getBBox().x:1e4,t=n.el.closest('.abcjs-staff-wrapper').querySelector('.abcjs-top-line').getBBox().y;out.push(b.width>40&&b.x+b.width<r&&b.y+b.height<h.y&&b.y>t-40)}
        out.push(document.querySelectorAll('#score .ornline').length,[...document.querySelectorAll('#score .abcjs-annotation')].some(t=>/vib/i.test(t.textContent)))}
        const items=withPaperSheet(svg=>svg.querySelectorAll('.ornline').length&&pdfLines(svg).length);[cur,bars,els,flat,rects]=was;redraw();return[...out,items>0]})()""")
    check("vibrato is a wavy line over its own note, a slide one clear stroke, also in the PDF", w == [True, 1, False, True, True, 3, False, True])
    w = oe("""(()=>{const was=[songIndex,$('under').checked],bad=[];$('under').checked=true;let bars=0,lines=0;
        for(let i=0;i<SONGS.length;i++){loadSong(i);const L=new Map;for(const u of document.querySelectorAll('#score .ug')){const n=flat[+u.dataset.i],w=n.el.closest('.abcjs-staff-wrapper');if(!L.has(w))L.set(w,{y:new Set,b:new Set});L.get(w).y.add(u.getAttribute('y'));L.get(w).b.add(n.bar)}
         if([...L.values()].some(l=>l.y.size>1))bad.push(SONGS[i].title);lines+=L.size;for(const l of L.values())bars+=l.b.size;
         if(flat.some(n=>!n.el)||document.querySelectorAll('#score .abcjs-note.abcjs-v0,#score .abcjs-rest.abcjs-v0').length!==flat.length)bad.push('notes '+SONGS[i].title)}
        $('under').checked=was[1];loadSong(was[0]);return[bad,bars/lines]})()""")
    check("fingerings: full lines, in one row, no note lost", w[0] == [] and w[1] > 2)
    check("ornaments: names the fingers that move", r == [["left ring finger"], ["left middle finger", "right ring finger"], ["right little finger"], ["left thumb"], ["left little finger"]])
    oe("loadSong(SONGS.findIndex(s=>s.title==='Ode to Joy'));openPanel('tips')")
    before = oe("[cur.title,cur.abc]")
    note = lambda i: op.locator(f'#score rect.hit[data-i="{i}"]').click()
    note(2)
    off = op.is_visible("#notebox")
    op.click("#ornadd"); note(2)
    a = [off, op.is_visible("#notebox")]
    op.click("#notebox [data-kind=trill]"); a += [oe("melodic(flat[2]).join()"), oe("pos"), op.is_visible("#ornlist"), "finger" in op.inner_text("#notebox p")]
    op.click("#notebox [data-kind=slide]"); a.append(oe("melodic(flat[2]).join()"))
    op.click("#ornoff"); a.append(oe("melodic(flat[2]).join()"))
    check("ornaments: box only when switched on; add, change, remove", a == [False, True, "trill", 2, True, True, "slide", ""])
    note(3); op.click("#notebox [data-kind=trill]"); op.click("#ornback"); check("ornaments: back to the original", oe("[cur.title,cur.abc]") == before and not oe("!!cur.from"))
    a = []
    for k in ("trill", "vibrato"): note(5); op.click(f"#notebox [data-kind={k}]")
    note(8); op.click("#notebox [data-kind=trill]"); op.click("#ornlist [data-kind=vibrato]"); a += [oe("cur.title"), oe("[melodic(flat[5]),melodic(flat[8])].join()")]
    op.click("#ornlist [data-kind=trill]"); a += [oe("[cur.title,cur.abc]") == before, op.is_visible("#ornback"), op.is_visible("#ornlist")]
    check("ornaments: remove one kind from the whole song; the same as before is the original again", a == [before[0] + " (ornamented)", ",trill", True, False, False])
    r = oe("""(()=>{const keep=SONGS.length;addSongs('X:1\\nT:Short\\nM:4/4\\nL:1/8\\nK:C\\nTC2 "^T"{d}!trill!c2 (3:2:3PE2F2G2|.Mc4 Hc4|]\\n');ornMode(true);const out=[];for(const k of['trill','prall','mordent','grace']){const b=document.querySelector(`#ornlist [data-kind=${k}]`);b?.click();out.push(!!b)}
        out.push(cur.title,cur.abc.trim().split('\\n').at(-1),flat.map(n=>n.staccato?'.':n.fermata?'H':'-').join(''));return out})()""")
    check("ornaments: removing knows the short signs and leaves labels, staccato and fermata alone", r == [True] * 4 + ["Short (plain)", 'C2 "^T"c2 (3:2:3E2F2G2|.c4 Hc4|]', "-----.H"])
    oe("loadSong(SONGS.findIndex(s=>s.title==='Ode to Joy'))")
    oe("transpose(2)"); note(0); op.click("#notebox [data-kind=vibrato]"); kept = oe("trans"); op.click("#ornkeep")
    check("ornaments: kept as an own song, key stays", [kept, oe("[cur.title,cur.user,trans,!!cur.from]")] == [2, [before[0] + " (ornamented)", True, 2, False]] and oe("t=>SONGS.some(s=>s.title===t[0]&&s.abc===t[1])", before))
    note(4); op.click("#notebox [data-kind=grace]"); op.click("#ornkeep")
    check("ornaments: a kept version is updated, not copied again", oe("SONGS.filter(s=>s.title.startsWith('Ode to Joy')).length") == 2 and oe("[melodic(flat[0]),melodic(flat[4])].join()") == "vibrato,grace")
    op.click("#orndone"); note(4); check("ornaments: Done switches the box off", not op.is_visible("#notebox") and not op.is_visible("#ornbox"))
    r = oe("""async()=>{const was=[ctx,master],out=[];for(const abc of['C8','"^vib."C8','!slide!E8']){ctx=new OfflineAudioContext(1,48000*4,48000);master=ctx.createGain();master.connect(ctx.destination);
        singer(m=>440*2**((m-69)/12),true)(readBars('X:1\\nL:1/8\\nK:C\\n'+abc+'|').bars.flat()[0],0,3,false);const x=(await ctx.startRendering()).getChannelData(0),at=t=>69+12*Math.log2(detectPitch(x.subarray(t*48000,t*48000+2048),48000)/440);
        const p=range(0,40).map(k=>at(1.2+k*.02));out.push([Math.round((Math.max(...p)-Math.min(...p))*100),at(.01),at(1)])}[ctx,master]=was;return out}""")
    check("ornaments are heard: vibrato moves the pitch a little, a slide comes from the note below", r[0][0] < 3 and 15 < r[1][0] < 45 and r[2][1] < 63.7 and abs(r[2][2] - 64) < .1)
    r = oe("""async()=>{const was=[ctx,master,cur,flat,bars,order,events,sel],keep=$('bpm').value,out=[];$('bpm').value=60;$('oct').value='12';trans=0;$('metro').checked=false;
        for(const abc of['C2 D2 E2 G2','(C2 D2 E2 G2)','(C2 !trill!D2 {G}E2 G2)','(C2 C2) D2 z2','(C2 D2) (E2 G2)']){ctx=new OfflineAudioContext(1,48000*5,48000);master=ctx.createGain();master.connect(ctx.destination);
        cur=parseSong('X:1\\nT:s\\nM:4/4\\nL:1/8\\nQ:1/4=60\\nK:C\\n'+abc+'|]\\n');bars=readBars(cur.abc).bars;flat=bars.flatMap((b,i)=>b.map(n=>(n.bar=i,n)));order=[0];events=[];sel=null;schedule(0,0,false);
        const x=(await ctx.startRendering()).getChannelData(0),rms=t=>{let s=0;const a=Math.round(t*48000);for(let i=a;i<a+480;i++)s+=x[i]*x[i];return Math.sqrt(s/480)};
        const gap=t=>Math.min(...range(-6,6).map(k=>rms(t+k*.01)))/rms(t-.3)<.5;
        out.push([[1,2,3].map(gap).join(),[0,1,2,3].map(t=>{const f=detectPitch(x.subarray((t+.8)*48000,(t+.8)*48000+4096),48000);return f?Math.round(69+12*Math.log2(f/440))-12:0}).join()])}
        [ctx,master,cur,flat,bars,order,events,sel]=was;$('bpm').value=keep;return out}""")
    tune = "60,62,64,67"
    s = oe("""async()=>{const was=[ctx,master];ctx=new OfflineAudioContext(1,48000*5,48000);master=ctx.createGain();master.connect(ctx.destination);
        singer(m=>440*2**((m-69)/12),true)(readBars('X:1\\nL:1/8\\nK:C\\nA8|').bars.flat()[0],0,3,false);const x=(await ctx.startRendering()).getChannelData(0);[ctx,master]=was;
        const rms=t=>Math.sqrt(x.subarray(t*48000,t*48000+4800).reduce((a,v)=>a+v*v,0)/4800);return[rms(.1),rms(1),rms(2.7),rms(3.05),rms(4.6),x.reduce((a,v)=>Math.max(a,Math.abs(v)),0)]}""")
    check("playback: a long note swells and lets go, the room fades soon, nothing clips", s[0] < .9 * s[1] and s[2] < .95 * s[1] and 0 < s[3] < .3 * s[1] and s[4] < .001 and s[5] < .9)
    check("playback: a slur is one breath, without one every note starts anew", r == [["true,true,true", tune], ["false,false,false", tune], ["false,false,false", tune], ["true,true,true", "60,60,62,0"], ["false,true,false", tune]])
    r = oe("""()=>{addSongs('X:1\\nT:Rep\\nC:t\\nM:4/4\\nL:1/4\\nQ:1/4=90\\nK:C\\nC D D E | F G G A | C4 |]\\n');const out=[];
        for(const how of['held','tongued','short']){pos=0;sel=null;$('loop').checked=false;$('waitbar').hidden=false;wm={};waitBegin();const go=(m,k)=>{for(let i=0;i<k;i++)waitStep(m?440*2**((m+ +$('oct').value-69)/12):null,m?.2:0,.04)};
         for(const m of[60,62,62,64,65,67,67,69,60]){const second=m===go.last;go.last=m;if(!wm)break;if(how==='held'&&second){go(m,15);go(null,2);continue}if(how==='short'&&second){go(m,1);go(null,2);continue}go(m,15);if(!(how==='held'&&(m===62||m===67)))go(null,2)}go(null,8);
         out.push([!wm,/ 2 repeated notes/.test($('w_msg').textContent),/ran together/.test($('w_msg').textContent)]);waitStop()}return out}""")
    check("follow mode: names repeated notes that were held, not those tongued or too short", r == [[True, True, True], [True, False, False], [True, False, False]])
    op.set_viewport_size({"width": 375, "height": 740}); op.wait_for_timeout(500); op.click("#ornadd") if op.is_visible("#ornadd") else oe("ornMode(true)")
    bad = []
    for i in range(0, oe("flat.length"), 5):
        oe("i=>{const go=scrollBy;scrollBy=o=>go(0,o.top);noteBox(i);scrollBy=go}", i)
        if not oe("(()=>{const b=$('notebox').getBoundingClientRect();const n=head(flat[+%d].el).getBoundingClientRect();return b.left>=0&&b.right<=innerWidth&&n.bottom<b.top&&document.documentElement.scrollWidth<=innerWidth})()" % i): bad.append(i)
    check("ornaments: the box fits on a phone and covers no chosen note", bad == [])
    op.close()

    # --- iOS: declare media playback (silent switch), switch while the microphone is open ---
    fake = p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
    ios = fake.new_context(permissions=["microphone"]).new_page()
    ios.add_init_script("Object.defineProperty(navigator,'audioSession',{value:{type:'auto'}})")
    ios.goto(URL)
    ios.click("#play")
    check("iOS: playing declares media playback", ios.evaluate("navigator.audioSession.type") == "playback")
    ios.click("#play")
    ios.evaluate("openMic(()=>{}).then(m=>window.testMic=m)")
    ios.wait_for_function("window.testMic")
    during = ios.evaluate("navigator.audioSession.type")
    ios.evaluate("testMic.close&&testMic.close()")
    check("iOS: microphone uses play-and-record, then back", during == "play-and-record" and ios.evaluate("navigator.audioSession.type") == "playback")
    fake.close()
    browser.close()

print(f"\n{len(FAILED)} failed: {FAILED}" if FAILED else "\nAll tests passed.")
sys.exit(1 if FAILED else 0)
