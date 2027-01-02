/* Play a song in: the microphone listens, OcFlow writes the notes into the editor. */
// Turns analysis windows into notes {m, on, off} (times in seconds)
function noteTracker(onNote){let t=0,cur=null,cand=null;
 const close=()=>{if(cur&&cur.off-cur.on>=.07)onNote({m:cur.m,on:cur.on,off:cur.off});cur=null};
 return{end(){close();cand=null},
  // m = fingered note as MIDI number or null (silence), level = loudness
  step(m,level,dt){t+=dt;
   if(m===null){cand=null;if(cur){if(level<cur.peak*.5)cur.dip=true;if(t-cur.off>.07)close()}return}
   if(cur&&m===cur.m){cand=null;
    if(cur.dip&&level>cur.peak*.75){const on=t-dt;close();cur={m,on,off:t,peak:level};return}   // tongued again
    cur.dip=cur.dip&&level<=cur.peak*.75||level<cur.peak*.5;cur.peak=Math.max(level,cur.peak*.98);cur.off=t;return}
   if(!cand||cand.m!==m)cand={m,on:t-dt,n:0};cand.n+=dt;
   if(cand.n>=.08){if(cur)cur.off=Math.min(cur.off,cand.on);close();cur={m,on:cand.on,off:t,peak:level};cand=null}}}}
// Written note for MIDI number m, respecting key signature and accidentals earlier in the bar
function keyAccidentals(key){const k=ABCJS.parseOnly(`X:1\nL:1/4\nK:${key}\nC`)[0].lines[0].staff[0].key,out={};
 for(const a of k.accidentals||[])out[a.note.toUpperCase()]=a.acc==="sharp"?1:a.acc==="flat"?-1:0;return out}
function writeNote(m,keyAcc,bar){const NAT={C:0,D:2,E:4,F:5,G:7,A:9,B:11},pc=m%12,L=Object.keys(NAT),is=(l,a)=>(NAT[l]+a+12)%12===pc;
 const flats=Object.values(keyAcc).includes(-1);
 let l=L.find(l=>is(l,keyAcc[l]||0)),alt=l?keyAcc[l]||0:0;
 if(!l)l=L.find(l=>is(l,0));
 if(!l){alt=flats?-1:1;l=L.find(l=>is(l,alt))}
 const oct=Math.floor((m-alt)/12)-5,id=l+oct,now=id in bar?bar[id]:keyAcc[l]||0;bar[id]=alt;
 return(alt===now?"":alt>0?"^":alt<0?"_":"=")+(oct>=1?l.toLowerCase()+"'".repeat(oct-1):l+",".repeat(-oct))}
// Notes with times -> ABC. Rhythm is rounded to eighths of the given tempo, or every note becomes a quarter.
// from: how much of the first bar is there already (in eighths), strict: that part has accidentals, so write every one
function transcribe(notes,{tempo,meter,key,quarters,from=0,strict=false}){if(!notes.length)return"";
 const eighth=30/tempo,barLength=Math.round(meter*2),group=meter===3&&$("f_meter").value==="6/8"?3:2,items=[];
 // The beat follows the player: every attack moves it a little, otherwise a small error in tempo adds up over a long
 // melody. Long notes alone do not tell how far off somebody is, so the tempo that fits all attacks best is the start.
 const count=s=>{let grid=notes[0].on,own=eighth*s,at=[0],err=0;
  for(const n of notes.slice(1)){const k=Math.max(1,Math.round((n.on-grid)/own)),off=n.on-grid-k*own;err+=Math.abs(off)/own;
   grid+=k*own+off*.6;own=Math.max(.85*eighth,Math.min(1.15*eighth,own+off/k*.15));at.push(at.at(-1)+k)}
  return{at,own,err:err/notes.length+.3*Math.abs(s-1)}};
 const{at,own}=range(-12,12).map(x=>count(1+x/100)).reduce((a,b)=>b.err<a.err-1e-9?b:a);
 notes.forEach((n,i)=>{if(quarters)return items.push({m:n.m,d:2});
  const next=notes[i+1];
  if(!next)return items.push({m:n.m,d:Math.max(1,Math.round((n.off-n.on)/own))});
  const span=at[i+1]-at[i];
  // a clear pause becomes a rest, short gaps between notes are just articulation
  const d=next.on-n.off>=Math.max(.3,1.6*eighth)?Math.max(1,Math.min(span,Math.round((n.off-n.on)/eighth))):span;
  items.push({m:n.m,d});
  // a long break (thinking, turning the page) is no music: at most two bars of it, the beat stays where it was
  const rest=span-d;if(rest>0)items.push({m:null,d:rest>2*barLength?barLength+rest%barLength:rest})});
 const keyAcc=keyAccidentals(key),LEN=[8,6,4,3,2,1];
 let out="",pos=from,bars=0,bar=strict?Object.fromEntries([..."CDEFGAB"].flatMap(l=>[-1,0,1,2].map(o=>[l+o,NaN]))):{};
 const put=(m,d,tie)=>{if(pos&&pos%group===0&&!/\s$/.test(out))out+=" ";
  out+=(m===null?"z":writeNote(m,keyAcc,bar))+suffix(d)+(tie?"-":"");pos+=d;
  if(pos>=barLength){out+=++bars%4?" | ":" |\n";pos=0;bar={}}};
 for(const{m,d}of items)for(let left=d;left>0;){const len=LEN.find(x=>x<=Math.min(left,barLength-pos));left-=len;put(m,len,left>0&&m!==null)}
 while(pos>0)put(null,LEN.find(x=>x<=barLength-pos));
 return out.trim().replace(/\|$/,"|]")}
let rec=null;
function recText(){const s=parseSong(editorText());
 const end=/\s*\|\](?=\s*(?:\n[wW]:.*)*\s*$)/,base=rec.base.replace(end," |");const[,music,words]=base.match(/^([^]*?)((?:\n[wW]:.*)*)$/);let from=0,open=false,strict=false;   // new notes never go into a line of lyrics
 // no bar line at the end yet: go on in that bar
 if(base&&!/[|:\]]\s*(?:\n[wW]:.*)*\s*$/.test(base)){open=true;
  try{from=Math.round(barSum(readBars(s.abc.split("\nK:")[0]+"\nK:"+$("f_key").value+"\n"+base+"\n").bars.at(-1))*2)||0;strict=/[_^=]/.test(base.split("|").at(-1))}catch(e){}
  if(words||from>=Math.round(s.meter*2)||from<0)from=0;else if(from)open=false}
 const add=transcribe(rec.notes,{tempo:s.tempo,meter:s.meter,key:$("f_key").value,quarters:$("erecmode").value==="4",from,strict});
 return!add?rec.base:!base?add:music+(open?" |":"")+words+(from?" ":"\n")+add}
// Setting the text moves the cursor to the end: keep it where somebody is writing
function recWrite(){const t=$("f_body"),a=t.selectionStart,b=t.selectionEnd,end=a>=t.value.trimEnd().length,x=recText();if(t.value!==x)t.value=x;if(!end)t.setSelectionRange(a,b)}
function recShow(){recWrite();preview();enotes.at(-1)?.el.scrollIntoView({block:"nearest"});
 const last=rec.notes.slice(-6).map(n=>nname(n.m)).join(" ");$("emsg").textContent=T("Recording: {x}",{x:last||"…"});$("emsg").className=""}
function recStop(){if(!rec)return;const r=rec;r.tracker?.end();r.mic?.close();clearInterval(r.pulse);
 if(r.tracker){recWrite();preview();if(!r.notes.length){$("emsg").textContent=T("Nothing was heard.");$("emsg").className="warn"}}
 rec=null;$("erec").setAttribute("aria-pressed",false);$("erec").textContent=T("● Play in");$("ebeat").classList.remove("on")}
async function recStart(){edHalt();stop();const token=rec={notes:[]};
 $("erec").setAttribute("aria-pressed",true);$("erec").textContent=T("■ Stop");
 const mic=await openMic((f,level,dt)=>{if(rec!==token||!token.tracker)return;
  const m=f?Math.round(fingered(f,+$("oct").value)):null;
  token.tracker.step(m!==null&&m>=57&&m<=79?m:null,level,dt)});
 if(rec!==token)return mic.close?.();
 if(mic.error){recStop();$("emsg").textContent=mic.error;$("emsg").className="warn";return}
 remember();token.mic=mic;token.base=$("f_body").value.trim();
 token.tracker=noteTracker(n=>{token.notes.push(n);if(rec===token)recShow()});
 const tempo=Math.max(40,Math.min(140,+$("f_tempo").value||90));
 token.pulse=setInterval(()=>{$("ebeat").classList.add("on");setTimeout(()=>$("ebeat").classList.remove("on"),120)},60000/tempo);
 $("emsg").textContent=T("Play now. The dot shows the beat ({t} BPM).",{t:tempo})+(isCal($("oct").value)?"":" "+T("Tip: calibrate first under Tune & train, otherwise notes may be wrong."));$("emsg").className=""}
$("erec").onclick=()=>rec?recStop():recStart();
for(const id of["eplay","esave","edl","undo","redo","tab_info","tab_notes","enew","ehelp"])$(id).addEventListener("click",recStop,true);
$("editor").addEventListener("close",recStop);
