/* Follow mode: you play, the app listens and only moves on at the right note. It stays silent itself. */
let wm=null;
const WTOL=.75; // allowed deviation in semitones: ocarinas vary a lot with breath pressure
// Is the note at position p (in playing order) played anew? Rests and the second half of a tie are not
const waitable=(p,s=seq())=>flat[s[p]].midi!==null&&!(p&&tiedTo(flat[s[p-1]],flat[s[p]]));
// next position to play from p (skipping rests and ties), otherwise -1
function waitFrom(p){const s=seq();while(p<s.length&&!waitable(p,s))p++;return p<s.length?p:-1}
const waitNote=()=>flat[seq()[pos]];
// A note counts after a tenth of a second, very short ones (sixteenths in a dance) after about a third of their length
const beatLen=()=>ownSpb()??60/+$("bpm").value,holdFor=p=>Math.max(.05,Math.min(.1,.35*lengths(p%seq().length).note*beatLen()));
// A wrong tone on the sheet: the expected note turns red, a ghost note shows what was heard instead
let missTimer;
function unmiss(){clearTimeout(missTimer);document.querySelectorAll("#score .miss").forEach(e=>e.remove());
 document.querySelectorAll("#score .wrong").forEach(e=>e.classList.remove("wrong"))}
function miss(n,heard){unmiss();n.el.classList.add("wrong");if(heard<48||heard>96||n.step==null)return;
 const bx=head(n.el).getBBox(),{l,oct}=spell(heard-trans),step=l+7*oct,
  x=bx.x+bx.width+7,y=bx.y+bx.height/2+(n.step-step)*3.875,g=svgEl("g",{class:"miss"});
 for(let s=0;s>=step;s-=2)g.appendChild(svgEl("line",{x1:x-7,x2:x+7,y1:y+(step-s)*3.875,y2:y+(step-s)*3.875}));   // ledger lines
 for(let s=12;s<=step;s+=2)g.appendChild(svgEl("line",{x1:x-7,x2:x+7,y1:y+(step-s)*3.875,y2:y+(step-s)*3.875}));
 g.appendChild(svgEl("ellipse",{cx:x,cy:y,rx:5,ry:3.6,transform:`rotate(-20 ${x} ${y})`}));
 const t=svgEl("text",{x,y:y-9});t.textContent=NAMES[heard%12];g.appendChild(t);
 n.el.ownerSVGElement.appendChild(g);missTimer=setTimeout(unmiss,1500)}
/* Note lengths: measured against the player's own tempo, not the BPM setting. One bar grows above the
   note that sounds and fades once it is judged; what was off is listed on the sheet after the run. */
const ownSpb=()=>wm.beats.length>2?median(wm.beats):null;
// length in beats of the note at position pos: alone (with ties), and up to the next note (with rests)
function lengths(at){const s=seq(),i=s[at],nth=k=>flat[s[k]],unit=60/+$("bpm").value;let p=offset(i),sum=0,j=at+1;
 const add=n=>{sum+=(swing(p+n.d)-swing(p))/unit*stretch(n);p+=n.d};   // beats of the first tempo, also after a tempo change
 add(flat[i]);while(tiedTo(nth(j-1),nth(j)))add(nth(j++));const note=sum;while(nth(j)&&nth(j).midi===null)add(nth(j++));return{note,full:sum,fermata:flat[i].fermata}}
// Free spot right above a note: over its own staff, not at the top of the line's whole box
function aboveNote(el){const line=(el.closest(".abcjs-staff-wrapper")||el.parentNode).querySelector(".abcjs-top-line");
 return Math.min(line?line.getBBox().y:staffBox(el).y,el.getBBox().y,el.wave?el.wave.getBBox().y:Infinity)-5}
function durBar(c){c.el.durMark?.remove();if(seq().length>1)c.el.pitchMark?.remove();   // one looped note: the word stays readable
 const bx=head(c.el).getBBox(),r=rects[c.i],w=Math.max(10,Math.min(60,(+r.getAttribute("width")-4)/1.3)),
  g=svgEl("g",{class:"dur"}),at={x:bx.x,y:aboveNote(c.el)-3,height:4,rx:2};
 g.appendChild(svgEl("rect",{...at,width:w,class:"goal"}));c.bar=g.appendChild(svgEl("rect",{...at,width:0,class:"fill"}));c.w=w;c.g=c.el.durMark=c.el.ownerSVGElement.appendChild(g);g.addEventListener("animationend",()=>g.remove())}
function durGrow(){const c=wm.cur;if(c)c.bar.setAttribute("width",c.w*Math.min(1.3,c.sound/(c.note*(ownSpb()??60/+$("bpm").value))))}
// What was off about a note: length ("short"/"long") and pitch ("low"/"high"), shown after the run
function note_(c,key,value){const e=wm.off.get(c.i)||{};if(value)e[key]=value;else delete e[key];
 e.verdict||e.pitch?wm.off.set(c.i,e):wm.off.delete(c.i)}
const words=e=>[e.verdict&&(e.verdict==="short"?T("short"):T("long")),e.pitch&&(e.pitch==="low"?"↓ "+T("flat"):"↑ "+T("sharp"))].filter(Boolean).join(" · ");
function wordAt(el,text,cls){const bx=head(el).getBBox(),t=svgEl("text",{x:bx.x+bx.width/2,y:aboveNote(el)-(cls==="now"?8:0),class:"dur word "+cls});
 t.textContent=text;return el.ownerSVGElement.appendChild(t)}
// Intonation of a finished note: median after the attack, against the notes around it. An ocarina that sounds
// lower as a whole, or a gentle breath, is in tune with itself; how far all of it is from concert pitch is said
// once at the end. One note alone has no neighbours: there concert pitch counts. The calibration only helps to
// recognise notes: blown unevenly it would move the mark. It is still required, and whole semitones are taken
// from it (an ocarina in another key).
const PTOL=.3,AROUND=6;
const pitchWord=v=>v<-PTOL?"low":v>PTOL?"high":null;
// own level around entry k of wm.tuned; too few notes say nothing yet
function ownLevel(k){if(seq().length===1)return 0;const a=wm.tuned.slice(Math.max(0,k-AROUND),k+AROUND+1);return a.length<4?null:median(a.map(x=>x.v))}
function pitchClose(c){if(!c||!isCal($("oct").value)||c.cents.length<5)return;
 const cal=calLoad($("oct").value),
  // with 8 holes every note was played in by itself, and nobody can change how it sounds: there its own pitch is right
  v=median(c.cents.slice(2))-(eight()?calOffset(cal,c.m):Math.round(calOffset(cal,60)));
 wm.tuned.push({i:c.i,v});const own=ownLevel(wm.tuned.length-1),pitch=own===null?null:pitchWord(v-own);note_(c,"pitch",pitch);c.el.pitchMark?.remove();
 if(pitch){const t=c.el.pitchMark=wordAt(c.el,words({pitch}),"now");t.addEventListener("animationend",()=>t.remove())}}
// The next note starts at time t: judge the one before. clean = reached without mistakes in between
// (the last note of a round sounds into the next one: the words about the round come after it)
function durClose(t,clean){const c=wm.cur;durJudge(t,clean);if(c?.seam)durSummary()}
// last: the last note of the piece. It may be held as long as one likes, and says nothing about the tempo
function durJudge(t,clean,last){const c=wm.cur;wm.cur=null;if(!c)return;pitchClose(c);if(!clean||c.fermata||cur.free)return c.g.remove();
 // Tempo: a pause for breath or for reading the next note must not count as note length, so take the
 // shorter of "until the next note" and "as long as it sounded" (plus the tongue gap)
 const spb=ownSpb();if(!last)wm.beats=[...wm.beats,Math.min((t-c.t0)/c.full,1.1*c.sound/c.note)].slice(-8);if(!spb)return c.g.remove();
 // Judged by how long the note sounded, not by when the next one started
 const r=c.sound/(c.note*spb),verdict=r>1.4?last?"ok":"long":r<.65?"short":"ok";
 document.querySelectorAll("#score g.dur").forEach(g=>g!==c.g&&g.remove());c.g.classList.add(verdict);wm.rated++;if(verdict==="ok")wm.inTime++;note_(c,"verdict",verdict==="ok"?null:verdict);
 $("w_tempo").textContent=T("your tempo: {n} BPM",{n:Math.round(60/ownSpb())})}
// After a run: a word above every note that was off
let lastRun=[];   // stays until the next run, so that the sheet can be drawn again
function durSummary(){durClear();
 // now the notes after each one are known too
 wm.tuned.forEach((x,k)=>{if(k<wm.round)return;const own=ownLevel(k);note_(x,"pitch",own===null?null:pitchWord(x.v-own))});wm.round=wm.tuned.length;
 lastRun=[...wm.off];wm.off.clear();durWords()}
function durWords(){for(const[i,e]of lastRun){const el=flat[i]?.el;if(el)el[e.verdict?"durMark":"pitchMark"]=wordAt(el,words(e),"sum")}}
// The sheet was drawn again: put the words and the bar of the sounding note back
function waitRedrawn(){durWords();const c=wm?.cur;if(c){c.el=flat[c.i].el;durBar(c);durGrow()}}
const durClear=()=>{lastRun=[];document.querySelectorAll("#score .dur").forEach(e=>e.remove())};
// The line being played always stands at the top, right under the bars, and the next one below it: the eye knows where to go.
// Its place does not depend on the note, so nothing moves within a line
const LINEGAP=10;
function lineOnTop(el){const line=el.closest(".abcjs-staff-wrapper")||el.parentNode,anew=wm.line!==line;wm.line=line;
 if(!anew&&performance.now()-scrolledAt<3000)return;   // looking at another place by hand
 const bar=$("transport").offsetHeight,room=innerHeight-$("bottom").offsetHeight-bar,box=line.getBoundingClientRect(),staff=(line.querySelector(".abcjs-top-line")||line).getBoundingClientRect().top,
  scale=el.ownerSVGElement?.getScreenCTM()?.a||1,low=flat.reduce((b,n,i)=>line.contains(n.el)?Math.max(b,document.querySelector(`#score .ug[data-i="${i}"]`)?.getBoundingClientRect().bottom||0):b,box.bottom);
 let top=Math.min(box.top,staff-32*scale)-LINEGAP;                     // with the words and the cursor above the staff
 if(low-top>room)top=Math.max(top,Math.min(low+4-room,staff-LINEGAP));   // a phone held sideways: rather the fingerings than the space above
 const goal=Math.max(0,Math.round(scrollY+top-bar)),now=performance.now();
 if(Math.abs(goal-scrollY)<3||wm.goal&&Math.abs(goal-wm.goal.y)<3&&now-wm.goal.t<700)return;
 wm.goal={y:goal,t:now};scrollTo({top:goal,behavior:calm()})}
function waitShow(msg,cls){const n=waitNote(),m=n.midi+trans,c=COVER[m];wm.shown=n;if(cls!=="bad")unmiss();
 pos=Math.max(0,pos);drawCursor();lit(m);
 flat.forEach(x=>x.el.classList.remove("now"));n.el.classList.add("now");
 lineOnTop(n.el);
 $("w_grip").innerHTML=c===undefined?"":`<svg viewBox="0 0 380 330">${ocarina(c)}</svg>`;
 $("w_note").textContent=nname(m);$("waitbar").style.setProperty("--done",Math.round(100*pos/seq().length)+"%");$("w_msg").textContent=msg||(c===undefined?T("Your ocarina has no fingering for this note. Skip it or change the key."):T("Play this note."));$("waitbar").dataset.cls=cls||""}
function waitArm(){Object.assign(wm,{held:0,got:[],wrong:null,wrongFor:0,missed:false,stale:true,strays:0,rep:false,gapAt:null,endAt:null,ending:null})}
function waitBegin(){const p=waitFrom(pos);pos=p<0?waitFrom(0):p;if(pos<0){pos=0;return waitStop()}
 wm={close:wm?.close,grace:0,on:false,quiet:0,paused:false,t:0,done:0,first:0,joined:0,hard:{},heard:[],lens:[],points:null,trail:[],from:null,louds:[],loudAt:0,soft:0,sound:!!wm?.sound,told:false,devs:[],counted:false,tone:null,toneFor:0,toneN:0,strays:0,prev:null,again:false,level:0,last:null,peak:0,gap:null,mute:0,cur:null,beats:[],rated:0,inTime:0,off:new Map(),tuned:[],round:0};durClear();$("w_tempo").textContent="";waitArm();waitShow()}
function waitAdvance(skipped,msg){const n=waitNote(),i=seq()[pos],onset=wm.t-wm.held;
 if(skipped){wm.cur?.g.remove();wm.cur=wm.last=null;wm.grace=0}
 else{durClose(onset,!wm.missed&&wm.cur?.next===i);
  const c=wm.cur={i,el:n.el,m:n.midi+trans,orn:n.trill||n.orn?[n.up+trans,n.lo+trans]:[],t0:onset,sound:wm.held,cents:[],dev:[],...lengths(pos)};durBar(c);wm.last={t0:onset,note:c.note};   // kept when the piece starts over
  // it may ring on for its whole length without counting as a wrong tone
  wm.grace=wm.t+Math.max(1,c.note*(ownSpb()??60/+$("bpm").value)*1.5-c.sound);
  // A new attack is measured against this note alone: the break before it, or a louder note before it, must not
  // make a soft note pass as two (the end of a part and its repeat often share the same note)
  wm.gap=null;wm.peak=wm.level;
  const s=seq();{const q=waitFrom(pos+1);c.next=s[q<0&&$("loop").checked?waitFrom(0):q]}wm.done++;wm.louds=wm.louds.length>2&&wm.peak<.1*median(wm.louds)?[wm.peak,wm.peak,wm.peak]:[...wm.louds,wm.peak].slice(-8);wm.loudAt=wm.t;wm.soft=0;if(!wm.missed)wm.first++}
 if(wm.from&&wm.done>wm.from.until)wm.from=null;
 if(!skipped&&wm.paused&&++wm.since>6)wm.paused=false;   // back in the flow
 wm.prev=n.midi+trans;wm.slip=!skipped&&(wm.missed||wm.strays>1);   // a wrong tone came before this note
 let next=waitFrom(pos+1);
 if(next<0){if(!$("loop").checked)return skipped||!wm.on?waitFinish():waitLast();next=waitFrom(0);if(wm.cur)wm.cur.seam=true;else durSummary()}
 pos=next;wm.again=waitNote().midi+trans===wm.prev&&(!skipped||wm.on);   // same note again: needs a new attack first
 waitArm();wm.rep=wm.again;waitShow(wm.again?T("Same note: tongue it again."):msg,skipped?"":"ok")}
// How the whole run was tuned: said once, not at every note
function pitchText(){if(wm.tuned.length<4||seq().length===1||document.body.classList.contains("nolen"))return"";const v=median(wm.tuned.map(x=>x.v)),n=Math.round(Math.abs(v)*100);
 return Math.abs(v)<=PTOL?"":" "+(v<0?T("Overall {n} cents below concert pitch, fine when you play alone.",{n}):T("Overall {n} cents above concert pitch, fine when you play alone.",{n}))}
// The last note has begun: it is shown and measured like all others, the run ends when it does
function waitLast(){wm.ending={quiet:0,other:0};$("waitbar").style.setProperty("--done","100%");$("waitbar").dataset.cls="ok";$("w_msg").textContent=T("Last note: hold it.")}
function waitLastStep(f,dt){const e=wm.ending,c=wm.cur,off=f?fingered(f,+$("oct").value)-c.m:null;wm.t+=dt;
 if(f&&(Math.abs(off)<=WTOL||c.orn.some(m=>Math.abs(off+c.m-m)<=WTOL))){e.quiet=e.other=0;c.sound=wm.t-c.t0;if(Math.abs(off)<=WTOL)c.cents.push(rawFingered(f,+$("oct").value)-c.m);durGrow();return}
 if(f)e.other+=dt;else e.quiet+=dt;
 if(e.quiet<.3&&e.other<.2)return;
 const clean=!wm.missed;wm.t=c.t0+c.sound;wm.cur=c;durJudge(wm.t,clean,true);waitFinish()}
function waitFinish(){const hard=Object.entries(wm.hard).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([m,k])=>`${nname(+m+trans)} (${k}×)`).join(", ");
 const text=T("Done: {n} notes in {s} s, {f} of them first time.",{n:wm.done,s:Math.round(wm.t),f:wm.first})+(hard?" "+T("Trickiest: {x}.",{x:hard}):"")+(wm.joined?" "+T("Tongue repeated notes more clearly: {n} ran together.",{n:wm.joined}):"")+(wm.rated&&!document.body.classList.contains("nolen")?" "+T("Note lengths: {a} of {b} fit.",{a:wm.inTime,b:wm.rated}):"")+pitchText();
 pitchClose(wm.cur);wm.cur=null;durSummary();
 waitClose();$("w_msg").textContent=text;$("w_note").textContent="🎉";$("w_grip").innerHTML="";$("waitbar").dataset.cls="ok";
 flat.forEach(x=>x.el.classList.remove("now"));pos=0}
/* Where is the player? Every new tone is weighed against the whole piece: points[k] says how well everything heard so far
   fits if that tone was note k. A right note gains a point, a wrong or an extra one costs one, notes left out or gone
   back to cost more the further it is. So the place survives wrong notes, and a phrase that comes several times in the
   piece is told apart by what was played before it. */
const NEAR=.6,HEARD=12,LEAP=5,REACH=10;
// How far off the calibration this player blows right now: median of the notes recognised last
const drift=()=>wm.devs.length<6?0:Math.max(-.4,Math.min(.4,median(wm.devs)));
// the piece as [{n,p}], repeated notes merged (their attack is easy to miss)
function merged(a,b){const s=seq(),r=[];for(let p=Math.max(0,a);p<=Math.min(b,s.length-1);p++)if(waitable(p,s)){const n=flat[s[p]].midi+trans;if(n!==r.at(-1)?.n)r.push({n,p})}return r}
const noteAt=(all,p)=>Math.max(0,all.findLastIndex(x=>x.p<=p));
// Start, or the player chose another place: that is where they are
function placeAt(all){const k=noteAt(all,pos)-(all[noteAt(all,pos)].p===pos?1:0);const r=all.map((_,i)=>i===k?0:-LEAP);r.start=k<0?0:-LEAP;return r}
function locate(all,x){const N=all.length,loop=$("loop").checked;if(wm.points?.length!==N)wm.points=placeAt(all);
 const was=wm.points,top=Math.max(was.start??-99,...was),last=was.lastIndexOf(top),anew=wm.after===1&&wm.paused,
  // after a pause people start again at the top, or further up; seldom further on
  leap=k=>(anew?k?k<last?3:4:2.5:k<last?LEAP:LEAP+.5)+Math.min(.4,.01*Math.abs(k-last)),at=i=>i>=0&&i<N?was[i]:i===-1&&was.start===0?0:loop?was[(i%N+N)%N]:-99;
 wm.trail=[...wm.trail,top].slice(-6);
 wm.points=all.map((y,k)=>{const hit=Math.abs(y.n-x)<=NEAR;let b=Math.max(at(k-1),at(k)-(hit?.5:0));
  if(hit){b=Math.max(b,top-leap(k));for(let j=1;j<REACH;j++)b=Math.max(b,at(k-1-j)-1-.5*j,at(k+j)-1-.5*j-.01)}
  return b+(hit?1:-1)})}
// right ones in a row that end with note k
function tailAt(all,k){const H=wm.heard,N=all.length;let n=0;while(n<H.length&&(k-n>=0||$("loop").checked&&n<N)){if(Math.abs(H[H.length-1-n]-all[(k-n+N)%N].n)>NEAR)break;n++}return n}
// A trill or turn still going on: its tones belong to the note that was counted, not to the ones that follow.
// How long it lasts is up to the player: it goes on as long as the tones keep changing quickly
const ornTone=x=>{const c=wm.cur;return!!c&&c.orn.some(m=>Math.abs(x-m)<=WTOL)&&(c.going||wm.t-c.t0<.9*c.note*beatLen())};
function ornFollow(c,x){if(!c?.orn.length)return;
 if(Math.abs(x-c.m)<=NEAR){if(c.away){c.back=wm.t;wm.held=0}c.away=false}
 else if(c.orn.some(m=>Math.abs(x-m)<=NEAR)){if(!c.away)c.going=wm.t-(c.back??-9)<.35;c.away=true}}
// A grace note of one of the next notes? Then it says nothing about the place
const graceSoon=x=>{const s=seq();for(let p=Math.max(0,pos-1);p<Math.min(s.length,pos+8);p++)if(flat[s[p]].grace.some(g=>Math.abs(g+trans-x)<=NEAR))return true;return false};
function waitTrack(x,dt){x-=drift();if(x<55.5||x>HI+2)return;   // two notes ringing together in a church give tones no ocarina has
 if(wm.tone===null||Math.abs(x-wm.tone)>.5)Object.assign(wm,{tone:x,toneFor:0,toneN:0,counted:false});
 wm.toneFor+=dt;wm.toneN++;if(wm.counted&&wm.lens.length)wm.lens[wm.lens.length-1]=wm.toneFor;if(ornTone(x))return;wm.tone+=(x-wm.tone)/Math.min(wm.toneN,8);const m=wm.tone;
 // The same note is due again, but the next one sounds already: its attack was missed, or it was too short
 if(wm.rep){const next=merged(pos,pos+8)[1]??($("loop").checked?merged(0,8)[0]:null);if(next&&next.n!==waitNote().midi+trans&&wm.toneFor>=Math.min(.2,1.5*holdFor(next.p)+.03)&&Math.abs(m-next.n)<=.4){unmiss();
   // no break in the breath before the one that leads to this tone: both notes sounded as one
   if(wm.cur&&(wm.gapAt===null||wm.gapAt>wm.t-wm.toneFor-.13))wm.joined++;wm.cur?.g.remove();wm.cur=null;pos=next.p;wm.again=false;const held=wm.toneFor;waitArm();wm.stale=false;wm.held=held;waitAdvance();return}}
 if(wm.toneN<2||wm.toneFor<.06||wm.toneFor<.22&&graceSoon(m))return;
 const all=merged(0,seq().length-1),N=all.length;
 if(wm.heard.length&&Math.abs(wm.heard.at(-1)-m)<=NEAR){wm.heard[wm.heard.length-1]=m;if(wm.counted)return;wm.counted=true;if(!wm.paused||wm.after)return;wm.after=1;locate(all,m)}
 else{wm.heard=[...wm.heard,m].slice(-HEARD);wm.lens=[...wm.lens,wm.toneFor].slice(-HEARD);wm.after++;wm.counted=true;if(wm.strays||wm.prev===null||Math.abs(m-wm.prev)>NEAR)wm.strays++;locate(all,m)}
 const S=wm.points,here=noteAt(all,pos),loop=$("loop").checked;let k=S.lastIndexOf(Math.max(...S));
 const lead=S[k]-Math.max(S[here],here?S[here-1]:loop?S[N-1]:-99),tail=tailAt(all,k),ahead=loop?(k-here+N)%N:k-here,forth=ahead>0&&(k>here||ahead<=REACH);
 if(lead<(tail>3?.5:tail>2?1:2))return;
 if(wm.rep&&ahead===1)return;   // only the same note not tongued again: see above
 if(forth){
  // three right ones in a row, or two after a good stretch or in the last bar: trying out fingerings at a difficult spot must not move the piece on
  if(tail<(ahead<=2&&S[k]-wm.trail[0]>=3.5||!loop&&k===N-1?2:3))return;
  // small notes that are not written (a turn, a run up to the note) must not pass as a later passage: too short for it
  if(ahead>1&&tail<6&&wm.lens.length>2&&[1,2].every(j=>k-j>=0&&wm.lens.at(-1-j)<.35*lengths(all[k-j].p).note*beatLen()))return;
  unmiss();if(!loop&&k===N-1&&ahead>3){pos=all[k].p;waitArm();wm.far=pos;wm.endAt=wm.t;return waitShow(T("Caught up with you."))}
  const over=k<here;if(over)durSummary();wm.from=over?null:{p:wm.from?Math.min(wm.from.p,pos):pos,until:wm.done+30};
  pos=all[k].p;return waitAdvance(true,T("Caught up with you."))}
 // Further back: after a few right ones the app goes back with the player. Sooner when they paused and started again, or
 // when it was the app that had moved on to the wrong one of two places alike
 if(k<here-1&&(tail>=5&&lead>4||tail>=7&&lead>2||tail>=4&&(wm.paused&&wm.after>=4||wm.from&&all[k].p>wm.from.p))){unmiss();if(!k||tail>k)Object.assign(wm,{done:k,first:k});
  wm.paused=false;wm.from=null;pos=all[k].p;waitAdvance(true,T("Going back with you."))}}

// f = detected frequency or null, level = loudness of the window, dt = seconds, dip = quietest moment since the last call
function waitStep(f,level,dt,dip=level){if(!wm)return;
 // the microphone delivers nothing at all: say so, as the tuner does. Once there was a sound, silence is only a rest
 if(!wm.sound){wm.sound=level>.003;if(wm.sound){if(wm.told)waitShow()}else if(wm.t>4&&!wm.told){wm.told=true;$("w_msg").textContent=T("Hardly any sound is arriving. Check the microphone and its input volume.")}}
 // Much softer than the notes counted so far: somebody else, or the television. After a while without a note that
 // counts softer ones are heard again, in case the player has moved away from the microphone
 if(f&&wm.louds.length>2&&level<.07*median(wm.louds)*2**((wm.loudAt-wm.t)/6)){f=null;
  wm.soft+=dt;if(wm.soft>1.5&&wm.soft-dt<=1.5)waitShow(T("Much softer than before. Is that you? Then play a little louder."))}
 if(wm.ending)return waitLastStep(f,dt);
 const run=wm,x=f?fingered(f,+$("oct").value):null;
 // moved to another note while blowing: that tone belongs to the old place until it ends
 if(wm.ring!=null){if(f&&Math.abs(x-wm.ring)<.6){wm.t+=dt;wm.ringPeak=Math.max(level,wm.ringPeak*.98);
   if(dip<wm.ringPeak*.45)wm.ringEnd??=wm.t;if(level<wm.ringPeak*.6)wm.ringLow=true;
   if(wm.ringEnd===undefined||wm.t-wm.ringEnd<.15&&!(wm.ringLow&&level>wm.ringPeak*.7))return}   // dying away, not blown anew
  wm.ring=null}
 wm.x=x;waitHear(f,level,dt,dip);
 if(wm!==run||wm.ending)return;if(!f){wm.tone=null;return}
 waitTrack(x,dt)}
/* The end of the piece. The last note may also be one in the middle, for a player who went back or was lost: if what was
   heard leaves a doubt, the piece ends only when silence follows (wm.endAt). */
const endDoubt=()=>{if($("loop").checked||waitFrom(pos+1)>=0||!wm.points)return false;if(wm.far===pos||wm.strays>=3)return true;if(!wm.strays)return false;const S=wm.points;return Math.max(...S)-S.at(-1)>.9};
function waitHear(f,level,dt,dip){wm.t+=dt;
 if(wm.endAt!=null&&!f&&wm.t-wm.endAt>1.5){wm.endAt=null;return waitAdvance()}
 if(wm.endAt!=null&&f&&Math.abs(fingered(f,+$("oct").value)-waitNote().midi-trans)>WTOL)wm.endAt=null;
 wm.level=level;wm.on=!!f;
 // after a pause the player may start anywhere: what was heard before says nothing about it
 wm.quiet=f?0:wm.quiet+dt;if(wm.quiet>1.2&&wm.heard.length){wm.paused=true;wm.since=wm.after=0}
 // two notes alike at the end and a slip before the first of them: the slip stood for it, and the last one has been played
 if(wm.quiet>3.5&&wm.quiet-dt<=3.5&&wm.slip&&!$("loop").checked&&waitFrom(pos+1)<0&&waitNote().midi+trans===wm.prev)return waitAdvance(true);
 // silence after the last note, with a slip shortly before: nothing more will come that could settle the place
 if(wm.quiet>1.5&&wm.quiet-dt<=1.5&&wm.points&&!$("loop").checked){const all=merged(0,seq().length-1),N=all.length,S=wm.points;if(S.length===N&&Math.max(...S)-S[N-1]<=.4&&Math.abs(wm.heard.at(-1)-all[N-1].n)<=NEAR&&pos<=all[N-1].p&&noteAt(all,pos)>=N-6){let e=seq().length-1;while(!waitable(e))e--;pos=e;return waitAdvance(true)}}
 // New attack: the breath (nearly) stops and the tone comes back. Wavering breath or a pitch
 // the detector loses for a moment must not count, or one long note would pass as two.
 if(dip<wm.peak*.45){wm.gapAt??=wm.t;wm.gap=Math.min(wm.gap??dip,dip);wm.peak*=.98}
 else{if(wm.gap!==null&&dip>Math.max(wm.gap*2.5,wm.peak*.25)){const shallow=wm.gap>wm.peak*.3,l=wm.last,
    len=l?l.note*(ownSpb()??Math.min(.5,60/+$("bpm").value)):0,since=l?wm.t-l.t0:9;wm.gap=null;
   // the breath may waver right after the attack: too early for the same note once more
   if(wm.again&&since<Math.min(.2,.6*len))wm.peak=level;
   // the tongue nearly stops the sound. A long soft note that only swells and fades has not ended yet
   else if(!(wm.again&&shallow&&since<.7*len)){wm.again=false;wm.stale=false;wm.peak=level;
   if(wm.cur&&waitNote().midi+trans===wm.cur.m)wm.cur.done=true}}
  wm.peak=Math.max(level,wm.peak*.98)}
 // how long the last note is held: up to the last moment its pitch is heard. Short dips in the
 // breath or a lost pitch in between do not end it.
 const c=wm.cur;const off=c&&!c.done&&f?fingered(f,+$("oct").value)-c.m:9;
 if(f)ornFollow(c,fingered(f,+$("oct").value));
 if(Math.abs(off)<=WTOL){c.sound=wm.t-c.t0;c.dev.push(off);c.cents.push(rawFingered(f,+$("oct").value)-c.m);durGrow()}
 const n=waitNote(),m=n.midi+trans,x=f?fingered(f,+$("oct").value):null;
 const ok=f&&(Math.abs(x-m)<=WTOL||((n.trill||n.orn)&&Math.abs(x-(n.up+trans))<=WTOL));
 // A breath that sags is not a pause: a tone that still clearly sounds keeps counting. Much quieter
 // than before it is only the last note dying away, unless it is the note that is due: soft notes count.
 if(!f||wm.gap!==null&&level<wm.peak*.25&&!(ok&&Math.round(x)!==wm.prev)){wm.held=Math.max(0,wm.held-dt);wm.wrongFor=0;return}
 // Still the note before, only a bit off: a sharp E must not count as the F that follows
 // (measured from where this player's E sounds)
 const own=c?.dev.length&&c.m===wm.prev?Math.max(-.3,Math.min(.3,median(c.dev.slice(-30)))):0;
 if(ok&&wm.stale&&wm.prev!==null&&wm.prev!==m&&Math.abs(x-own-wm.prev)<Math.abs(x-own-m)){wm.held=Math.max(0,wm.held-dt);return}
 if(ok){unmiss();if(wm.again)return;wm.wrongFor=0;if(!wm.held)wm.got=[];if(Math.abs(x-m)<=WTOL)wm.got.push(x-m);wm.held+=dt;
  // how far off they blow: only from notes that counted, not from a wavering note before
  if(wm.held>=(ornTone(x)?.3:holdFor(pos))){if(endDoubt()){wm.endAt=wm.t;return}wm.devs=[...wm.devs,...wm.got].slice(-40);waitAdvance()}return}
 wm.held=Math.max(0,wm.held-dt);if(ornTone(x))return;const heard=Math.round(x-drift());
 if(heard===wm.prev&&(wm.stale||wm.t<wm.grace)||wm.stale&&wm.prev!==null&&Math.abs(x-wm.prev)<=WTOL){wm.wrongFor=0;return}   // the previous note is still sounding
 wm.wrongFor=heard===wm.wrong?wm.wrongFor+dt:0;wm.wrong=heard;
 if(wm.wrongFor>=.35){if(!wm.missed){wm.missed=true;wm.hard[n.midi]=(wm.hard[n.midi]||0)+1}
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
$("w_nocal").onclick=()=>{calSkipped=true;waitStart();$("wait").focus({preventScroll:true})};
$("w_stop").onclick=()=>{waitStop();$("wait").focus({preventScroll:true})};
$("w_back").onclick=()=>{if(wm&&wm.done!==undefined){const{x,level}=wm;pos=0;waitBegin();if(wm)Object.assign(wm,{ring:x,ringPeak:level})}};
// Note lengths can be switched off; they are still measured, just not shown
const showLengths=on=>{$("w_len").setAttribute("aria-pressed",on);document.body.classList.toggle("nolen",!on)};
showLengths(store.get("wlen")!=="0");
$("w_len").onclick=()=>{const on=document.body.classList.contains("nolen");store.set("wlen",on?"":"0");showLengths(on)};
$("w_skip").onclick=()=>wm&&wm.done!==undefined&&(wm.heard=[],wm.points=wm.from=null,wm.paused=false,waitAdvance(true));
$("w_hear").onclick=()=>{if(!wm||wm.done===undefined)return;wm.mute=performance.now()+800;ping(waitNote().midi+trans)};
// Clicking or selecting in the sheet also jumps there in follow mode
const waitLive=()=>!!wm&&wm.done!==undefined;
function waitMoved(force){if(!waitLive()||!force&&waitNote()===wm.shown)return;wm.cur?.g.remove();wm.cur=null;wm.prev=null;wm.again=false;wm.heard=[];wm.points=wm.from=null;wm.paused=false;wm.ring=wm.x;wm.ringPeak=wm.level;wm.ringEnd=wm.ringLow=undefined;
 let p=waitFrom(pos);if(p<0)p=waitFrom(0);
 if(p<0){const i=curNote();sel=null;p=waitFrom(Math.max(0,seq().indexOf(i)));if(p<0)p=waitFrom(0);pos=p;mark()}   // nothing but rests selected
 if(p<0)return waitStop();pos=p;waitArm();waitShow()}
addEventListener("pointerup",()=>setTimeout(waitMoved));
// Another ocarina: ask for its calibration, or go on if it has one
const waitOn=()=>waitLive()||!$("w_ask").hidden;
function waitOther(was){if(!was)return;if(isCal($("oct").value)&&!calUneven($("oct").value))return waitLive()?waitMoved(true):waitStop();waitStop();waitStart()}
$("oct").addEventListener("change",()=>waitOther(waitOn()));   // the number of holes: in main.js, once the fingerings are known
