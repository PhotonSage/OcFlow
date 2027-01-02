const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}};
const songKey=s=>(s.title+"|"+s.composer).toLowerCase();
let SONGS=[],songIndex=0,cur,order=[];
const userTexts=()=>{const raw=store.get("userSongs");try{const a=JSON.parse(raw);return Array.isArray(a)?a.filter(t=>typeof t==="string"):[]}catch(e){
 // damaged: keep a copy, and go on with every song that is still whole
 if(!store.get("userSongs-damaged"))store.set("userSongs-damaged",raw);
 return(raw.match(/"(?:[^"\\]|\\.)*"/g)||[]).flatMap(t=>{try{return[JSON.parse(t)]}catch(e){return[]}})}};
function loadLibrary(){const map=new Map();
 const add=(text,user,file)=>{for(const t of splitTunes(text))try{const s=parseSong(t);s.user=user;s.file=file;map.set(songKey(s),s)}catch(e){console.warn(e)}};
 BUILTIN.forEach(t=>add(t,false));userTexts().forEach(t=>add(t,true));folder.files.forEach((t,name)=>add(t,false,name));SONGS=[...map.values()]}
let trans=0,els=[],bars=[],rects=[];
function showVerses(){let box=$("verses");if(!box){box=document.createElement("div");box.id="verses";$("score").after(box)}
  const text=$("lyrics").checked?(cur.abc.match(/^W:.*$/gm)||[]).map(l=>l.slice(2).trim()).join("\n").trim():"";
 // one block per verse (separated by an empty W: line), side by side where there is room
 box.replaceChildren(...(text?text.split(/\n{2,}/).map(v=>{const p=document.createElement("p");p.textContent=v;return p}):[]))}
// Draw the sheet and link every note to its SVG element
// Size of the fingerings under the notes: compact, normal, large
const gripSize=()=>({s:.75,l:1.3})[$("gsize").value]||1;
/* Line breaks for the sheet with fingerings on a wide screen and on paper: as many bars on a line as the fingerings and the words need, rather ending
   where the notation ends a line. avail: width for the bars, least: distance two fingerings should have.
   Returns the bar lines (counted from 0) after which a new line starts, null if there is text between the lines. */
function lineEnds(abc,avail,least){const lines=ABCJS.parseOnly(abc)[0].lines,segs=[];let notes=[],extra=24,fac=1,k=-1;if(lines.some(l=>!l.staff))return null;
 const cut=end=>{segs.push({notes,extra,k,end});notes=[];extra=24};
 for(const l of lines){for(const e of l.staff[0].voices[0]){
   if(e.el_type==="bar"){k++;if(notes.length)cut(false);else if(segs.length&&!/left/.test(e.type))segs.at(-1).k=k;continue}
   if(e.el_type!=="note")continue;if(e.startTriplet)fac=e.tripletMultiplier;
   // the notation spaces notes by the root of their length
   notes.push({w:Math.sqrt(Math.max(.25,e.duration*4*fac)),words:Math.max(0,...(e.lyric||[]).map(y=>y.syllable.length*8+10))});
   extra+=(e.gracenotes?.length||0)*11+(e.pitches?.[0]?.accidental?9:0);if(e.endTriplet)fac=1}
  if(!notes.length&&segs.length)segs.at(-1).end=true}
 if(notes.length){k++;cut(true)}
 const need=part=>{const all=part.flatMap(s=>s.notes),unit=least/Math.min(...all.map(n=>n.w));return all.reduce((a,n)=>a+Math.max(n.w*unit,n.words),0)+part.reduce((a,s)=>a+s.extra,0)};
 // cheapest way to cut the piece into lines: full ones, few of them, and nothing squeezed
 const n=segs.length,best=[0],from=[];
 for(let j=1;j<=n;j++){best[j]=Infinity;for(let i=j-1;i>=0;i--){const r=need(segs.slice(i,j))/avail;if(r>1&&i<j-1)break;
   const c=best[i]+.35+(j===n?Math.max(0,.7-r)*1.5:(1-Math.min(1,r))**2*1.6)+(segs[j-1].end?0:.22);if(c<best[j]){best[j]=c;from[j]=i}}}
 const out=[];for(let j=from[n];j>0;j=from[j])out.unshift(segs[j-1].k);return out}
// The notes of a drawing in order, each with its SVG group (.g). Invisible rests (x) get an empty one at their place, spacers (y) are no notes
function drawnNotes(tune){const all=[];
 for(const l of tune.lines)for(const s of(l.staff||[]).slice(0,1)){const row=s.voices[0].filter(e=>e.el_type==="note"&&e.rest?.type!=="spacer");
  for(const e of row)e.g=e.abselem?.elemset?.[0]||null;
  // the group of this line: from a note, or else (nothing but invisible rests) from its clef or bar lines
  const near=row.find(e=>e.g)?.g||s.voices[0].map(e=>e.abselem?.elemset?.[0]).find(Boolean)||s.clef?.abselem?.elemset?.[0]||all.findLast(e=>e.g)?.g;
  for(const e of row)if(!e.g&&near){const b=staffBox(near);e.g=svgEl("g",{class:"abcjs-rest"});e.g.appendChild(svgEl("rect",{x:e.abselem?.x||b.x,y:b.y+b.height/2,width:8,height:1,fill:"none",stroke:"none"}));near.parentNode.appendChild(e.g)}
  all.push(...row)}
 // a line of nothing but invisible rests at the start borrows the place of the next note
 all.forEach((e,i)=>e.g||=all.slice(i).find(x=>x.g)?.g);return all}
// A melody written on one endless line (pasted, or played in) has to be broken
const longLine=abc=>(abc.match(/^(?![A-Za-z]:|%).*$/gm)||[]).some(l=>(l.replace(/"[^"]*"|![^!]*!|\[[A-Za-z]:[^\]]*\]|\{[^}]*\}/g,"").match(/[A-Ga-gz]/g)||[]).length>60);
function build(sep=105){const small=$("score").clientWidth<620,big=$("under").checked||small;
 // Without fingerings under the notes, phones only need tight staff spacing
 const tight=small&&!$("under").checked;if(tight)sep=48;
 showVerses();
 // W: lines (further verses) go into the text block below, not into the drawing
 const shownAbc=cur.abc.replace($("lyrics").checked?/^W:.*\n?/gm:/^w:.*\n?/gim,"")
  // "~" is a space that belongs to the word: without it, words on a crowded line touch each other
  .replace(/^w:(.*)$/gm,(_,l)=>"w:"+l.replace(/([^\s~*_|-])(?=\s|$)/g,"$1~"));
 const wide=small?Math.max(300,$("score").clientWidth-20):900,ends=$("under").checked&&!small&&gripSize()<=1?lineEnds(shownAbc,wide-85,46*gripSize()):null;
 const vo=ABCJS.renderAbc("score",big?shownAbc.replace("\nM:",`\n%%staffsep ${sep}${ends?"\n%%stretchlast 1":""}\nM:`):shownAbc,{...(ends?{lineBreaks:[ends]}:tight||!big&&longLine(shownAbc)?{wrap:{minSpacing:1.2,maxSpacing:2.7,preferredMeasuresPerLine:4}}:big?{wrap:{minSpacing:1.8*($("under").checked?gripSize():1),maxSpacing:2.8*($("under").checked?gripSize():1),preferredMeasuresPerLine:$("under").checked&&gripSize()<1?3:2}}:{}),add_classes:true,responsive:"resize",staffwidth:tight?Math.round(Math.max(300,$("score").clientWidth-20)*1.4):wide,selectTypes:false,visualTranspose:trans})[0];
 const drawn=drawnNotes(vo);els=drawn.map(e=>e.g);bars=readBars(cur.abc).bars;
 bars.flat().forEach((n,i)=>{n.el=els[i];n.step=drawn[i]&&drawn[i].pitches?Math.max(...drawn[i].pitches.map(p=>p.pitch)):null});}
let sel=null,ctx,master,timer,raf,events=[],playing=false,endT=0;
const $=id=>document.getElementById(id);
// One output gain for everything the app plays (song, metronome, single notes, editor)
let outGain;
const volume=()=>($("vol").value/100)**2;   // squared: feels more even
// iPhone/iPad: the silent switch mutes Web Audio unless the page declares itself as media playback;
// with the microphone open it has to be "play-and-record" instead
const audioMode=type=>{if(navigator.audioSession)navigator.audioSession.type=type};
// Call from a tap or click: creates the audio context and wakes it up (iOS also has "interrupted")
function audio(){audioMode(mics?"play-and-record":"playback");ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();if(ctx.state!=="running")ctx.resume()}
function output(){if(!outGain){outGain=ctx.createGain();outGain.gain.value=volume();outGain.connect(ctx.destination)}return outGain}
const nr=i=>cur.free?i+cur.firstBar:!i&&bars.length>1&&barLen(bars[0])<cur.meter-.01?T("pickup"):barNumbers(bars,cur.meter,cur.firstBar)[i];
let flat=[],pos=0;
const barLen=barSum;
const seq=()=>sel?range(sel[0],sel[1]):order.flatMap(b=>{const s=flat.indexOf(bars[b][0]);return range(s,s+bars[b].length-1)});
const curNote=()=>seq()[pos]??0;
const barNo=i=>nr(flat[i].bar);
// The sheet area only shows what helps while playing: the selection. Everything else is in the “Song” panel.
function info(){document.querySelector(".bar").classList.toggle("empty",!sel);
 $("info").textContent=sel?`${T("Selection: {n} notes",{n:sel[1]-sel[0]+1})} (${T("bar ")}${barNo(sel[0])}${flat[sel[1]].bar>flat[sel[0]].bar?T("–")+barNo(sel[1]):""})`:""}
// Click area per note: reaches halfway to the neighbouring note
// The note head; in a chord the top one, which is the one that is played
const head=el=>{const h=[...el.querySelectorAll(".abcjs-notehead")];return h.length>1?h.map(x=>[x.getBBox().y,x]).reduce((a,b)=>b[0]<a[0]?b:a)[1]:h[0]||el};
const staffBox=el=>(el.closest(".abcjs-staff-wrapper")||el.parentNode).getBBox();
const svgEl=(tag,attr)=>{const e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const[a,v]of Object.entries(attr))e.setAttribute(a,v);return e};
function hits(){flat=bars.flatMap((b,bi)=>b.map(n=>(n.bar=bi,n)));drawOrnaments();
 const bx=flat.map(n=>head(n.el).getBBox()),sb=flat.map(n=>staffBox(n.el)),mid=i=>bx[i].x+bx[i].width/2;
 const same=(i,j)=>j>=0&&j<flat.length&&Math.abs(sb[i].y-sb[j].y)<5;
 rects=flat.map((n,i)=>{const x=same(i,i-1)?(mid(i-1)+mid(i))/2:bx[i].x-10,x2=same(i,i+1)?(mid(i)+mid(i+1))/2:bx[i].x+bx[i].width+10;
  const r=svgEl("rect",{x,width:Math.max(4,x2-x),y:sb[i].y-6,height:sb[i].height+12,class:"hit","data-i":i});
  n.el.ownerSVGElement.appendChild(r);return r})}
// Small fingering diagrams under each note; staggered in two rows only if very crowded.
// On phones they stagger earlier instead of shrinking: otherwise every line has another size.
// Returns how many pixels are missing to the next staff line.
function underGrips(){if(!$("under").checked||unmeasured())return 0;let missing=0;
 const k=gripSize(),names=$("names").checked,tall=names?450:330,narrow=$("score").clientWidth<620;
 const lines=[];flat.forEach((n,i)=>{if(n.midi===null||tiedTo(flat[i-1],n))return;const y=staffBox(n.el).y;
  let l=lines.find(l=>Math.abs(l.y-y)<5);if(!l)lines.push(l={y,items:[]});const b=head(n.el).getBBox();l.items.push({i,n,x:b.x+b.width/2})});
 for(const l of lines){const gap=Math.min(70,...l.items.slice(1).map((o,k)=>o.x-l.items[k].x)),two=Math.max(34,Math.min(62,gap*1.7)),one=Math.min(84,gap-2),w=k*(narrow?Math.max(one,two):gap>=42?one:two),h=w*tall/380;
  const base=Math.max(...flat.filter(n=>Math.abs(staffBox(n.el).y-l.y)<5).map(n=>{const b=n.el.getBBox();return b.y+b.height}))+10;
  const used=[];   // right edge per row
  for(const o of l.items){let row=0;while(used[row]>o.x-w/2-1)row++;used[row]=o.x+w/2;const c=COVER[o.n.midi+trans];
   const g=svgEl("svg",{x:o.x-w/2,y:base+row*(h+2),width:w,height:h,viewBox:"0 0 380 "+tall,class:"ug","data-i":o.i});
   g.innerHTML=c===undefined?'<text x="190" y="220" font-size="150" text-anchor="middle" fill="#9b2fae">✕</text>':ocarina(c);
   const m=o.n.midi+trans;if(names)g.innerHTML+=`<text x="190" y="440" font-size="130" font-weight="700" text-anchor="middle" fill="currentColor">${m<60?"↓":m>=72?"↑":""}${NAMES[m%12]}</text>`;
   o.n.el.ownerSVGElement.appendChild(g);l.bottom=Math.max(l.bottom||0,base+row*(h+2)+h)}}
 // Top of the next line: the staff and everything sticking out above it
 lines.forEach((l,k)=>{const next=lines[k+1];if(!next)return;
  const top=Math.min(...flat.filter(n=>Math.abs(staffBox(n.el).y-next.y)<5).map(n=>Math.min(staffBox(n.el).y,n.el.getBBox().y)));
  missing=Math.max(missing,l.bottom+8-top)});
 // last line: extend the drawing area
 const svg=$("score").querySelector("svg"),vb=svg&&svg.viewBox.baseVal,end=lines.at(-1)?.bottom+8;
 if(vb&&vb.height&&end>vb.y+vb.height){svg.setAttribute("viewBox",`${vb.x} ${vb.y} ${vb.width} ${end-vb.y}`);const box=svg.parentNode;
  if(box.style.paddingBottom)box.style.paddingBottom=(end-vb.y)/svg.viewBox.baseVal.width*100+"%"}
 return missing}
function drawCursor(){document.getElementById("cursor")?.remove();const n=flat[curNote()];if(!n)return;
 const b=n.el.getBBox(),s=staffBox(n.el),x=b.x-4,g=svgEl("g",{id:"cursor"});
 g.appendChild(svgEl("line",{x1:x,x2:x,y1:s.y-8,y2:s.y+s.height+8}));
 g.appendChild(svgEl("circle",{cx:x,cy:s.y-12,r:7,class:"knob"}));
 n.el.ownerSVGElement.appendChild(g);
 if(n.midi!==null)showNote(n.midi+trans,n.step);
 let j=curNote();while(tiedTo(flat[j-1],flat[j]))j--;
 document.querySelectorAll(".ug").forEach(u=>u.classList.toggle("cur",+u.dataset.i===j));info()}
// A note that is played twice: the pass that is nearer to where we are
function setCursor(i){if(sel&&(i<sel[0]||i>sel[1]))sel=null;const near=pos;pos=seq().reduce((b,x,p)=>x===i&&(b<0||Math.abs(p-near)<Math.abs(b-near))?p:b,-1);pos=Math.max(0,pos);mark()}
function setSel(a,b){const c=curNote();sel=[Math.min(a,b),Math.max(a,b)];pos=c>=sel[0]&&c<=sel[1]?c-sel[0]:0;mark()}
const NAMES=LANG==="de"?["C","Cis","D","Es","E","F","Fis","G","Gis","A","B","H"]:["C","C#","D","Eb","E","F","F#","G","G#","A","Bb","B"];
const LETTERS="CDEFGAB",NAT=[0,2,4,5,7,9,11];
const octaveWord=m=>m<60?T("low ")  :m>=72?T("high "):"";
const nname=m=>octaveWord(m)+NAMES[m%12];
// step: position on the staff (0 = C4). Returns letter, accidental and octave as notated
function spell(m,step){if(step==null)step=[0,0,1,2,2,3,3,4,4,5,6,6][m%12]+7*Math.floor(m/12-5);
 const l=((step%7)+7)%7,oct=Math.floor(step/7),acc=m-(60+12*oct+NAT[l]);return{l,oct,acc}}
function label(m,step){const{l,acc}=spell(m,step),base=(LANG==="de"?"CDEFGAH":"CDEFGAB")[l];
 let n=acc==0?base:LANG!=="de"?(acc==1?base+"#":acc==-1?base+"b":NAMES[m%12]):acc==1?base+"is":acc==-1?({E:"Es",A:"As",H:"B"}[base]||base+"es"):NAMES[m%12];
 const other=NAMES[m%12];return octaveWord(m)+n+(n!==other?` (= ${other})`:"")}
let LO=60,HI=79;
const notes=()=>bars.flat().filter(n=>n.midi!==null);
const bad=s=>unmeasured()?[]:notes().filter(n=>n.midi+s<LO||n.midi+s>HI||COVER[n.midi+s]===undefined);
// Increase staff spacing until the fingering diagrams no longer cover anything
function layout(){let sep=105;for(let i=0;i<5;i++){build(sep);hits();const missing=underGrips();if(missing<=0)return;sep+=Math.ceil(missing*.8)+4}}
// Tonic of the piece (pitch class) and mode, from the K: line
function tonic(){const m=cur.abc.match(/^K:\s*([A-G])([#b]?)\s*([A-Za-z]*)/m);if(!m)return null;
 const mode=m[3].toLowerCase();return{pc:(NAT[LETTERS.indexOf(m[1])]+(m[2]==="#"?1:m[2]==="b"?11:0))%12,
  mode:mode.startsWith("dor")?"Dorian":mode.startsWith("mix")?"Mixolydian":mode.startsWith("min")||mode==="m"||mode.startsWith("aeo")?"minor":""}}
const keyName=s=>{const k=tonic();return k?NAMES[(k.pc+s+24)%12]+(k.mode?" "+T(k.mode):""):""};
// All twelve keys, each in the octave that fits the ocarina best
function keyGrid(){const box=$("keygrid"),n=notes();box.innerHTML="";if(!tonic()||!n.length||unmeasured())return;
 const list=[];for(let c=0;c<12;c++){const best=[c-12,c,c+12].filter(s=>Math.abs(s)<=12)
   .sort((a,b)=>bad(a).length-bad(b).length||Math.abs(a)-Math.abs(b))[0];list.push(best)}
 list.sort((a,b)=>(tonic().pc+a+24)%12-(tonic().pc+b+24)%12);
 for(const s of list){const out=bad(s).length,l=estimate(n,cur.tempo,s),b=document.createElement("button");
  b.type="button";b.dataset.s=s;b.setAttribute("aria-pressed",(s-trans)%12===0);b.className=((s-trans)%12===0?"cur ":"")+(out?"out":"fits");
  b.title=(trans===s?"":(s>0?"+":"")+s+" · ")+LEVELS[l];
  b.innerHTML=`<b>${esc(keyName(s))}</b><i class="l${l+1}" role="img" aria-label="${LEVELS[l]}">${"●".repeat(l+1)}</i><small>${out?esc(T("{n} outside",{n:out})):esc(T("fits"))}</small>`;
  b.onclick=()=>keepFocus(box,()=>{low=false;transpose(s)});box.appendChild(b)}}
// The most important facts about what is on the sheet right now
function facts(){const m=notes().map(n=>n.midi+trans);
 $("facts").textContent=m.length?[LEVELS[/^[123]$/.test(cur.level)?cur.level-1:estimate(notes(),cur.tempo,trans)],keyName(trans),
  nname(Math.min(...m))+" – "+nname(Math.max(...m)),cur.tempo+" BPM"].filter(Boolean).join(" · "):""}
function show(){layout();keyGrid();facts();ornList();const out=bad(trans);out.forEach(n=>n.el.classList.add("out"));
 $("range").classList.toggle("warn",out.length>0||unmeasured());
 $("tv").textContent=(trans>0?"+":"")+trans;
 $("range").textContent=unmeasured()?T("OcFlow does not know the notes of your ocarina yet: Instrument → Calibrate ocarina."):out.length?(out.length==1?T("⚠ 1 note (purple) is outside your range."):T("⚠ {n} notes (purple) are outside your range.",{n:out.length})):T("✓ All notes are within your range.");
 const m=notes().map(n=>n.midi+trans);$("srange").textContent=$("range").textContent+(m.length?T(" Lowest note: {a}, highest: {b}.",{a:nname(Math.min(...m)),b:nname(Math.max(...m))}):"");
 $("srange").classList.toggle("warn",out.length>0);}
function transpose(s){if(!Number.isFinite(s))return;const was=playing;if(!waitLive())stop();trans=Math.max(-12,Math.min(12,s));store.set("tr-"+songKey(cur),trans);show();mark();panel();waitMoved(true);if(was)start()}
$("down").onclick=e=>{e.preventDefault();low=false;transpose(trans-1)};$("up").onclick=e=>{e.preventDefault();low=false;transpose(trans+1)};
// Fingering effort: semitones > extra holes (below C) > very high notes
const cost=s=>notes().reduce((c,n)=>{const m=n.midi+s;if(m<LO||m>HI||COVER[m]===undefined)return c+1000;
 return c+([1,3,6,8,10].includes(m%12)?3:0)+(m>=76?1:0)+(m>77?3:0)+(COVER[m].includes("?")?2:0)},Math.abs(s)*.1);
$("fit").onclick=()=>{low=false;let best=0;for(let s=-12;s<=12;s++)if(cost(s)<cost(best))best=s;transpose(best)};
function mark(){noteBox(null);rects.forEach((r,i)=>r.classList.toggle("sel",!!sel&&i>=sel[0]&&i<=sel[1]));drawCursor()}
let drag=null;
const at=e=>{const h=document.elementsFromPoint(e.clientX,e.clientY).find(x=>x.classList.contains("hit"));return h?+h.dataset.i:null};
$("score").addEventListener("pointerdown",e=>{if(!e.isPrimary){drag=null;return}   // second finger: zooming
 const knob=e.target.classList.contains("knob"),i=knob?curNote():at(e);if(i===null)return;
 // A finger may only want to scroll: act once it is clear that it is a tap or a sideways drag
 if(e.pointerType==="touch"&&!knob){drag={mode:"note",from:i,moved:false,was:false,touch:{x:e.clientX,y:e.clientY}};return}
 const was=playing;if(was)stop();
 if(e.shiftKey&&!knob){setSel(curNote(),i);drag={mode:"done",was};return}
 drag={mode:knob?"cursor":"note",from:i,moved:false,was};e.preventDefault()});
addEventListener("pointermove",e=>{if(!drag||drag.mode=="done"||!e.isPrimary)return;let i=at(e);
 // the knob sits above the notes
 if(drag.mode==="cursor")for(let dy=10;i===null&&dy<=50;dy+=10)i=at({clientX:e.clientX,clientY:e.clientY+dy});if(i===null)return;
 const t=drag.touch;
 if(t){const dx=Math.abs(e.clientX-t.x);if(dx<20||dx<Math.abs(e.clientY-t.y))return;drag.touch=null;drag.was=playing;if(playing)stop()}
 if(drag.mode=="cursor")setCursor(i);else if(i!==drag.from||drag.moved){drag.moved=true;setSel(drag.from,i)}});
addEventListener("pointerup",()=>{if(!drag)return;if(drag.touch){drag.was=playing;if(playing)stop()}if(drag.mode=="note"){if(drag.moved){pos=0;mark()}else{setCursor(drag.from);if(ornOn&&!drag.was&&$("waitbar").hidden)noteBox(drag.from)}}
 const was=drag.was;drag=null;if(was)start(false)});
// The browser took over (scrolling): leave playback alone, or resume it
addEventListener("pointercancel",()=>{const was=drag&&drag.was;drag=null;if(was)start(false)});
// While the user scrolls, playback does not pull the page back
let scrolledAt=-1e9;
// Nothing glides for people who asked their system for less movement
const calm=()=>matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth";
for(const type of["touchmove","wheel"])addEventListener(type,()=>scrolledAt=performance.now(),{passive:true});
$("score").addEventListener("dblclick",e=>{const i=at(e);if(i===null)return;const b=flat[i].bar,a=flat.indexOf(bars[b][0]);const was=playing;halt();setSel(a,a+bars[b].length-1);pos=0;mark();waitMoved(true);if(was)start(false)});
function tone(f,t,dur,vol,type){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=f;o.type=type||"sine";
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.02);g.gain.setValueAtTime(vol,t+Math.max(.025,dur-.05));g.gain.linearRampToValueAtTime(0,t+dur);
 o.connect(g).connect(master);o.start(t);o.stop(t+dur+.02)}
/* Playback as on the ocarina: notes under a slur share one breath, only the fingers change. A new breath (or the
   tongue) starts where no slur leads on. */
// One note as a list of [frequency, seconds], with its ornament. slide: pitch it slides up from; vib: how far the pitch sways
function part(n,hz,len,ornaments){const f=hz(n.midi),p={seq:[],len};
 if(ornaments){const step=Math.min(.08,len/8);p.seq=n.grace.map(m=>[hz(m),step]);
  // Trill as fingered: from the note above, calmly at first, then faster; the main note rings on with a little vibrato
  if(n.trill){const end=len-p.seq.length*step-Math.min(.6,len*.3);let x=0,h=.14;
   do{for(const g of[hz(n.up),f]){const d=Math.min(h*(.94+Math.random()*.12),len/4);p.seq.push([g,d]);x+=d;h=Math.max(.08,h*.9)}}while(x+2*h<end);p.vib=.007}
  if(n.orn==="mordent")p.seq.push([f,step],[hz(n.lo),step]);
  if(n.orn==="prall")p.seq.push([f,step],[hz(n.up),step]);
  if(n.orn==="turn"){const s=Math.min(.12,len/5);p.seq.push([hz(n.up),s],[f,s],[hz(n.lo),s])}
  if(n.slide)p.slide=hz(n.lo);if(n.vib)p.vib=.009}
 p.seq.push([f,Math.max(.01,len-p.seq.reduce((a,x)=>a+x[1],0))]);return p}
// How the ocarina sounds: clear (one plain tone, needs the least computing power), soft (breath, air, a little room) or wide (more room, for slow pieces)
const ROOM={soft:.22,wide:.6},soundKind=()=>$("sound").value;
// A little room around the ocarina, and the air that is always in its tone. Both are made once per audio context.
const airs=new WeakMap,AIR=2000;
function airOf(c){let a=airs.get(c);if(!a){const sr=c.sampleRate,make=(ch,sec,f)=>{const b=c.createBuffer(ch,Math.round(sr*sec),sr);for(let k=0;k<ch;k++){const d=b.getChannelData(k);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*f(i/d.length)}return b};
  const noise=make(1,2,()=>1),d=noise.getChannelData(0),w=2*Math.PI*AIR/sr,al=Math.sin(w)/1.6,k=1/(1+al);let x1=0,x2=0,y1=0,y2=0;
  // band of noise around AIR, filtered once here instead of in every breath: phones have to keep up. The second round closes the loop
  const s0=d.slice();for(let r=0;r<2;r++){for(let i=0;i<d.length;i++){const x=s0[i],y=k*(al*(x-x2)+2*Math.cos(w)*y1-(1-al)*y2);x2=x1;x1=x;y2=y1;y1=y;d[i]=y}}
  airs.set(c,a={noise,room:make(2,1.4,x=>(1-x)**4)})}return a}
function roomOf(to){if(!to.room){const r=to.room=ctx.createConvolver(),w=ctx.createGain();r.buffer=airOf(ctx).room;w.gain.value=ROOM[soundKind()]||ROOM.soft;r.connect(w).connect(to)}return to.room}
function breath(parts,t){const plain=soundKind()==="clear",g=ctx.createGain(),arc=ctx.createGain(),len=parts.reduce((a,p)=>a+p.len,0),V=.3,lfo=parts.some(p=>p.vib)&&ctx.createOscillator();
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(V,t+(plain?.02:Math.min(.05,len/4)));let x=t;
 // the same note twice under a slur: the fingers cannot separate them, so the tongue does, softly
 parts.slice(1).forEach((p,i)=>{x+=parts[i].len;if(p.seq[0][0]===parts[i].seq.at(-1)[0]){const d=Math.min(.04,parts[i].len/4,p.len/4);g.gain.setValueAtTime(V,x-d);g.gain.linearRampToValueAtTime(V*.25,x);g.gain.linearRampToValueAtTime(V,x+d)}});
 g.gain.setValueAtTime(V,plain?t+Math.max(.025,len-.05):t+len-Math.min(.16,len*.2));g.gain.linearRampToValueAtTime(0,t+len);
 if(plain)g.connect(master);else{g.connect(arc);arc.connect(master);arc.connect(roomOf(master));
 // a long breath opens up and then lets go, a short one stays level
 const deep=Math.min(1,len/2);arc.gain.setValueAtTime(1-.3*deep,t);arc.gain.linearRampToValueAtTime(1,t+len*.35);arc.gain.linearRampToValueAtTime(1-.18*deep,t+len);
 const air=ctx.createBufferSource(),hiss=ctx.createGain();air.buffer=airOf(ctx).noise;air.loop=true;air.playbackRate.value=parts[0].seq.at(-1)[0]*3/AIR;
 hiss.gain.setValueAtTime(.09,t);hiss.gain.setTargetAtTime(.025,t+.03,.04);air.connect(hiss).connect(g);air.start(t,Math.random());air.stop(t+len+.02)}
 // vibrato begins once the note is steady and fades at its end; the pitch moves with the breath
 const pulse=(param,x,rest,depth)=>{const d=ctx.createGain(),s=x+rest*.2;d.gain.setValueAtTime(0,s);d.gain.linearRampToValueAtTime(depth,s+rest*.25);d.gain.setValueAtTime(depth,x+rest*.85);d.gain.linearRampToValueAtTime(0,x+rest);lfo.connect(d).connect(param)};
 if(lfo){lfo.frequency.value=5;lfo.start(t);lfo.stop(t+len+.02)}
 [[1,1],[2,.06]].forEach(([m,v])=>{const o=ctx.createOscillator(),a=ctx.createGain(),f=o.frequency;a.gain.value=v;let x=t;
  f.setValueAtTime(parts[0].seq[0][0]*m,t);
  for(const p of parts){for(const[hz,d]of p.seq){if(x>t)f.setTargetAtTime(hz*m,x,.006);x+=d}
   const[hz,rest]=p.seq.at(-1),on=x-rest;
   if(p.slide){f.setValueAtTime(p.slide*m,on);f.exponentialRampToValueAtTime(hz*m,on+Math.min(.2,rest/3))}
   if(p.vib){pulse(f,on,rest,hz*m*p.vib);if(m===1)pulse(g.gain,on,rest,p.vib*5)}}
  o.connect(a).connect(g);o.start(t);o.stop(t+len+.02)})}
// Plays notes one after the other: call it with (note, start, seconds, whether a slur leads on to the next one)
function singer(hz,ornaments,play=breath){let parts=[],from=0;
 return(n,t,len,on)=>{if(!parts.length)from=t;if(n.staccato){len*=.5;on=false}parts.push(part(n,hz,len,ornaments));if(!on){play(parts,from);parts=[]}}}
// Does the slur over list[j] lead on to a note?
const leadsOn=(list,j)=>!!(list[j].slur&&list[j+1]&&list[j+1].midi!==null);
// Fermata: how many extra beats to hold
const holdOf=n=>n.fermata?n.d*.75:0;
const swing=p=>{const beat=60/+$("bpm").value;if(!cur.swing)return p*beat;const w=Math.floor(p),f=p-w;return(w+(f<=.5?f*4/3:2/3+(f-.5)*2/3))*beat};
// Does a short bar lead into the next one? The pickup of the piece or of a part does, the last bar of a part does not
const leadsIn=(k,len,m=meterAt(bars[k][0]))=>!cur.free&&len<m-.01&&(k===0?bars.length>1:splitBar(bars,k,m)||len<=m/2&&!bars[k].endRepeat&&!!bars[k+1]&&!bars[k+1].startRepeat);
// Beat of a note within its bar (a pickup counts from the end)
const offset=i=>{const n=flat[i],b=bars[n.bar];const len=barLen(b);return (leadsIn(n.bar,len)?meterAt(n)-len:0)+b.slice(0,b.indexOf(n)).reduce((s,x)=>s+x.d,0)};
/* Every sound that exists costs computing power, also one that is not due yet: a long piece would keep a phone busy
   with hundreds of them. So they are made shortly before; all at once only when the page goes to the background,
   where timers may stop. */
// What the metronome clicks, in quarter notes: three eighths in 6/8, 9/8 and 12/8, single eighths in 3/8, 5/8 and 7/8
const meterAt=n=>n?.meter||cur.meter,stretch=(n,s=cur)=>n?.q?(s.written||s.tempo)/n.q:1;
const clickUnit=n=>{const m=/^(\d+)\/(\d+)/.exec((n?.meter?n.sig:cur.sig)||"");if(!m||m[2]<8)return 1;const u=4/m[2];return m[1]%3===0&&m[1]>3?3*u:meterAt(n)%1?u:1};
let due=[];const SOON=12;
function makeDue(until=ctx.currentTime+SOON){if(!due.length)return;const now=due.filter(x=>x[0]<until);if(!now.length)return;due=due.filter(x=>x[0]>=until);for(const x of now)x[1]()}
document.addEventListener("visibilitychange",()=>{if(document.hidden&&playing){makeDue(Infinity);nextRound()}});
// With Loop: plan the next round, as late as possible so that Loop can still be switched off. Timers are slow in the background
function nextRound(){if($("loop").checked&&ctx.currentTime>endT-(document.hidden?1.5:.3))endT=schedule(endT,0,false)}
function schedule(t0,from,countIn){
 const click=(...a)=>due.push([a[1],()=>tone(...a)]);
 const beat=60/+$("bpm").value,metro=$("metro").checked,mult=2**((+$("oct").value-12+trans)/12);
 const list=seq().slice(from),off=offset(list[0]),n0=flat[list[0]],r0=stretch(n0);let p=countIn?meterAt(n0)+off:off%1;const origin=t0-swing(p);
 const beats=n=>{const unit=clickUnit(n);return[unit,cur.free?1e9:Math.round(meterAt(n)/unit)||1]};   // beat and clicks in a bar
 if(countIn){const[unit,per]=beats(n0);for(let i=0;i*unit<p-1e-6;i++)click(i%per?1200:1800,t0-(swing(p)-swing(i*unit))*r0,.04,.25)}
 const ns=list.map(i=>flat[i]),sing=singer(x=>440*2**((x+12-69)/12)*mult,$("trills").checked,(parts,t)=>due.push([t,()=>breath(parts,t)]));let shift=0;   // time gained by fermatas
 for(let i=0;i<ns.length;i++){const n=ns[i],r=stretch(n);const s=origin+shift+swing(p),e=s+(swing(p+n.d)-swing(p)+holdOf(n)*beat)*r;events.push({el:n.el,s,e,pos:from+i,m:n.midi===null?null:n.midi+trans});
  if(metro&&n.d<=256){const o=offset(list[i]),[unit,per]=beats(n);for(let k=Math.ceil(o/unit-1e-6);k*unit<o+n.d-1e-6;k++)click(k%per?1200:1800,s+(swing(p+k*unit-o)-swing(p))*r,.04,.18)}
  if(n.midi!==null&&!tiedTo(ns[i-1],n)){let len=e-s,q=p+n.d,j=i;while(tiedTo(ns[j],ns[j+1])){const x=ns[++j];len+=(swing(q+x.d)-swing(q)+holdOf(x)*beat)*stretch(x);q+=x.d}
   const on=leadsOn(ns,j);sing(n,s,len-(on?0:.02),on)}
  shift+=(swing(p+n.d)-swing(p))*(r-1)+holdOf(n)*beat*r;p+=n.d}
 makeDue(document.hidden?Infinity:undefined);
 return origin+shift+swing(p)}
// Keep a note in sight: in the middle of what the bars at the top and bottom leave free
function inSight(el){const top=Math.max(0,$("transport").getBoundingClientRect().bottom),low=innerHeight-$("bottom").offsetHeight,grip=document.querySelector(`#score .ug[data-i="${flat.findIndex(n=>n.el===el)}"]`);
 const r=el.getBoundingClientRect(),end=Math.max(r.bottom,grip?grip.getBoundingClientRect().bottom:0);   // with its fingering
 if(r.top<top+20||end>low-(grip?4:Math.min(40,(low-top)/6)))scrollBy({top:end-r.top>low-top-24?r.top-top-12:(r.top+end-top-low)/2,behavior:calm()})}
function start(countIn=$("cnt").checked){if(!flat.length)return;if(wm)waitStop();stop();noteBox(null);audio();
 master=ctx.createGain();master.connect(output());playing=true;awake();setBtn($("play"),"pause");
 const n0=flat[curNote()],lead=countIn?swing(meterAt(n0)+offset(curNote()))*stretch(n0):0;
 endT=schedule(ctx.currentTime+.1+lead,pos,countIn);
 timer=setInterval(()=>{makeDue();nextRound();if(!$("loop").checked&&ctx.currentTime>endT){const room=master;master=null;stop();setTimeout(()=>room.disconnect(),1500);pos=0;mark()}},50);
 let last=null;(function draw(){const t=ctx.currentTime;while(events.length&&events[0].e<t)events.shift();
  const ev=events.length&&events[0].s<=t?events[0]:null,el=ev?ev.el:null;
  if(el!==last){last&&last.classList.remove("now");if(el){el.classList.add("now");pos=ev.pos;drawCursor();if(ev.m!==null)lit(ev.m);if(performance.now()-scrolledAt>3000)inSight(el)}last=el}
  if(playing)raf=requestAnimationFrame(draw)})()}
function stop(){if(wm||!$("waitbar").hidden)waitStop();playing=false;awake();clearInterval(timer);cancelAnimationFrame(raf);events=[];due=[];master&&master.disconnect();
 els.forEach(e=>e.classList.remove("now"));setBtn($("play"),"play")}
// Before moving the cursor: follow mode goes on, and the words of the last run stay on the sheet
const halt=()=>{if(playing||wm&&!waitLive())stop()};
function jump(p){const was=playing;halt();pos=Math.max(0,Math.min(seq().length-1,p));mark();waitMoved(true);if(was)start(false)}
$("play").onclick=()=>playing?stop():start();
$("rew").onclick=()=>jump(0);
$("all").onclick=()=>{halt();const c=curNote();sel=null;pos=Math.max(0,seq().indexOf(c));mark();waitMoved(true)};
// the song's own tempo is a mark below the slider; a double click on the slider returns to it
const tempoLabel=()=>{const s=$("bpm");$("pbv").value=s.value;s.parentNode.style.setProperty("--orig",Math.max(0,Math.min(1,(cur.tempo-s.min)/(s.max-s.min))));
 s.title=T("Original tempo: {n} BPM. Double-click to return.",{n:cur.tempo})};
const keepTempo=()=>store.set("bpm-"+songKey(cur),+$("bpm").value===cur.tempo?"":$("bpm").value);
$("bpm").oninput=()=>{tempoLabel();keepTempo()};
const ownTempo=()=>{$("bpm").value=cur.tempo;tempoLabel();keepTempo();if(playing)start()};
$("bpm").ondblclick=ownTempo;
// touch screens send no double click on a slider: two quick taps
{let last=0;$("bpm").addEventListener("pointerup",e=>{if(e.pointerType!=="touch")return;if(e.timeStamp-last<400)setTimeout(ownTempo);last=e.timeStamp})}
// Typing the tempo: apply on blur or Enter, clamped to the slider range
{const el=$("pbv");
 el.addEventListener("focus",()=>el.select());
 el.addEventListener("keydown",e=>{if(e.key==="Enter")el.blur()});
 el.addEventListener("change",()=>{const v=Math.round(+el.value);
  if(el.value!==""&&v){$("bpm").value=v;keepTempo();if(playing)start()}
  tempoLabel()})}
$("bpm").onchange=$("oct").onchange=$("sound").onchange=$("trills").onchange=$("metro").onchange=()=>playing&&start();
addEventListener("keydown",e=>{// Open dialogs and input fields keep their keys
 if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;   // those belong to the browser
 if(document.querySelector("dialog[open]")||e.target.tagName==="TEXTAREA"||(e.target.tagName==="INPUT"&&!["range","checkbox"].includes(e.target.type)))return;
 if(e.target.type==="range"&&e.code!="Space")return;   // a slider keeps its arrow keys
 if(e.target.tagName==="SELECT"&&e.code!="Space")return;
 // If a button has keyboard focus, the space bar triggers that button
 if(e.code==="Space"&&e.target.matches("button:focus-visible,summary:focus-visible,[type=checkbox]:focus-visible"))return;
 if(e.code=="Space"){e.preventDefault();if(!waitLive())$("play").click()}   // by mistake or from a pedal it must not end follow mode
 else if(e.code=="ArrowRight"){e.preventDefault();jump(pos+1)}else if(e.code=="ArrowLeft"){e.preventDefault();jump(pos-1)}
 else if(e.code=="Home"){e.preventDefault();jump(0)}else if(e.code=="Escape")$("all").click()});
function header(){const own=songTips(cur);$("mynotes").hidden=!cur.notes.length;$("mynotes").querySelector("ul").innerHTML=cur.notes.map(x=>`<li>${tipHtml(x)}</li>`).join("");
 $("tips").querySelector("ul").innerHTML=(own.length?own:[T("Start slowly, then increase the tempo."),T("Select tricky spots and loop them.")]).map(x=>`<li>${tipHtml(x)}</li>`).join("");
 $("title").textContent=$("pickname").textContent=songTitle(cur);
 $("meta").innerHTML=$("smeta").innerHTML=[cur.artist!==cur.composer&&cur.artist!==T("Unknown")&&T(cur.artist),cur.composer&&T("Music: ")+T(cur.composer),cur.arranger&&"Arr.: "+cur.arranger,cur.year,T(cur.genre),cur.meterText,cur.source].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join("");
 $("bpm").value=cur.tempo;tempoLabel()}
function loadSong(i){stop();songIndex=i;cur=SONGS[i];trans=Math.max(-12,Math.min(12,Math.round(+store.get("tr-"+songKey(cur))||0)));low=false;sel=null;pos=0;store.set("song",songKey(cur));
 header();$("lyrics").closest("label").hidden=!/^w:/im.test(cur.abc);const bpm=+store.get("bpm-"+songKey(cur));if(bpm){$("bpm").value=bpm;tempoLabel()}
 show();order=playOrder(bars,cur.order);mark();panel();ornBar();scrollTo(0,0)}

/* Fingering diagrams following the ocarinamusic chart (12-hole, Asian system).
   a b c d = left hand (little finger to index), e f g = right hand, p q = split little-finger hole,
   s t = subholes, u = left thumb, v = right thumb. Listed: CLOSED holes */
const FULL="abcdefgpquv";
const COVER12={57:FULL+"st",58:FULL+"s",59:FULL+"t",60:FULL,61:"abcdefgquv",62:"abcdefguv",63:"abcdefpquv",64:"abcdefuv",
65:"abcdeuv",66:"abcdfuv",67:"abcduv",68:"abdguv",69:"abduv",70:"adguv",71:"aduv",72:"duv",73:"dev",74:"dv",75:"v",76:"d",77:"",78:"efgpq",79:"fgpq"};
/* 6-hole pendant (English system): a b c d = top holes from smallest to largest (top right, bottom right, top left,
   bottom left), s t = left and right thumb. Listed: CLOSED holes. C# and D# need half holes and are left out. */
const COVER6={60:"abcdst",62:"bcdst",64:"acdst",65:"abdst",66:"cdst",67:"bdst",68:"adst",69:"dst",70:"cst",71:"ast",72:"st",74:"s",76:""};
const HOLES6={c:[152,112,20],a:[228,112,14],d:[152,180,30],b:[228,180,24],s:[92,262,20],t:[288,262,20]};
/* 8-hole pendant: the fingerings come from playing them in (measure.js); "?" = calculated, not yet measured */
const HOLES8={a:[128,66,23],b:[100,130,25],c:[118,194,17],d:[252,66,19],e:[280,130,21],f:[262,194,15],s:[74,272,21],t:[306,272,19]};
let COVER=COVER12;
const kind=()=>$("holes").value,eight=()=>kind()==="8";
const six=()=>COVER===COVER6;
const unmeasured=()=>eight()&&!Object.keys(COVER).length;
const HOLES={a:[53,202,18],b:[84,173,18],c:[117,152,18],d:[148,124,18],s:[104,203,12],t:[195,106,12],e:[190,167,18],f:[221,132,18],g:[255,95,18],p:[267,61,12],q:[301,62,18],v:[235,232,18],u:[105,302,18]};
const staves={};
function staff(m,step){const{l,oct,acc}=spell(m,step);
 let n=({"-2":"__","-1":"_",0:"",1:"^",2:"^^"})[acc]+LETTERS[l];
 if(oct>=1)n=n.toLowerCase()+"'".repeat(oct-1);else if(oct<0)n+=",".repeat(-oct);
 if(staves[n])return staves[n];
 const box=document.createElement("div");box.style.cssText="position:absolute;left:-999px;top:0";document.body.appendChild(box);
 ABCJS.renderAbc(box,"X:1\nL:1/1\nK:C\n"+n,{staffwidth:70,paddingtop:0,paddingbottom:0,paddingleft:2,paddingright:2,scale:.85});
 const svg=box.querySelector("svg"),bb=svg.getBBox();
 // view box around the drawing, ledger lines included
 svg.setAttribute("viewBox",`0 ${bb.y-2} ${bb.x+bb.width+4} ${bb.height+4}`);svg.setAttribute("width",100);svg.setAttribute("height",68);
 staves[n]=svg.outerHTML;box.remove();return staves[n]}
function diagram(m,step){const c=COVER[m];let s=`<div class="grip" data-m="${m}"><b>${label(m,step)}</b>`;
 if(c===undefined)return s+"<div>"+T("not playable")+"</div></div>";
 return s+staff(m,step)+'<svg viewBox="0 0 380 330" width="138" height="120">'+ocarina(c)+"</svg></div>"}
function ocarina(c){let s="";
 if(eight()){const guess=c.includes("?");s=`<path d="M190 12C106 12 54 70 54 136C54 204 130 232 152 300Q156 318 166 318H214Q224 318 228 300C250 232 326 204 326 136C326 70 274 12 190 12z" fill="#fff" stroke="#222" stroke-width="3"${guess?' stroke-dasharray="18 12"':""}/>`+
   (guess?'<text x="190" y="164" font-size="100" font-weight="700" text-anchor="middle" fill="#e8953a">?</text>':'')+'<rect x="177" y="222" width="26" height="22" fill="#9aa0b5"/>';
  for(const[h,[x,y,r]]of Object.entries(HOLES8))s+=`<circle data-h="${h}" cx="${x}" cy="${y}" r="${r}" fill="${c.includes(h)?"#111":"#fff"}" stroke="#111" stroke-width="3.5"/>`;
  return s}
 if(six()){s+='<path d="M190 18C108 18 76 84 84 152c6 50 40 68 54 92 9 16 3 52 14 66h76c11-14 5-50 14-66 14-24 48-42 54-92 8-68-24-134-106-134z" fill="#fff" stroke="#222" stroke-width="3"/>';
  for(const[h,[x,y,r]]of Object.entries(HOLES6))s+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${c.includes(h)?"#111":"#fff"}" stroke="#111" stroke-width="3.5"/>`;
  return s}s+='<path d="M362 22C290 40 170 75 90 112C50 132 32 158 30 172L14 214C30 232 80 232 122 243C142 260 130 300 152 306L186 302C192 270 188 215 228 168L366 30Z" fill="#fff" stroke="#222" stroke-width="3"/><ellipse cx="169" cy="303" rx="18" ry="7" fill="#fff" stroke="#222" stroke-width="3"/>';
 for(const[h,[x,y,r]]of Object.entries(HOLES))s+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${c.includes(h)?"#111":"#fff"}" stroke="#111" stroke-width="3.5"/>`;
 return s}
const tip=document.createElement("div");tip.id="tip";document.body.appendChild(tip);
function panel(){const on=$("grips").checked&&!unmeasured();$("chart").style.display=on?"flex":"none";
 $("chart").innerHTML=on?[...new Map(notes().map(n=>[n.midi+trans,n.step])).entries()].sort((a,b)=>a[0]-b[0]).map(([m,s])=>diagram(m,s)).join(""):"";pad()}
// Room for what is fixed at the bottom; the buttons for ornaments stand above it
const pad=()=>document.body.style.paddingBottom=$("bottom").offsetHeight+(ornOn?110:0)+"px";
function lit(m){showNote(m);document.querySelectorAll("#chart .grip").forEach(g=>{const on=+g.dataset.m===m;g.classList.toggle("cur",on);if(on){const c=$("chart");c.scrollTo({left:g.offsetLeft-c.clientWidth/2+g.offsetWidth/2,behavior:calm()})}})}
$("grips").onchange=panel;
$("under").onchange=$("names").onchange=$("gsize").onchange=()=>redraw();
$("score").addEventListener("pointermove",e=>{const n=notes().find(n=>{const r=head(n.el).getBoundingClientRect();
  return Math.abs(e.clientX-(r.left+r.width/2))<10&&Math.abs(e.clientY-(r.top+r.height/2))<14});
 if(!n||e.buttons){tip.style.display="none";return}
 tip.innerHTML=diagram(n.midi+trans,n.step);tip.style.display="block";
 tip.style.left=Math.max(4,Math.min(e.clientX-75,innerWidth-160))+"px";tip.style.top=(e.clientY+22+230>innerHeight?Math.max(4,e.clientY-240):e.clientY+22)+"px"});
$("score").addEventListener("pointerleave",()=>tip.style.display="none");
addEventListener("scroll",()=>tip.style.display="none");
// The lowest note of the piece lands exactly on the chosen lowest note
let low=false;
$("low").onclick=()=>{low=true;transpose(Math.max(LO,...Object.keys(COVER).slice(0,1).map(Number))-Math.min(...notes().map(n=>n.midi)))};
{const v=+store.get("lo");if([...$("lo").options].some(o=>+o.value===v)){$("lo").value=v;LO=v}}
$("lo").onchange=()=>{LO=+$("lo").value;store.set("lo",LO);low?$("low").onclick():transpose(trans)};

let lastWidth=innerWidth,resizeTimer;
addEventListener("resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(Math.abs(innerWidth-lastWidth)>60){lastWidth=innerWidth;redraw()}},250)});
