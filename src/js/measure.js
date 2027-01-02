/* 8-hole ocarina whose notes nobody knows yet: play in the fingerings, OcFlow works out the notes.
   Holes: a b c = left front holes from far to near the mouthpiece, d e f = right ones, s t = left and right thumb.
   Basic row, as the player fingers it: all holes closed, then open one after the other, 1 2 3 on the right, 4 5 6 on the
   left, 7 right thumb, 8 left thumb. Those nine fingerings are given; playing them in tells which notes they are.
   The notes between are calculated and carry a "?" until they are played in: on a vessel flute the pitch depends on how
   much hole area is open, hardly on where the holes are: (f / f of the lowest note)² = 1 + sum of the open holes' shares.
   Written notes: the lowest note is C, as on the other ocarinas. Its real pitch is the "oct" of the calibration. */
const FULL8="abcdefst",ORDER8="defabcts",TOP8=79,NEAR8=.3;
const GRIPS8=Array.from({length:256},(_,i)=>[...FULL8].filter((h,k)=>!(i>>k&1)).join(""));
const ROW8=range(0,8).map(n=>[...FULL8].filter(h=>ORDER8.indexOf(h)>=n).join(""));
const toggled=(c,h)=>[...FULL8].filter(x=>c.includes(x)!==(x===h)).join("");
const differ=(a,b)=>[...FULL8].filter(h=>a.includes(h)!==b.includes(h)).length;
// meas: closed holes -> measured pitch (MIDI number with decimals). Returns the pitch of any fingering; NaN if it cannot be told.
function pitchModel(meas){const low=meas[FULL8],share={},area=c=>2**((meas[c]-low)/6)-1;
 // a hole's share: how much its own fingering rises above all closed, or the step it makes in the basic row
 for(const h of FULL8)if(meas[toggled(FULL8,h)]!==undefined)share[h]=Math.max(0,area(toggled(FULL8,h)));
 const have=range(0,8).filter(n=>meas[ROW8[n]]!==undefined);
 have.slice(1).forEach((n,i)=>{const a=have[i],open=[...ORDER8].slice(a,n).filter(h=>n-a===1||share[h]===undefined);
  for(const h of open)share[h]=Math.max(0,area(ROW8[n])-area(ROW8[a]))/(n-a)});
 const sum=c=>[...FULL8].reduce((s,h)=>s+(c.includes(h)?0:share[h]??NaN),0);
 // many open holes together do a little less than each on its own: how much less, the fingerings with several open ones tell
 const loss=Object.keys(meas).filter(c=>meas[c]!==undefined&&c.length<6&&sum(c)>0).map(c=>(1-area(c)/sum(c))/sum(c)),k=loss.length?Math.max(-.1,Math.min(.1,median(loss))):0;
 const plain=c=>low+6*Math.log2(1+sum(c)*(1-k*sum(c)));
 // real ocarinas differ a little from the formula: fingerings already played in correct their neighbours
 const known=Object.entries(meas).map(([c,p])=>[c,p-plain(c)]).filter(x=>!isNaN(x[1]));
 return c=>{if(meas[c]!==undefined)return meas[c];let s=0,w=.02;for(const[g,d]of known){const q=4**-differ(g,c);s+=q*d;w+=q}return plain(c)+s/w}}
// The pitch of written C minus 60. Not simply the lowest note: the tuning under which the whole basic row fits best.
// The lowest note is easily blown half a semitone off, and then two tunings a semitone apart fit equally well. Opening one
// hole after the other gives the scale C D E F G …, so the tuning that makes the row that scale wins.
const SCALE8=[0,2,4,5,7,9,10,11];
function tuning(meas){const low=meas[FULL8],row=ROW8.filter(c=>meas[c]!==undefined).map(c=>meas[c]-low);
 const miss=t=>row.reduce((s,p)=>s+(p-t-Math.round(p-t))**2,0)+.05*t*t+.05*row.filter(p=>!SCALE8.includes((Math.round(p-t)+12)%12)).length;
 return low-60+range(-12,12).map(k=>k/20).sort((a,b)=>miss(a)-miss(b))[0]}
// One fingering per written note: {c: closed holes, off: semitones off, sure: measured, own: set by hand}
function ownGrips(meas,pick={}){if(meas?.[FULL8]===undefined)return{};
 const at=pitchModel(meas),base=tuning(meas),pitch={},rows={},row=(c,m)=>({c,off:pitch[c]===undefined?null:pitch[c]-m,sure:meas[c]!==undefined});
 for(const c of GRIPS8){const p=at(c);if(!isNaN(p))pitch[c]=p-base}
 rows[60]=row(FULL8,60);
 // the basic row has its place first, wherever it sounds
 for(const c of ROW8.slice(1)){const m=Math.round(pitch[c]);if(m>60&&m<=TOP8&&!(rows[m]&&Math.abs(rows[m].off)<=Math.abs(pitch[c]-m)))rows[m]=row(c,m)}
 for(const m in pick)rows[m]={...row(pick[m],+m),own:true};
 const top=Math.min(TOP8,Math.max(Math.floor(Math.max(...Object.values(pitch))+NEAR8),...Object.keys(rows).map(Number)));
 for(let m=61;m<=top;m++){if(rows[m])continue;
  const fit=Object.keys(pitch).filter(c=>!ROW8.includes(c)&&Math.abs(pitch[c]-m)<=NEAR8),tried=fit.filter(c=>meas[c]!==undefined).length;
  // in tune first, then few fingers to move from the neighbouring notes; thumbs stay on while they can, they hold the ocarina.
  // A calculated fingering may beat one measured one that is a bit off, but not two: the search has to end.
  const cost=c=>100*(pitch[c]-m)**2+[-2,-1,1,2].reduce((s,d)=>s+(rows[m+d]?.4*differ(c,rows[m+d].c):0),0)+(/[a-f]/.test(c)?1.5*differ(c,[...new Set(c+"st")].join("")):0)+(meas[c]===undefined?3*tried**2:0);
  const best=fit.sort((a,b)=>cost(a)-cost(b))[0];if(best!==undefined)rows[m]=row(best,m)}
 return rows}
const ownCover=e=>Object.fromEntries(Object.entries(e?ownGrips(e.meas,e.pick):{}).map(([m,r])=>[m,r.c+(r.sure?"":"?")]));
const soundName=p=>NAMES[Math.round(p)%12]+(Math.floor(Math.round(p)/12)-1);
// Holes of the basic row whose fingering found no note of its own: it sounds almost like its neighbour
const crowded=meas=>{const used=Object.values(ownGrips(meas)).map(r=>r.c);return ROW8.flatMap((c,n)=>meas[c]!==undefined&&!used.includes(c)?[n]:[])};
// Saved when the same measurement still gave another tuning: fingerings set by hand keep their sound, so they move with the names
function ownMoved(e){const d=e.oct==null||isNaN(+e.oct)?0:Math.round(+e.oct-tuning(e.meas));
 return d?Object.fromEntries(Object.entries(e.pick).map(([m,c])=>[+m+d,c]).filter(([m])=>m>60&&m<=TOP8)):e.pick}
// Files are untrusted
function ownValid(e){const grip=c=>typeof c==="string"&&/^a?b?c?d?e?f?s?t?$/.test(c),num=(v,a,b)=>typeof v==="number"&&v>=a&&v<=b,obj=o=>!!o&&typeof o==="object"&&!Array.isArray(o),note=m=>/^\d\d$/.test(m)&&m>60&&m<=TOP8;
 return !!e&&typeof e==="object"&&typeof e.name==="string"&&obj(e.meas)&&obj(e.pick)&&FULL8 in e.meas&&Object.entries(e.meas).every(([c,p])=>grip(c)&&num(p,36,110))&&
  Object.entries(e.pick).every(([m,c])=>note(m)&&grip(c))&&!!Object.assign(e,{pick:ownMoved(e)})&&!!Object.assign(e,{oct:ownOct(e.meas),cal:ownCal(e.meas,e.pick)})}   // always derived, never read
// Always with decimals, so that it differs from the fixed instruments
const ownOct=meas=>tuning(meas).toFixed(2);
const ownCal=(meas,pick)=>Object.fromEntries(Object.entries(ownGrips(meas,pick)).filter(([,r])=>r.sure&&!(r.own&&Math.abs(r.off)>.6)).map(([m,r])=>[m,Math.round(r.off*100)/100]));   // a fingering set by hand that is another note says nothing about this one
function ownText(e){const r=Object.values(ownCover(e)),k=r.filter(c=>c.includes("?")).length;
 return T(k?"{a} to {b}: {n} notes, {k} of them only calculated (?).":"{a} to {b}: {n} notes.",{a:soundName(+e.oct+60),b:soundName(+e.oct+Math.max(...Object.keys(ownCover(e)))),n:r.length,k})}

/* Playing in. ms.meas and ms.pick are what is being worked on; ms.ask: another calibration is in use, so ask before replacing it */
let ms=null,msPlan=null;   // msPlan: what the next start of the microphone measures (null: everything, from the start)
// Calibration opened: show what is stored, or how to begin
function msOpen(){const e=calActive();msPlan=null;ms=null;tm.why="";tm.ask=false;if(e){ms={meas:{...e.meas},pick:{...e.pick},ask:false,saved:true,note:""};return msResult()}
 tm.result=false;show_(null,null,T("Start the microphone, close all holes and play the lowest note."));msGrip(FULL8)}
// next: the hole to open now, numbered as in the basic row
const msGrip=(c,next)=>{const[x,y]=HOLES8[next]||[];$("t_grip").innerHTML=`<svg viewBox="0 0 380 330">${ocarina(c)}${next?`<text x="${x}" y="${y+9}" font-size="26" font-weight="700" text-anchor="middle" fill="#e8953a">${ORDER8.indexOf(next)+1}</text>`:""}</svg>`};
function msBegin(){const p=msPlan;msPlan=null;
 if(p)Object.assign(ms,p);
 else ms={meas:{},pick:{},ask:isCal("")&&!calFresh,fresh:calFresh,round:"row",total:9,queue:ROW8.map(c=>({c}))};
 Object.assign(ms,{tries:{},skip:new Set,last:null,doubt:null,nr:0,saved:false,note:"",lows:0});Object.assign(tm,{ask:ms.ask,result:false,why:""});
 msAdvance()}
function msNext(){if(ms.queue.length)return ms.queue.shift();if(ms.round!=="notes")return null;
 for(const[m,r]of Object.entries(ownGrips(ms.meas,ms.pick)))if(!r.sure&&(ms.tries[m]||0)<2&&!ms.skip.has(r.c)){ms.tries[m]=(ms.tries[m]||0)+1;return{c:r.c,m:+m}}
 return null}
function msAdvance(){const q=msNext();if(!q)return msEnd();if(!q.again)ms.total=Math.max(ms.total,++ms.nr);ms.now=q;msAsk()}
function msReset(){Object.assign(ms,{vals:[],held:0,quiet:0,stray:0,wait:false})}
function msAsk(){msReset();const{c,m}=ms.now,next=ms.round==="row"?ORDER8[ROW8.indexOf(c)-1]:undefined;
 show_(null,null,c===FULL8?T("Close all holes and play the lowest note, gently and steadily."):next?T("Open this hole too. Those before it stay open."):T("Play this fingering and hold the note."));
 $("t_note").textContent=m?nname(m):c===FULL8?T("All closed"):next?T("Open hole {n}",{n:ORDER8.indexOf(next)+1}):"–";msGrip(c,next);$("t_needle").innerHTML="";
 $("t_step").textContent=ms.round!=="one"?T("{i} of {n}",{i:Math.min(ms.nr,ms.total),n:ms.total}):"";
 $("t_why").textContent=tm.why;$("t_why").hidden=!tm.why}
function msStep(f,dt){if(ms.wait){ms.quiet=f?0:ms.quiet+dt;if(ms.quiet>.35)msAdvance();return}     // stop blowing first
 if(!f){ms.quiet+=dt;if(ms.quiet>.25&&ms.held)msAsk();return}
 ms.quiet=0;const p=69+12*Math.log2(f/440);
 if(ms.vals.length&&Math.abs(p-median(ms.vals.slice(-15).map(v=>v[1])))>.6){if(++ms.stray>4)msReset();return}   // a few stray readings are glitches
 ms.stray=0;ms.held+=dt;if(ms.held<=.3)return;                                            // ignore the attack
 ms.vals.push([ms.held,p]);$("t_msg").textContent=T("Hold …");$("t_cents").textContent=T("Heard: {f} Hz",{f:Math.round(f)})+" ("+soundName(p)+")";
 $("t_needle").innerHTML=`<progress max="1.2" value="${Math.min(1.2,ms.held-.3)}"></progress>`;if(ms.held<1.5)return;
 // wait until the note is steady; with a lot of vibrato take the middle of it
 const a=ms.vals.filter(v=>v[0]>ms.held-.9).map(v=>v[1]).sort((x,y)=>x-y);
 if(a[Math.floor(a.length*.9)]-a[Math.floor(a.length*.1)]>.25&&ms.held<3)return;
 msTake(median(a))}
// A surprising pitch counts only when it comes twice
function msTake(v){const q=ms.now,low=ms.meas[FULL8],same=ms.doubt!==null&&Math.abs(ms.doubt-v)<.3;
 const again=(why,...first)=>{tm.why=why;ms.doubt=first.length?null:v;ms.queue.unshift(...first,{...q,again:true});ms.wait=true;ms.quiet=0;$("t_msg").className="bad";$("t_msg").textContent=T("Stop blowing. Then once more.")};
 if(q.c!==FULL8&&!same){
  if(v<low-.15&&ms.lows++<2)return again(T("That was lower than with all holes closed. A hole was probably not quite closed the first time, or the breath was stronger. Once more with all holes closed."),{c:FULL8,again:true});
  if(ms.round==="row"){const before=ROW8.slice(0,ROW8.indexOf(q.c)).findLast(c=>ms.meas[c]!==undefined);
   if(v<ms.meas[before]+.15)return again(T("Hardly higher than the note before. Is the next hole really open? If it comes out the same again, it counts."))}
  else{const d=v-pitchModel({...ms.meas,[q.c]:undefined})(q.c);if(Math.abs(d)>1)return again(T("Not the note I expected. Are the black holes closed tightly and the white ones open? If it comes out the same again, it counts."))}}
 ms.meas[q.c]=Math.round(v*100)/100;ms.last=q;ms.doubt=null;ms.wait=true;ms.quiet=0;tm.why="";$("t_why").hidden=true;
 // a fingering set by hand that turns out to be another note does not stay
 for(const[m,c]of Object.entries(ms.pick))if(c===q.c){const x=ms.meas[c]-tuning(ms.meas);if(Math.abs(x-m)>.6){delete ms.pick[m];ms.note=T("The fingering you set for {a} sounds like {b}, so it was not kept.",{a:nname(+m),b:nname(Math.round(x))})}}
 $("t_msg").className="ok";$("t_msg").textContent=T("Got it. Stop blowing.")}
function msSkip(){if(ms.now.c===FULL8&&ms.meas[FULL8]===undefined)return;ms.skip.add(ms.now.c);if(ms.round==="row")(ms.gone??=new Set).add(ms.now.c);ms.doubt=null;tm.why="";msAdvance()}
// Once more: the note just taken; while nothing was taken yet, the one on screen
function msAgain(){if(ms.wait&&tm.why)return msAdvance();const back=ms.wait?ms.now:ms.last;ms.doubt=null;tm.why="";if(!back)return msAsk();if(!ms.wait)ms.queue.unshift({...ms.now,again:true});ms.now={...back,again:true};ms.last=null;msAsk()}
function msEnd(){tunerStop();if(ms.meas[FULL8]===undefined){tm.why="";tm.result=false;calInfo();return show_(null,null,T("Stopped. Nothing was changed."))}
 if(!ms.ask)msSave(ms.fresh);msResult()}
function msSave(fresh){const list=calList();let e=fresh?null:list.find(x=>x.id===calActive()?.id);
 if(!e){e={id:newId(),name:freeName(T("8-hole ocarina"),list),holes:8,six:false};list.push(e)}
 const meas={...ms.meas},pick={...ms.pick};Object.assign(e,{oct:ownOct(meas),cal:ownCal(meas,pick),ok:true,at:today(),meas,pick});
 calStore(list);calUse("",e,"8");Object.assign(ms,{saved:true,ask:false,fresh:false});tm.ask=calFresh=false;calChanged()}
// Closed in the middle of a first calibration: keep what was measured
function msClose(){if(tm.mode==="cal"&&ms&&!ms.ask&&!ms.saved&&ms.meas[FULL8]!==undefined)msSave(ms.fresh);ms=msPlan=null}

// The result: every note with its fingering, to check and to change
function msResult(){tm.result=true;tm.ask=ms.ask;tm.why="";const rows=ownGrips(ms.meas,ms.pick),keys=Object.keys(rows).map(Number),hi=Math.max(...keys),open=keys.filter(m=>!rows[m].sure).length,none=hi-59-keys.length;
 $("t_live").hidden=true;$("t_report").hidden=true;
 $("t_dhead").textContent=T("Your ocarina plays {a} to {b}",{a:soundName(tuning(ms.meas)+60),b:soundName(tuning(ms.meas)+hi)});
 $("t_dvals").textContent=T("OcFlow writes its lowest note as C, as for other ocarinas.");
 $("t_dmsg").textContent=[ms.note,open?T("Fingerings with “?” are only calculated. Play them in to make sure."):"",T("Tap a hole to change a fingering."),crowded(ms.meas).length?T("Almost the same note as the one next to it, so left out: hole {n}.",{n:crowded(ms.meas).join(", ")}):"",none?T("Notes without a fingering: {n}.",{n:none}):"",
  ms.ask?T("Nothing is saved yet: “{n}” is still in use. What should happen with the new values?",{n:calActive()?.name||""}):T("Saved in this browser.")].filter(Boolean).join(" ");
 $("t_over").textContent=T("Replace “{n}”",{n:calActive()?.name||""});const todo=msTodo().length;$("t_more").hidden=!open&&!todo;$("t_ok").classList.toggle("primary",!open&&!todo);$("t_more").textContent=todo?T("Go on with the basic row ({n} to go)",{n:todo}):T("Play in the calculated ones ({n})",{n:open});
 $("t_own").replaceChildren(...range(60,hi).map(m=>{const r=rows[m],d=document.createElement("div"),c=r?r.c:FULL8;d.className="grip"+(!r?" none":r.sure?"":" unsure");d.dataset.m=m;
  d.innerHTML=`<b>${esc(nname(m))}</b><svg viewBox="0 0 380 330">${ocarina(c+(r&&!r.sure?"?":""))}</svg><small>${esc(!r?T("no fingering"):r.sure?signed(r.off*100)+" "+T("cents"):T("calculated"))}</small>`;
  const row=document.createElement("span"),bt=(icon,title,fn)=>{const b=document.createElement("button");b.title=title;b.setAttribute("aria-label",title);setBtn(b,icon);b.onclick=fn;row.append(b)};
  if(r)bt("mic",r.sure?T("Measure this fingering again"):T("Play in this fingering"),()=>msStart({round:"one",queue:[{c,m}]}));
  if(r?.own)bt("undo",T("Back to the fingering OcFlow chose"),()=>msPick(m));
  d.append(row);
  if(m>60)for(const h of d.querySelectorAll("circle"))h.addEventListener("click",()=>msPick(m,toggled(c,h.dataset.h)));
  return d}));
 calInfo()}
function msPick(m,c){ms.note="";if(c===undefined)delete ms.pick[m];else{ms.pick[m]=c;
  const x=ms.meas[c]===undefined?m:ms.meas[c]-tuning(ms.meas);if(Math.abs(x-m)>.6)ms.note=T("With these holes {a} sounds like {b}.",{a:nname(+m),b:nname(Math.round(x))})}if(!ms.ask)msSave(false);msResult()}
function msStart(plan){msPlan=plan;tunerStart()}
function msDecide(fresh){msSave(fresh);msResult()}
const msTodo=()=>ROW8.filter(c=>ms.meas[c]===undefined&&!ms.gone?.has(c));   // gone: skipped by the player
$("t_more").onclick=()=>msTodo().length?msStart({round:"row",queue:msTodo().map(c=>({c})),total:msTodo().length}):msStart({round:"notes",queue:[],total:Object.values(ownGrips(ms.meas,ms.pick)).filter(r=>!r.sure).length});
function msInfo(){calPanel();const cal=tm.mode==="cal",done=isCal(""),over=cal&&!!tm.result,box=$("t_cal");
 box.textContent=T("You do not need to know its notes. Close all holes, then open one after the other. OcFlow calculates the notes between.");
 box.hidden=!cal||over||tm.running;box.classList.remove("warn");
 $("t_done").hidden=$("t_own").hidden=!over;$("t_why").hidden=!tm.why;$("t_why").textContent=tm.why||"";
 for(const id of["t_over","t_asnew","t_drop"])$(id).hidden=!tm.ask;
 $("t_go").hidden=!(calReturn&&done&&!tm.running&&!tm.ask);$("t_ok").hidden=tm.ask||calReturn;
 $("t_start").classList.toggle("primary",!over);if(over)setBtn($("t_start"),"mic",T("Measure everything again"))}
