{const v=store.get("volume");if(v!==null&&v!==undefined&&v!=="")$("vol").value=v}
$("vol").oninput=()=>{store.set("volume",$("vol").value);if(outGain)outGain.gain.setTargetAtTime(volume(),ctx.currentTime,.02)};
$("about").onclick=()=>$("info-dlg").showModal();$("a_close").onclick=()=>$("info-dlg").close();
// Keep settings across reloads
for(const id of["oct","sound","loop","cnt","metro","trills","grips","under","names","gsize","dkeys","lyrics","holes"]){const el=$(id),box=el.type==="checkbox",v=store.get("set-"+id);
 if(v!==null&&v!==undefined){if(box)el.checked=v==="1";else if([...el.options].some(o=>o.value===v))el.value=v}
 el.addEventListener("change",()=>store.set("set-"+id,box?(el.checked?"1":"0"):el.value))}
// Phone: buttons and volume move into the menu to leave more room for the notes
const phone=matchMedia("(max-width:600px)"),volHome=$("vol").closest(".vol"),volNext=volHome.nextSibling;
function placeVolume(){if(phone.matches)document.querySelector("header .right").appendChild(volHome);else $("transport").insertBefore(volHome,volNext)}
const menu=open=>{document.querySelector("header").classList.toggle("menu",open);$("more").setAttribute("aria-expanded",open)};
$("more").onclick=()=>menu($("more").getAttribute("aria-expanded")!=="true");
document.querySelector("header .right").addEventListener("click",e=>{if(e.target.closest("button")&&!e.target.closest(".vol")&&!["theme","lang"].includes(e.target.id))menu(false)});
document.querySelector("header").addEventListener("keydown",e=>{if(e.key==="Escape"&&$("more").getAttribute("aria-expanded")==="true"){menu(false);$("more").focus()}});
// On a phone the button that opened a dialog is hidden in the closed menu: the focus goes to the menu button instead
for(const d of document.querySelectorAll("dialog"))d.addEventListener("close",()=>setTimeout(()=>{if(document.activeElement===document.body&&phone.matches&&!document.querySelector("dialog[open]"))$("more").focus({preventScroll:true})}));
phone.addEventListener("change",placeVolume);placeVolume();
// Volume: the slider opens under the speaker on hover (mouse) or stays open after a click or tap
{const box=volHome,btn=$("volbtn"),slider=$("vol");let pinned=false,drag=false,timer=0;
 const show=open=>{clearTimeout(timer);if(!open)pinned=false;box.classList.toggle("open",open);btn.setAttribute("aria-expanded",open)};
 const leave=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(!pinned&&!drag&&!box.matches(":hover"))show(false)},300)};
 box.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse")show(true)});
 box.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse")leave()});
 slider.addEventListener("pointerdown",()=>{drag=true});
 for(const t of["pointerup","pointercancel"])addEventListener(t,e=>{if(drag){drag=false;if(e.pointerType==="mouse")leave()}});
 btn.onclick=e=>{if(pinned)return show(false);show(true);pinned=true;if(!e.detail)slider.focus()};   // detail 0: keyboard
 addEventListener("pointerdown",e=>{if(!box.contains(e.target))show(false)});
 box.addEventListener("focusout",e=>{if(e.relatedTarget&&!box.contains(e.relatedTarget))show(false)});
 box.addEventListener("keydown",e=>{if(e.key==="Escape"&&box.classList.contains("open")){e.preventDefault();e.stopPropagation();btn.focus();show(false)}})}
// Virtual ocarina: by default only the current note; the key pad is optional
const dockKeys=()=>{$("dock").classList.toggle("solo",!$("dkeys").checked);pad()};
$("dkeys").addEventListener("change",dockKeys);dockKeys();
// the switch has no effect without the virtual ocarina
const dkeysState=()=>{$("dkeys").disabled=!$("vo").checked};
$("vo").addEventListener("change",dkeysState);dkeysState();
// The 8-hole ocarina brings its own pitch: both menus get an entry for it and disappear
function ownMenus(e){for(const id of["oct","t_oct"]){const s=$(id),had=s.querySelector(".own");had?.remove();
  if(eight()){const o=new Option(T("8-hole ocarina"),e?e.oct:"12.00");o.className="own";s.append(o);s.value=o.value}else if(had)s.value=store.get("set-oct")||"7";
  s.closest("label").hidden=eight()}
 $("lo").closest("label").hidden=eight();
 if(e)store.set(calKey(""),JSON.stringify(e.cal))}
// 12-hole, 8-hole or 6-hole: other fingerings and range
function setHoles(){if(!["6","8"].includes(kind()))$("holes").value="12";   // unknown stored value
 const e=eight()?calActive():null;ownMenus(e);COVER=eight()?ownCover(e):kind()==="6"?COVER6:COVER12;LO=eight()?60:+$("lo").value;HI=Math.max(...Object.keys(COVER).map(Number),72);
 for(const b of $("dockkeys").children)b.hidden=COVER[+b.dataset.m]===undefined;longOptions()}
$("holes").addEventListener("change",()=>{const was=waitOn();setHoles();low?$("low").onclick():transpose(trans);if($("vo").checked)showNote(shown??60);calPanel();waitOther(was)});
$("lyrics").addEventListener("change",()=>redraw());
/* Start: only once all modules are loaded */
setHoles();calPanel();
loadLibrary();seedFavs();
// The song opened last; on the first visit this one (or the first song, if it is not there)
const FIRST_SONG="The River Is Flowing";
{const key=store.get("song"),last=SONGS.findIndex(s=>songKey(s)===key);const first=Math.max(0,SONGS.findIndex(s=>s.title===FIRST_SONG));
 // a song that cannot be drawn must not block the start
 try{loadSong(last>=0?last:first)}catch(e){console.warn(e);loadSong(first)}startFolder(key)}
if(store.get("vo")){$("vo").checked=true;$("vo").onchange();dkeysState()}
