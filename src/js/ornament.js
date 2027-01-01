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
 $("ornlist").hidden=!count.size;$("ornlist").querySelector("ul").innerHTML=Object.keys(ORNAMENTS).filter(k=>count.has(k))
  .map(k=>`<li><b>${esc(T(ORNAMENTS[k][0]))}</b> (${count.get(k)}×): ${esc(T(ORNAMENTS[k][1]))}</li>`).join("")}

/* Writing into the notation */
const SIGN={trill:"!trill!",slide:"!slide!",vibrato:'"^vib."'};
const MELODIC=/\{[^}]*\}|!(?:trillh?|slide|turn|(?:lower|upper)?mordent|pralltriller)!|"\^vib[^"]*"/gi;
const abcLetter=step=>{const l="CDEFGAB"[((step%7)+7)%7],o=Math.floor(step/7);return o>0?l.toLowerCase()+"'".repeat(o-1):l+",".repeat(-o)};
// Puts ornament k (null: none) on note i; other ornaments of the melody on it go. Returns the new notation.
function ornamentAbc(abc,i,k){const e=ABCJS.parseOnly(abc)[0].lines.flatMap(l=>(l.staff||[]).slice(0,1).flatMap(s=>s.voices[0].filter(e=>e.el_type==="note")))[i];
 const pre=/^(?:\s|"[^"]*"|![^!]*!|\{[^}]*\}|\(\d?|[.~])*/.exec(abc.slice(e.startChar,e.endChar))[0];
 // the next letter without a sign: the key and the signs in this bar decide, as for any other note
 const sign=!k?"":k==="grace"?`{${abcLetter(e.pitches.at(-1).pitch+1)}}`:SIGN[k];
 return abc.slice(0,e.startChar)+pre.replace(MELODIC,"")+sign+abc.slice(e.startChar+pre.length)}
// The changed version as a song file. It gets a title of its own, so that the original stays; a version kept before keeps its title.
const made=s=>/ \(ornamented( \d+)?\)$/.test(s.title);
function versionText(song,abc){const lines=song.text.split("\n"),k=lines.findIndex(l=>l.startsWith("K:"));let title=song.title,de=song.title_de||title;
 if(!made(song)){const taken=new Set(SONGS.map(s=>s.title));let nr="";while(taken.has(`${title} (ornamented${nr})`))nr=" "+((+nr||1)+1);title+=` (ornamented${nr})`;de+=` (verziert${nr})`}
 let first=true;const head=[...lines.slice(0,k),...lines.slice(k+1).filter(l=>l.startsWith("%%oca:"))].filter(l=>!/^%%oca:title_de(?!\w)/.test(l)&&!(first&&l.startsWith("T:")&&!(first=false)));
 head.splice(head.findIndex(l=>l.startsWith("X:"))+1,0,"T:"+title,"%%oca:title_de "+de);
 return[...head,lines[k]].join("\n")+"\n"+abc.slice(abc.indexOf("\n",abc.search(/^K:/m))+1)}

/* By hand: “Add ornaments” is on, a click on a note offers them. The sheet stays where it is. */
let ornOn=false;
function ornBar(){$("ornadd").setAttribute("aria-pressed",ornOn);$("ornbox").hidden=!ornOn&&!cur.from;$("ornhint").hidden=$("orndone").hidden=!ornOn;$("ornkeep").hidden=$("ornback").hidden=!cur.from}
function ornMode(on){ornOn=on;noteBox(null);ornBar();pad()}
function ornEdit(i,k){const bpm=$("bpm").value,y=scrollY;stop();
 cur=Object.assign(parseSong(versionText(cur,ornamentAbc(cur.abc,i,k))),{from:cur.from||cur});
 header();$("bpm").value=bpm;tempoLabel();show();order=playOrder(bars,cur.order);mark();panel();ornBar();scrollTo(0,y);noteBox(i);if(k)hear(i)}
function hear(i){const n=flat[i];audio();master=ctx.createGain();master.connect(output());
 singer(m=>440*2**((m-57+trans+ +$("oct").value-12)/12),true)(n,ctx.currentTime+.03,Math.max(1.2,n.d*60/$("bpm").value),false)}
function noteBox(i){const box=$("notebox");if(i===null||!flat[i]||flat[i].midi===null)return void(box.hidden=true);
 while(i&&flat[i-1].tie)i--;const n=flat[i],has=melodic(n);
 const button=(text,fn)=>{const b=document.createElement("button");b.textContent=text;b.onclick=fn;return b};
 const row=OFFERED.map(k=>{const to=partner(k,n),b=button(T(ORNAMENTS[k][0]),()=>ornEdit(i,has.includes(k)?null:k));b.dataset.kind=k;b.setAttribute("aria-pressed",has.includes(k));
  b.disabled=to!==null&&!hasGrip(to);b.title=b.disabled?T("The ocarina has no fingering for the neighbouring note."):howTo(k,n);return b});
 if(has.length){const b=button("✕ "+T("Remove"),()=>ornEdit(i,null));b.id="ornoff";row.push(b)}
 const text=document.createElement("p");text.textContent=has.map(k=>howTo(k,n)).join(" ");box.replaceChildren(...row,text);
 box.hidden=false;const m=box.parentNode.getBoundingClientRect(),r=head(n.el).getBoundingClientRect(),b=n.el.getBoundingClientRect(),st=(n.el.closest(".abcjs-staff-wrapper")||n.el).getBoundingClientRect();
 // above the staff; on the first line below it, so that the buttons above the sheet stay free
 const above=Math.min(st.top,b.top)-box.offsetHeight-8;
 box.style.left=Math.max(4,Math.min(r.left+r.width/2-m.left-box.offsetWidth/2,m.width-box.offsetWidth-4))+"px";box.style.top=(above<$("score").getBoundingClientRect().top?Math.max(st.bottom,b.bottom)+8:above)-m.top+"px"}
addEventListener("pointerdown",e=>{if(!e.target.closest("#notebox,#score"))noteBox(null)});
addEventListener("keydown",e=>{if(e.key==="Escape")noteBox(null)});
$("ornadd").onclick=()=>ornMode(!ornOn);$("orndone").onclick=()=>ornMode(false);
$("ornback").onclick=()=>{const y=scrollY;loadSong(songIndex);scrollTo(0,y)};
$("ornkeep").onclick=async()=>{const key=songKey(cur),set={tr:trans||"",bpm:+$("bpm").value===cur.tempo?"":$("bpm").value};
 for(const k in set)store.set(k+"-"+key,set[k]);
 if(folder.dir){const why=await saveToFolder(cur.text,made(cur.from)?cur.from:null);if(why)alert(why)}else addSongs(cur.text)};
