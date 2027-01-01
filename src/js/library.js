/* Library: search, load, import, back up. Your own songs live in browser storage. */
// Rough difficulty estimate from semitones, range and tempo
const LEVELS=[T("Easy"),T("Medium"),T("Hard")],levelCache=new Map();
function level(s){if(/^[123]$/.test(s.level))return s.level-1;   // set by hand with %%oca:level
 if(!levelCache.has(s.text))levelCache.set(s.text,estimate(readBars(s.abc).bars.flat().filter(n=>n.midi!==null),s.tempo,0));
 return levelCache.get(s.text)}
// Difficulty of the notes, played shift semitones higher
function estimate(n,tempo,shift){const m=n.map(x=>x.midi+shift);
 const sharp=m.filter(x=>[1,3,6,8,10].includes(x%12)).length/n.length,fast=n.filter(x=>x.d*60/tempo<.25).length/n.length;
 const pts=(sharp>.02)+(sharp>.12)+(Math.max(...m)-Math.min(...m)>14)+(fast>.05)+(fast>.3);
 return pts<2?0:pts<4?1:2}
const favs=()=>{try{return new Set(JSON.parse(store.get("favs"))||[])}catch(e){return new Set}};
const picked={level:new Set,group:new Set};
// Favourites that come with a personal build (favorites.txt next to the private songs): added once, can be removed again
function seedFavs(){let seen=[];try{seen=JSON.parse(store.get("favseed"))||[]}catch(e){}
 const keys=SONGS.filter(s=>DEFAULT_FAVS.includes(s.title)).map(songKey).filter(k=>!seen.includes(k));
 if(!keys.length)return;store.set("favs",JSON.stringify([...new Set([...favs(),...keys])]));store.set("favseed",JSON.stringify([...seen,...keys]))}
function filterBox(id,kind,values){const box=$(id);box.innerHTML="";
 for(const[v,label]of values){const n=SONGS.filter(s=>(kind=="level"?level(s):s.artist)===v).length;if(!n)continue;
  const l=document.createElement("label");l.className="check";l.innerHTML=`<input type="checkbox"${picked[kind].has(v)?" checked":""}>${esc(label)}<small>${n}</small>`;
  l.firstChild.onchange=e=>{picked[kind][e.target.checked?"add":"delete"](v);cards()};box.appendChild(l)}}
function list(){filterBox("f-level","level",LEVELS.map((l,i)=>[i,l]));filterBox("f-group","group",[...new Set(SONGS.map(s=>s.artist))].sort((a,b)=>T(a).localeCompare(T(b))).map(g=>[g,T(g)]));cards()}
function cards(){const q=$("search").value.toLowerCase().trim(),box=$("songs"),fav=favs();box.innerHTML="";
 const hit=SONGS.map((s,i)=>[s,i]).filter(([s])=>[s.title,s.title_de,s.artist,s.composer,s.arranger,s.genre,T(s.genre),s.year].join(" ").toLowerCase().includes(q)
   &&(!picked.level.size||picked.level.has(level(s)))&&(!picked.group.size||picked.group.has(s.artist))&&(!$("favonly").checked||fav.has(songKey(s))))
  .sort((a,b)=>songTitle(a[0]).localeCompare(songTitle(b[0]),LANG));
 for(const[s,i]of hit){const c=document.createElement("div"),k=songKey(s),l=level(s);c.className="song"+(i===songIndex?" on":"");
  c.innerHTML=`<button class="open" data-song="${i}"><span class="head">${esc(songTitle(s))}<small>${esc(T(s.artist))}</small></span><span class="tags"><span class="l${l+1}">${LEVELS[l]}</span>${[T(s.genre),s.meterText,s.user&&T("my song")].filter(Boolean).map(x=>`<span>${esc(x)}</span>`).join("")}</span></button><button class="fav" aria-label="${T("Favourite")}" aria-pressed="${fav.has(k)}">${fav.has(k)?"♥":"♡"}</button>`;
  c.querySelector(".open").onclick=()=>{$("lib").close();loadSong(i)};
  c.querySelector(".fav").onclick=()=>{const f=favs();f.has(k)?f.delete(k):f.add(k);store.set("favs",JSON.stringify([...f]));cards()};
  box.appendChild(c)}
 if(!hit.length)box.textContent=T("Nothing found.");
 $("del").disabled=!cur.user}
function download(name,text,type="text/vnd.abc"){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:type+";charset=utf-8"}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const fileName=t=>(t.replace(/[^\p{L}\p{N} _-]/gu,"").trim()||T("Song"))+".abc";
function saveTexts(texts){if(!store.set("userSongs",JSON.stringify(texts))){alert(T("Your browser does not allow saving. Please save the song as a file."));return false}return true}
const keysOf=t=>splitTunes(t).map(x=>songKey(parseSong(x)));
// Add songs; same title and composer are replaced. Returns the number added.
function addSongs(text){const tunes=splitTunes(text),good=[];
 for(const t of tunes){try{parseSong(t);if(readBars(parseSong(t).abc).bars.some(b=>b.some(n=>n.midi!==null)))good.push(t)}catch(e){console.warn(e)}}
 if(!good.length)return 0;const added=new Set(good.flatMap(keysOf));
 // unchanged built-in songs (e.g. from a full backup) stay built-in, so that they keep getting updates
 const plain=t=>t.replace(/^X:.*$/m,"").trim(),builtin=new Set(BUILTIN.flatMap(splitTunes).map(plain)),own=good.filter(t=>!builtin.has(plain(t)));
 if(!saveTexts([...userTexts().filter(t=>!keysOf(t).some(k=>added.has(k))),...own]))return 0;
 loadLibrary();loadSong(Math.max(0,SONGS.findIndex(s=>added.has(songKey(s)))));return good.length}
$("pick").onclick=()=>{stop();$("search").value="";list();$("lib").showModal()};$("search").oninput=cards;$("favonly").onchange=cards;$("libclose").onclick=()=>$("lib").close();
$("import").onclick=()=>$("file").click();
// Own songs that an import would replace with a different version
function replacedBy(texts){const plain=t=>t.replace(/^X:.*$/m,"").trim(),incoming=new Map;
 for(const t of texts.flatMap(splitTunes))try{incoming.set(songKey(parseSong(t)),plain(t))}catch(e){}
 return userTexts().flatMap(splitTunes).map(t=>[parseSong(t),plain(t)]).filter(([s,t])=>incoming.has(songKey(s))&&incoming.get(songKey(s))!==t).map(([s])=>songTitle(s))}
$("file").onchange=async()=>{const texts=await Promise.all([...$("file").files].map(f=>f.text()));$("file").value="";
 const old=replacedBy(texts);if(old.length&&!confirm(T("The import replaces your own versions of these songs: {t}. Continue?",{t:old.join(", ")})))return;
 // a file without any tune counts as one skipped entry
 const total=texts.reduce((a,t)=>a+(splitTunes(t).length||1),0),n=addSongs(texts.join("\n"));
 if(!n)return alert(T("No readable songs found. An .abc file is expected."));
 list();if(n<total)alert(T("{n} songs imported, {m} skipped because they could not be read.",{n,m:total-n}))};
$("export").onclick=()=>download(fileName(cur.title),cur.text);
$("backup").onclick=()=>download(T("OcFlow-songbook.abc"),SONGS.map((s,i)=>s.text.replace(/^X:.*$/m,"X:"+(i+1))).join("\n"));
$("del").onclick=()=>{if(!cur.user||!confirm(T("Really delete “{t}”?",{t:songTitle(cur)})))return;const k=songKey(cur);
 saveTexts(userTexts().filter(t=>!keysOf(t).includes(k)));loadLibrary();loadSong(0);list()};
