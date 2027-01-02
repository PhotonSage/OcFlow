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
const picked={level:new Set,genre:null,artist:null};   // null = all
// Composer and band of a song; search text without accents, so that "dvorak" finds Dvořák
const artistsOf=s=>new Set([s.artist,s.composer].filter(Boolean)),plainText=t=>t.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
// Genres get a symbol and a colour (hue); unknown ones look like "Other"
const GENRES={"Folk song":["leaf",140],"Classical":["hall",215],"Baroque":["crown",38],"Video game":["pad",265],"Christmas":["tree",165],"Film":["film",340],"Jazz":["moon",235],"Pop":["mic",315],"Sacred":["church",190],"Exercise":["target",20]};
const genreOf=s=>s.genre||"Other",look=g=>Object.hasOwn(GENRES,g)?GENRES[g]:["note",225];
// Favourites that come with a personal build (private/favorites.txt): added once, can be removed again
function seedFavs(){let seen=[];try{seen=JSON.parse(store.get("favseed"))||[]}catch(e){}
 const keys=SONGS.filter(s=>DEFAULT_FAVS.includes(s.title)).map(songKey).filter(k=>!seen.includes(k));
 if(!keys.length)return;store.set("favs",JSON.stringify([...new Set([...favs(),...keys])]));store.set("favseed",JSON.stringify([...seen,...keys]))}
// The buttons are made anew: the keyboard stays on the one at the same place
function keepFocus(box,run){const i=[...box.querySelectorAll("button")].indexOf(document.activeElement);run();if(i>=0){const all=box.querySelectorAll("button");all[Math.min(i,all.length-1)]?.focus({preventScroll:true})}}
// Buttons for difficulty and genre
function chip(box,html,on,click,cls){const b=document.createElement("button");b.type="button";b.className=cls;b.innerHTML=html;b.setAttribute("aria-pressed",on);b.onclick=()=>keepFocus($("lib"),click);box.appendChild(b);return b}
// Difficulty as a note: quarter, eighth, sixteenth. The more flags, the harder.
const levelNote=l=>`<i class="lv l${l+1}">${icon("note"+(l+1))}</i>`;
function list(){const lv=$("f-level"),box=$("f-genre"),count=new Map;lv.innerHTML=box.innerHTML="";
 LEVELS.forEach((name,l)=>chip(lv,levelNote(l)+name,picked.level.has(l),()=>{picked.level.has(l)?picked.level.delete(l):picked.level.add(l);list()},"chip"));
 for(const s of SONGS)count.set(genreOf(s),(count.get(genreOf(s))||0)+1);
 if(!count.has(picked.genre))picked.genre=null;
 const tile=(g,name,n,[ic,hue])=>chip(box,`${icon(ic)}<span>${esc(name)}<small>${n}</small></span>`,picked.genre===g,()=>{picked.genre=picked.genre===g?null:g;list()},"tile").style.setProperty("--h",hue);
 tile(null,T("All songs"),SONGS.length,["note",225]);
 // largest first, "Other" last
 for(const[g,n]of[...count].sort((a,b)=>(a[0]==="Other")-(b[0]==="Other")||b[1]-a[1]||T(a[0]).localeCompare(T(b[0]),LANG)))tile(g,T(g),n,look(g));
 artists();cards()}
// Composers and bands of the chosen genre, with the number of songs
function artists(){const box=$("f-artist"),count=new Map;
 for(const s of SONGS)if(picked.genre===null||picked.genre===genreOf(s))for(const a of artistsOf(s))count.set(a,(count.get(a)||0)+1);
 if(!count.has(picked.artist))picked.artist=null;
 box.replaceChildren(new Option(T("All artists"),""),...[...count].sort((a,b)=>T(a[0]).localeCompare(T(b[0]),LANG)).map(([a,n])=>new Option(`${T(a)} (${n})`,a)));
 box.value=picked.artist??"";box.classList.toggle("on",picked.artist!==null)}
$("f-artist").onchange=()=>{picked.artist=$("f-artist").value||null;artists();cards()};
function cards(){const words=plainText($("search").value).split(/\s+/).filter(Boolean),box=$("songs"),fav=favs(),by=$("sort").value;box.innerHTML="";
 const title=(a,b)=>songTitle(a[0]).localeCompare(songTitle(b[0]),LANG);
 const hit=SONGS.map((s,i)=>[s,i]).filter(([s])=>{const text=plainText([s.title,s.title_de,s.artist,T(s.artist),s.composer,T(s.composer),s.arranger,s.genre,T(s.genre),s.year].join(" "));return words.every(w=>text.includes(w))
   &&(picked.artist===null||artistsOf(s).has(picked.artist))&&(!picked.level.size||picked.level.has(level(s)))&&(picked.genre===null||picked.genre===genreOf(s))&&(!$("favonly").checked||fav.has(songKey(s)))})
  .sort((a,b)=>(by==="easy"?level(a[0])-level(b[0]):by==="hard"?level(b[0])-level(a[0]):by==="artist"?T(a[0].artist).localeCompare(T(b[0].artist),LANG):0)||title(a,b));
 $("found").textContent=hit.length===1?T("1 song"):T("{n} songs",{n:hit.length});
 for(const[s,i]of hit){const c=document.createElement("div"),k=songKey(s),l=level(s),[ic,hue]=look(genreOf(s));c.className="song"+(i===songIndex?" on":"");c.style.setProperty("--h",hue);
  c.innerHTML=`<button class="open" data-song="${i}"><span class="pic">${icon(ic)}</span><span class="head">${esc(songTitle(s))}<small>${esc([T(s.artist),s.user&&T("my song")].filter(Boolean).join(" · "))}</small></span><span class="lvl" title="${LEVELS[l]}">${levelNote(l)}<span class="sr">${LEVELS[l]}</span></span></button><button class="fav" aria-label="${T("Favourite")}" aria-pressed="${fav.has(k)}">${fav.has(k)?"♥":"♡"}</button>`;
  c.querySelector(".open").onclick=()=>{if(!leaveVersion())return;$("lib").close();loadSong(i)};
  c.querySelector(".fav").onclick=()=>{const f=favs();f.has(k)?f.delete(k):f.add(k);store.set("favs",JSON.stringify([...f]));keepFocus($("songs"),cards)};
  box.appendChild(c)}
 if(!hit.length)box.textContent=T("Nothing found.");
 $("del").disabled=!cur.user}
{const v=store.get("sort");if([...$("sort").options].some(o=>o.value===v))$("sort").value=v}
$("sort").onchange=()=>{store.set("sort",$("sort").value);cards()};
// data: text, or a finished Blob
function download(name,data,type="text/vnd.abc"){const a=document.createElement("a");a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:type+";charset=utf-8"}));
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const fileName=t=>(t.replace(/[^\p{L}\p{N} _-]/gu,"").trim()||T("Song"))+".abc";
function saveTexts(texts){if(!store.set("userSongs",JSON.stringify(texts))){alert(T("Your browser does not allow saving. Please save the song as a file."));return false}return true}
const keysOf=t=>splitTunes(t).map(x=>songKey(parseSong(x)));
const playable=t=>readBars(parseSong(t).abc).bars.some(b=>b.some(n=>n.midi!==null));
const plainTune=t=>t.replace(/^X:.*$/m,"").trim();
// Text of a song file: UTF-8, in old collections also Latin-1 (Windows-1252) or UTF-16
function songText(buf){const b=new Uint8Array(buf);if(b[0]===255&&b[1]===254||b[0]===254&&b[1]===255)return new TextDecoder(b[0]===255?"utf-16le":"utf-16be").decode(buf);
 try{return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(buf)}catch(e){return new TextDecoder("windows-1252").decode(buf)}}
const readText=async f=>songText(await f.arrayBuffer());
const retitled=(t,title)=>/^T:/m.test(t)?t.replace(/^T:.*$/m,()=>"T:"+title):t.replace(/^(X:.*\n)?/,x=>x+"T:"+title+"\n");
// The tune under a name that is still free in seen (key -> text): "Reel (2)" for a second version, "" if it is there already
function numbered(t,seen){const s=parseSong(t),plain=plainTune(t);let k=songKey(s);
 if(seen.has(k)){if(seen.get(k)===plain)return"";let i=1;do k=songKey({title:`${s.title} (${++i})`,composer:s.composer});while(seen.has(k));t=retitled(t,`${s.title} (${i})`).replace(/^%%oca:title_de[ \t].*$/m,x=>`${x.trimEnd()} (${i})`)}
 seen.set(k,plain);return t}
// A built-in song as an older version had it: nothing in it is the player's own, only lines added since are missing
function formerBuiltin(t){const k=songKey(parseSong(t)),now=BUILTIN.flatMap(splitTunes).find(b=>keysOf(b)[0]===k);if(!now)return false;
 const old=plainTune(t).split("\n");let i=0;for(const line of plainTune(now).split("\n"))if(line===old[i])i++;else if(!/^(w:|W:|S:|%%oca:)/.test(line))return false;
 return i===old.length}
// Add songs; same title and composer are replaced. Returns the number added.
function addSongs(text,edited=false){const known=new Set(BUILTIN.flatMap(keysOf)),good=[],seen=new Map;let same=0;   // same: there already, nothing to do
 edited||=text.includes(MARK);   // a backup that tells them apart: what has no mark is the player's own
 const tunes=splitTunes(text).filter(t=>!(t.includes(MARK)&&keysOf(t.replace(MARK,"")).every(k=>known.has(k))&&++same)).map(t=>t.replace(MARK,""));
 // several versions of one tune in the same import: number them, so that none gets lost
 for(const t of tunes)try{if(playable(t)){const x=numbered(t,seen);x?good.push(x):same++}}catch(e){console.warn(e)}
 if(!good.length){if(same)loadLibrary();return same}const added=new Set(good.flatMap(keysOf));
 // unchanged built-in songs (e.g. from a full backup) stay built-in, so that they keep getting updates
 const builtin=new Set(BUILTIN.flatMap(splitTunes).map(plainTune)),own=good.filter(t=>!builtin.has(plainTune(t))&&(edited||!formerBuiltin(t)));   // a tip or a verse taken out in the editor stays out
 if(!saveTexts([...userTexts().filter(t=>!keysOf(t).some(k=>added.has(k))),...own]))return null;   // the browser has said why
 loadLibrary();loadSong(Math.max(0,SONGS.findIndex(s=>added.has(songKey(s)))));return good.length+same}
$("pick").onclick=()=>{stop();$("search").value="";list();$("lib").showModal();if(!matchMedia("(pointer:fine)").matches)$("lib").focus()};   // no keyboard over the list on a phone
$("search").oninput=cards;$("favonly").onchange=cards;$("libclose").onclick=()=>$("lib").close();
$("import").onclick=()=>{if(leaveVersion())$("file").click()};
// Own songs that an import would replace with a different version
function replacedBy(texts){const incoming=new Map;
 for(const t of texts.flatMap(splitTunes))try{if(!t.includes(MARK)&&playable(t)){const x=numbered(t,incoming);if(x)incoming.set(songKey(parseSong(x)),plainTune(x))}}catch(e){}
 return userTexts().flatMap(splitTunes).map(t=>[parseSong(t),plainTune(t)]).filter(([s,t])=>incoming.has(songKey(s))&&incoming.get(songKey(s))!==t).map(([s])=>songTitle(s))}
$("file").onchange=async()=>{let texts=await Promise.all([...$("file").files].map(readText));$("file").value="";
 // songs in the open folder are edited there; an imported copy would stay invisible behind the file
 const inFolder=new Set(SONGS.filter(s=>s.file).map(songKey)),there=[];
 if(inFolder.size){texts=texts.map(x=>{const t=splitTunes(x);if(!t.length)return x;return t.filter(y=>{try{const s=parseSong(y);if(!inFolder.has(songKey(s)))return true;there.push(songTitle(s));return false}catch(e){return true}}).join("\n")}).filter(Boolean);
  if(there.length)alert(T("Not imported, already in your song folder: {t}",{t:there.join(", ")}));if(!texts.length)return}
 const old=replacedBy(texts);if(old.length&&!confirm(T("The import replaces your own versions of these songs: {t}. Continue?",{t:old.join(", ")})))return;
 // a file without any tune counts as one skipped entry
 const total=texts.reduce((a,t)=>a+Math.max(splitTunes(t).length,(t.match(/^\uFEFF?X:/gm)||[]).length,1),0),n=addSongs(texts.join("\n"));
 if(n===null)return;if(!n)return alert(T("No readable songs found. An .abc file is expected."));
 list();if(n<total)alert(T("{n} songs imported, {m} skipped because they could not be read.",{n,m:total-n}))};
$("export").onclick=()=>download(fileName(cur.title),withoutNotes(cur.text).replace(MARK,""));
// Songs that come with the app are marked in the backup: a later version may have better ones, and those shall stay
const MARK="%%oca:builtin 1\n";
$("backup").onclick=()=>download(T("OcFlow-songbook.abc"),SONGS.map((s,i)=>"X:"+(i+1)+"\n"+(s.user||s.file?"":MARK)+s.text.replace(/^X:.*\n/m,"")).join("\n"));
$("del").onclick=()=>{if(!cur.user||!confirm(T("Really delete “{t}”?",{t:songTitle(cur)})))return;const k=songKey(cur);
 saveTexts(userTexts().filter(t=>!keysOf(t).includes(k)));loadLibrary();loadSong(0);list()};
