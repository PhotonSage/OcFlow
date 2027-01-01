/* Calibration: how does THIS ocarina sound? For each fingered note the offset in semitones is stored
   (per ocarina setting). All microphone features subtract it. */
const CAL_STEPS=[60,67,72];
const calKey=(oct,hole6=six())=>"cal-"+(hole6?"6h-":"")+oct;
const calLoad=oct=>{try{return JSON.parse(store.get(calKey(oct)))||{}}catch(e){return{}}};
// Offset for fingered note m: linear between measured notes, constant outside
function calOffset(cal,m){const k=Object.keys(cal).map(Number).sort((a,b)=>a-b);if(!k.length)return 0;
 if(m<=k[0])return cal[k[0]];if(m>=k.at(-1))return cal[k.at(-1)];
 const i=k.findIndex(x=>x>=m),a=k[i-1],b=k[i];return cal[a]+(cal[b]-cal[a])*(m-a)/(b-a)}
function calibrated(raw,oct){const cal=calLoad(oct),first=calOffset(cal,60);
 // When checking intonation, compensate whole semitones only, so the ocarina's tuning stays visible
 if($("tuner").open&&tm.mode==="measure")return raw-Math.round(first);
 return raw-calOffset(cal,raw-first)}
const octName=oct=>[...$("oct").options].find(o=>o.value===String(oct))?.textContent||"";
const calValues=cal=>Object.entries(cal).map(([m,v])=>`${nname(+m)} ${signed(v*100)}`).join(", ")+" "+T("cents");
function calText(){const oct=$("t_oct").value;return isCal(oct)?T("Active calibration: {n}",{n:calName(oct)})+" · "+calValues(calLoad(oct)):T("Not calibrated yet.")}
/* Saved calibrations: a list of {id,name,oct,six,cal,ok,at}. Each instrument setting uses one of them (calKey+"-id");
   its values are copied to calKey, where the microphone features read them. */
const calList=()=>{try{const a=JSON.parse(store.get("cals"));return Array.isArray(a)?a.filter(calValid):[]}catch(e){return[]}};
const calStore=list=>{const ok=store.set("cals",JSON.stringify(list));if(!ok)alert(T("Your browser does not allow saving. Please save the calibration as a file."));return ok};
// Files are untrusted: only known instruments and plausible numbers
function calValid(e){const ok=v=>typeof v==="number"&&Math.abs(v)<=14;
 return !!e&&typeof e==="object"&&typeof e.name==="string"&&!!octName(e.oct)&&!!e.cal&&typeof e.cal==="object"&&ok(e.cal[60])&&Object.entries(e.cal).every(([m,v])=>CAL_STEPS.includes(+m)&&ok(v))}
const calActive=oct=>calList().find(e=>e.id===store.get(calKey(oct)+"-id"));
const calDate=e=>e&&/^\d{4}-\d\d-\d\d$/.test(e.at)?new Date(e.at+"T12:00").toLocaleDateString(LANG):"";
const calName=oct=>{const e=calActive(oct),d=calDate(e);return(e?.name||octName(oct))+(d?" ("+d+")":"")};
const calFor=oct=>calList().filter(e=>String(e.oct)===String(oct)&&!!e.six===six());
// Use a saved calibration for its instrument; null = none
function calUse(oct,e,hole6=six()){const k=calKey(oct,hole6);store.set(k,JSON.stringify(e?e.cal:{}));store.set(k+"-ok",e?.ok?"1":"");store.set(k+"-id",e?.id||"")}
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function freeName(name,list){let n=name,i=2;while(list.some(e=>e.name===n))n=name+" "+i++;return n}
// Write the values just measured into the active entry, or into a new one
let calFresh=false;   // “New”: keep the active calibration and start another entry
function calKeep(oct){const list=calList(),id=calFresh?"":store.get(calKey(oct)+"-id");calFresh=false;let e=list.find(x=>x.id===id);
 if(!e){e={id:newId(),name:freeName(octName(oct),list),oct:String(oct),six:six()};list.push(e);store.set(calKey(oct)+"-id",e.id)}
 const d=new Date();Object.assign(e,{cal:calLoad(oct),ok:store.get(calKey(oct)+"-ok")==="1",at:[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,"0")).join("-")});calStore(list)}
// Calibrations from older versions had no entry in the list
for(const hole6 of[false,true])for(const o of $("oct").options){const k=calKey(o.value,hole6);if(store.get(k+"-id"))continue;let cal;try{cal=JSON.parse(store.get(k))}catch(e){}
 const list=calList(),e={id:newId(),name:freeName(o.textContent,list),oct:o.value,six:hole6,cal,ok:store.get(k+"-ok")==="1",at:""};
 if(calValid(e)&&store.set("cals",JSON.stringify([...list,e])))store.set(k+"-id",e.id)}
function calFile(text){let d;try{d=JSON.parse(text)}catch(e){}
 const got=(d?.ocflow==="calibrations"&&Array.isArray(d.cals)?d.cals:[]).slice(0,100).filter(calValid);if(!got.length)return null;
 const list=calList(),same=(a,b)=>String(a.oct)===String(b.oct)&&!!a.six===!!b.six&&JSON.stringify(a.cal)===JSON.stringify(b.cal),out=[];
 for(const g of got){let e=list.find(x=>same(x,g));
  if(!e){e={id:newId(),name:freeName(g.name.slice(0,40).trim()||octName(g.oct),list),oct:String(g.oct),six:!!g.six,cal:g.cal,ok:g.ok===true,at:String(g.at)};list.push(e)}out.push(e)}
 return calStore(list)?out:null}
// Panel “Instrument”: which calibration is in use, and the saved ones to choose from
function calPanel(){const oct=$("oct").value,on=isCal(oct),act=calActive(oct),list=calFor(oct),sel=$("c_sel"),box=$("c_info");
 sel.replaceChildren(new Option(T("none"),""),...list.map(e=>new Option(e.name+(calDate(e)?" · "+calDate(e):""),e.id)));sel.value=on&&act?act.id:"";
 box.textContent=!on?T("No calibration in use for this ocarina."):calValues(calLoad(oct))+(calUneven(oct)?" · "+T("Low C and G do not fit together. Please calibrate again."):"");
 box.classList.toggle("warn",!on||calUneven(oct));$("c_ren").disabled=$("c_del").disabled=!(on&&act);$("c_save").disabled=!calList().length;
 $("w_cal_").textContent=on?T("Calibration: {n}",{n:calActive(oct)?.name||octName(oct)}):T("Without calibration")}
// Low C and G should be off by about the same amount. If not, one of them was blown too hard or too softly,
// and every note in between is recognised wrongly. "ok" is stored when a second try gives the same result.
const calGap=cal=>cal[60]===undefined||cal[67]===undefined?0:cal[60]-cal[67];
const calUneven=oct=>Math.abs(calGap(calLoad(oct)))>.5&&store.get(calKey(oct)+"-ok")!=="1";
const isCal=oct=>calLoad(oct)[60]!==undefined;
let calReturn=false;   // came from follow mode: return there afterwards
function calInfo(){calPanel();const box=$("t_cal"),done=isCal($("t_oct").value),cal=tm.mode==="cal";
 box.textContent=cal?T("Every ocarina sounds a little different. Play it in once and OcFlow will recognise your notes.")+(done?" "+calText()+".":""):done?calText():T("Not calibrated yet: notes may be recognised wrongly.");
 box.classList.toggle("warn",!done&&!cal);
 if(!cal&&!done){const b=document.createElement("button");b.textContent=T("Calibrate now");b.onclick=()=>document.querySelector("[data-mode=cal]").click();box.appendChild(b)}
 $("t_reset").hidden=!(cal&&done);$("t_go").hidden=!(calReturn&&done)}
// Open calibration and start the microphone right away
function calStart(back){$("test").onclick();calReturn=back;document.querySelector("[data-mode=cal]").click();tunerStart()}
$("t_go").onclick=()=>$("tuner").close();
$("tuner").addEventListener("close",()=>{if(!calReturn)return;calReturn=false;if(isCal($("oct").value))waitStart()});
function calShow_(target,msg,cls){show_(target,null,msg,cls);$("t_step").textContent=""}
function calShow(msg,cls="",hz=null){const target=CAL_STEPS[tm.i];show_(target,null,msg,cls);
 $("t_step").textContent=T("{i} of {n}",{i:tm.i+1,n:CAL_STEPS.length});
 $("t_needle").innerHTML="";$("t_cents").textContent=hz?T("Heard: {f} Hz",{f:Math.round(hz)}):""}
function calBegin(){Object.assign(tm,{i:0,values:[],held:0,quiet:0,wait:false,gap:null});calShow(T("Play low C the way you normally would and hold it steady."));calInfo()}
function calStep(f,dt){const target=CAL_STEPS[tm.i];
 if(tm.wait){tm.quiet=f?0:tm.quiet+dt;if(tm.quiet<.35)return;      // stop blowing first
  if(++tm.i>=CAL_STEPS.length){tm.i--;tm.running=false;mic?.close();mic=null;tunerUi();return calShow(T("Done. Calibration saved."),"ok")}
  Object.assign(tm,{values:[],held:0,quiet:0,wait:false});
  return calShow(tm.i?T("Now {x} (for more accuracy). Or tap “End”.",{x:nname(CAL_STEPS[tm.i])}):T("Play low C the way you normally would and hold it steady."))}
 if(!f){tm.quiet+=dt;if(tm.quiet>.25){tm.values=[];tm.held=0}return}
 tm.quiet=0;const off=rawFingered(f,+$("t_oct").value)-target,first=calLoad($("t_oct").value)[60];
 if(tm.values.length&&Math.abs(off-median(tm.values))>.6){tm.values=[];tm.held=0}
 tm.held+=dt;if(tm.held<=.3)return;                               // ignore the attack
 tm.values.push(off);calShow(T("Hold …"),"",f);
 if(tm.held<1.5)return;
 const v=median(tm.values);
 // Low C may be off by up to an octave (different tuning); later notes must match the C
 if(tm.i?Math.abs(v-first)>1.5:Math.abs(v)>12.5){tm.values=[];tm.held=0;return calShow(T("That doesn't match this fingering. Please try again."),"bad",f)}
 const cal=tm.i?calLoad($("t_oct").value):{};cal[target]=Math.round(v*100)/100;store.set(calKey($("t_oct").value),JSON.stringify(cal));
 if(target===60)store.set(calKey($("t_oct").value)+"-ok","");calKeep($("t_oct").value);tm.wait=true;tm.quiet=0;calInfo();
 if(target===67&&Math.abs(calGap(cal))>.5){const g=calGap(cal);
  if(tm.gap!==null&&Math.abs(g-tm.gap)<.3){store.set(calKey($("t_oct").value)+"-ok","1");calKeep($("t_oct").value)}   // the ocarina really is like that
  else{tm.gap=g;tm.i=-1;return calShow_(60,T("Low C and G are {n} cents apart. Stop blowing, then play both again, as gently as in a song.",{n:Math.round(Math.abs(g)*100)}),"bad")}}
 const semi=Math.round(v),hint=!tm.i&&semi?" "+T("Your ocarina sounds {d} than selected (semitones: {n}). This is compensated.",{n:Math.abs(semi),d:semi>0?T("higher"):T("lower")}):"";
 calShow(T("Saved. Stop blowing.")+hint,"ok",f)}
$("t_reset").onclick=()=>{tunerStop();calDelete($("t_oct").value);tm={mode:"cal",running:false,i:0};calShow(T("Calibration deleted."));calInfo()};
// One instrument everywhere: choosing it here also applies to the sheet and follow mode
$("t_oct").addEventListener("change",()=>{$("oct").value=$("t_oct").value;$("oct").dispatchEvent(new Event("change"));if(tm.mode==="cal"&&tm.running)calBegin();else calInfo()});
function calDelete(oct){const id=store.get(calKey(oct)+"-id");if(id)calStore(calList().filter(e=>e.id!==id));calUse(oct,null)}
for(const id of["oct","holes"])$(id).addEventListener("change",()=>calPanel());
$("c_sel").onchange=()=>{const oct=$("oct").value;calUse(oct,calFor(oct).find(e=>e.id===$("c_sel").value)||null);if(wm)waitStop();calPanel()};
$("c_new").onclick=()=>{$("test").onclick();calFresh=true;document.querySelector("[data-mode=cal]").click()};
$("c_ren").onclick=()=>{const list=calList(),e=list.find(x=>x.id===$("c_sel").value),name=e&&prompt(T("Name of this ocarina:"),e.name)?.trim().slice(0,40);if(!name)return;e.name=name;calStore(list);calPanel()};
$("c_del").onclick=()=>{const e=calActive($("oct").value);if(e&&confirm(T("Really delete “{t}”?",{t:e.name}))){if(wm)waitStop();calDelete($("oct").value);calPanel()}};
$("c_save").onclick=()=>download(T("OcFlow-calibrations.json"),JSON.stringify({ocflow:"calibrations",version:1,cals:calList()},null,1),"application/json");
$("c_load").onclick=()=>$("c_file").click();
$("c_file").onchange=async()=>{const f=$("c_file").files[0];if(!f)return;const text=f.size<1e6?await f.text():"";$("c_file").value="";const got=calFile(text);
 if(!got)return alert(T("No calibrations found in this file."));
 // one calibration: use it right away, with its instrument; several: use the one for the current instrument
 const e=got.length===1?got[0]:got.find(x=>x.oct===$("oct").value&&x.six===six());if(wm)waitStop();
 if(e){calUse(e.oct,e,e.six);for(const[id,v]of[["holes",e.six?"6":"12"],["oct",e.oct]])if($(id).value!==v){$(id).value=v;$(id).dispatchEvent(new Event("change"))}}
 calPanel();alert(T("{n} calibrations loaded.",{n:got.length})+(e?" "+T("In use: {n}",{n:e.name}):" "+T("Choose one under Instrument.")))};
$("calopen").onclick=()=>{$("test").onclick();document.querySelector("[data-mode=cal]").click()};
const openTuner=$("test").onclick;
$("test").onclick=()=>{waitStop();calReturn=calFresh=false;openTuner();if(!tm.running&&!isCal($("oct").value))document.querySelector("[data-mode=cal]").click()};
