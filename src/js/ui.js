/* Side panel, virtual ocarina, printing */
function openPanel(id){for(const b of $("rail").children){const on=b.dataset.panel===id;b.setAttribute("aria-expanded",on);$(b.dataset.panel).classList.toggle("open",on)}
 store.set("panel",id||"")}
// Draw the sheet again (other width or view) without interrupting playback: the sound is already scheduled
function redraw(){show();if(playing){const s=seq();for(const e of events)e.el=flat[s[e.pos]].el}mark();if(wm&&wm.done!==undefined)waitShow()}
for(const b of $("rail").children)b.onclick=()=>{openPanel(b.getAttribute("aria-expanded")==="true"?"":b.dataset.panel);redraw()};
{const p=store.get("panel");openPanel(p??(innerWidth>860?"p-key":""))}

let shown=null;
function showNote(m,step){shown=m;if(!$("vo").checked)return;const c=COVER[m];
 $("dockbig").innerHTML=c===undefined?T("not playable"):`<svg viewBox="0 0 380 330">${ocarina(c)}</svg>${label(m,step)}`;
 for(const b of $("dockkeys").children)b.classList.toggle("cur",+b.dataset.m===m)}
function ping(m){if(playing)stop();edHalt();ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();ctx.resume();master=ctx.createGain();master.connect(output());
 tone(440*2**((m+12-69)/12)*2**((+$("oct").value-12)/12),ctx.currentTime+.02,.5,.3)}
for(let m=57;m<=79;m++){const b=document.createElement("button");b.dataset.m=m;b.textContent=(m<60?"↓":m>=72?"↑":"")+NAMES[m%12];b.title=nname(m);
 if([1,3,6,8,10].includes(m%12))b.className="black";b.onclick=()=>{ping(m);showNote(m)};$("dockkeys").appendChild(b)}
$("vo").onchange=()=>{$("dock").classList.toggle("open",$("vo").checked);store.set("vo",$("vo").checked?"1":"");showNote(shown??60);pad()};

$("print").onclick=()=>print();
