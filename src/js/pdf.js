/* The sheet as a PDF file, written here without a library: A4, notes and fingerings as vector shapes, page breaks
   between the staff lines. Text uses the fonts every PDF reader has; what they lack (Korean, Japanese, arrows)
   goes in as a fine picture. */
const A4=[595.28,841.89],PDFM=42,PDFW=A4[0]-2*PDFM;
// Windows-1252: the characters the built-in PDF fonts know
const CP1252="€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ";
const pdfCode=c=>{const n=c.codePointAt(0);if((n>31&&n<127)||(n>159&&n<256))return n;const k=c==="\0"?-1:CP1252.indexOf(c);return k<0?0:128+k};
const pdfNum=x=>+x.toFixed(3)+"";
const pdfHex=b=>"<"+[...b].map(x=>x.toString(16).padStart(2,"0")).join("")+">";
// Title in the file's properties: UTF-16
const pdfText=s=>pdfHex([0xfe,0xff,...[...Array(s.length).keys()].flatMap(i=>[s.charCodeAt(i)>>8,s.charCodeAt(i)&255])]);
// serif or not, bold, italic: [name of the PDF font, the same one on screen]
function pdfFont(serif,bold,italic){const style=(bold?"Bold":"")+(italic?serif?"Italic":"Oblique":"");
 return{name:serif?"Times-"+(style||"Roman"):"Helvetica"+(style?"-"+style:""),css:`${italic?"italic ":""}${bold?"bold ":""}100px ${serif?'"Times New Roman",Times,serif':'Arial,Helvetica,sans-serif'}`}}
const pdfPen=document.createElement("canvas").getContext("2d",{willReadFrequently:true});
const pdfWidth=(s,f)=>{pdfPen.font=f.css;return pdfPen.measureText(s).width/100};
// Android has other fonts than the PDF reader: widths would not match, so text becomes pictures there
const pdfSameFonts=()=>[[true,false,3.777],[true,true,4.167],[false,false,4.112],[false,true,4.389]].every(([s,b,w])=>Math.abs(pdfWidth("Hamburg",pdfFont(s,b,false))-w)<.02);

// SVG path to PDF operators; the matrix is set outside
function pdfPath(d){const t=d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi)||[],N={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,Z:0};
 let i=0,cmd="",x=0,y=0,sx=0,sy=0,cx=0,cy=0,last="",out="";const p=(...a)=>a.map(pdfNum).join(" ")+" ";
 while(i<t.length){if(/[a-z]/i.test(t[i]))cmd=t[i++];else if(/z/i.test(cmd))break;
  const C=cmd.toUpperCase(),rel=cmd!==C;if(!(C in N))throw new Error("PDF: path command "+cmd);
  const a=t.slice(i,i+=N[C]).map(Number);
  if(C==="Z"){out+="h ";x=sx;y=sy;last=C;continue}
  if(C==="H")a[0]+=rel?x:0;else if(C==="V")a[0]+=rel?y:0;else if(rel)for(let k=0;k<a.length;k++)a[k]+=k%2?y:x;
  const mirror=s=>s.includes(last)?[2*x-cx,2*y-cy]:[x,y];
  if(C==="M"){[x,y]=[sx,sy]=a;out+=p(x,y)+"m ";cmd=rel?"l":"L"}
  else if("LHV".includes(C)){if(C!=="V")x=a[0];if(C!=="H")y=a.at(-1);out+=p(x,y)+"l "}
  else if(C==="C"||C==="S"){const[x1,y1,x2,y2,ex,ey]=C==="C"?a:[...mirror("CS"),...a];out+=p(x1,y1,x2,y2,ex,ey)+"c ";[cx,cy,x,y]=[x2,y2,ex,ey]}
  else{const[qx,qy,ex,ey]=C==="Q"?a:[...mirror("QT"),...a];out+=p(x+(qx-x)*2/3,y+(qy-y)*2/3,ex+(qx-ex)*2/3,ey+(qy-ey)*2/3,ex,ey)+"c ";[cx,cy,x,y]=[qx,qy,ex,ey]}
  last=C}
 return out}
function pdfEllipse(x,y,rx,ry){const k=.5523,n=(...a)=>a.map(pdfNum).join(" ");
 return`${n(x+rx,y)} m ${n(x+rx,y+k*ry,x+k*rx,y+ry,x,y+ry)} c ${n(x-k*rx,y+ry,x-rx,y+k*ry,x-rx,y)} c ${n(x-rx,y-k*ry,x-k*rx,y-ry,x,y-ry)} c ${n(x+k*rx,y-ry,x+rx,y-k*ry,x+rx,y)} c h `}

const pdfDeflate=async bytes=>typeof CompressionStream==="undefined"?null:
 new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());

// Collects pages and resources. All positions in points from the top left corner of the page.
class Pdf{
 constructor(){this.pages=[];this.fonts=new Map;this.pics=new Map;this.same=pdfSameFonts();this.add()}
 add(){this.pages.push(this.ops=[])}
 color(c){const m=c.match(/[\d.]+/g);return m&&c!=="none"&&m[3]!=="0"?m.slice(0,3).map(v=>pdfNum(v/255)).join(" "):null}
 // m: matrix from the shape's own coordinates to the page
 shape(path,m,{fill,stroke,width=1,cap=0,join=0,dash=""}){if(!path||!(fill||stroke))return;
  this.ops.push(`q ${[m.a,-m.b,m.c,-m.d,m.e,A4[1]-m.f].map(v=>+v.toFixed(5)).join(" ")} cm ${fill?fill+" rg ":""}${stroke?`${stroke} RG ${pdfNum(width)} w ${cap} J ${join} j ${dash}`:""}${path}${fill&&stroke?"B":fill?"f":"S"} Q`)}
 width(s,size,font){return pdfWidth(s.normalize("NFC"),font)*size}
 // y: baseline. align 0 left, .5 centred, 1 right
 text(s,x,y,size,font,color="0 0 0",align=0){s=s.normalize("NFC").trimEnd();if(!s.trim())return;
  x-=this.width(s,size,font)*align;const codes=[...s].map(pdfCode);
  if(this.same&&codes.every(Boolean)){if(!this.fonts.has(font.name))this.fonts.set(font.name,"F"+this.fonts.size);
   this.ops.push(`BT /${this.fonts.get(font.name)} ${pdfNum(size)} Tf ${color} rg ${pdfNum(x)} ${pdfNum(A4[1]-y)} Td ${pdfHex(codes)} Tj ET`);return}
  const key=[s,font.css,pdfNum(size),color].join("|");if(!this.pics.has(key))this.pics.set(key,this.picture(s,size,font,color));
  const p=this.pics.get(key);this.ops.push(`q ${pdfNum(p.w/p.k)} 0 0 ${pdfNum(p.h/p.k)} ${pdfNum(x-p.left/p.k)} ${pdfNum(A4[1]-y-(p.h-p.top)/p.k)} cm /${p.name} Do Q`)}
 // 600 dots per inch
 picture(s,size,font,color){const k=600/72,px=size*k,css=font.css.replace("100px",px+"px"),c=pdfPen;c.font=css;const b=c.measureText(s);
  const left=Math.ceil(Math.max(0,b.actualBoundingBoxLeft))+2,top=Math.ceil(b.actualBoundingBoxAscent)+2,w=left+Math.ceil(Math.max(b.width,b.actualBoundingBoxRight))+2,h=top+Math.ceil(Math.max(0,b.actualBoundingBoxDescent))+2;
  // drawn only when the file is written: trying out page breaks stays quick
  const alpha=()=>{c.canvas.width=w;c.canvas.height=h;c.font=css;c.fillText(s,left,top);const data=c.getImageData(0,0,w,h).data;return Uint8Array.from({length:w*h},(_,i)=>data[i*4+3])};
  return{name:"P"+this.pics.size,k,left,top,w,h,alpha,rgb:color.split(" ").map(v=>Math.round(v*255))}}
 async blob(title){const enc=new TextEncoder(),parts=[],at=[];let size=0;
  const put=x=>{const b=typeof x==="string"?enc.encode(x):x;parts.push(b);size+=b.length};
  const obj=(n,body)=>{at[n]=size;put(`${n} 0 obj\n${body}\nendobj\n`)};
  const stream=async(n,dict,bytes)=>{const z=await pdfDeflate(bytes),b=z||bytes;at[n]=size;put(`${n} 0 obj\n<<${dict}${z?"/Filter/FlateDecode":""}/Length ${b.length}>>\nstream\n`);put(b);put("\nendstream\nendobj\n")};
  put("%PDF-1.4\n");put(new Uint8Array([37,226,227,207,211,10]));
  let n=5;const fonts=[],pics=[],kids=[];
  for(const[name,id]of this.fonts){obj(n,`<</Type/Font/Subtype/Type1/BaseFont/${name}/Encoding/WinAnsiEncoding>>`);fonts.push(`/${id} ${n++} 0 R`)}
  for(const p of this.pics.values()){const d=`/Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/BitsPerComponent 8`;
   await stream(n,d+"/ColorSpace/DeviceGray",p.alpha());
   await stream(n+1,d+`/ColorSpace/DeviceRGB/SMask ${n} 0 R`,Uint8Array.from({length:p.w*p.h*3},(_,i)=>p.rgb[i%3]));pics.push(`/${p.name} ${n+1} 0 R`);n+=2}
  for(const ops of this.pages){await stream(n,"",enc.encode(ops.join("\n")));
   obj(n+1,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${A4.join(" ")}]/Resources 3 0 R/Contents ${n} 0 R>>`);kids.push(n+1);n+=2}
  obj(1,"<</Type/Catalog/Pages 2 0 R>>");obj(2,`<</Type/Pages/Count ${kids.length}/Kids[${kids.map(k=>k+" 0 R").join(" ")}]>>`);
  obj(3,`<</Font<<${fonts.join("")}>>/XObject<<${pics.join("")}>>>>`);obj(4,`<</Title ${pdfText(title)}/Creator(OcFlow)>>`);
  const xref=size;put(`xref\n0 ${n}\n0000000000 65535 f \n`+Array.from({length:n-1},(_,i)=>String(at[i+1]).padStart(10,"0")+" 00000 n \n").join(""));
  put(`trailer\n<</Size ${n}/Root 1 0 R/Info 4 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts,{type:"application/pdf"})}}

// Draws the sheet a second time, as wide as on a computer and in black, and hands it to fn.
// The sheet on screen stays untouched: playback and follow mode go on.
function withPaperSheet(fn){const screen=$("score"),keep=[bars,els,flat,rects],paper=document.createElement("div"),frame=document.createElement("div"),root=document.documentElement,theme=root.dataset.theme;
 screen.id="";paper.id="score";paper.style.color="#000";frame.append(paper);
 // abcjs sets the width of the sheet itself, so the frame gives it
 frame.style.cssText="position:absolute;left:-9999px;top:0;width:900px";screen.after(frame);root.dataset.theme="light";
 try{layout();bad(trans).forEach(n=>n.el.classList.add("out"));return fn(paper.querySelector("svg"))}
 finally{frame.remove();screen.id="score";[bars,els,flat,rects]=keep;root.dataset.theme=theme}}

// The drawing as a list of staff lines: {top, bottom, draw(pdf, x, y, scale)}; x, y is where its top left corner goes
function pdfLines(svg){const toRoot=svg.getScreenCTM().inverse(),own=e=>toRoot.multiply(e.getScreenCTM()),box=e=>{const r=e.getBoundingClientRect(),y=v=>v*toRoot.d+toRoot.f;return[y(r.top),y(r.bottom)]};
 const wrappers=[...svg.querySelectorAll(".abcjs-staff-wrapper")],lines=wrappers.map(w=>{const[top,bottom]=box(w);return{top,bottom,mid:(top+bottom)/2,items:[]}});
 const lineOf=e=>{const w=e.closest(".abcjs-staff-wrapper");if(w)return lines[wrappers.indexOf(w)];
  const g=e.closest(".ug");if(g)return lines[wrappers.indexOf(flat[+g.dataset.i].el.closest(".abcjs-staff-wrapper"))];
  const[a,b]=box(e),m=(a+b)/2;return lines.reduce((p,l)=>Math.abs(l.mid-m)<Math.abs(p.mid-m)?l:p)};
 for(const e of svg.querySelectorAll("path,circle,ellipse,rect,line,text")){if(e.closest("#cursor,.hit,defs"))continue;
  const line=lineOf(e),[top,bottom]=box(e),cs=getComputedStyle(e);if(cs.display==="none"||cs.visibility==="hidden")continue;
  line.top=Math.min(line.top,top);line.bottom=Math.max(line.bottom,bottom);
  const m=own(e),v=a=>e[a].baseVal.value;
  if(e.tagName==="text"){const font=pdfFont(/times|(^|[^-])serif/i.test(cs.fontFamily),+cs.fontWeight>=600,cs.fontStyle!=="normal"),size=parseFloat(cs.fontSize)*m.a,align={middle:.5,end:1}[cs.textAnchor]||0;
   for(const t of e.querySelector("tspan")?e.querySelectorAll("tspan"):[e]){if(!t.textContent.trim())continue;
    const p=t.getStartPositionOfChar(0),s=t.textContent,x=p.x+t.getComputedTextLength()*align,at={x:m.a*x+m.c*p.y+m.e,y:m.b*x+m.d*p.y+m.f};
    line.items.push({text:s,font,size,align,fill:cs.fill,...at})}
   continue}
  if(e.tagName==="path"&&/NaN/.test(e.getAttribute("d")))continue;   // abcjs could not place it
  const d=e.tagName==="path"?pdfPath(e.getAttribute("d")):e.tagName==="circle"?pdfEllipse(v("cx"),v("cy"),v("r"),v("r")):e.tagName==="ellipse"?pdfEllipse(v("cx"),v("cy"),v("rx"),v("ry"))
   :e.tagName==="rect"?[v("x"),v("y"),v("width"),v("height")].map(pdfNum).join(" ")+" re ":`${pdfNum(v("x1"))} ${pdfNum(v("y1"))} m ${pdfNum(v("x2"))} ${pdfNum(v("y2"))} l `;
  line.items.push({d,m,fill:e.tagName==="line"?"none":cs.fill,stroke:cs.stroke,width:parseFloat(cs.strokeWidth),dash:cs.strokeDasharray==="none"?"":`[${cs.strokeDasharray.match(/[\d.]+/g).join(" ")}] 0 d `,cap:["butt","round","square"].indexOf(cs.strokeLinecap),join:["miter","round","bevel"].indexOf(cs.strokeLinejoin)})}
 return lines.map(l=>({top:l.top,bottom:l.bottom,draw(pdf,x,y,k){for(const i of l.items)
  // the font on screen may be another one: keep the alignment, not the left edge
  if(i.text)pdf.text(i.text,x+i.x*k-pdf.width(i.text,i.size*k,i.font)*i.align,y+(i.y-l.top)*k,i.size*k,i.font,pdf.color(i.fill)||"0 0 0");
  else pdf.shape(i.d,new DOMMatrix([k,0,0,k,x,y-l.top*k]).multiply(i.m),{...i,fill:pdf.color(i.fill),stroke:i.width?pdf.color(i.stroke):null})}}))}

// Breaks a line of text where it gets too wide; languages without spaces, and words wider than the line, break anywhere
function pdfWrap(pdf,text,size,font,max){const out=[];
 for(const line of text.split("\n")){let now="";
  for(const word of line.match(/\s+|[^\s\u3000-\u9fff\uff00-\uffef]+|./gu)?.flatMap(w=>pdf.width(w,size,font)>max?[...w]:w)||[""]){if(now&&pdf.width((now+word).trimEnd(),size,font)>max){out.push(now.trimEnd());now=word.trimStart()}else now+=word}
  out.push(now.trimEnd())}
 return out}

// Everything on A4 pages; fit makes the sheet smaller
function pdfPages(lines,width,fit){const pdf=new Pdf,sans=pdfFont(false,false,false),bold=pdfFont(false,true,false),grey=".35 .35 .35",end=A4[1]-PDFM-8;let y=PDFM;
 const centred=(text,size,font,color)=>{for(const l of pdfWrap(pdf,text,size,font,PDFW)){y+=size*1.3;pdf.text(l,A4[0]/2,y-size*.3,size,font,color,.5)}};
 centred($("title").textContent,18,bold);y+=3;
 centred([...$("meta").children].map(x=>x.textContent).join("  ·  "),8.5,sans,grey);centred($("facts").textContent,8.5,sans,grey);y+=12;
 const k=PDFW*fit/width;
 lines.forEach((l,i)=>{const h=(l.bottom-l.top)*k,gap=i?Math.min(24,Math.max(6,(l.top-lines[i-1].bottom)*k)):0;
  if(i&&y+gap+h>end){pdf.add();y=PDFM}else y+=gap;
  l.draw(pdf,(A4[0]-PDFW*fit)/2,y,k);y+=h});
 // Further verses, side by side where two fit
 const size=10,lead=14,verses=[...$("verses").children].map(p=>p.textContent),half=(PDFW-24)/2;
 if(verses.length){y+=14;const two=verses.length>1&&verses.every(v=>v.split("\n").every(l=>pdf.width(l,size,sans)<=half)),cols=two?2:1;
  const blocks=verses.map(v=>pdfWrap(pdf,v,size,sans,two?half:PDFW)),wide=Math.max(...blocks.flat().map(l=>pdf.width(l,size,sans))),left=(A4[0]-cols*wide-(cols-1)*24)/2;
  for(let i=0;i<blocks.length;i+=cols){const row=blocks.slice(i,i+cols),n=Math.max(...row.map(b=>b.length));
   if(y+n*lead>end&&n*lead<=end-PDFM){pdf.add();y=PDFM}
   for(let r=0;r<n;r++){if(y+lead>end){pdf.add();y=PDFM}row.forEach((b,c)=>b[r]&&pdf.text(b[r],left+c*(wide+24),y+size,size,sans));y+=lead}
   y+=8}}
 if(pdf.pages.length>1)pdf.pages.forEach((ops,i)=>{pdf.ops=ops;pdf.text(`${i+1} / ${pdf.pages.length}`,A4[0]/2,A4[1]-26,8,sans,grey,.5)});
 return pdf}
function sheetPdf(){const[lines,width]=withPaperSheet(svg=>[pdfLines(svg),svg.viewBox.baseVal.width]);let pdf=pdfPages(lines,width,1);
 // A little smaller if that saves a page
 if(pdf.pages.length>1)for(const fit of[.95,.9,.85]){const p=pdfPages(lines,width,fit);if(p.pages.length<pdf.pages.length){pdf=p;break}}
 return pdf.blob($("title").textContent)}
$("pdf").onclick=async()=>{const name=fileName($("title").textContent).replace(/abc$/,"pdf");download(name,await sheetPdf())};

/* Ctrl+P: the same paper sheet, every staff line as a picture of its own, so that no page break cuts through one and the
   marks of a run are not printed. */
addEventListener("beforeprint",()=>{document.getElementById("printsheet")?.remove();const box=document.createElement("div");box.id="printsheet";
 try{withPaperSheet(svg=>{const lines=pdfLines(svg),w=svg.viewBox.baseVal.width,all=svgEl("g",{id:"printed"}),store=svgEl("svg",{width:0,height:0,class:svg.getAttribute("class")||""});
   svg.querySelectorAll("#cursor,.hit").forEach(e=>e.remove());all.append(...svg.childNodes);store.appendChild(all);box.appendChild(store);
   for(const l of lines){const h=l.bottom-l.top+8,s=svgEl("svg",{viewBox:`0 ${l.top-4} ${w} ${h}`,width:"100%"});s.appendChild(svgEl("use",{href:"#printed"}));box.appendChild(s)}})}
 catch(e){return console.warn(e)}
 $("score").after(box);document.body.classList.add("printing")});
addEventListener("afterprint",()=>{document.getElementById("printsheet")?.remove();document.body.classList.remove("printing")});
