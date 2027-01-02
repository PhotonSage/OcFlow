/* Note test: tuner, fingering quiz, intonation check. All local, nothing is recorded. */
const median=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n?(s[(n-1)>>1]+s[n>>1])/2:0};
const NATURALS=[60,62,64,65,67,69,71,72,74,76,77];
const SETS={easy:NATURALS.slice(0,8),natural:[...NATURALS,79],all:Array.from({length:HI-57+1},(_,i)=>57+i)};
let tm={mode:"free",running:false},mic=null;
const refA=()=>440;   // standard pitch; calibration covers any deviation of the instrument
const freqOf=m=>refA()*2**((m+ +$("t_oct").value-69)/12);              // m = fingered note
const rawFingered=(f,oct)=>69+12*Math.log2(f/refA())-oct;
const fingered=(f,oct=+$("t_oct").value)=>calibrated(rawFingered(f,oct),oct);       // frequency -> fingered note with decimals
const signed=c=>(c>0?"+":c<0?"−":"±")+Math.abs(Math.round(c));
function advice(c){return Math.abs(c)<=10?["ok",T("Spot on")]:Math.abs(c)<=25?["mid",c>0?T("Slightly sharp: a touch less breath"):T("Slightly flat: a touch more breath")]:
 ["bad",c>0?T("Sharp: much less breath (overblowing)"):T("Flat: much more breath (underblowing)")]}
function needle(c){const has=c!==null,x=has?150+Math.max(-50,Math.min(50,c))*2.8:150,cls=has?advice(c)[0]:"";
 return `<svg viewBox="0 0 300 54" class="needle"><rect x="122" y="14" width="56" height="20" rx="4" class="zone"/><line x1="10" x2="290" y1="24" y2="24"/>`+
  [-50,-25,0,25,50].map(v=>`<line x1="${150+v*2.8}" x2="${150+v*2.8}" y1="18" y2="30"/><text x="${150+v*2.8}" y="50">${v>0?"+":""}${v}</text>`).join("")+
  (has?`<circle cx="${x}" cy="24" r="10" class="${cls}"/>`:"")+`</svg>`}
function show_(m,cents,msg,cls=""){const c=m===null?undefined:COVER[m];
 $("t_note").textContent=m===null?"–":nname(m);
 $("t_grip").innerHTML=c===undefined?"":`<svg viewBox="0 0 380 330">${ocarina(c)}</svg>`;
 $("t_needle").innerHTML=needle(cents);$("t_cents").textContent=cents===null?"":signed(cents)+" "+T("cents");
 $("t_msg").textContent=msg;$("t_msg").className=cls}

// Pitch curve of the tuner: the last seconds as fingered notes; silence leaves a gap
const GRAPH_S=10;
function graphAdd(x,dt){tm.time=(tm.time||0)+dt;(tm.graph=tm.graph||[]).push([tm.time,x]);
 while(tm.graph[0][0]<tm.time-GRAPH_S)tm.graph.shift();graphDraw()}
// Always the whole range of the ocarina, so the grid is there from the start and never jumps
// On narrow screens it is lower, and the labels right below a neighbour (E, B) are left out
function graphDraw(){const narrow=matchMedia("(max-width:700px)").matches,lo=57,hi=HI+1,H=narrow?150:236,y=m=>(6+(hi-m)/(hi-lo)*(H-12)).toFixed(1),X=t=>((t-tm.time+GRAPH_S)/GRAPH_S*310).toFixed(1),g=tm.graph||[];
 let s="",d="",pen="M";
 for(let m=lo;m<=hi;m++)s+=`<line x1="0" x2="312" y1="${y(m)}" y2="${y(m)}"${m%12===0?' class="c"':""}/>`+([1,3,6,8,10,...(narrow?[4,11]:[])].includes(m%12)?"":`<text x="318" y="${+y(m)+3}">${esc(nname(m))}</text>`);
 // a single stray reading (no neighbour close by) is a glitch of the detector, not a tone
 const near=(a,b)=>b&&b[1]!==null&&Math.abs(a-b[1])<2;
 g.forEach(([t,x],i)=>{if(x===null||x<lo-.5||x>hi+.5||!(near(x,g[i-1])||near(x,g[i+1]))){pen="M";return}d+=pen+X(t)+" "+y(x);pen="L"});
 $("t_graph").innerHTML=`<svg viewBox="0 0 360 ${H}" role="img" aria-label="${esc(T("Pitch curve"))}">${s}<path d="${d}"/></svg>`}
// One measurement: after 0.3 s of attack, collect values for 1.2 s
function newNote(){const target=tm.queue[tm.i];Object.assign(tm,{target,values:[],held:0,quiet:0,wait:false});
 $("t_step").textContent=T("{i} of {n}",{i:tm.i+1,n:tm.queue.length});show_(target,null,T("Finger this note and hold it steady."))}
// The intonation check shows cents against concert pitch. Whether it is the right note at all is judged by the
// calibration: on many ocarinas the high notes sound most of a semitone flat with the right fingering.
function expected(m){const cal=calLoad($("t_oct").value);return tm.mode==="measure"?(calOffset(cal,m)-Math.round(calOffset(cal,60)))*100:0}
const offNote=(c,m)=>Math.abs(c-expected(m))>(tm.mode==="measure"&&isCal($("t_oct").value)?75:60);
function finishNote(){const c=median(tm.values),dev=median(tm.values.map(v=>Math.abs(v-c)))*1.48;
 const res={m:tm.target,cents:c,spread:dev,wrong:offNote(c,tm.target),exp:expected(tm.target)};tm.results.push(res);tm.wait=true;tm.quiet=0;
 if(res.wrong){const got=Math.round(tm.target+(c-res.exp)/100);show_(tm.target,null,T("That sounded like {x}. Check your fingering. Stop blowing for the next note.",{x:got>=57&&got<=HI?nname(got):T("a different note")}),"bad")}
 else{const[cls,text]=advice(c);show_(tm.target,c,`${text} · ${dev>8?T("pitch wavers, blow more evenly"):T("nice and steady")}. ${T("Stop blowing for the next note.")}`,cls)}}
function nextNote(){tm.i++;tm.i<tm.queue.length?newNote():report()}
// called for every analysis window: f = frequency or null, dt = seconds since the last one
function tunerStep(f,dt){if(!tm.running)return;
 if(tm.mode==="free"){graphAdd(f?fingered(f):null,dt);if(!f){tm.quiet+=dt;if(tm.quiet>.4){tm.recent=[];show_(null,null,T("Play a note."))}return}
  tm.quiet=0;tm.recent.push(fingered(f));if(tm.recent.length>7)tm.recent.shift();
  const x=median(tm.recent),m=Math.round(x),c=(x-m)*100;
  if(m<57||m>HI)return show_(null,null,T("Out of range: is the right ocarina selected?"),"mid");
  return show_(m,c,advice(c)[1],advice(c)[0])}
 if(tm.mode==="long")return longStep(f,dt);
 if(tm.mode==="cal")return calStep(f,dt);
 if(tm.wait){tm.quiet=f?0:tm.quiet+dt;if(tm.quiet>.35)nextNote();return}
 if(!f){tm.quiet+=dt;if(tm.quiet>.25){if(tm.held>.8)finishNote();else{tm.values=[];tm.held=0}}return}
 tm.quiet=0;const c=(fingered(f)-tm.target)*100;
 if(tm.values.length&&Math.abs(c-median(tm.values))>80){tm.values=[];tm.held=0}   // note changed: start over
 tm.held+=dt;if(tm.held>.3){tm.values.push(c);show_(tm.target,offNote(c,tm.target)?null:c,T("Hold …"))}
 if(tm.held>=1.5)finishNote()}

function chartSvg(res,before){const cal=tm.mode==="measure"&&isCal($("t_oct").value),R=Math.min(150,Math.max(50,...res.filter(r=>!r.wrong).map(r=>Math.ceil((Math.abs(r.cents)-5)/50)*50))),
  w=Math.max(320,res.length*34+50),y=c=>80-Math.max(-R,Math.min(R,c))*65/R;
 return `<svg viewBox="0 0 ${w} 180" class="tchart" style="max-width:${w*1.3}px"><rect x="36" y="${y(10)}" width="${w-40}" height="${y(-10)-y(10)}" class="zone"/>`+
  [-R,-R/2,0,R/2,R].map(v=>`<line x1="36" x2="${w-4}" y1="${y(v)}" y2="${y(v)}"/><text x="30" y="${y(v)+4}" class="ax">${v>0?"+":""}${v}</text>`).join("")+
  res.map((r,i)=>{const x=56+i*34,old=before&&before[r.m];return `<text x="${x}" y="170">${NAMES[r.m%12]}${r.m>=72?"′":r.m<60?",":""}</text>`+
   (cal?`<line x1="${x-11}" x2="${x+11}" y1="${y(r.exp)}" y2="${y(r.exp)}" class="cal"/>`:"")+
   (old!==undefined?`<circle cx="${x}" cy="${y(old)}" r="5" class="old"/>`:"")+
   (r.wrong?`<text x="${x}" y="84" class="x">✕</text>`:`<line x1="${x}" x2="${x}" y1="${y(r.cents-r.spread)}" y2="${y(r.cents+r.spread)}" class="spread"/><circle cx="${x}" cy="${y(r.cents)}" r="7" class="${advice(r.cents)[0]}"/>`)}).join("")+`</svg>`}
// Records belong to one instrument: a 6-hole ocarina of the same pitch has its own
const holesKey=()=>kind()==="12"?"":kind()+"h-";
// Records from before they were kept apart by the number of holes: whoever plays 6 holes gets a copy once
if(!store.get("split")&&store.get("set-holes")==="6"){for(const m of[57,58,59,...SETS.all])for(const o of $("oct").options){const k=o.value+"-"+m,v=store.get("long-"+k);if(v&&!store.get("long-6h-"+k))store.set("long-6h-"+k,v)}
 try{const a=JSON.parse(store.get("tuneruns"))||{};for(const[k,v]of Object.entries(a))if(/^\d+\//.test(k))a["6h-"+k]??=v;store.set("tuneruns",JSON.stringify(a))}catch(e){}}
store.set("split","1");
const history_=()=>{try{return JSON.parse(store.get("tuneruns"))||{}}catch(e){return{}}};
function report(){tunerStop();const res=tm.results,good=res.filter(r=>!r.wrong),key=holesKey()+$("t_oct").value+"/"+refA()+"/"+tm.mode,all=history_(),before=all[key];
 const off=median(good.map(r=>r.cents)),out=good.filter(r=>Math.abs(r.cents-off)>15),L=[];
 if(!good.length)L.push(T("No note matched its fingering. Is the right ocarina selected above?"));
 else{L.push(T("{i} of {n} notes spot on.",{i:good.filter(r=>Math.abs(r.cents)<=10).length,n:res.length}));
  L.push(Math.abs(off)<=8?T("On average you are spot on."):T("{c} cents on average: overall you play {d}. A cold or warm ocarina shifts this too.",{c:signed(off),d:off>0?T("sharp (blow more gently)"):T("flat (blow harder)")}));
  // Rising notes need rising breath: with the same pressure the low ones come out sharp and the high ones flat
  const mid=f=>{const a=good.filter(f).map(r=>r.cents);return a.length>1?median(a):null},low=mid(r=>r.m<=64),high=mid(r=>r.m>=72);
  if(tm.mode==="measure"&&low!==null&&high!==null&&low-high>40){L.pop();L.push(T("Low notes {a} cents, high notes {b} cents: blow the low ones more gently and the high ones harder. If it stays like this, it is the ocarina.",{a:signed(low),b:signed(high)}))}
  else if(out.length)L.push(T("These differ from the rest: {x}. Adjust your breath there; if it persists, it may be the ocarina.",{x:out.map(r=>`${nname(r.m)} (${signed(r.cents-off)})`).join(", ")}));
  all[key]={...before,...Object.fromEntries(good.map(r=>[r.m,Math.round(r.cents)]))};store.set("tuneruns",JSON.stringify(all))}
 $("t_live").hidden=true;$("t_report").hidden=false;
 $("t_report").innerHTML=chartSvg(res,before)+L.map(x=>`<p>${esc(x)}</p>`).join("")+(tm.mode==="measure"&&isCal($("t_oct").value)?`<small>${T("Dashes: where your calibration expects the note.")} </small>`:"")+(res.some(r=>r.wrong)?`<small>${T("✕: another note sounded. Check that fingering.")} </small>`:"")+(before?`<small>${T("Small grey circles: your previous run.")}</small>`:"");
 tunerUi()}

function tunerUi(){setBtn($("t_start"),tm.running?"stop":"mic",tm.running?T("End"):T("Start microphone"));$("t_skip").hidden=$("t_again").hidden=!(tm.running&&(["quiz","measure"].includes(tm.mode)||tm.mode==="cal"&&eight()));
 $("t_micbox").hidden=!tm.running;$("t_graph").hidden=tm.mode!=="free";if(tm.mode==="free")graphDraw();$("t_hear").hidden=!tm.running||["free","cal"].includes(tm.mode);$("t_setbox").hidden=tm.mode!=="quiz";$("t_longbox").hidden=tm.mode!=="long";if(!tm.running&&!["long","cal"].includes(tm.mode))$("t_step").textContent="";calInfo()}
let micRequest=0,micStarting=false;
// Shows that the microphone works, and says why nothing happens when it does not
function micStatus(h,f,level,dt){h.sound=level>.003?0:h.sound+dt;h.tone=f||level<=.003?0:h.tone+dt;
 $("t_level").value=Math.max(0,Math.min(1,(20*Math.log10(level||1e-6)+60)/50));
 const msg=h.sound>3?T("Hardly any sound is arriving. Check the microphone and its input volume. If the level jumps and then drops, noise suppression is eating your note. Windows: Settings → System → Sound → Input → your microphone → Audio enhancements: Off."):
  h.tone>1.5?T("I hear sound but no clear note. Noise suppression may be filtering it. Windows: Settings → System → Sound → Input → your microphone → Audio enhancements: Off."):"";
 const el=$("t_mic");el.title=h.name;el.textContent=(h.name?T("Microphone: {x}",{x:h.name})+(msg?" · ":""):"")+msg;el.className=msg?"warn":""}
function tunerStop(){micRequest++;micStarting=false;tm.running=false;mic?.close();mic=null;tunerUi()}
function begin(){const mode=tm.mode;let queue=[];
 if(mode==="quiz"){const pool=SETS[$("t_set").value].filter(m=>COVER[m]!==undefined);while(pool.length&&queue.length<8){const m=pool[Math.random()*pool.length|0];if(m!==queue.at(-1)||pool.length<2)queue.push(m)}}
 if(mode==="measure")queue=NATURALS.filter(m=>COVER[m]!==undefined);
 if(["quiz","measure"].includes(mode)&&!queue.length){tunerStop();return show_(null,null,T("OcFlow does not know the notes of your ocarina yet: Instrument → Calibrate ocarina."),"bad")}
 tm={mode,running:true,queue,i:0,results:[],recent:[],quiet:0,mute:0};$("t_live").hidden=false;$("t_report").hidden=true;
 mode==="free"?show_(null,null,T("Play a note.")):mode==="long"?longReset():mode==="cal"?calBegin():newNote();tunerUi()}
/* Breath trainer: hold one note. The curve shows what your breath does to the pitch. */
const LONG_GOAL=8;                                   // minimum width of the curve in seconds
function longOptions(){const box=$("t_long"),v=box.value;for(const o of [...box.options])if(+o.value>=57)o.remove();
 for(const m of SETS.all)if(COVER[m]!==undefined){const o=document.createElement("option");o.value=m;o.textContent=nname(m);box.appendChild(o)}
 if([...box.options].some(o=>o.value===v))box.value=v}
longOptions();
$("t_long").value=67;
const secs=s=>s.toFixed(1).replace(".",LANG==="de"?",":".");
const longKey=()=>"long-"+holesKey()+$("t_oct").value+"-"+tm.target,longBest=()=>+store.get(longKey())||0;
function longChart(pts){const w=Math.max(LONG_GOAL,pts.length?pts.at(-1)[0]:0),x=t=>30+t/w*322,y=c=>66-Math.max(-50,Math.min(50,c))*1.15;
 return `<svg viewBox="0 0 360 132" class="tchart long"><rect x="30" y="${y(10)}" width="322" height="${y(-10)-y(10)}" class="zone"/>`+
  [-50,0,50].map(v=>`<line x1="30" x2="352" y1="${y(v)}" y2="${y(v)}"/><text x="24" y="${y(v)+4}" class="ax">${v>0?"+":""}${v}</text>`).join("")+
  (pts.length>1?`<polyline points="${pts.map(([t,c])=>x(t).toFixed(1)+","+y(c).toFixed(1)).join(" ")}"/>`:"")+`</svg>`}
function longShow(msg,cls="",cents=null){show_(tm.target,null,msg,cls);$("t_needle").innerHTML=longChart(tm.pts);
 $("t_cents").textContent=cents===null?"":signed(cents)+" "+T("cents");const b=longBest();$("t_step").textContent=b?T("Best steady hold: {s} s",{s:secs(b)}):""}
function longReset(msg){Object.assign(tm,{target:+$("t_long").value,pts:[],held:0,quiet:0,done:false});longShow(msg||T("Hold this note as long and steady as you can."))}
function longFinish(){tm.done=true;const c=tm.pts.map(p=>p[1]),mid=median(c),wobble=median(c.map(v=>Math.abs(v-mid)))*1.48,third=Math.max(1,c.length/3|0),
 drift=median(c.slice(-third))-median(c.slice(0,third)),dur=tm.pts.at(-1)[0];
 const [cls,text]=wobble>10?["mid",T("Wobbly: blow from your belly, evenly, as if blowing bubbles.")]:
  drift<-12?["mid",T("Sagged at the end: pace your air and support it to the last moment.")]:drift>12?["mid",T("Rose towards the end: don't increase the pressure.")]:
  mid>10?["mid",T("Steady but sharp: a little less air.")]:mid<-10?["mid",T("Steady but flat: a little more air.")]:["ok",T("Steady and in tune. Just like that!")];
 if(cls==="ok"&&dur>longBest())store.set(longKey(),dur.toFixed(1));
 longShow(`${secs(dur)} s · ${text}`,cls,mid)}
function longStep(f,dt){const raw=f?(fingered(f)-tm.target)*100:null,on=raw!==null&&Math.abs(raw)<=80;
 if(tm.done){if(!on){tm.quiet+=dt;return}if(tm.quiet<.3)return;tm.done=false;tm.pts=[];tm.held=0}   // new attempt after stopping
 if(!on){tm.quiet+=dt;if(tm.quiet>.35){if(tm.pts.length&&tm.pts.at(-1)[0]>=1)longFinish();
   else{tm.pts=[];tm.held=0;if(raw!==null)longShow(T("Heard: {x}. Finger the note shown.",{x:nname(Math.max(57,Math.min(HI,Math.round(fingered(f)))))}),"mid")}}return}
 tm.quiet=0;tm.held+=dt;if(tm.held<.3)return;            // ignore the attack
 tm.pts.push([tm.held-.3,raw]);const now=median(tm.pts.slice(-5).map(p=>p[1]));
 longShow(`${secs(tm.held-.3)} s · ${advice(now)[1]}`,advice(now)[0],now)}
$("t_long").onchange=()=>{if(tm.mode!=="long")return;if(tm.running)longReset();else{tm.target=+$("t_long").value;tm.pts=[];longShow(T("Start the microphone."))}};

// Keep the screen on while the app plays or listens (where the browser supports it)
let lock=null,locking=false,mics=0;
async function awake(){const want=()=>(playing||mics>0)&&!document.hidden;
 if(!want()){const l=lock;lock=null;l?.release().catch(()=>{});return}
 if(lock||locking||!navigator.wakeLock)return;locking=true;
 try{lock=await navigator.wakeLock.request("screen");lock.addEventListener("release",function(){if(lock===this)lock=null})}catch(e){}
 locking=false;if(lock&&!want())awake()}
document.addEventListener("visibilitychange",awake);

// Open the microphone and report every window (frequency, level, seconds). Returns {close} or {error}.
async function openMic(onFrame){
 if(!navigator.mediaDevices?.getUserMedia)return{error:T("No microphone available here. Open the app directly in Chrome, Edge, Firefox or Safari (file or https).")};
 let stream;audioMode("play-and-record");
 try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,voiceIsolation:false}})}
 catch(e){if(!mics)audioMode("playback");return{error:e.name==="NotAllowedError"?T("Microphone access was not allowed."):T("No microphone found.")}}
 const ac=new(window.AudioContext||window.webkitAudioContext)(),an=ac.createAnalyser();await ac.resume();an.fftSize=4096;ac.createMediaStreamSource(stream).connect(an);
 const buf=new Float32Array(an.fftSize);let raf=0,open=true,last=performance.now();
 const loop=now=>{if(!open)return;raf=requestAnimationFrame(loop);const dt=(now-last)/1000;if(dt<.03)return;last=now;
  an.getFloatTimeDomainData(buf);let e=0;for(let i=0;i<1024;i++)e+=buf[i]*buf[i];
  // Quietest 5 ms block of the newest audio: catches the short gap of a tongued note
  let dip=Infinity;for(let i=Math.max(0,an.fftSize-Math.ceil(ac.sampleRate*Math.min(dt,.08))-256);i+256<=an.fftSize;i+=256){
   let q=0;for(let j=i;j<i+256;j++)q+=buf[j]*buf[j];dip=Math.min(dip,Math.sqrt(q/256))}
  onFrame(detectPitch(buf,ac.sampleRate),Math.sqrt(e/1024),Math.min(dt,.1),dip)};
 raf=requestAnimationFrame(loop);mics++;awake();
 return{name:stream.getAudioTracks()[0]?.label||"",close(){if(!open)return;open=false;mics--;if(!mics)audioMode("playback");awake();cancelAnimationFrame(raf);stream.getTracks().forEach(t=>t.stop());ac.close()}}}
async function tunerStart(){if(micStarting)return;micStarting=true;const request=++micRequest;stop();edHalt();
 const heard={name:"",sound:0,tone:0};
 const m=await openMic((f,level,dt)=>{micStatus(heard,f,level,dt);if(performance.now()>=tm.mute)tunerStep(f,dt)});
 if(request!==micRequest||!$("tuner").open)return m.close?.();
 micStarting=false;
 if(m.error){if($("t_live").hidden){tm.why=m.error;return calInfo()}return show_(null,null,m.error,"bad")}
 mic=m;heard.name=m.name;begin();tunerUi()}

$("test").onclick=()=>{stop();$("t_oct").value=$("oct").value;$("tuner").showModal();if(!tm.running){$("t_live").hidden=false;$("t_report").hidden=true;show_(null,null,T("Pick an exercise and start the microphone."));tunerUi()}};
$("t_close").onclick=()=>$("tuner").close();$("tuner").addEventListener("close",tunerStop);
$("t_start").onclick=()=>tm.running?(tunerStop(),show_(null,null,T("Stopped."))):tunerStart();
$("t_skip").onclick=()=>tm.mode==="cal"?msSkip():nextNote();$("t_again").onclick=()=>{if(tm.mode==="cal")return msAgain();if(tm.wait)tm.results.pop();newNote()};
$("t_hear").onclick=()=>{ping(tm.target+ +$("t_oct").value-+$("oct").value);tm.mute=performance.now()+800};  // don't measure meanwhile
for(const b of $("t_modes").children)b.onclick=()=>{calHalf();tunerStop();tm={mode:b.dataset.mode,running:false};
 for(const x of $("t_modes").children)x.setAttribute("aria-pressed",x===b);$("t_live").hidden=false;$("t_report").hidden=true;
 if(tm.mode==="long"){tm.target=+$("t_long").value;tm.pts=[];longShow(T("Hold this note as long and steady as you can."))}
 else if(tm.mode==="cal"&&eight())msOpen();
 else if(tm.mode==="cal"){tm.i=0;calShow(T("Start the microphone, then play low C."))}
 else show_(null,null,{free:T("Tuner: play any note."),quiz:T("Eight random fingerings in a row."),measure:T("The scale from C to {x}, note by note.",{x:nname(Math.max(...NATURALS.filter(m=>COVER[m]!==undefined)))})}[tm.mode]);tunerUi()};
