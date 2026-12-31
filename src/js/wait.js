/* Follow mode: you play, the app listens and only moves on at the right note. It stays silent itself. */
let wm=null;
const WTOL=.75; // allowed deviation in semitones: ocarinas vary a lot with breath pressure
const waitable=i=>flat[i].midi!==null&&!(i&&flat[i-1].tie);
// next position to play from p (skipping rests and ties), otherwise -1
function waitFrom(p){const s=seq();while(p<s.length&&!waitable(s[p]))p++;return p<s.length?p:-1}
const waitNote=()=>flat[seq()[pos]];
function waitShow(msg,cls){const n=waitNote(),m=n.midi+trans,c=COVER[m];wm.shown=n;
 pos=Math.max(0,pos);drawCursor();lit(m);
 flat.forEach(x=>x.el.classList.remove("now"));n.el.classList.add("now");
 const r=n.el.getBoundingClientRect();if(r.top<$("transport").offsetHeight+20||r.bottom>innerHeight-40-$("bottom").offsetHeight)scrollBy({top:r.top-innerHeight/2,behavior:"smooth"});
 $("w_grip").innerHTML=c===undefined?"":`<svg viewBox="0 0 380 330">${ocarina(c)}</svg>`;
 $("w_note").textContent=nname(m);$("waitbar").style.setProperty("--done",Math.round(100*pos/seq().length)+"%");$("w_msg").textContent=msg||T("Play this note.");$("waitbar").dataset.cls=cls||""}
function waitArm(){Object.assign(wm,{held:0,wrong:null,wrongFor:0,missed:false})}
function waitBegin(){const p=waitFrom(pos);pos=p<0?waitFrom(0):p;if(pos<0){pos=0;return waitStop()}
 wm={close:wm?.close,t:0,done:0,first:0,hard:{},prev:null,again:false,peak:0,mute:0};waitArm();waitShow()}
function waitAdvance(skipped){const n=waitNote();
 if(!skipped){wm.done++;if(!wm.missed)wm.first++}
 wm.prev=n.midi+trans;
 let next=waitFrom(pos+1);
 if(next<0){if(!$("loop").checked)return waitFinish();next=waitFrom(0)}
 pos=next;wm.again=waitNote().midi+trans===wm.prev;   // same note again: needs a new attack first
 waitArm();waitShow(wm.again?T("Same note: tongue it again."):"",skipped?"":"ok")}
function waitFinish(){const hard=Object.entries(wm.hard).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([m,k])=>`${nname(+m)} (${k}×)`).join(", ");
 const text=T("Done: {n} notes in {s} s, {f} of them first time.",{n:wm.done,s:Math.round(wm.t),f:wm.first})+(hard?" "+T("Trickiest: {x}.",{x:hard}):"");
 waitClose();$("w_msg").textContent=text;$("w_note").textContent="🎉";$("w_grip").innerHTML="";$("waitbar").dataset.cls="ok";
 flat.forEach(x=>x.el.classList.remove("now"));pos=0}
// f = detected frequency or null, level = loudness of the window, dt = seconds
function waitStep(f,level,dt){if(!wm)return;wm.t+=dt;
 // New attack: silence or a clear drop in loudness
 if(!f||level<wm.peak*.55){wm.again=false;wm.peak=level}else wm.peak=Math.max(level,wm.peak*.98);
 if(!f){wm.held=Math.max(0,wm.held-dt);wm.wrongFor=0;return}
 const n=waitNote(),m=n.midi+trans,x=fingered(f,+$("oct").value);
 const ok=Math.abs(x-m)<=WTOL||((n.trill||n.orn)&&Math.abs(x-(n.up+trans))<=WTOL);
 if(ok){if(wm.again)return;wm.wrongFor=0;wm.held+=dt;if(wm.held>=.1)waitAdvance();return}
 wm.held=Math.max(0,wm.held-dt);const heard=Math.round(x);
 if(heard===wm.prev)return;                      // the previous note is still sounding
 wm.wrongFor=heard===wm.wrong?wm.wrongFor+dt:0;wm.wrong=heard;
 if(wm.wrongFor>=.35){if(!wm.missed){wm.missed=true;wm.hard[m]=(wm.hard[m]||0)+1}
  waitShow(heard>=57&&heard<=HI?T("Heard: {x}. {d}",{x:nname(heard),d:x>m?T("Too high."):T("Too low.")}):x>m?T("Too high."):T("Too low."),"bad")}}
function waitClose(){wm?.close?.();wm=null;$("wait").setAttribute("aria-pressed",false)}
function waitStop(){if(!wm&&$("waitbar").hidden)return;waitAskOff();waitClose();$("waitbar").hidden=true;flat.forEach(x=>x.el?.classList.remove("now"))}
let calSkipped=false;
function waitAsk(){stop();$("waitbar").hidden=false;$("w_ask").hidden=false;$("waitbar").classList.add("ask");$("waitbar").dataset.cls="";
 $("w_grip").innerHTML="";$("w_note").textContent="";$("w_msg").textContent=T("Calibrate first: play low C once so OcFlow recognises your ocarina.")}
function waitAskOff(){$("w_ask").hidden=true;$("waitbar").classList.remove("ask")}
async function waitStart(){if(!isCal($("oct").value)&&!calSkipped)return waitAsk();waitAskOff();stop();$("waitbar").hidden=false;$("w_note").textContent="";$("w_grip").innerHTML="";$("w_msg").textContent=T("Starting microphone …");
 const token=wm={};$("wait").setAttribute("aria-pressed",true);
 const mic=await openMic((f,level,dt)=>{if(wm&&performance.now()>wm.mute)waitStep(f,level,dt)});
 if(wm!==token){mic.close?.();return}
 if(mic.error){waitClose();$("w_msg").textContent=mic.error;$("waitbar").dataset.cls="bad";return}
 wm.close=mic.close;waitBegin()}
$("wait").onclick=()=>wm||!$("w_ask").hidden?waitStop():waitStart();
$("w_cal").onclick=()=>{waitStop();calStart(true)};
$("w_nocal").onclick=()=>{calSkipped=true;waitStart()};
$("w_stop").onclick=waitStop;
$("w_skip").onclick=()=>wm&&wm.done!==undefined&&waitAdvance(true);
$("w_hear").onclick=()=>{if(!wm||wm.done===undefined)return;wm.mute=performance.now()+800;ping(waitNote().midi+trans)};
// Clicking or selecting in the sheet also jumps there in follow mode
addEventListener("pointerup",()=>setTimeout(()=>{if(!wm||wm.done===undefined||waitNote()===wm.shown)return;const p=waitFrom(pos);pos=p<0?waitFrom(0):p;waitArm();waitShow()}));
