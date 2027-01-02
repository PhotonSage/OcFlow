/* Song format: ABC notation with extra %%oca: lines (see docs/SONGFORMAT.md) */
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
// Tips: escape everything, allow only **bold**
const tipHtml=s=>esc(s).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>");
const range=(a,b)=>Array.from({length:Math.max(0,b-a+1)},(_,i)=>a+i);
const splitTunes=text=>String(text).replace(/^\uFEFF/gm,"").replace(/\r\n?/g,"\n").split(/\n(?=X:)/).filter(t=>/(^|\n)K:/.test(t)).map(t=>t.trim()+"\n");

// Private notes stay out of everything that is meant for sharing
const withoutNotes=text=>text.replace(/^%%oca:note(?!\w)[^\n]*\n?/gm,"");

function parseSong(text){
 const s={title:"",artist:"",composer:"",arranger:"",year:"",genre:"",source:"",tips:[],tips_de:[],notes:[],title_de:"",tempo:90,swing:false,firstBar:1,order:null,text};
 const head=[],body=[];let inBody=false,L=false,M="none";   // without M: no meter, as the ABC standard says
 for(const line of text.split("\n")){let m;
  if(m=line.match(/^%%oca:(\w+)\s*(.*)$/s)){const[,k,v]=m;
   if(k=="tip")s.tips.push(v);else if(k=="tip_de")s.tips_de.push(v);else if(k=="note")s.notes.push(v);else if(k=="swing")s.swing=v!="0";else if(k=="firstbar")s.firstBar=+v||0;
   else if(k=="order")s.order=v.trim();else if(["artist","composer","arranger","year","genre","source","title_de","level"].includes(k))s[k]=v.trim();continue}
  if(!inBody){
   if(m=line.match(/^T:\s*(.*)/)){s.title=s.title||m[1].trim();continue}
   if(m=line.match(/^C:\s*(.*)/)){s.composer=m[1].trim();continue}
   if(m=line.match(/^S:\s*(.*)/)){s.source=m[1].trim();continue}
   if(m=line.match(/^Q:\s*(?:"[^"]*"\s*)?(?:(\d+)\/(\d+)\s*=\s*)?(\d+)/)){s.q=line;s.written=Math.round(m[3]*(m[1]?4*m[1]/m[2]:1));s.tempo=Math.max(40,Math.min(140,s.written));continue}
   if(/^Q:\s*"/.test(line)){s.q=line;continue}   // only words: kept as they are
   if(line.startsWith("X:")||line.startsWith("%"))continue;
   if(line.startsWith("M:"))M=line.slice(2).trim();
   if(line.startsWith("L:"))L=true;
   head.push(line);if(line.startsWith("K:"))inBody=true;
  }else body.push(line.replace(/^%%vskip/,"% vskip").replace(/^Q:\s*([^%]*?)\s*(%.*)?$/,"[Q:$1]"))}   // the library cannot break lines around it
 if(!inBody)throw new Error(T("The K: (key) line is missing."));
 s.title=s.title||T("Untitled");s.artist=s.artist||s.composer||T("Unknown");
 // Without L: the ABC standard says 1/16 for meters below 3/4, otherwise 1/8
 const q=M.match(/^(\d+)\/(\d+)/);if(!L)head.unshift(q&&q[1]/q[2]<.75?"L:1/16":"L:1/8");
 s.abc=["X:1",...head,...body].join("\n").trimEnd()+"\n";
 const f=M=="C"?[4,4]:M=="C|"?[2,2]:(M.match(/^(\d+)\/(\d+)/)||[0,4,4]).slice(1).map(Number);
 s.meter=f[0]*4/f[1];s.sig=f[1]==4?null:M;s.free=!/\d\/\d|^C/.test(M);   // no meter: chant, free rhythm
 s.meterText=M=="C"?"4/4":s.free?T("free rhythm"):M;
 return s}

// Does note b only go on with note a? Judged in playing order: a tie may lead into a second ending, and to another pitch it is none
const tiedTo=(a,b)=>!!(a&&b&&a.tie&&a.midi===b.midi);
// Notes of a piece bar by bar, straight from the notation library's parser
function readBars(abc){
 const tune=ABCJS.parseOnly(abc)[0],bars=[];
 const SEMI=[0,2,4,5,7,9,11],ACC={sharp:1,flat:-1,natural:0,dblsharp:2,dblflat:-2};
 const mod=(x,n)=>((x%n)+n)%n;
 let key={},acc={},tied=null,cur=[],depth=0,fac=1,repeat=false,ending=0,mt={},tq=null;
 // meter and tempo may change on the way
 const meterOf=m=>{const v=m.type==="common_time"?{num:4,den:4}:m.type==="cut_time"?{num:2,den:2}:m.value?.[0];if(v?.den)mt={sig:v.num+"/"+v.den,meter:v.num*4/v.den}};
 const keyOf=k=>{const o={};for(const a of k.accidentals||[])o["cdefgab".indexOf(a.note.toLowerCase())]=ACC[a.acc];return o};
 const midi=(step,a)=>60+12*Math.floor(step/7)+SEMI[mod(step,7)]+a;
 const close=(endRepeat)=>{if(cur.length){cur.startRepeat=repeat;cur.endRepeat=endRepeat;cur.ending=ending;bars.push(cur);cur=[];repeat=false}
  else if(endRepeat&&bars.length)bars[bars.length-1].endRepeat=true};
 for(const line of tune.lines)for(const st of (line.staff||[]).slice(0,1)){
  if(st.key)key=keyOf(st.key);
  if(st.meter)meterOf(st.meter);
  for(const e of st.voices[0]){
   if(e.el_type=="key"){key=keyOf(e);continue}
   if(e.el_type=="meter"){meterOf(e);continue}
   if(e.el_type=="tempo"){if(e.bpm&&e.duration)tq=e.duration[0]*4*e.bpm;continue}
   if(e.el_type=="bar"){const right=e.type=="bar_right_repeat"||e.type=="bar_dbl_repeat";close(right);acc={};
    if(e.type=="bar_left_repeat"||e.type=="bar_dbl_repeat")repeat=true;
    if(e.startEnding)ending=endings(e.startEnding);else if(e.endEnding||right)ending=0;continue}
   if(e.el_type!="note"||e.rest?.type=="spacer")continue;
   if(e.startTriplet)fac=e.tripletMultiplier;
   const p=e.pitches&&e.pitches.reduce((a,b)=>b.pitch>a.pitch?b:a);   // in a chord the top note counts, in whatever order it is written
   const n={...mt,q:tq,d:e.duration*4*fac,midi:null,up:null,lo:null,tie:false,slur:false,trill:(e.decoration||[]).some(d=>d=="trill"||d=="trillh")};
   // Further ornaments: mordent (down), upper mordent (up), turn, slide, vibrato, staccato, fermata, grace note
   const deco=e.decoration||[],has=(...x)=>x.some(y=>deco.includes(y));
   n.orn=has("mordent","lowermordent")?"mordent":has("uppermordent","pralltriller")?"prall":has("turn")?"turn":null;
   n.slide=has("slide");n.vib=(e.chord||[]).some(c=>/^vib/im.test(c.name));
   n.staccato=has("staccato");n.fermata=has("fermata");n.grace=[];
   if(p){const st7=mod(p.pitch,7);
    // grace notes come first: the accidental of the main note does not hold for them yet
    n.grace=(e.gracenotes||[]).map(g=>midi(g.pitch,g.accidental?ACC[g.accidental]??0:g.pitch in acc?acc[g.pitch]:key[mod(g.pitch,7)]||0));
    if(p.accidental)acc[p.pitch]=ACC[p.accidental]??0;
    // a tie carries the accidental over the bar line, for this one note
    n.midi=tied&&!p.accidental&&tied[0]===p.pitch?tied[1]:midi(p.pitch,p.pitch in acc?acc[p.pitch]:key[st7]||0);tied=p.startTie?[p.pitch,n.midi]:null;
    const near=s=>midi(s,s in acc?acc[s]:key[mod(s,7)]||0);
    n.up=near(p.pitch+1);n.lo=near(p.pitch-1);
    n.tie=!!p.startTie;depth+=(p.startSlur||[]).length}
   else if(e.rest)tied=null;
   depth+=(e.startSlur||[]).length;
   depth=Math.max(0,depth-(p&&p.endSlur||[]).length-(e.endSlur||[]).length);
   n.slur=depth>0;cur.push(n);
   if(e.endTriplet)fac=1}}
 close(false);
 return{bars,warnings:(tune.warnings||[]).map(w=>w.replace(/<[^>]+>/g,""))}}

// Indexes of bars with a wrong length (pickup and last bar excluded). A bar split by a repeat sign is fine.
function wrongBars(bars,meter){const len=b=>b.reduce((s,n)=>s+n.d,0),full=(x,i)=>Math.abs(x-(bars[i][0].meter||meter))<.01;
 const split=i=>i>=0&&i+1<bars.length&&bars[i].endRepeat&&full(len(bars[i])+len(bars[i+1]),i);
 return bars.map((b,i)=>i).filter(i=>i>0&&i<bars.length-1&&!full(len(bars[i]),i)&&!split(i)&&!split(i-1))}
// Numbers of the bars as on printed music: a pickup does not count (with first = 1 it is 0), a bar split by a repeat sign counts once
const barSum=b=>b.reduce((s,n)=>s+n.d,0);
const splitBar=(bars,i,meter)=>i>0&&!!(bars[i-1].endRepeat||bars[i].startRepeat)&&(meter=bars[i-1][0].meter||meter,true)&&barSum(bars[i-1])<meter-.01&&Math.abs(barSum(bars[i-1])+barSum(bars[i])-meter)<.01;
function barNumbers(bars,meter,first){const out=[];let n=bars.length>1&&barSum(bars[0])<meter-.01&&first>0?first-1:first;
 bars.forEach((b,i)=>{if(i&&!splitBar(bars,i,meter))n++;out.push(n)});return out}
// "1", "1,3", "1-3" -> [1,3]
const endings=t=>String(t).split(",").flatMap(x=>{const[a,b=a]=x.split("-").map(y=>parseInt(y)||0);return range(a,Math.min(b,a+9))}).filter(Boolean);
// Play order: %%oca:order "a-b,c" (bars from 0), otherwise from repeat signs
function playOrder(bars,order){
 if(order){const list=order.split(",").flatMap(x=>{const[a,b=a]=x.split("-").map(Number);return range(Math.max(0,a||0),Math.min(bars.length-1,b))}).slice(0,5000);if(list.length)return list}
 const has=b=>!!b.ending?.length;
 // a part is played as often as its highest ending says, otherwise twice
 const passes=from=>{let n=2;for(let j=from;j<bars.length&&(j===from||!bars[j].startRepeat);j++){if(has(bars[j]))n=Math.max(n,...bars[j].ending);else if(j>from&&has(bars[j-1]))break}return n};
 const out=[];let i=0,from=0,pass=1;
 while(i<bars.length&&out.length<5000){const b=bars[i];
  if(b.startRepeat&&from!==i&&i>from){from=i;pass=1}
  if(has(b)&&!b.ending.includes(pass)){i++;continue}
  out.push(i);
  if(b.endRepeat&&pass<passes(from)){pass++;i=from;continue}
  if(b.endRepeat){pass=1;from=i+1}
  i++}
 return out}
