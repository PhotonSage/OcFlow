/* Calibration: how does THIS ocarina sound? For each fingered note the offset in semitones is stored
   (per ocarina setting). All microphone features subtract it. */
const CAL_STEPS=[60,67,72];
// k: number of holes as in the menu. The 8-hole ocarina has its own pitch instead of a fixed "oct" (see measure.js)
const calKey=(oct,k=kind())=>k==="8"?"cal-8h":"cal-"+(k==="6"?"6h-":"")+oct;
const kindOf=e=>e.holes===8?"8":e.six?"6":"12";
const calLoad=oct=>{try{return Object.fromEntries(Object.entries(JSON.parse(store.get(calKey(oct)))||{}).filter(([m,v])=>+m>0&&typeof v==="number"&&Math.abs(v)<=40))}catch(e){return{}}};
// Offset for fingered note m: linear between measured notes, constant outside
function calOffset(cal,m){const k=Object.keys(cal).map(Number).sort((a,b)=>a-b);if(!k.length)return 0;
 if(m<=k[0])return cal[k[0]];if(m>=k.at(-1))return cal[k.at(-1)];
 const i=k.findIndex(x=>x>=m),a=k[i-1],b=k[i];return cal[a]+(cal[b]-cal[a])*(m-a)/(b-a)}
function calibrated(raw,oct){const cal=calLoad(oct),first=calOffset(cal,60);
 // When checking intonation, compensate whole semitones only, so the ocarina's tuning stays visible
 if($("tuner").open&&tm.mode==="measure")return raw-Math.round(first);
 let x=raw-first;if(eight())for(let i=0;i<4;i++)x=raw-calOffset(cal,x);   // its notes may lie far from the semitones, each in its own way
 return raw-calOffset(cal,x)}
const octName=oct=>[...$("oct").options].find(o=>o.value===String(oct))?.textContent||"";
const calValues=cal=>Object.entries(cal).map(([m,v])=>`${nname(+m)} ${signed(v*100)}`).join(", ")+" "+T("cents");
function calText(){const oct=$("t_oct").value;return isCal(oct)?T("Active calibration: {n}",{n:calName(oct)})+" · "+calValues(calLoad(oct)):T("Not calibrated yet.")}
/* Saved calibrations: a list of {id,name,oct,six,cal,ok,at}, for 8 holes also {holes:8,meas,pick}. Each instrument setting uses one of them (calKey+"-id");
   its values are copied to calKey, where the microphone features read them. */
const calList=()=>{const raw=store.get("cals");try{const a=JSON.parse(raw);return Array.isArray(a)?a.filter(calValid):[]}catch(e){if(!store.get("cals-damaged"))store.set("cals-damaged",raw);return[]}};
const calStore=list=>{const ok=store.set("cals",JSON.stringify(list));if(!ok)alert(T("Your browser does not allow saving. Please save the calibration as a file."));return ok};
// Files are untrusted: only known instruments and plausible numbers
function calValid(e){if(e?.holes===8)return ownValid(e);const ok=v=>typeof v==="number"&&Math.abs(v)<=14;
 return !!e&&typeof e==="object"&&typeof e.name==="string"&&!!octName(e.oct)&&!!e.cal&&typeof e.cal==="object"&&ok(e.cal[60])&&Object.entries(e.cal).every(([m,v])=>CAL_STEPS.includes(+m)&&ok(v))}
const calActive=oct=>calList().find(e=>e.id===store.get(calKey(oct)+"-id"));
const calDate=e=>e&&/^\d{4}-\d\d-\d\d$/.test(e.at)?new Date(e.at+"T12:00").toLocaleDateString(LANG):"";
const calName=oct=>{const e=calActive(oct),d=calDate(e);return(e?.name||octName(oct))+(d?" ("+d+")":"")};
const calFor=oct=>calList().filter(e=>kindOf(e)===kind()&&(eight()||String(e.oct)===String(oct)));
// Use a saved calibration for its instrument; null = none
function calUse(oct,e,holes=kind()){const k=calKey(oct,holes);store.set(k,JSON.stringify(e?e.cal:{}));store.set(k+"-ok",e?.ok?"1":"");store.set(k+"-id",e?.id||"")}
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function freeName(name,list){let n=name,i=2;while(list.some(e=>e.name===n))n=name+" "+i++;return n}
const today=()=>{const d=new Date();return[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,"0")).join("-")};
// Another calibration is in use: for the 8-hole ocarina that means other fingerings, so draw everything again
const calChanged=()=>{if(eight())$("holes").dispatchEvent(new Event("change"));else calPanel()};
// Write the values just measured into the active entry, or into a new one
let calFresh=false;   // “New”: keep the active calibration and start another entry
function calKeep(oct){const list=calList(),id=calFresh?"":store.get(calKey(oct)+"-id");calFresh=false;let e=list.find(x=>x.id===id);
 if(!e){e={id:newId(),name:freeName(octName(oct),list),oct:String(oct),six:kind()==="6"};list.push(e);store.set(calKey(oct)+"-id",e.id)}
 Object.assign(e,{cal:calLoad(oct),ok:store.get(calKey(oct)+"-ok")==="1",at:today()});calStore(list)}
// Calibrations from older versions had no entry in the list
for(const hole6 of[false,true])for(const o of $("oct").options){const k=calKey(o.value,hole6?"6":"12");if(store.get(k+"-id"))continue;let cal;try{cal=JSON.parse(store.get(k))}catch(e){}
 const list=calList(),e={id:newId(),name:freeName(o.textContent,list.filter(x=>!!x.six===hole6)),oct:o.value,six:hole6,cal,ok:store.get(k+"-ok")==="1",at:""};
 if(calValid(e)&&store.set("cals",JSON.stringify([...list,e])))store.set(k+"-id",e.id)}
// The values in use are a copy: take them anew from the measurement, in case an older version named the notes differently
{const e=calList().find(x=>x.holes===8&&x.id===store.get(calKey("","8")+"-id"));if(e)calUse("",e,"8")}
function calFile(text){let d;try{d=JSON.parse(text)}catch(e){}
 const got=(d?.ocflow==="calibrations"&&Array.isArray(d.cals)?d.cals:[]).slice(0,100).filter(calValid);if(!got.length)return null;
 const list=calList(),same=(a,b)=>String(a.oct)===String(b.oct)&&kindOf(a)===kindOf(b)&&["cal","meas","pick"].every(k=>JSON.stringify(a[k])===JSON.stringify(b[k])),out=[];
 for(const g of got){let e=list.find(x=>same(x,g));
  if(!e){e={id:newId(),name:freeName(g.name.slice(0,40).trim()||octName(g.oct),list),oct:String(g.oct),six:!!g.six,cal:g.cal,ok:g.ok===true,at:String(g.at),...(g.holes===8?{holes:8,ok:true,meas:g.meas,pick:g.pick}:{})};list.push(e)}out.push(e)}
 return calStore(list)?out:null}
// Panel “Instrument”: which calibration is in use, and the saved ones to choose from
function calPanel(){const oct=$("oct").value,on=isCal(oct),act=calActive(oct),list=calFor(oct),sel=$("c_sel"),box=$("c_info");
 sel.replaceChildren(new Option(T("none"),""),...list.map(e=>new Option(e.name+(calDate(e)?" · "+calDate(e):""),e.id)));sel.value=on&&act?act.id:"";
 box.textContent=!on?(eight()?T("Not calibrated yet. Play in a few fingerings and OcFlow finds out which notes your ocarina has."):T("No calibration in use for this ocarina.")):eight()?ownText(act):calValues(calLoad(oct))+(calUneven(oct)?" · "+T("Low C and G do not fit together. Please calibrate again."):"");
 box.classList.toggle("warn",!on||calUneven(oct));$("c_ren").disabled=$("c_del").disabled=!(on&&act);$("c_save").disabled=!calList().length;
 $("calopen").querySelector("span").textContent=on&&eight()?T("Notes and fingerings"):T("Calibrate ocarina");
 $("w_cal_").textContent=on?T("Calibration: {n}",{n:calActive(oct)?.name||octName(oct)}):T("Without calibration")}
// Low C and G should be off by about the same amount. If not, one of them was blown too hard or too softly,
// and every note in between is recognised wrongly. "ok" is stored when a second try gives the same result.
const calGap=cal=>cal[60]===undefined||cal[67]===undefined?0:cal[60]-cal[67];
const calUneven=oct=>Math.abs(calGap(calLoad(oct)))>.5&&store.get(calKey(oct)+"-ok")!=="1";
const isCal=oct=>calLoad(oct)[60]!==undefined;
let calReturn=false;   // came from follow mode: return there afterwards
function calInfo(){for(const b of $("t_modes").children)b.disabled=b.dataset.mode!=="cal"&&eight()&&!isCal("");if(eight())return msInfo();
 $("t_own").hidden=$("t_more").hidden=true;$("t_ok").classList.add("primary");calPanel();const box=$("t_cal"),done=isCal($("t_oct").value),cal=tm.mode==="cal";
 box.textContent=cal?T("Every ocarina sounds a little different. Play it in once and OcFlow will recognise your notes.")+(done?" "+calText()+".":""):done?calText():T("Not calibrated yet: notes may be recognised wrongly.");
 box.hidden=cal&&tm.running;box.classList.toggle("warn",!done&&!cal);   // while playing, the space is needed for the fingering
 if(!cal&&!done){const b=document.createElement("button");b.textContent=T("Calibrate now");b.onclick=()=>document.querySelector("[data-mode=cal]").click();box.appendChild(b)}
 $("t_go").hidden=!(calReturn&&done&&!tm.running&&!tm.ask);$("t_why").hidden=!tm.why;$("t_why").textContent=tm.why||"";$("t_done").hidden=!(cal&&tm.result);
 const over=!!(cal&&tm.result);$("t_ok").hidden=tm.ask||calReturn;$("t_start").classList.toggle("primary",!over);if(over)setBtn($("t_start"),"mic",T("Measure again"))}
$("t_ok").onclick=()=>$("tuner").close();
// Open calibration and start the microphone right away
function calStart(back){$("test").onclick();calReturn=back;document.querySelector("[data-mode=cal]").click();if(!(eight()&&isCal("")))tunerStart()}
$("t_go").onclick=()=>$("tuner").close();
// Closed in the middle of a first calibration: keep what was measured
const calHalf=()=>{if(!eight()&&tm.mode==="cal"&&!tm.ask&&!tm.saved&&tm.cal?.[60]!==undefined)calWrite()};   // also when another exercise is chosen
$("tuner").addEventListener("close",()=>eight()?msClose():calHalf());
$("tuner").addEventListener("close",()=>{if(!calReturn)return;calReturn=false;if(isCal($("oct").value))waitStart()});
function calShow(msg,cls="",hz=null){const target=CAL_STEPS[tm.i];show_(target,null,msg,cls);
 $("t_step").textContent=T("{i} of {n}",{i:tm.i+1,n:CAL_STEPS.length});
 $("t_needle").innerHTML="";$("t_cents").textContent=hz?T("Heard: {f} Hz",{f:Math.round(hz)}):""}
// The values are collected in tm.cal and saved at the end. A calibration that is in use is only replaced if the player says so.
function calBegin(){if(eight())return msBegin();const oct=$("t_oct").value;$("t_live").hidden=false;Object.assign(tm,{i:0,values:[],held:0,quiet:0,wait:false,cal:{},saved:false,ok:false,was:null,tries:1,miss:0,why:"",result:false,ask:isCal(oct)&&!calFresh});
 calShow(T("Play low C gently, as in a song, and hold it steady."));calInfo()}
function calWrite(){tm.saved=true;const oct=$("t_oct").value;const ok=store.set(calKey(oct),JSON.stringify(tm.cal));store.set(calKey(oct)+"-ok",tm.ok?"1":"");if(ok)calKeep(oct);return ok}
function calStep(f,dt){if(eight())return msStep(f,dt);const target=CAL_STEPS[tm.i];
 if(tm.wait){tm.quiet=f?0:tm.quiet+dt;if(tm.quiet<.35)return;      // stop blowing first
  const next=CAL_STEPS.findIndex(m=>tm.cal[m]===undefined);if(next<0)return calEnd();tm.i=next;
  Object.assign(tm,{values:[],held:0,quiet:0,wait:false});
  return calShow(tm.i?T("Now {x} (for more accuracy). Or tap “End”.",{x:nname(CAL_STEPS[tm.i])}):T("Play low C gently, as in a song, and hold it steady."))}
 if(!f){tm.quiet+=dt;if(tm.quiet>.25){if(tm.held>.3)calShow(T("Hold the note a little longer."),"mid");tm.values=[];tm.held=0}return}
 tm.quiet=0;const off=rawFingered(f,+$("t_oct").value)-target,known=Object.values(tm.cal)[0];
 if(tm.values.length&&Math.abs(off-median(tm.values))>.6){tm.values=[];tm.held=0}
 tm.held+=dt;if(tm.held<=.3)return;                               // ignore the attack
 tm.values.push(off);calShow(T("Hold …"),"",f);$("t_needle").innerHTML=`<progress max="1.2" value="${Math.min(1.2,tm.held-.3)}"></progress>`;
 if(tm.held<1.5)return;
 const v=median(tm.values);
 // The first note may be off by up to an octave (different tuning); all others must match it
 if(known===undefined?Math.abs(v)>12.5:Math.abs(v-known)>1.5){tm.values=[];tm.held=0;
  // low C itself may have been the wrong one: after two notes that do not fit it, start over
  if(tm.cal[60]!==undefined&&Object.keys(tm.cal).length===1&&++tm.miss>1){tm.cal={};tm.miss=0;tm.why=T("That did not fit twice, so low C may have been wrong. Please play low C again.")}
  else tm.why=T("That doesn't match this fingering. Please try again.");
  tm.wait=true;tm.quiet=0;calInfo();return calShow(T("Stop blowing. Then once more."),"bad",f)}
 tm.cal[target]=Math.round(v*100)/100;tm.wait=true;tm.quiet=0;tm.why="";let again=0;
 // C and G must be off by about the same amount. Low C is the one easily blown too hard, so only C is asked again;
 // G follows if C comes out the same. Both the same twice: the ocarina really is like that.
 // After a second try a little more is fine: notes are still recognised safely.
 const gap=target===72?0:Math.abs(calGap(tm.cal));
 if(gap>.5&&gap<=.75&&tm.tries>1)tm.ok=true;
 else if(gap>.5){const same=tm.was!==null&&Math.abs(tm.cal[target]-tm.was)<.3;
  if(target===67&&same)tm.ok=true;
  else if(tm.tries<4){again=target===60&&same?67:60;tm.tries++;
   // stays on screen during the whole second try: nobody can read it while playing
   tm.why=again===60?T("Low C and G do not fit together ({x}). Low C is easily blown too hard or too softly. Please play only low C again, as gently as in a song.",{x:calValues(tm.cal)}):
    T("Low C came out the same again ({x}). Please play G once more too, as gently as in a song.",{x:calValues(tm.cal)});
   tm.was=tm.cal[again];delete tm.cal[again]}}
 calInfo();calShow(again?T("Stop blowing. Then {x} again.",{x:nname(again)}):T("Got it. Stop blowing."),again?"bad":"ok",f)}
// Measuring is over: show the result and say, or ask, what happens to it
function calEnd(){if(eight())return msEnd();tunerStop();if(tm.cal?.[60]===undefined){tm.why="";calInfo();return show_(null,null,T("Stopped. Nothing was changed."))}
 const oct=$("t_oct").value,lost=!tm.ask&&!calWrite();const old=tm.ask?calLoad(oct):{},semi=Math.round(median(Object.values(tm.cal)));tm.why="";tm.result=true;$("t_live").hidden=true;
 $("t_dhead").textContent=tm.ask?T("New calibration measured"):T("Calibration saved");
 $("t_dvals").textContent=Object.entries(tm.cal).map(([m,v])=>`${nname(+m)} ${signed(v*100)}`+(old[m]===undefined?"":` (${T("before")} ${signed(old[m]*100)})`)).join(" · ")+" "+T("cents")+(semi?". "+T("Your ocarina sounds {d} than selected (semitones: {n}). This is compensated.",{n:Math.abs(semi),d:semi>0?T("higher"):T("lower")}):"");
 const name=calActive(oct)?.name||octName(oct);
 $("t_dmsg").textContent=tm.ask?T("Nothing is saved yet: “{n}” is still in use. What should happen with the new values?",{n:name}):T("Saved in this browser as “{n}” and in use from now on.",{n:name});
 $("t_over").textContent=T("Replace “{n}”",{n:name});for(const id of["t_over","t_asnew","t_drop"])$(id).hidden=!tm.ask;
 if(lost)calLost();calInfo()}
function calLost(){calFresh=false;$("t_dhead").textContent=T("Not saved.");$("t_dmsg").textContent=T("This browser has no room left or does not allow saving. The calibration is not in use.")}
function calDecide(fresh){const oct=$("t_oct").value,was=calActive(oct)?.name||octName(oct);calFresh=fresh;tm.ask=false;const ok=calWrite();for(const id of["t_over","t_asnew","t_drop"])$(id).hidden=true;if(!ok){calLost();return calInfo()}const name=calActive(oct).name;
 $("t_dhead").textContent=T("Calibration saved");$("t_dmsg").textContent=fresh?T("Saved as a new calibration “{n}”, in use from now on. “{o}” is still in the list under Instrument.",{n:name,o:was}):T("“{n}” now has the new values and is in use.",{n:name});calInfo()}
$("t_over").onclick=()=>eight()?msDecide(false):calDecide(false);$("t_asnew").onclick=()=>eight()?msDecide(true):calDecide(true);
$("t_drop").onclick=()=>{if(eight())return msOpen();tm.ask=false;tm.saved=true;$("t_dhead").textContent=T("New values discarded");$("t_dvals").textContent="";$("t_dmsg").textContent=T("“{n}” is unchanged and still in use.",{n:calActive($("t_oct").value)?.name||octName($("t_oct").value)});
 for(const id of["t_over","t_asnew","t_drop"])$(id).hidden=true;calInfo()};
// “End” while calibrating leads to the result as well
const stopOrStart=$("t_start").onclick;$("t_start").onclick=()=>{msPlan=null;return tm.running&&tm.mode==="cal"?calEnd():tm.running&&["quiz","measure"].includes(tm.mode)&&tm.results.length?report():stopOrStart()};
// One instrument everywhere: choosing it here also applies to the sheet and follow mode
$("t_oct").addEventListener("change",()=>{$("oct").value=$("t_oct").value;$("oct").dispatchEvent(new Event("change"));if(tm.mode!=="cal"){calInfo();if(tm.running)begin()}else if(tm.running)calBegin();else document.querySelector("[data-mode=cal]").click()});
function calDelete(oct){const id=store.get(calKey(oct)+"-id");if(id)calStore(calList().filter(e=>e.id!==id));calUse(oct,null)}
$("oct").addEventListener("change",()=>calPanel());
$("c_sel").onchange=()=>{const oct=$("oct").value;calUse(oct,calFor(oct).find(e=>e.id===$("c_sel").value)||null);if(wm)waitStop();calChanged()};
$("c_new").onclick=()=>{$("test").onclick();calFresh=true;document.querySelector("[data-mode=cal]").click();tunerStart()};
$("c_ren").onclick=()=>{const list=calList(),e=list.find(x=>x.id===$("c_sel").value),name=e&&prompt(T("Name of this ocarina:"),e.name)?.trim().slice(0,40);if(!name)return;e.name=name;calStore(list);calPanel()};
$("c_del").onclick=()=>{const e=calActive($("oct").value);if(e&&confirm(T("Really delete “{t}”?",{t:e.name}))){if(wm)waitStop();calDelete($("oct").value);calChanged()}};
$("c_save").onclick=()=>download(T("OcFlow-calibrations.json"),JSON.stringify({ocflow:"calibrations",version:1,cals:calList()},null,1),"application/json");
$("c_load").onclick=()=>$("c_file").click();
$("c_file").onchange=async()=>{const f=$("c_file").files[0];if(!f)return;const text=f.size<1e6?await f.text():"";$("c_file").value="";const got=calFile(text);
 if(!got)return alert(T("No calibrations found in this file."));
 // one calibration: use it right away, with its instrument; several: use the one for the current instrument
 const e=got.length===1?got[0]:got.find(x=>kindOf(x)===kind()&&(eight()||x.oct===$("oct").value));if(wm)waitStop();
 if(e){calUse(e.oct,e,kindOf(e));if(eight()&&kindOf(e)==="8")calChanged();for(const[id,v]of[["holes",kindOf(e)],...(kindOf(e)==="8"?[]:[["oct",e.oct]])])if($(id).value!==v){$(id).value=v;$(id).dispatchEvent(new Event("change"))}}
 calPanel();alert(T("{n} calibrations loaded.",{n:got.length})+(e?" "+T("In use: {n}",{n:e.name}):" "+T("Choose one under Instrument.")))};
$("calopen").onclick=()=>calStart(false);
const openTuner=$("test").onclick;
$("test").onclick=()=>{waitStop();calReturn=calFresh=false;tm.result=tm.ask=false;tm.why="";openTuner();if(!tm.running&&(!isCal($("oct").value)||eight()&&tm.mode==="cal"))document.querySelector("[data-mode=cal]").click()};
