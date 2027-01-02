/* Ornaments: how to play them on the ocarina, and adding them to the song on the sheet by a click on a note.
   The song itself stays as it is: changes go into a copy that can be kept. */
const ORNAMENTS={
 trill:["Trill","Start on the note above, then alternate quickly, all in one breath."],
 grace:["Grace note","Touch the note above very briefly. Your tongue starts only the small note."],
 slide:["Slide","Start on the note below and slide the finger off the hole slowly. Blow a little harder as you go up."],
 vibrato:["Vibrato","Let your breath pulse gently. The pitch moves with it, so a little is enough."],
 prall:["Upper mordent","Play the note, flick to the note above and come back."],
 mordent:["Mordent","Play the note, flick to the note below and come back."],
 turn:["Turn","Note above, main note, note below, main note. In one breath."],
 staccato:["Staccato","Tongue it short, with a little silence after it."],
 fermata:["Fermata","Hold it longer and keep the breath steady, so that the pitch does not sag."]};
const OFFERED=["trill","grace","slide","vibrato"];
const ornamentsOf=n=>[n.trill&&"trill",n.grace.length&&"grace",n.slide&&"slide",n.vib&&"vibrato",n.orn,n.staccato&&"staccato",n.fermata&&"fermata"].filter(Boolean);
const melodic=n=>ornamentsOf(n).filter(k=>k!=="staccato"&&k!=="fermata");

// Which fingers move between two notes. Split hole and subhole belong to the finger that covers the main hole.
const FINGERS12={a:"left index finger",b:"left middle finger",c:"left ring finger",d:"left little finger",e:"right index finger",f:"right middle finger",g:"right ring finger",
 p:"right little finger",q:"right little finger",s:"left middle finger",t:"right middle finger",u:"left thumb",v:"right thumb"};
const FINGERS6={a:"right index finger",b:"right middle finger",c:"left index finger",d:"left middle finger",s:"left thumb",t:"right thumb"};
// 8-hole: named by the place in the picture, since the hand position is up to the player
const FINGERS8={a:"left hole at the top",b:"left hole in the middle",c:"left hole at the bottom",d:"right hole at the top",e:"right hole in the middle",f:"right hole at the bottom",s:"left thumb",t:"right thumb"};
function moving(a,b){const[x,y]=[a,b].map(m=>(COVER[m]||"").replace("?",""));
 return[...new Set([...x].filter(h=>!y.includes(h)).concat([...y].filter(h=>!x.includes(h))).map(h=>(eight()?FINGERS8:six()?FINGERS6:FINGERS12)[h]))]}
const hasGrip=m=>m!==null&&COVER[m+trans]!==undefined;
// The note an ornament moves to; null for vibrato, which only needs breath
const partner=(k,n)=>k==="vibrato"?null:k==="slide"?n.lo:n.up;
function howTo(k,n){const text=T(ORNAMENTS[k][1]),to=partner(k,n);if(to===null||!hasGrip(to)||!hasGrip(n.midi))return text;
 const f=moving(n.midi+trans,to+trans);
 return`${text} ${nname(n.midi+trans)} – ${nname(to+trans)}: ${f.map(x=>T(x)).join(", ")}.`+(f.length>1?" "+T("Several fingers at once: practise it slowly."):"")}

// Under "Practice": the ornaments on the sheet and how to play them
function ornList(){const count=new Map;for(const n of flat)if(n.midi!==null)for(const k of ornamentsOf(n))count.set(k,(count.get(k)||0)+1);
 $("ornlist").hidden=!count.size;$("ornlist").querySelector("ul").replaceChildren(...Object.keys(ORNAMENTS).filter(k=>count.has(k)).map(k=>{const li=document.createElement("li");
  li.innerHTML=`<b>${esc(T(ORNAMENTS[k][0]))}</b> (${count.get(k)}×): ${esc(T(ORNAMENTS[k][1]))} `;
  if(SIGNS[k]){const b=document.createElement("button");b.textContent=T("Remove");b.dataset.kind=k;b.onclick=()=>ornShow(flat.reduce((abc,n,i)=>ornamentsOf(n).includes(k)?ornamentAbc(abc,i,null,[k]):abc,cur.abc));li.append(b)}
  return li}))}

/* Signs on the sheet that say how long and where from. Vibrato: a wavy line over the whole note, close above it. Where the
   label would stand, over the highest note of the line, it seems to belong to the line before. */
const lineOf=el=>el.closest(".abcjs-staff-wrapper")||el.parentNode;
// Highest point of staff, notes, beams, signs and slurs between x and end
function highest(el,x,end){const line=lineOf(el);let top=line.querySelector(".abcjs-top-line")?.getBBox().y??staffBox(el).y;
 for(const o of line.querySelectorAll(".abcjs-notehead,.abcjs-stem,.abcjs-beam-elem,.abcjs-slur,.abcjs-note [data-name^='flags'],.abcjs-ornament,.abcjs-decoration")){const b=o.getBBox();if(b.x>end||b.x+b.width<x||b.y>=top)continue;
  if(!o.classList.contains("abcjs-slur")){top=b.y;continue}
  const n=o.getTotalLength();for(let k=0;k<=24;k++){const p=o.getPointAtLength(n*k/24);if(p.x>=x-4&&p.x<=end+4)top=Math.min(top,p.y)}}
 return top}
function drawOrnaments(){const marks=[...document.querySelectorAll("#score .abcjs-annotation")].filter(t=>/^vib/i.test(t.textContent.trim()));
 flat.filter(n=>n.vib).forEach((n,k)=>{const t=marks[k];if(!t)return;let i=flat.indexOf(n);while(tiedTo(flat[i],flat[i+1]))i++;
  const next=flat[i+1],st=staffBox(n.el),x=head(n.el).getBBox().x,
   end=Math.max(x+30,next&&lineOf(next.el)===lineOf(n.el)?head(next.el).getBBox().x-(next.bar!==flat[i].bar?22:8):st.x+st.width-8);
  let d=`M${x} ${highest(n.el,x,end)-8}`;for(let c=x,up=-1;c+6<=end;c+=6,up=-up)d+=`q3 ${up*7} 6 0`;
  n.el.wave=svgEl("path",{d,class:"ornline"});t.replaceWith(n.el.wave)});
 // Slide: one clear stroke up to the note instead of the faint sign of the notation, clear of what stands before it
 flat.filter(n=>n.slide).forEach(n=>{const h=head(n.el).getBBox(),y=h.y+h.height/2,line=lineOf(n.el);
  if(!n.grace.length)for(const o of line.querySelectorAll(".abcjs-slur")){const b=o.getBBox();if(b.width<14&&b.x>h.x-16&&b.x+b.width<h.x+6)o.remove()}
  const before=[...line.querySelectorAll(".abcjs-key-signature,.abcjs-time-signature,.abcjs-bar")].map(o=>{const b=o.getBBox();return b.x+b.width}).filter(r=>r<h.x),w=Math.max(8,h.x-Math.max(h.x-17,...before)-4);
  line.appendChild(svgEl("path",{d:`M${h.x-2-w} ${y+10}Q${h.x-2-w*.35} ${y+8.5} ${h.x-1.5} ${y+1}`,class:"ornline"}))})}

/* Writing into the notation */
const SIGN={trill:"!trill!",slide:"!slide!",vibrato:'"^vib."'};
const SIGNS={trill:/^(!trillh?!|T)$/,grace:/^\{/,slide:/^(!slide!|J)$/,vibrato:/^"[\^_<>@\d.,-]*vib/i,prall:/^(!(uppermordent|pralltriller)!|P)$/,mordent:/^(!(lower)?mordent!|M)$/,turn:/^!turn!$/};
// What may stand before the pitch of a note: labels, signs (also as one letter), grace notes, triplet, slur
const BEFORE=/\s+|"(?:\\"|[^"])*"|![^!]*!|\{[^}]*\}|\(\d(?::\d*)*|\(|[.~HJLMOPRSTuv]/;
const abcLetter=step=>{const l="CDEFGAB"[((step%7)+7)%7],o=Math.floor(step/7);return o>0?l.toLowerCase()+"'".repeat(o-1):l+",".repeat(-o)};
// Puts ornament k (null: none) on note i; the ornaments of the kinds in remove go. Returns the new notation.
function ornamentAbc(abc,i,k,remove=Object.keys(SIGNS)){const e=ABCJS.parseOnly(abc)[0].lines.flatMap(l=>(l.staff||[]).slice(0,1).flatMap(s=>s.voices[0].filter(e=>e.el_type==="note"&&e.rest?.type!=="spacer")))[i];
 const pre=new RegExp(`^(?:${BEFORE.source})*`).exec(abc.slice(e.startChar,e.endChar))[0];
 // the next letter without a sign: the key and the signs in this bar decide, as for any other note
 const sign=!k?"":k==="grace"?`{${abcLetter(Math.max(...e.pitches.map(p=>p.pitch))+1)}}`:SIGN[k];
 return abc.slice(0,e.startChar)+(pre.match(new RegExp(BEFORE,"g"))||[]).filter(x=>!remove.some(r=>SIGNS[r].test(x))).join("")+sign+abc.slice(e.startChar+pre.length)}
// The changed version as a song file. It gets a title of its own, so that the original stays; a version kept before keeps its title.
const made=s=>/ \((ornamented|plain)( \d+)?\)$/.test(s.title);
function versionText(song,abc,kind="ornamented",kindDe="verziert"){const lines=song.text.split("\n"),k=lines.findIndex(l=>l.startsWith("K:"));let title=song.title,de=song.title_de||title;
 if(!made(song)){const taken=new Set(SONGS.map(s=>s.title));let nr="";while(taken.has(`${title} (${kind}${nr})`))nr=" "+((+nr||1)+1);title+=` (${kind}${nr})`;de+=` (${kindDe}${nr})`}
 let first=true;const head=[...lines.slice(0,k),...lines.slice(k+1).filter(l=>l.startsWith("%%oca:"))].filter(l=>!/^%%oca:title_de(?!\w)/.test(l)&&!(first&&l.startsWith("T:")&&!(first=false)));
 head.splice(head.findIndex(l=>l.startsWith("X:"))+1,0,"T:"+title,"%%oca:title_de "+de);
 return[...head,lines[k]].join("\n")+"\n"+abc.slice(abc.indexOf("\n",abc.search(/^K:/m))+1)}

/* By hand: “Add ornaments” is on, a click on a note offers them, always in the same place at the bottom, so that no note is
   covered. */
let ornOn=false;
// The version with added ornaments exists only on the sheet until it is kept
const leaveVersion=()=>!cur.from||confirm(T("Your ornaments are not saved yet (“Keep it” does that). Leave them behind?"));
let leaving=false;   // asked already
addEventListener("beforeunload",e=>{if(cur?.from&&!leaving)e.preventDefault()});
function ornBar(){$("ornadd").setAttribute("aria-pressed",ornOn);$("ornbox").hidden=!ornOn&&!cur.from;$("ornhint").hidden=$("orndone").hidden=!ornOn;$("ornkeep").hidden=$("ornback").hidden=!cur.from}
function ornMode(on){ornOn=on;noteBox(null);ornBar();pad()}
// Shows the song with this notation. Once it is the same as the original again, it is the original.
function ornShow(abc){const bpm=$("bpm").value,y=scrollY,from=cur.from||cur;stop();
 if(abc===from.abc)cur=from;
 else{const bare=!readBars(abc).bars.flat().some(n=>melodic(n).length);
  cur=Object.assign(parseSong(versionText({...cur,title:from.title,title_de:from.title_de},abc,...(bare?["plain","schlicht"]:[]))),{from})}
 header();$("bpm").value=bpm;tempoLabel();show();order=playOrder(bars,cur.order);mark();panel();ornBar();scrollTo(0,y)}
function ornEdit(i,k){ornShow(ornamentAbc(cur.abc,i,k));noteBox(i);if(k)hear(i)}
function hear(i){const n=flat[i];audio();master=ctx.createGain();master.connect(output());
 singer(m=>440*2**((m-57+trans+ +$("oct").value-12)/12),true)(n,ctx.currentTime+.03,Math.max(1.2,n.d*60/$("bpm").value),false)}
function noteBox(i){const box=$("notebox");if(i===null||!flat[i]||flat[i].midi===null)return void(box.hidden=true);
 while(tiedTo(flat[i-1],flat[i]))i--;const n=flat[i],has=melodic(n);
 const button=(text,fn)=>{const b=document.createElement("button");b.textContent=text;b.onclick=fn;return b};
 const row=OFFERED.map(k=>{const to=partner(k,n),b=button(T(ORNAMENTS[k][0]),()=>ornEdit(i,has.includes(k)?null:k));b.dataset.kind=k;b.setAttribute("aria-pressed",has.includes(k));
  b.disabled=to!==null&&!hasGrip(to);b.title=b.disabled?T("The ocarina has no fingering for the neighbouring note."):howTo(k,n);return b});
 if(has.length){const b=button("✕ "+T("Remove"),()=>ornEdit(i,null));b.id="ornoff";row.push(b)}
 const name=document.createElement("b"),text=document.createElement("p");name.textContent=nname(n.midi+trans);text.textContent=has.map(k=>howTo(k,n)).join(" ");box.replaceChildren(name,...row,text);
 box.hidden=false;
 // the chosen note stays in sight
 const under=(n.el.closest(".abcjs-staff-wrapper")||n.el).getBoundingClientRect().bottom+12-box.getBoundingClientRect().top;if(under>0)scrollBy({top:under,behavior:calm()})}
addEventListener("pointerdown",e=>{if(!e.target.closest("#notebox,#score"))noteBox(null)});
addEventListener("keydown",e=>{if(e.key==="Escape")noteBox(null)});
$("ornadd").onclick=()=>ornMode(!ornOn);$("orndone").onclick=()=>{ornMode(false);$("ornadd").focus({preventScroll:true})};
$("ornback").onclick=()=>{const y=scrollY;loadSong(songIndex);scrollTo(0,y)};
$("ornkeep").onclick=async()=>{const key=songKey(cur),set={tr:trans||"",bpm:+$("bpm").value===cur.tempo?"":$("bpm").value};
 for(const k in set)store.set(k+"-"+key,set[k]);
 if(folder.dir){const why=await saveToFolder(cur.text,made(cur.from)?cur.from:null);if(why)alert(why)}else addSongs(cur.text)};
