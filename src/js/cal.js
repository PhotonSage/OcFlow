/* Calibration: how does THIS ocarina sound? For each fingered note the offset in semitones is stored
   (per ocarina setting). All microphone features subtract it. */
const CAL_STEPS=[60,67,72];
const calKey=oct=>"cal-"+(six()?"6h-":"")+oct;
const calLoad=oct=>{try{return JSON.parse(store.get(calKey(oct)))||{}}catch(e){return{}}};
// Offset for fingered note m: linear between measured notes, constant outside
function calOffset(cal,m){const k=Object.keys(cal).map(Number).sort((a,b)=>a-b);if(!k.length)return 0;
 if(m<=k[0])return cal[k[0]];if(m>=k.at(-1))return cal[k.at(-1)];
 const i=k.findIndex(x=>x>=m),a=k[i-1],b=k[i];return cal[a]+(cal[b]-cal[a])*(m-a)/(b-a)}
function calibrated(raw,oct){const cal=calLoad(oct),first=calOffset(cal,60);
 // When checking intonation, compensate whole semitones only, so the ocarina's tuning stays visible
 if($("tuner").open&&tm.mode==="measure")return raw-Math.round(first);
 return raw-calOffset(cal,raw-first)}
function calText(){const oct=$("t_oct").value,cal=calLoad(oct),name=$("t_oct").selectedOptions[0].textContent;
 if(cal[60]===undefined)return T("Not calibrated yet.");
 return T("Calibrated ({o}): {x}",{o:name,x:Object.entries(cal).map(([m,v])=>`${nname(+m)} ${signed(v*100)}`).join(", ")+" "+T("cents")})}
// Low C and G should be off by about the same amount. If not, one of them was blown too hard or too softly,
// and every note in between is recognised wrongly. "ok" is stored when a second try gives the same result.
const calGap=cal=>cal[60]===undefined||cal[67]===undefined?0:cal[60]-cal[67];
const calUneven=oct=>Math.abs(calGap(calLoad(oct)))>.5&&store.get(calKey(oct)+"-ok")!=="1";
const isCal=oct=>calLoad(oct)[60]!==undefined;
let calReturn=false;   // came from follow mode: return there afterwards
function calInfo(){const box=$("t_cal"),done=isCal($("t_oct").value),cal=tm.mode==="cal";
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
 if(target===60)store.set(calKey($("t_oct").value)+"-ok","");tm.wait=true;tm.quiet=0;calInfo();
 if(target===67&&Math.abs(calGap(cal))>.5){const g=calGap(cal);
  if(tm.gap!==null&&Math.abs(g-tm.gap)<.3)store.set(calKey($("t_oct").value)+"-ok","1");   // the ocarina really is like that
  else{tm.gap=g;tm.i=-1;return calShow_(60,T("Low C and G are {n} cents apart. Stop blowing, then play both again, as gently as in a song.",{n:Math.round(Math.abs(g)*100)}),"bad")}}
 const semi=Math.round(v),hint=!tm.i&&semi?" "+T("Your ocarina sounds {d} than selected (semitones: {n}). This is compensated.",{n:Math.abs(semi),d:semi>0?T("higher"):T("lower")}):"";
 calShow(T("Saved. Stop blowing.")+hint,"ok",f)}
$("t_reset").onclick=()=>{tunerStop();store.set(calKey($("t_oct").value),"{}");tm={mode:"cal",running:false,i:0};calShow(T("Calibration deleted."));calInfo()};
$("t_oct").addEventListener("change",()=>calInfo());
$("calopen").onclick=()=>{$("test").onclick();document.querySelector("[data-mode=cal]").click()};
const openTuner=$("test").onclick;
$("test").onclick=()=>{waitStop();calReturn=false;openTuner();if(!tm.running&&!isCal($("oct").value))document.querySelector("[data-mode=cal]").click()};
