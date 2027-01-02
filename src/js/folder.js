/* Song folder: read .abc files from a folder on this computer and save edits straight into them.
   Needs the File System Access API (Chrome, Edge); elsewhere the button stays hidden. */
const folder={dir:null,known:null,files:new Map};   // files: name -> text as last read
const canFolder=typeof showDirectoryPicker==="function";
// The browser remembers the folder itself (IndexedDB); reading it again may need a new permission
function folderStore(mode,run){return new Promise((ok,no)=>{const q=indexedDB.open("ocflow",1);
 q.onupgradeneeded=()=>q.result.createObjectStore("handles");q.onerror=()=>no(q.error);
 q.onsuccess=()=>{const db=q.result,tx=db.transaction("handles",mode),r=run(tx.objectStore("handles"));
  tx.oncomplete=()=>{db.close();ok(r.result)};tx.onerror=tx.onabort=()=>{db.close();no(tx.error)}}})}
const fileText=async h=>readText(await h.getFile());
// One file that cannot be read (locked, only in the cloud) does not keep the others away
async function readFolder(dir){const files=new Map,bad=[];let why;
 for await(const h of dir.values())if(h.kind==="file"&&/\.abc$/i.test(h.name))try{files.set(h.name,await fileText(h))}catch(e){console.warn(e);why=e;bad.push(h.name)}
 if(why&&!files.size)throw why;
 return[files,bad]}
function folderState(info=""){const b=$("folder"),name=(folder.dir||folder.known||{}).name;b.hidden=!canFolder;
 b.textContent=folder.dir?T("Close folder “{t}”",{t:name}):folder.known?T("Reconnect folder “{t}”",{t:name}):T("Open song folder");
 $("folderinfo").textContent=info}
// Show the songs again; wanted: key of the song to open
function folderSongs(wanted){loadLibrary();const i=SONGS.findIndex(s=>songKey(s)===wanted);loadSong(Math.max(0,i));if($("lib").open)list()}
let openedFirst=null,openedLast=null;   // song shown at the start, and the one from last time
async function useFolder(dir){const[files,bad]=await readFolder(dir);folder.dir=folder.known=dir;folder.files=files;
 const now=songKey(cur);folderSongs(now===openedFirst&&openedLast?openedLast:now);openedFirst=null;
 const inFolder=new Map(SONGS.filter(s=>s.file).map(s=>[songKey(s),s.text]));
 const twice=userTexts().flatMap(splitTunes).filter(t=>inFolder.has(keysOf(t)[0])&&inFolder.get(keysOf(t)[0])!==t).map(t=>parseSong(t).title);
 const all=[...files.values()].flatMap(splitTunes),seen=new Set,same=new Set;
 for(const t of all)try{const s=parseSong(t),k=songKey(s);seen.has(k)?same.add(s.title):seen.add(k)}catch(e){}
 folderState(T("Songs in the folder: {n}. Saving writes to the file.",{n:inFolder.size})
  +(twice.length?" "+T("Also saved in this browser; the file is shown: {t}.",{t:twice.join(", ")}):"")
  +(same.size?" "+T("More than once with the same title and composer, only one of them is shown: {t}.",{t:[...same].join(", ")}):"")
  +(bad.length?" "+T("Could not be read: {t}.",{t:bad.join(", ")}):""))}
// At the start: open the last folder without a question if the browser still allows it
async function startFolder(last){openedFirst=songKey(cur);openedLast=last;folderState();if(!canFolder)return;
 try{folder.known=await folderStore("readonly",s=>s.get("dir"))||null;folderState();
  if(folder.known&&await folder.known.queryPermission({mode:"readwrite"})==="granted")await useFolder(folder.known)}
 catch(e){console.warn(e)}}
$("folder").onclick=async()=>{if(!leaveVersion())return;try{
 if(folder.dir){const k=songKey(cur);folder.dir=folder.known=null;folder.files=new Map;await folderStore("readwrite",s=>s.delete("dir"));folderSongs(k);return folderState()}
 if(folder.known&&await folder.known.requestPermission({mode:"readwrite"})==="granted")try{return await useFolder(folder.known)}catch(e){console.warn(e)}   // moved or deleted: choose again
 const dir=await showDirectoryPicker({id:"songs",mode:"readwrite"});await useFolder(dir);
 await folderStore("readwrite",s=>s.put(dir,"dir")).catch(e=>console.warn(e))}
 catch(e){if(e.name!=="AbortError"){console.warn(e);folderState(T("The folder could not be opened."))}}};

// Favourite, key and tempo follow a song that gets another title or composer
function moveSettings(from,to){if(from===to)return;const f=favs();if(f.delete(from)){f.add(to);store.set("favs",JSON.stringify([...f]))}
 for(const p of["tr-","bpm-"]){const v=store.get(p+from);if(v)store.set(p+to,v)}}
async function newFile(title){const base=title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"-").replace(/^-|-$/g,"").slice(0,80).replace(/^(con|prn|aux|nul|com\d|lpt\d)$/,"$1-song")||"song";   // Windows does not allow these names

 for(let i=1;;i++){const name=base+(i>1?"-"+i:"")+".abc";
  try{await folder.dir.getFileHandle(name)}catch(e){if(e.name==="NotFoundError")return name;if(e.name!=="TypeMismatchError")throw e}}}
// Put a tune into the text of its file; the other tunes in the file stay as they are
function replaceTune(whole,i,text){const parts=whole.split(/\n(?=X:)/),old=parts[i],x=old.match(/^X:.*$/m);
 let t=text.trimEnd();if(x)t=t.replace(/^X:.*$/m,()=>x[0].trimEnd());
 if(whole.includes("\r\n"))t=t.replace(/\n/g,"\r\n");
 parts[i]=t+old.match(/\s*$/)[0];return parts.join("\n")}
// Save a song from the editor. song: what was opened (null for a new one). Returns "" or the reason why not.
async function saveToFolder(text,song){const key=songKey(parseSong(text)),old=song&&song.file?songKey(song):null;
 if(!playable(text))return T("Not saved: the song has no notes yet.");
 if(key!==old&&SONGS.some(s=>s.file&&songKey(s)===key))return T("Not saved: your folder already has a song with this title and composer.");
 try{let name=song&&song.file,out=text;
  await folder.dir.requestPermission({mode:"readwrite"});   // the browser may have taken it back meanwhile
  // line ends and marks inside a joined file as splitTunes reads them, otherwise two tunes count as one and the second is lost
  if(name){const whole=(await fileText(await folder.dir.getFileHandle(name))).replace(/(?!^)\uFEFF/g,"").replace(/\r(?!\n)/g,"\n"),tunes=whole.split(/\n(?=X:)/).map(t=>splitTunes(t)[0]);
   const keyOf=t=>{try{return songKey(parseSong(t))}catch(e){return null}},same=tunes.lastIndexOf(song.text),i=same<0?tunes.findLastIndex(t=>t&&keyOf(t)===old):same;   // of two with one title the last is shown
   if(i<0)return T("Not saved: the song is no longer in {t}. Reload the page.",{t:name});
   if(tunes[i]!==song.text&&!confirm(T("{t} was changed outside OcFlow. Overwrite that version?",{t:name})))return T("Not saved.");
   out=replaceTune(whole,i,text)}
  else name=await newFile(parseSong(text).title);
  const w=await(await folder.dir.getFileHandle(name,{create:true})).createWritable();await w.write(out);await w.close();
  folder.files.set(name,out);if(old)moveSettings(old,key);folderSongs(key);return""}
 catch(e){console.warn(e);return T("The file could not be written. Your changes are still in the editor.")}}
