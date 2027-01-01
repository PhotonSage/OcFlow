{const v=store.get("volume");if(v!==null&&v!==undefined&&v!=="")$("vol").value=v}
$("vol").oninput=()=>{store.set("volume",$("vol").value);if(outGain)outGain.gain.setTargetAtTime(volume(),ctx.currentTime,.02)};
$("about").onclick=()=>$("info-dlg").showModal();$("a_close").onclick=()=>$("info-dlg").close();
// Keep settings across reloads
for(const id of["oct","loop","cnt","metro","trills","grips","under","names","gsize","dkeys","lyrics","holes"]){const el=$(id),box=el.type==="checkbox",v=store.get("set-"+id);
 if(v!==null&&v!==undefined){if(box)el.checked=v==="1";else el.value=v}
 el.addEventListener("change",()=>store.set("set-"+id,box?(el.checked?"1":"0"):el.value))}
// Phone: buttons and volume move into the menu to leave more room for the notes
const phone=matchMedia("(max-width:600px)"),volHome=$("vol").closest("label"),volNext=volHome.nextSibling;
function placeVolume(){if(phone.matches)document.querySelector("header .right").appendChild(volHome);else $("transport").insertBefore(volHome,volNext)}
const menu=open=>{document.querySelector("header").classList.toggle("menu",open);$("more").setAttribute("aria-expanded",open)};
$("more").onclick=()=>menu($("more").getAttribute("aria-expanded")!=="true");
document.querySelector("header .right").addEventListener("click",e=>{if(e.target.closest("button")&&!["theme","lang"].includes(e.target.id))menu(false)});
phone.addEventListener("change",placeVolume);placeVolume();
// Virtual ocarina: by default only the current note; the key pad is optional
const dockKeys=()=>{$("dock").classList.toggle("solo",!$("dkeys").checked);pad()};
$("dkeys").addEventListener("change",dockKeys);dockKeys();
// the switch has no effect without the virtual ocarina
const dkeysState=()=>{$("dkeys").disabled=!$("vo").checked};
$("vo").addEventListener("change",dkeysState);dkeysState();
// 12-hole or 6-hole: other fingerings and range
function setHoles(){if($("holes").value!=="6")$("holes").value="12";   // unknown stored value
 COVER=$("holes").value==="6"?COVER6:COVER12;HI=six()?76:79;
 for(const b of $("dockkeys").children)b.hidden=COVER[+b.dataset.m]===undefined;longOptions()}
$("holes").addEventListener("change",()=>{setHoles();low?$("low").onclick():transpose(trans);if($("vo").checked)showNote(shown??60)});
$("lyrics").addEventListener("change",()=>redraw());
/* Start: only once all modules are loaded */
setHoles();calPanel();
loadLibrary();seedFavs();
// The song opened last; on the first visit this one (or the first song, if it is not there)
const FIRST_SONG="The River Is Flowing";
{const key=store.get("song"),last=SONGS.findIndex(s=>songKey(s)===key);loadSong(last>=0?last:Math.max(0,SONGS.findIndex(s=>s.title===FIRST_SONG)));startFolder(key)}
if(store.get("vo")){$("vo").checked=true;$("vo").onchange();dkeysState()}
