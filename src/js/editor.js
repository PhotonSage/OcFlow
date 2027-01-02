/* Song editor: form + ABC notes with live preview */
const FIELDS=["title","composer","artist","arranger","genre","level","year","source","tempo","meter","key","firstbar","order"];
const KEYNOTES=[["A,","↓A"],["B,",LANG==="de"?"↓H":"↓B"],["C","C"],["D","D"],["E","E"],["F","F"],["G","G"],["A","A"],["B",LANG==="de"?"H":"B"],["c","C′"],["d","D′"],["e","E′"],["f","F′"],["g","G′"]];
// Key names in German: Bb is B, B is H
const keyLabel=k=>LANG!=="de"?k:k.replace(/^([A-G])([#b]?)/,(_,l,a)=>l==="B"?a==="b"?"B":"H":a==="#"?l+"is":a?/[AE]/.test(l)?l+"s":l+"es":l);
for(const o of $("f_key").options){const v=o.value;o.textContent=keyLabel(v);o.value=v}
let tipKey="tip",otherLines=[],edSong=null,tempoOf=null,unit="1/8",edTimer,edPlaying=false,edStop,past=[],future=[];
// Own undo history, because inserting with the buttons bypasses the browser's
const remember=()=>{const v=$("f_body").value;if(past.at(-1)!==v){past.push(v);future=[]}};
// An entry is the text of the notes, or the whole form where a pasted tune changed all of it
const formState=body=>({body,song:edSong,tempoOf,tipKey,otherLines,unit,swing:$("f_swing").checked,fields:Object.fromEntries([...FIELDS,"tips","notes"].map(k=>[k,$("f_"+k).value]))});
function formBack(x){if(typeof x==="string")return void($("f_body").value=x);({song:edSong,tempoOf,tipKey,otherLines,unit}=x);$("f_swing").checked=x.swing;for(const k in x.fields)$("f_"+k).value=x.fields[k];$("f_body").value=x.body}
function step(from,to){const now=$("f_body").value;while(from.length&&from.at(-1)===now)from.pop();if(!from.length)return;const x=from.pop();to.push(typeof x==="string"?now:formState(now));formBack(x);preview()}
const undo=()=>step(past,future),redo=()=>step(future,past);
// The Q: line of the song stays as it is (with its words, or a tempo beyond the slider) until the tempo is changed
const tempoLine=bpm=>tempoOf?.q&&tempoOf.tempo===bpm?tempoOf.q:"Q:1/4="+bpm;
function editorText(){const v=id=>$("f_"+id).value.replace(/[\n\u2028\u2029]/g," ").trim(),L=["X:1","T:"+(v("title")||T("Untitled"))];
 if(v("composer"))L.push("C:"+v("composer"));if(v("source"))L.push("S:"+v("source"));
 for(const k of["artist","arranger","year","genre","level"])if(v(k))L.push(`%%oca:${k} ${v(k)}`);
 if($("f_swing").checked)L.push("%%oca:swing 1");
 L.push("%%oca:firstbar "+(v("firstbar")||1));if(v("order"))L.push("%%oca:order "+v("order"));
 for(const t of $("f_tips").value.split(/[\n\u2028\u2029]/))if(t.trim())L.push(`%%oca:${tipKey} ${t.trim()}`);
 for(const t of $("f_notes").value.split(/[\n\u2028\u2029]/))if(t.trim())L.push("%%oca:note "+t.trim());
 L.push(...otherLines);
 L.push("M:"+v("meter"),"L:"+unit,tempoLine(+v("tempo")||90),"K:"+v("key"),$("f_body").value.replace(/\n\s*\n/g,"\n").replace(/^X:.*\n?/gm,"").trim());   // an X: in the middle would make two songs of it
 return L.join("\n")+"\n"}
function fill(s){edSong=tempoOf=s;const src=s?s.text:"";const get=re=>(src.match(re)||[])[1];
 const val={title:s&&s.title,composer:s&&s.composer,artist:s&&s.artist!==s.composer&&s.artist!==T("Unknown")?s.artist:"",arranger:s&&s.arranger,genre:s&&s.genre,level:s&&s.level,year:s&&s.year,source:s&&s.source,
  tempo:s?s.tempo:90,meter:get(/^M:[ \t]*(.*)$/m)||(s?"none":"4/4"),key:(get(/^K:[ \t]*(.*)$/m)||"C").trim(),firstbar:s?s.firstBar:1,order:s&&s.order};
 if(val.meter==="C")val.meter="4/4";
 unit=src?parseSong(src).abc.match(/^L:\s*(\S+)/m)[1]:"1/8";
 for(const k of FIELDS){const el=$("f_"+k),v=String(val[k]??"");if(el.tagName==="SELECT"&&![...el.options].some(o=>o.value===v))el.add(new Option(k==="key"?keyLabel(v):k==="meter"&&v==="none"?T("free"):v,v));el.value=v}
 $("f_swing").checked=!!(s&&s.swing);// The tips of the displayed language are edited; the others and the German title are kept
 tipKey=s&&songTips(s)===s.tips_de&&s.tips_de.length||!s&&LANG==="de"?"tip_de":"tip";
 otherLines=s?[...(tipKey==="tip"?s.tips_de.map(t=>"%%oca:tip_de "+t):s.tips.map(t=>"%%oca:tip "+t)),...(s.title_de?["%%oca:title_de "+s.title_de]:[])]:[];
 // keep header lines without a form field (N:, Z:, R: ...)
 if(s)otherLines.push(...src.slice(0,src.search(/^K:/m)).split("\n").filter(l=>/^[ABDFGHINORWZ]:/.test(l)));
 // also keep further titles, comments and settings the form does not know: saving may overwrite the file
 if(s){const head=src.slice(0,src.search(/^K:/m)).split("\n");otherLines.push(...head.filter(l=>/^T:/.test(l)).slice(1),
  ...head.filter(l=>/^%/.test(l)&&!/^%%oca:(tip|tip_de|note|swing|firstbar|order|artist|composer|arranger|year|genre|source|title_de|level|builtin)(?!\w)/.test(l)))}
 $("f_notes").value=s?s.notes.join("\n"):"";
 $("f_tips").value=s?s[tipKey==="tip"?"tips":"tips_de"].join("\n"):"";
 $("f_body").value=s?src.slice(src.search(/^K:.*$/m)).replace(/^K:.*\n/,"").replace(/^%%oca:.*\n/gm,"").trim():"";ownHead=headOf($("f_body").value);
 $("egrip").innerHTML=""}
// Typical mistakes made while typing a song in
function problems(song,read){const out=[...read.warnings.slice(0,3)],bars=read.bars;
 const wrong=(song.free?[]:wrongBars(bars,song.meter)).map(i=>barNumbers(bars,song.meter,song.firstBar)[i]);
 if(wrong.length)out.push(T("Wrong bar length in bar {n}.",{n:wrong.slice(0,8).join(", ")}));
 const bad=unmeasured()?0:bars.flat().filter(n=>n.midi!==null&&(n.midi<57||n.midi>HI||COVER[n.midi]===undefined)).length;
 if(bad)out.push(T("{n} notes cannot be played on the selected ocarina.",{n:bad}));
 if(/\[[=^_]?[A-Ga-g]/.test($("f_body").value)||/^V:|\[V:|&/m.test($("f_body").value.replace(/"[^"\n]*"|^[a-zA-Z]:.*|%.*/gm,x=>x.startsWith("V:")?x:"")))out.push(T("One voice only: the top note of a chord counts, other voices are ignored."));
 return out}
// A whole tune pasted into the notes: its header goes into the fields. A title typed before stays
const headOf=text=>/^\s*(?:%.*\n)*(?:X|T):.*\n(?:(?:[A-Za-z]:|%).*\n)*K:.*\n/.exec(text)?.[0];
let ownHead;   // a song may have a title and a key of its own at the start of the notes: that is not pasted
function adopt(){const t=$("f_body"),text=t.value,pasted=headOf(text);if(rec||!pasted||pasted===ownHead)return"";
 const tunes=splitTunes(text);let s;try{s=parseSong(tunes[0])}catch(e){return""}
 const was=edSong,title=$("f_title").value.trim(),old=formState(typeof past.at(-1)==="string"?past.pop():"");
 // a few lines typed by hand change only what they name
 if(!/^X:/m.test(tunes[0])){const has=k=>new RegExp("^"+k+":","m").test(tunes[0]);s.text=s.text.replace(/^K:/m,(has("M")?"":"M:"+old.fields.meter+"\n")+(has("L")?"":"L:"+unit+"\n")+"K:");fill(s);
  for(const k in old.fields)if(!["key","meter"].includes(k)&&!(k==="tempo"?has("Q"):$("f_"+k).value))$("f_"+k).value=old.fields[k];tipKey=old.tipKey;otherLines=[...new Set([...old.otherLines,...otherLines])]}
 else{fill(s);if(was){$("f_notes").value=old.fields.notes;$("f_tips").value=old.fields.tips;tipKey=old.tipKey;otherLines=old.otherLines}}
 past.push(old);edSong=was||s;if(title)$("f_title").value=title;
 return tunes.length>1?T("Only the first of the {n} tunes was taken. A whole file goes in with “Import”.",{n:tunes.length}):was?T("Key, meter and composer come from the pasted tune too. Undo brings the old ones back."):""}
function preview(opened){const more=opened===true?"":adopt(),text=editorText(),msg=$("emsg");
 if(edPlaying)edHalt();enotes=[];esel=null;
 try{const s=parseSong(text),head=s.abc.indexOf("\n",s.abc.search(/^K:/m))+1;
  const w=Math.max(300,$("preview").clientWidth-24);
  const vo=ABCJS.renderAbc("preview",s.abc,{add_classes:true,responsive:"resize",staffwidth:w,selectTypes:false,wrap:{minSpacing:1.5,maxSpacing:2.7,preferredMeasuresPerLine:w>600?4:2}})[0];
  setupPreview(vo,head);
  const read=readBars(s.abc),p=[more,...problems(s,read)].filter(Boolean);
  const wrong=new Set(s.free?[]:wrongBars(read.bars,s.meter));for(const n of enotes)n.el.classList.toggle("badbar",wrong.has(n.bar));msg.className=p.length?"warn":"";msg.textContent=p.length?p.join(" "):T("✓ No problems found.")}
 catch(e){msg.className="warn";msg.textContent=e.message}}
const later=()=>{clearTimeout(edTimer);edTimer=setTimeout(preview,250)};
let clean="";   // State when opened, to detect unsaved changes
function openEditor(song){stop();fill(song);past=[];future=[];clean=editorText();$("lib").close();$("editor").showModal();$("editor").focus();edTab(false)}
// The closing bar line stays at the end: typing "at the end" means in front of it
function caret(){const t=$("f_body"),end=t.value.search(/\s*\|\](?=\s*(?:\n[wW]:.*)*\s*$)/);let a=t.selectionStart,b=t.selectionEnd;
 if(a===b&&end>=0&&a>end)a=b=end;return[t,a,b]}
function changed(t){if(!t.hidden&&matchMedia("(pointer:fine)").matches)t.focus();preview();
 enotes.findLast(n=>n.from>=0&&n.from<t.selectionEnd)?.el.scrollIntoView({block:"nearest"})}
function insert(str){if(rec)recStop();remember();const[t,a,b]=caret(),pre=t.value.slice(0,a);
 t.setRangeText((pre&&!/[\s(}!."]$/.test(pre)&&!str.startsWith(")")&&str!=="-"?" ":"")+str,a,b,"end");changed(t)}
// Delete the selection, otherwise the last note or sign before the cursor
function erase(){if(rec)recStop();const[t,a,b]=caret();let from=a;
 if(a===b){const m=t.value.slice(0,a).match(/[ \t]*(?:(?:![a-z]+!|"[^"]*"|\{[^}]*\}|\.)*[=^_]?[A-Ga-gz][,']*[\d\/]*[<>]?|\(3|:\||\|:|\S)\s*$/);if(!m)return;from=m.index}
 remember();t.setRangeText("",from,b,"end");changed(t)}
// Length in eighths -> notation relative to the song's unit length L:
function suffix(eighths){const[a,b]=unit.split("/").map(Number);let n=eighths*2*b,d=16*a;for(let x=n,y=d;;){if(!y){n/=x;d/=x;break}[x,y]=[y,x%y]}
 return(n===1?"":n)+(d===1?"":"/"+d)}
function beep(note){const k=$("f_key").value,read=readBars(`X:1\nL:1/4\nK:${k}\n${note}\n`),m=read.bars[0]?.[0]?.midi;if(m==null)return;
 edHalt();audio();master=ctx.createGain();master.connect(output());
 tone(440*2**((m+12-69)/12)*2**((+$("oct").value-12)/12),ctx.currentTime+.02,.35,.3);
 $("egrip").innerHTML=diagram(m,null)}
// Sheet in the editor: select as in the main window, highlight the current note while listening
let enotes=[],esel=null,edrag=null,eraf;
function setupPreview(vo,start){
 const drawn=drawnNotes(vo),els=drawn.map(e=>e.g);
 const abc=parseSong(editorText()).abc,read=readBars(abc).bars;
 // where a place in the drawn notation is in the text field: a Q: line is drawn as [Q:], empty lines are left out
 const mine=[],drawnAt=[];let at=0;for(const l of $("f_body").value.split("\n")){if(l.trim()&&!/^(X:|%%oca:)/.test(l))mine.push([at,l.length]);at+=l.length+1}
 at=start;for(const l of abc.slice(start).split("\n")){drawnAt.push(at);at+=l.length+1}
 const back=(i,c)=>{const k=drawnAt.findLastIndex(x=>x<=i);return mine[k]?mine[k][0]+Math.min(c-drawnAt[k],mine[k][1]):c-start};
 enotes=read.flatMap((b,bar)=>b.map(n=>(n.bar=bar,n)));
 enotes.forEach((n,i)=>{n.el=els[i];n.from=drawn[i]?back(drawn[i].startChar,drawn[i].startChar):-1;n.to=drawn[i]?back(drawn[i].startChar,drawn[i].endChar):-1});
 if(enotes.some(n=>!n.el))return void(enotes=[]);
 const bx=enotes.map(n=>head(n.el).getBBox()),sb=enotes.map(n=>staffBox(n.el)),mid=i=>bx[i].x+bx[i].width/2;
 const same=(i,j)=>j>=0&&j<enotes.length&&Math.abs(sb[i].y-sb[j].y)<5;
 enotes.forEach((n,i)=>{const x=same(i,i-1)?(mid(i-1)+mid(i))/2:bx[i].x-10,x2=same(i,i+1)?(mid(i)+mid(i+1))/2:bx[i].x+bx[i].width+10;
  n.rect=svgEl("rect",{x,width:Math.max(4,x2-x),y:sb[i].y-6,height:sb[i].height+12,class:"hit","data-e":i});n.el.ownerSVGElement.appendChild(n.rect)});
 markPreview()}
function markPreview(){enotes.forEach((n,i)=>n.rect.classList.toggle("sel",!!esel&&i>=esel[0]&&i<=esel[1]));
 $("einfo").textContent=!esel?T("Click sets the start, drag selects notes, double-click selects a bar."):esel[0]===esel[1]?T("Starts at the marked note."):T("Selection: {n} notes",{n:esel[1]-esel[0]+1})}
const eat=e=>{const h=document.elementsFromPoint(e.clientX,e.clientY).find(x=>x.dataset&&x.dataset.e!==undefined);return h?+h.dataset.e:null};
$("preview").addEventListener("pointerdown",e=>{const i=eat(e);if(i===null)return;e.preventDefault();edHalt();edrag={from:i};esel=[i,i];markPreview()});
$("preview").addEventListener("pointermove",e=>{if(!edrag)return;const i=eat(e);if(i===null)return;esel=[Math.min(i,edrag.from),Math.max(i,edrag.from)];markPreview()});
addEventListener("pointerup",()=>{if(!edrag)return;edrag=null;
 if(esel&&esel[0]===esel[1]){const n=enotes[esel[0]],t=$("f_body");if(n.from>=0){t.focus({preventScroll:true});t.setSelectionRange(n.from,n.to)}}});
$("preview").addEventListener("dblclick",e=>{const i=eat(e);if(i===null)return;const b=enotes[i].bar;
 esel=[enotes.findIndex(n=>n.bar===b),enotes.findLastIndex(n=>n.bar===b)];markPreview()});
$("eall").onclick=()=>{edHalt();esel=null;markPreview()};
function edHalt(){edPlaying=false;clearTimeout(edStop);cancelAnimationFrame(eraf);master&&master.disconnect();
 for(const n of enotes)n.el.classList.remove("now");setBtn($("eplay"),"play",T("Listen"))}
function edPlay(){
 let s;try{s=parseSong(editorText())}catch(e){return preview()}
 if(!enotes.length)return;
 // Selection: exactly these notes. A single click: from there. Otherwise the whole piece with repeats.
 const bars=readBars(s.abc).bars,all=playOrder(bars,s.order).flatMap(b=>enotes.filter(n=>n.bar===b));
 const list=!esel?all:esel[0]===esel[1]?all.slice(Math.max(0,all.indexOf(enotes[esel[0]]))):enotes.slice(esel[0],esel[1]+1);
 if(!list.length)return;
 edHalt();audio();master=ctx.createGain();master.connect(output());
 const beat=60/s.tempo,secs=n=>(n.d+holdOf(n))*beat*stretch(n,s),mult=2**((+$("oct").value-12)/12),times=[];let t=ctx.currentTime+.1;
 const sing=singer(m=>440*2**((m+12-69)/12)*mult,true);
 for(let i=0;i<list.length;i++){const n=list[i];times.push([t,n.el]);
  if(n.midi!==null&&!tiedTo(list[i-1],n)){let len=secs(n),j=i;while(tiedTo(list[j],list[j+1]))len+=secs(list[++j]);
   const on=leadsOn(list,j);sing(n,t,len-(on?0:.02),on)}
  t+=secs(n)}
 edPlaying=true;setBtn($("eplay"),"stop",T("Stop"));
 let last;const follow=()=>{if(!edPlaying)return;const el=times.findLast(x=>x[0]<=ctx.currentTime)?.[1];
  if(el!==last){last?.classList.remove("now");el?.classList.add("now");el?.scrollIntoView({block:"nearest"});last=el}
  eraf=requestAnimationFrame(follow)};follow();
 edStop=setTimeout(()=>{const room=master;master=null;$("eloop").checked?edPlay():edHalt();   // let the last note ring out
  setTimeout(()=>room.disconnect(),1500)},(t-ctx.currentTime)*1000)}
$("eplay").onclick=()=>edPlaying?edHalt():edPlay();
let graceNext=false;   // Grace note chosen: the next note gets the note above as a grace note
for(const[n,label]of[...KEYNOTES,["z",T("Rest")],[" |",T("Bar |")],["(",T("Slur (")],[")",T(") End")],["-",T("Tie")],["(3",T("Triplet")],["!trill!",T("Trill")],["{d}",T("Grace note")],["!mordent!",T("Mordent")],["!pralltriller!",T("Upper mordent")],["!turn!",T("Turn")],["!slide!",T("Slide")],['"^vib."',T("Vibrato")],[".",T("Staccato")],["!fermata!",T("Fermata")],[" |:","|:"],[" :|",":|"]]){
 const b=document.createElement("button");b.textContent=label;b.type="button";
 const isNote=/^[A-Ga-gz],?$/.test(n);
 const help={"z":"Rest of the chosen length","|":"Bar line: end of a bar","(":"Start a slur: play without tonguing again",")":"End the slur","-":"Tie: joins two equal notes","(3":"Triplet: the next three notes in the time of two","!trill!":"Trill on the next note","{d}":"Grace note: the next note gets a quick note from above.","!mordent!":"Mordent on the next note: flick to the note below.","!pralltriller!":"Upper mordent on the next note: flick to the note above.","!turn!":"Turn: note above, main note, note below, main note.","!slide!":"Slide up into the next note from the note below.",'"^vib."':"Vibrato on the next note: let the breath pulse gently.",".":"Staccato: play the next note short.","!fermata!":"Fermata: hold the next note longer.","|:":"Repeat starts",":|":"Repeat ends"}[n.trim()];
 b.title=help?T(help):T("Insert note {x}",{x:{"A,":T("low A"),"B,":T("low B")}[n]||label});
 b.onclick=()=>{if(n==="{d}"){graceNext=!graceNext;b.setAttribute("aria-pressed",graceNext);return}
  if(!isNote)return insert(n.trim());const acc=n==="z"?"":$("acc").value;
  let grace="";if(graceNext&&n!=="z"){const k=KEYNOTES.findIndex(x=>x[0]===n);grace="{"+(KEYNOTES[k+1]?.[0]??"a")+"}";graceNext=false;$("orn").querySelector('[aria-pressed]').setAttribute("aria-pressed",false)}
  insert(grace+acc+n+suffix(+$("dur").value));setAcc("");if(n!=="z")beep(acc+n)};
 $(isNote&&n!=="z"?"keys":n==="z"||n===" |"?"basic":"orn").appendChild(b)}
const press=(sel,on)=>{for(const b of document.querySelectorAll(sel))b.setAttribute("aria-pressed",on(b))};
function setLen(){const b=$("editor").querySelector('[data-dur][aria-pressed=true]'),d=+b.dataset.dur,can=d>=1&&d<=4;
 $("edot").disabled=!can;$("dur").value=d*(can&&$("edot").getAttribute("aria-pressed")==="true"?1.5:1)}
function setAcc(v){$("acc").value=v;press("#editor [data-acc]",b=>b.dataset.acc===v)}
for(const b of document.querySelectorAll("#editor [data-dur]"))b.onclick=()=>{press("#editor [data-dur]",x=>x===b);setLen()};
for(const b of document.querySelectorAll("#editor [data-acc]"))b.onclick=()=>setAcc($("acc").value===b.dataset.acc?"":b.dataset.acc);
$("edot").onclick=()=>{press("#edot",b=>b.getAttribute("aria-pressed")!=="true");setLen()};
{const b=document.createElement("button");b.type="button";b.id="edel";b.textContent=T("⌫ Delete");b.title=T("Delete the selected or last note");b.onclick=erase;$("basic").appendChild(b)}
$("emore").onclick=()=>{$("orn").hidden=!$("orn").hidden;$("emore").setAttribute("aria-expanded",!$("orn").hidden)};
$("eabc").onclick=()=>{$("f_body").hidden=!$("f_body").hidden;$("eabc").setAttribute("aria-pressed",!$("f_body").hidden)};
function edTab(info){$("ed_notes").hidden=info;$("ed_info").hidden=!info;$("tab_notes").setAttribute("aria-pressed",!info);$("tab_info").setAttribute("aria-pressed",info);if(info)edHalt();else preview()}
$("tab_notes").onclick=()=>edTab(false);$("tab_info").onclick=()=>edTab(true);
$("editor").addEventListener("input",e=>{if(!["dur","acc","eloop"].includes(e.target.id))later()});
$("editor").addEventListener("close",edHalt);
$("edit").onclick=()=>openEditor(cur);
$("new").onclick=()=>openEditor(null);
const mayLeave=()=>editorText()===clean||confirm(T("Discard unsaved changes?"));
$("enew").onclick=()=>{if(!mayLeave())return;
 edHalt();fill(null);past=[];future=[];clean=editorText();edTab(false);$("f_title").focus()};
$("eclose").onclick=()=>{if(mayLeave())$("editor").close()};
$("editor").addEventListener("cancel",e=>{if(!mayLeave())e.preventDefault()});   // Esc key
$("edl").onclick=()=>download(fileName($("f_title").value),withoutNotes(editorText()));
$("esave").onclick=async()=>{if(!$("f_title").value.trim()){edTab(false);$("emsg").textContent=T("Please enter a title.");$("emsg").className="warn";$("f_title").focus();return}
 adopt();if(edSong!==cur&&!leaveVersion())return;
 const text=editorText();edHalt();
 // a version with ornaments, or a song with a new title, keeps its key and tempo
 if(edSong){const was=songKey(edSong),now=songKey(parseSong(text));if(was!==now)for(const k of["tr-","bpm-"]){const v=edSong===cur&&cur.from?(k==="tr-"?trans||"":+$("bpm").value===cur.tempo?"":$("bpm").value):store.get(k+was);if(v)store.set(k+now,v)}
  // a tempo typed here counts, not the one the slider was left at
  if(parseSong(text).tempo!==edSong.tempo){store.set("bpm-"+now,"");if(folder.dir)store.set("bpm-"+was,"")}}
 if(folder.dir){$("esave").disabled=true;const why=await saveToFolder(text,edSong);$("esave").disabled=false;
  if(why){edTab(false);$("emsg").className="warn";$("emsg").textContent=why}else $("editor").close();return}
 if(addSongs(text,true))$("editor").close();else{$("emsg").className="warn";$("emsg").textContent=T("Not saved: the song has no notes yet, or your browser does not allow saving.")}};
$("undo").onclick=undo;$("redo").onclick=redo;
$("f_body").addEventListener("beforeinput",e=>{if(e.inputType==="historyUndo"||e.inputType==="historyRedo")e.preventDefault();else{if(rec)recStop();remember()}});
$("editor").addEventListener("keydown",e=>{if(!(e.ctrlKey||e.metaKey))return;const k=e.key.toLowerCase();
 if(k==="z"&&!e.shiftKey){e.preventDefault();undo()}else if(k==="y"||(k==="z"&&e.shiftKey)){e.preventDefault();redo()}});
// Short help: the most important signs, each with its drawing, and a tune to try out
// The numbers depend on the unit length (L:) of the open song, so the list is made for that song
const signs=()=>{const n=(x,...len)=>len.map(l=>x+suffix(l)).join(" ");return[["C D E F G A B",T("lower octave: capital letters")],["c d e f g",T("upper octave: small letters")],["A, B,",T("the two lowest notes: with a comma")],
 [n("C",1,2,3,4,8),T("length: eighth, quarter, dotted quarter, half, whole")],[n("z",2),T("rest, here a quarter")],
 ["^F _B =F",T("sharp, flat, natural")],[`|: ${n("C",4)} | ${n("D",4)} :|`,T("bar line and repeat signs; the end is |]")],["(C D E)",T("slur: tongue only the first note")]]};
const EXAMPLE="X:1\nT:"+T("Example")+"\nC:Ludwig van Beethoven\nM:4/4\nL:1/8\nQ:1/4=100\nK:C\nE2 E2 F2 G2 | G2 F2 E2 D2 | C2 C2 D2 E2 | E3 D D4 |]\n";
$("ehelp").onclick=()=>{edHalt();const box=$("h_abc");box.innerHTML="";$("help").showModal();$("help").scrollTop=0;
 for(const[abc,text]of signs()){const r=box.insertRow();r.innerHTML=`<td><code>${esc(abc)}</code></td><td class="sheet"></td><td>${esc(text)}</td>`;
  ABCJS.renderAbc(r.cells[1],`X:1\nL:${unit}\nK:C\n${abc}`,{add_classes:true,staffwidth:190,scale:.7,paddingtop:0,paddingbottom:0,paddingleft:0,paddingright:0});
  }
 // cut off the empty space around the drawings, all in the same scale
 const svgs=[...box.querySelectorAll("svg")],bb=svgs.map(s=>s.getBBox()),w=Math.max(...bb.map(b=>b.x+b.width))+2;
 svgs.forEach((s,i)=>{s.style.cssText=s.closest("td").style.cssText="";s.setAttribute("viewBox",`0 ${bb[i].y-1} ${w} ${bb[i].height+2}`);s.setAttribute("width",w*.7);s.setAttribute("height",(bb[i].height+2)*.7)})};
$("h_close").onclick=()=>$("help").close();
$("h_try").onclick=()=>{if(!mayLeave())return;$("help").close();fill(parseSong(EXAMPLE));edSong=null;past=[];future=[];clean=editorText();edTab(false);if($("f_body").hidden)$("eabc").click()};
