/* Follow mode: you play, the app listens and only moves on at the right note. It stays silent itself. */
let wm=null;
const WTOL=.75; // allowed deviation in semitones: ocarinas vary a lot with breath pressure
// Is the note at position p (in playing order) played anew? Rests and the second half of a tie are not
const waitable=(p,s=seq())=>flat[s[p]].midi!==null&&!(p&&tiedTo(flat[s[p-1]],flat[s[p]]));
// next position to play from p (skipping rests and ties), otherwise -1
function waitFrom(p){const s=seq();while(p<s.length&&!waitable(p,s))p++;return p<s.length?p:-1}
const waitNote=()=>flat[seq()[pos]];
// A note counts after a tenth of a second, very short ones (sixteenths in a dance) after about a third of their length
const beatLen=()=>ownSpb()??60/+$("bpm").value,holdFor=p=>Math.max(.05,Math.min(.1,.35*lengths(p).note*beatLen()));
// A wrong tone on the sheet: the expected note turns red, a ghost note shows what was heard instead
let missTimer;
function unmiss(){clearTimeout(missTimer);document.querySelectorAll("#score .miss").forEach(e=>e.remove());
 document.querySelectorAll("#score .wrong").forEach(e=>e.classList.remove("wrong"))}
function miss(n,heard){unmiss();n.el.classList.add("wrong");if(heard<48||heard>96||n.step==null)return;
 const bx=head(n.el).getBBox(),{l,oct,acc}=spell(heard-trans),step=l+7*oct,
  x=bx.x+bx.width+7,y=bx.y+bx.height/2+(n.step-step)*3.875,g=svgEl("g",{class:"miss"});
 for(let s=0;s>=step;s-=2)g.appendChild(svgEl("line",{x1:x-7,x2:x+7,y1:y+(step-s)*3.875,y2:y+(step-s)*3.875}));   // ledger lines
 for(let s=12;s<=step;s+=2)g.appendChild(svgEl("line",{x1:x-7,x2:x+7,y1:y+(step-s)*3.875,y2:y+(step-s)*3.875}));
 g.appendChild(svgEl("ellipse",{cx:x,cy:y,rx:5,ry:3.6,transform:`rotate(-20 ${x} ${y})`}));
 const t=svgEl("text",{x,y:y-9});t.textContent=(acc>0?"♯":acc<0?"♭":"")+NAMES[heard%12];g.appendChild(t);
 n.el.ownerSVGElement.appendChild(g);missTimer=setTimeout(unmiss,1500)}
/* Note lengths: measured against the player's own tempo, not the BPM setting. One bar grows above the
   note that sounds and fades once it is judged; what was off is listed on the sheet after the run. */
const ownSpb=()=>wm.beats.length>2?median(wm.beats):null;
// length in beats of the note at position pos: alone (with ties), and up to the next note (with rests)
function lengths(at){const s=seq(),i=s[at],nth=k=>flat[s[k]];let note=flat[i].d,j=at+1;while(tiedTo(nth(j-1),nth(j)))note+=nth(j++).d;let full=note;while(nth(j)&&nth(j).midi===null)full+=nth(j++).d;
 const p=offset(i),unit=60/+$("bpm").value,sw=b=>(swing(p+b)-swing(p))/unit;return{note:sw(note),full:sw(full),fermata:flat[i].fermata}}
// Free spot right above a note: over its own staff, not at the top of the line's whole box
function aboveNote(el){const line=(el.closest(".abcjs-staff-wrapper")||el.parentNode).querySelector(".abcjs-top-line");
 return Math.min(line?line.getBBox().y:staffBox(el).y,el.getBBox().y,el.wave?el.wave.getBBox().y:Infinity)-5}
function durBar(c){c.el.durMark?.remove();c.el.pitchMark?.remove();const bx=head(c.el).getBBox(),r=rects[c.i],w=Math.max(10,Math.min(60,(+r.getAttribute("width")-4)/1.3)),
  g=svgEl("g",{class:"dur"}),at={x:bx.x,y:aboveNote(c.el)-3,height:4,rx:2};
 g.appendChild(svgEl("rect",{...at,width:w,class:"goal"}));c.bar=g.appendChild(svgEl("rect",{...at,width:0,class:"fill"}));c.w=w;c.g=c.el.durMark=c.el.ownerSVGElement.appendChild(g);g.addEventListener("animationend",()=>g.remove())}
function durGrow(){const c=wm.cur;if(c)c.bar.setAttribute("width",c.w*Math.min(1.3,c.sound/(c.note*(ownSpb()??60/+$("bpm").value))))}
// What was off about a note: length ("short"/"long") and pitch ("low"/"high"), shown after the run
function note_(c,key,value){const e=wm.off.get(c.el)||{c};if(value)e[key]=value;else delete e[key];
 e.verdict||e.pitch?wm.off.set(c.el,e):wm.off.delete(c.el)}
const words=e=>[e.verdict&&(e.verdict==="short"?T("short"):T("long")),e.pitch&&(e.pitch==="low"?"↓ "+T("flat"):"↑ "+T("sharp"))].filter(Boolean).join(" · ");
function wordAt(el,text,cls){const bx=head(el).getBBox(),t=svgEl("text",{x:bx.x+bx.width/2,y:aboveNote(el)-(cls==="now"?8:0),class:"dur word "+cls});
 t.textContent=text;return el.ownerSVGElement.appendChild(t)}
// Intonation of a finished note: median after the attack, against concert pitch. The calibration
// only helps to recognise notes: blown unevenly it would move the mark. It is still required, and
// whole semitones are taken from it (an ocarina in another key).
const PTOL=.3;
function pitchClose(c){if(!c||!isCal($("oct").value)||c.cents.length<5)return;
 const v=median(c.cents.slice(2))-Math.round(calOffset(calLoad($("oct").value),60)),pitch=v<-PTOL?"low":v>PTOL?"high":null;note_(c,"pitch",pitch);
 if(pitch){const t=c.el.pitchMark=wordAt(c.el,words({pitch}),"now");t.addEventListener("animationend",()=>t.remove())}}
// The next note starts at time t: judge the one before. clean = reached without mistakes in between
function durClose(t,clean){const c=wm.cur;wm.cur=null;if(!c)return;pitchClose(c);if(!clean||c.fermata)return c.g.remove();
 // Tempo: a pause for breath or for reading the next note must not count as note length, so take the
 // shorter of "until the next note" and "as long as it sounded" (plus the tongue gap)
 const spb=ownSpb();wm.beats=[...wm.beats,Math.min((t-c.t0)/c.full,1.1*c.sound/c.note)].slice(-8);if(!spb)return c.g.remove();
 // Judged by how long the note sounded, not by when the next one started
 const r=c.sound/(c.note*spb),verdict=r>1.4?"long":r<.65?"short":"ok";
 document.querySelectorAll("#score g.dur").forEach(g=>g!==c.g&&g.remove());c.g.classList.add(verdict);wm.rated++;if(verdict==="ok")wm.inTime++;note_(c,"verdict",verdict==="ok"?null:verdict);
 $("w_tempo").textContent=T("your tempo: {n} BPM",{n:Math.round(60/ownSpb())})}
// After a run: a word above every note that was off
function durSummary(){durClear();for(const[el,e]of wm.off)el[e.verdict?"durMark":"pitchMark"]=wordAt(el,words(e),"sum");wm.off.clear()}
const durClear=()=>document.querySelectorAll("#score .dur").forEach(e=>e.remove());
function waitShow(msg,cls){const n=waitNote(),m=n.midi+trans,c=COVER[m];wm.shown=n;if(cls!=="bad")unmiss();
 pos=Math.max(0,pos);drawCursor();lit(m);
 flat.forEach(x=>x.el.classList.remove("now"));n.el.classList.add("now");
 const r=n.el.getBoundingClientRect();if(r.top<$("transport").offsetHeight+20||r.bottom>innerHeight-40-$("bottom").offsetHeight)scrollBy({top:r.top-innerHeight/2,behavior:"smooth"});
 $("w_grip").innerHTML=c===undefined?"":`<svg viewBox="0 0 380 330">${ocarina(c)}</svg>`;
 $("w_note").textContent=nname(m);$("waitbar").style.setProperty("--done",Math.round(100*pos/seq().length)+"%");$("w_msg").textContent=msg||(c===undefined?T("Your ocarina has no fingering for this note. Skip it or change the key."):T("Play this note."));$("waitbar").dataset.cls=cls||""}
function waitArm(){Object.assign(wm,{held:0,wrong:null,wrongFor:0,missed:false,stale:true,strays:0,rep:false,gapAt:null})}
function waitBegin(){const p=waitFrom(pos);pos=p<0?waitFrom(0):p;if(pos<0){pos=0;return waitStop()}
 wm={close:wm?.close,grace:0,t:0,done:0,first:0,joined:0,hard:{},heard:[],devs:[],counted:false,tone:null,toneFor:0,toneN:0,strays:0,prev:null,again:false,level:0,last:null,peak:0,gap:null,mute:0,cur:null,beats:[],rated:0,inTime:0,off:new Map()};durClear();$("w_tempo").textContent="";waitArm();waitShow()}
function waitAdvance(skipped,msg){const n=waitNote(),i=seq()[pos],onset=wm.t-wm.held;
 if(skipped){wm.cur?.g.remove();wm.cur=wm.last=null;wm.grace=0}
 else{durClose(onset,!wm.missed&&wm.cur?.next===i);
  const c=wm.cur={i,el:n.el,m:n.midi+trans,t0:onset,sound:wm.held,cents:[],...lengths(pos)};durBar(c);wm.last={t0:onset,note:c.note};   // kept when the piece starts over
  // it may ring on for its whole length without counting as a wrong tone
  wm.grace=wm.t+Math.max(1,c.note*(ownSpb()??60/+$("bpm").value)*1.5-c.sound);
  // A new attack is measured against this note alone: the break before it, or a louder note before it, must not
  // make a soft note pass as two (the end of a part and its repeat often share the same note)
  wm.gap=null;wm.peak=wm.level;
  const s=seq();c.next=s[waitFrom(pos+1)];wm.done++;if(!wm.missed)wm.first++}
 wm.prev=n.midi+trans;
 let next=waitFrom(pos+1);
 if(next<0){if(!$("loop").checked)return waitFinish();next=waitFrom(0);wm.cur=null;durSummary()}
 pos=next;wm.again=waitNote().midi+trans===wm.prev;   // same note again: needs a new attack first
 waitArm();wm.rep=wm.again;waitShow(wm.again?T("Same note: tongue it again."):msg,skipped?"":"ok")}
function waitFinish(){const hard=Object.entries(wm.hard).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([m,k])=>`${nname(+m)} (${k}×)`).join(", ");
 const text=T("Done: {n} notes in {s} s, {f} of them first time.",{n:wm.done,s:Math.round(wm.t),f:wm.first})+(hard?" "+T("Trickiest: {x}.",{x:hard}):"")+(wm.joined?" "+T("Repeated notes that sounded like one long note: {n}. Tongue them more clearly.",{n:wm.joined}):"")+(wm.rated&&!document.body.classList.contains("nolen")?" "+T("Note lengths: {a} of {b} fit.",{a:wm.inTime,b:wm.rated}):"");
 pitchClose(wm.cur);wm.cur=null;durSummary();
 waitClose();$("w_msg").textContent=text;$("w_note").textContent="🎉";$("w_grip").innerHTML="";$("waitbar").dataset.cls="ok";
 flat.forEach(x=>x.el.classList.remove("now"));pos=0}
/* Catching up: a note the microphone missed or a slip of the player must not stop them for good. The tones heard
   last are aligned with the piece around the current note; a wrong, an extra or a left out note costs a point.
   Moving on takes three right ones in a row (or two after a good stretch), more for a longer jump, and two tones the
   current note cannot explain: trying out fingerings at a difficult spot must not move the piece on. */
const AHEAD=8,NEAR=.6,HEARD=12,FAR=7;
// How far off the calibration this player blows right now: median of the notes recognised last
const drift=()=>wm.devs.length<6?0:Math.max(-.4,Math.min(.4,median(wm.devs)));
// the piece from note a to b as [{n,p}], repeated notes merged (their attack is easy to miss)
function merged(a,b){const s=seq(),r=[];for(let p=Math.max(0,a);p<s.length&&p<=b;p++)if(waitable(p,s)){const n=flat[s[p]].midi+trans;if(n!==r.at(-1)?.n)r.push({n,p})}return r}
// Best alignment of the heard tones that ends with the last one on notes[k]: points, and right ones in a row at the end
const hit=(h,x)=>Math.abs(wm.heard[h]-x.n)<=NEAR;
function tailAt(notes,k){const H=wm.heard;let tail=0;while(tail<H.length&&k-tail>=0&&hit(H.length-1-tail,notes[k-tail]))tail++;return tail}
function align(notes,k){const H=wm.heard,tail=tailAt(notes,k);
 if(!tail)return{score:0,tail};
 let prev=new Array(k+2).fill(0);   // row = heard tones so far, column = notes of the piece so far; it may start anywhere
 for(let h=0;h<H.length;h++){const row=[0];for(let j=0;j<=k;j++)row.push(Math.max(0,prev[j]+(hit(h,notes[j])?1:-1),prev[j+1]-1,row[j]-1));
  if(h===H.length-1)return{score:prev[k]+1,tail};prev=row}}
function waitTrack(x,dt){x-=drift();
 if(wm.tone===null||Math.abs(x-wm.tone)>.5)Object.assign(wm,{tone:x,toneFor:0,toneN:0,counted:false});
 wm.toneFor+=dt;wm.toneN++;wm.tone+=(x-wm.tone)/Math.min(wm.toneN,8);const m=wm.tone,due=waitNote().midi+trans;
 // The same note is due again, but the next one sounds already: its attack was missed, or it was too short
 if(wm.rep){const next=merged(pos,pos+AHEAD)[1];if(next&&wm.toneFor>=Math.min(.2,1.5*holdFor(next.p)+.03)&&Math.abs(m-next.n)<=.4){unmiss();
   // no break in the breath before the one that leads to this tone: both notes sounded as one
   if(wm.cur&&(wm.gapAt===null||wm.gapAt>wm.t-wm.toneFor-.13))wm.joined++;wm.cur?.g.remove();wm.cur=null;pos=next.p;wm.again=false;const held=wm.toneFor;waitArm();wm.stale=false;wm.held=held;waitAdvance();return}}
 if(wm.toneN<2||wm.toneFor<.06)return;
 if(wm.heard.length&&Math.abs(wm.heard.at(-1)-m)<=NEAR){wm.heard[wm.heard.length-1]=m;if(wm.counted)return}
 else{wm.heard=[...wm.heard,m].slice(-HEARD);if(wm.strays||wm.prev===null||Math.abs(m-wm.prev)>NEAR)wm.strays++}
 wm.counted=true;if(wm.strays<2||Math.abs(m-due)<=NEAR)return;
 const notes=merged(pos-AHEAD,pos+AHEAD),here=notes.findLastIndex(x=>x.p<=pos),s=seq(),lastNote=merged(pos,s.length).at(-1).p;let best=null;
 for(let k=here+1;k<notes.length;k++){const{score,tail}=align(notes,k),more=Math.floor((k-here)/4),end=notes[k].p===lastNote;   // in the last bar no third tone may follow
  if((tail>=3+more||tail>=2&&(end||score>=4+more))&&score>(best?.score||0))best={p:notes[k].p,score}}
 // A passage just played, practised once more, fits better there than further on: wait for the player
 if(best){const old=merged(0,pos-1);for(let k=0;k<old.length;k++)if(align(old,k).score>best.score+1)return}
 // Further on (a repeat or a whole line left out): only after many right ones in a row, and not when the tones
 // are a passage played before once more, practising it again
 if(!best&&wm.heard.length>=FAR){const all=merged(0,Infinity),now=all.findLastIndex(x=>x.p<=pos);let behind=0;
  for(let k=0;k<all.length;k++){const tail=tailAt(all,k);if(k<=now)behind=Math.max(behind,tail);else if(tail>=FAR&&tail>behind){best={p:all[k].p,score:tail};break}}}
 if(best){unmiss();pos=best.p;waitAdvance(true,T("Caught up with you."))}}
// f = detected frequency or null, level = loudness of the window, dt = seconds, dip = quietest moment since the last call
function waitStep(f,level,dt,dip=level){if(!wm)return;const run=wm;waitHear(f,level,dt,dip);
 if(wm!==run)return;if(!f){wm.tone=null;return}
 waitTrack(fingered(f,+$("oct").value),dt)}
function waitHear(f,level,dt,dip){wm.t+=dt;wm.level=level;
 // New attack: the breath (nearly) stops and the tone comes back. Wavering breath or a pitch
 // the detector loses for a moment must not count, or one long note would pass as two.
 if(dip<wm.peak*.45){wm.gapAt??=wm.t;wm.gap=Math.min(wm.gap??dip,dip);wm.peak*=.98}
 else{if(wm.gap!==null&&dip>Math.max(wm.gap*2.5,wm.peak*.25)){const shallow=wm.gap>wm.peak*.3,l=wm.last,
    len=l?l.note*(ownSpb()??60/+$("bpm").value):0,since=l?wm.t-l.t0:9;wm.gap=null;
   // the breath may waver right after the attack: too early for the same note once more
   if(wm.again&&since<Math.min(.2,.6*len))wm.peak=level;
   // the tongue nearly stops the sound. A long soft note that only swells and fades has not ended yet
   else if(!(wm.again&&shallow&&since<.7*len)){wm.again=false;wm.stale=false;wm.peak=level;
   if(wm.cur&&waitNote().midi+trans===wm.cur.m)wm.cur.done=true}}
  wm.peak=Math.max(level,wm.peak*.98)}
 // how long the last note is held: up to the last moment its pitch is heard. Short dips in the
 // breath or a lost pitch in between do not end it.
 const c=wm.cur;const off=c&&!c.done&&f?fingered(f,+$("oct").value)-c.m:9;
 if(Math.abs(off)<=WTOL){c.sound=wm.t-c.t0;c.cents.push(rawFingered(f,+$("oct").value)-c.m);durGrow()}
 const n=waitNote(),m=n.midi+trans,x=f?fingered(f,+$("oct").value):null;
 const ok=f&&(Math.abs(x-m)<=WTOL||((n.trill||n.orn)&&Math.abs(x-(n.up+trans))<=WTOL));
 // A breath that sags is not a pause: a tone that still clearly sounds keeps counting. Much quieter
 // than before it is only the last note dying away, unless it is the note that is due: soft notes count.
 if(!f||wm.gap!==null&&level<wm.peak*.25&&!(ok&&Math.round(x)!==wm.prev)){wm.held=Math.max(0,wm.held-dt);wm.wrongFor=0;return}
 // Still the note before, only a bit off: a sharp E must not count as the F that follows
 if(ok&&wm.stale&&wm.prev!==null&&wm.prev!==m&&Math.abs(x-wm.prev)<Math.abs(x-m))return;
 if(ok){unmiss();if(wm.again)return;wm.wrongFor=0;if(Math.abs(x-m)<=WTOL)wm.devs=[...wm.devs,x-m].slice(-40);wm.held+=dt;if(wm.held>=holdFor(pos))waitAdvance();return}
 wm.held=Math.max(0,wm.held-dt);const heard=Math.round(x-drift());
 if(heard===wm.prev&&(wm.stale||wm.t<wm.grace)){wm.wrongFor=0;return}   // the previous note is still sounding
 wm.wrongFor=heard===wm.wrong?wm.wrongFor+dt:0;wm.wrong=heard;
 if(wm.wrongFor>=.35){if(!wm.missed){wm.missed=true;wm.hard[m]=(wm.hard[m]||0)+1}
  waitShow(heard>=57&&heard<=HI?T("Heard: {x}. {d}",{x:nname(heard),d:x>m?T("Too high."):T("Too low.")}):x>m?T("Too high."):T("Too low."),"bad");miss(n,heard)}}
function waitClose(){unmiss();wm?.close?.();wm=null;$("wait").setAttribute("aria-pressed",false)}
function waitStop(){durClear();if(!wm&&$("waitbar").hidden)return;waitAskOff();waitClose();$("waitbar").hidden=true;flat.forEach(x=>x.el?.classList.remove("now"))}
let calSkipped=false;
function waitAsk(){stop();$("w_nocal").hidden=eight();$("waitbar").hidden=false;$("w_ask").hidden=false;$("waitbar").classList.add("ask");$("waitbar").dataset.cls="";
 $("w_grip").innerHTML="";$("w_note").textContent="";$("w_msg").textContent=eight()?T("Calibrate first, so that OcFlow knows the notes of your ocarina."):calUneven($("oct").value)?T("Your calibration looks off: low C and G are {n} cents apart. Please calibrate again.",{n:Math.round(Math.abs(calGap(calLoad($("oct").value)))*100)}):
  T("Calibrate first: play low C once so OcFlow recognises your ocarina.")}
function waitAskOff(){$("w_ask").hidden=true;$("waitbar").classList.remove("ask")}
async function waitStart(){if((!isCal($("oct").value)||calUneven($("oct").value))&&!(calSkipped&&!eight()))return waitAsk();waitAskOff();stop();$("waitbar").hidden=false;$("w_note").textContent="";$("w_grip").innerHTML="";$("w_msg").textContent=T("Starting microphone …");
 const token=wm={};$("wait").setAttribute("aria-pressed",true);
 const mic=await openMic((f,level,dt,dip)=>{if(wm&&performance.now()>wm.mute)waitStep(f,level,dt,dip)});
 if(wm!==token){mic.close?.();return}
 if(mic.error){waitClose();$("w_msg").textContent=mic.error;$("waitbar").dataset.cls="bad";return}
 wm.close=mic.close;waitBegin()}
$("wait").onclick=()=>wm||!$("w_ask").hidden?waitStop():waitStart();
$("w_cal").onclick=()=>{waitStop();calStart(true)};
$("w_nocal").onclick=()=>{calSkipped=true;waitStart()};
$("w_stop").onclick=waitStop;
$("w_back").onclick=()=>{if(wm&&wm.done!==undefined){pos=0;waitBegin()}};
// Note lengths can be switched off; they are still measured, just not shown
const showLengths=on=>{$("w_len").setAttribute("aria-pressed",on);document.body.classList.toggle("nolen",!on)};
showLengths(store.get("wlen")!=="0");
$("w_len").onclick=()=>{const on=document.body.classList.contains("nolen");store.set("wlen",on?"":"0");showLengths(on)};
$("w_skip").onclick=()=>wm&&wm.done!==undefined&&waitAdvance(true);
$("w_hear").onclick=()=>{if(!wm||wm.done===undefined)return;wm.mute=performance.now()+800;ping(waitNote().midi+trans)};
// Clicking or selecting in the sheet also jumps there in follow mode
addEventListener("pointerup",()=>setTimeout(()=>{if(!wm||wm.done===undefined||waitNote()===wm.shown)return;wm.cur?.g.remove();wm.cur=null;const p=waitFrom(pos);pos=p<0?waitFrom(0):p;waitArm();waitShow()}));
