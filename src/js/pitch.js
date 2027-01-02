/* Pitch detection with YIN (de Cheveigné & Kawahara 2002). Pure function, no DOM. */
function detectPitch(buf,rate,minRms=.003){
 const W=1024,lo=Math.floor(rate/4600),hi=Math.ceil(rate/150);
 if(buf.length<W+hi+1)return null;
 let e=0;for(let i=0;i<W;i++)e+=buf[i]*buf[i];
 if(Math.sqrt(e/W)<minRms)return null;
 const d=new Float32Array(hi+2);let sum=0;d[0]=1;
 for(let tau=1;tau<=hi+1;tau++){let x=0;for(let i=0;i<W;i++){const v=buf[i]-buf[i+tau];x+=v*v}
  sum+=x;d[tau]=sum?x*tau/sum:1}
 let t=Math.max(2,lo);
 while(t<=hi&&d[t]>=.15)t++;
 if(t>hi)return null;               // no clear pitch (noise, silence)
 while(t<hi&&d[t+1]<d[t])t++;
 const a=d[t-1],b=d[t],c=d[t+1],den=a-2*b+c,shift=den?(a-c)/(2*den):0;  // parabola between the samples
 return rate/(t+shift)}
