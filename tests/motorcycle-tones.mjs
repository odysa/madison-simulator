// What real engines of these kinds sound like in numbers, and how to measure a sound
// that way. The bands were read from published pictures of recordings of such engines,
// from a maker's paper on the six and from the firing angles. Good to about 3 dB.
// bands: share of 100-200, 200-400, 400-1000, 1000-3000 and 3000-8000 Hz in dB, and how far
// off is fine. center: middle frequency. crest: peak over average in dB. dip: how much the
// level moves in one cycle. same: how alike two cycles are, 1 for a copy. At town speed the
// multiples of half the crank speed tell the kinds apart. strong: within 12 dB of the
// strongest. nulls: under their neighbors. weakBy: all others so far under the first
// strong one. louder: from idle to full throttle in dB. also: those multiples at other revs,
// lowest and highest, as pictures of a four at 12,000 and at 4,000 and of a twin show them.
export const TONES={
  sport:{strong:[4],window:{2:[-55,-6],6:[-55,-4]},any:[1,3,5,7],above:-14,louder:20,
    also:[{rpm:4500,load:.5,2:[-28,-4],6:[-22,-4],8:[-13,-5]}],
    idle:{rpm:1300,load:.05,bands:[[-4,4],[-7,4],[-11,6],[-9,5],[-14,7]],center:[350,1700],crest:[11,18],dip:[6,20],same:[.3,.96]},
    town:{rpm:4000,load:.3,bands:[[-3,5],[-5,5],[-9,6],[-18,8],[-25,8]],center:[220,650],crest:[9,15],dip:[3,12],same:[.7,.985]},
    full:{rpm:9500,load:1,bands:[[-11,9],[-3,3],[-9,5],[-10,5],[-17,6]],center:[400,1300],crest:[7,14],dip:[1,6],same:[.85,.993]}},
  tourer:{strong:[6],weakBy:9,window:{5:[-28,-9],7:[-28,-9]},louder:15,
    idle:{rpm:730,load:.05,bands:[[-1,3],[-8,5],[-16,7],[-24,8],[-30,8]],center:[120,350],crest:[7,13],dip:[3,12],same:[.4,.97]},
    town:{rpm:2100,load:.3,bands:[[0,2],[-15,6],[-22,7],[-28,8],[-33,8]],center:[105,260],crest:[5,11],dip:[3,12],same:[.8,.99]},
    full:{rpm:5500,load:1,bands:[[-12,7],[-1,3],[-10,6],[-19,7],[-26,8]],center:[230,750],crest:[5,11],dip:[1,5],same:[.85,.993]}},
  vfour:{strong:[2,3,7],nulls:[4],nullBy:8,louder:24,
    idle:{rpm:1500,load:.05,bands:[[-1,3],[-12,5],[-22,8],[-22,7],[-26,8]],center:[150,420],crest:[9,17],dip:[5,18],same:[.3,.96]},
    town:{rpm:4000,load:.3,bands:[[-4,5],[-3,4],[-11,6],[-17,7],[-22,8]],center:[230,800],crest:[8,15],dip:[2,9],same:[.65,.985]},
    full:{rpm:14000,load:1,bands:[[-12,10],[-4,5],[-4,8],[-10,6],[-15,7]],center:[500,1900],crest:[7,13],dip:[.5,3],same:[.85,.993]}},
  racer:{strong:[4],weakBy:8,window:{2:[-20,-8]},louder:22,
    also:[{rpm:12600,load:1,2:[-14,-6],8:[-24,-12],12:[-34,-20]},{rpm:4000,load:.4,8:[-8,0],16:[-20,-6]}],
    idle:{rpm:1270,load:.05,bands:[[-2,3],[-6,4],[-16,8],[-22,7],[-28,8]],center:[160,420],crest:[8,16],dip:[2,10],same:[.3,.97]},
    town:{rpm:4000,load:.3,bands:[[-5,4],[-3,4],[-6,5],[-20,7],[-30,8]],center:[240,480],crest:[7,14],dip:[1,5],same:[.7,.99]},
    full:{rpm:13000,load:1,bands:[[-15,8],[-8,7],[-1,3],[-16,7],[-23,8]],center:[400,900],crest:[5,12],dip:[.2,2],same:[.85,.995]}},
  cruiser:{strong:[2,3,4],nulls:[8],nullBy:8,louder:16,
    idle:{rpm:850,load:.05,bands:[[-1,3],[-10,7],[-14,8],[-16,6],[-19,7]],center:[180,560],crest:[11,19],dip:[9,28],same:[.3,.95]},
    town:{rpm:2000,load:.3,bands:[[-2,3],[-5,4],[-16,5],[-22,6],[-28,8]],center:[160,360],crest:[9,16],dip:[5,16],same:[.7,.985]},
    full:{rpm:5000,load:1,bands:[[-5,4],[-4,4],[-7,5],[-13,5],[-16,6]],center:[350,900],crest:[7,14],dip:[2,8],same:[.85,.993]}}
};
const RATE=48000,N=8192,H=N/2,TAU=2*Math.PI,dB=v=>10*Math.log10(v+1e-20);
const cos=Float64Array.from({length:H},(_,i)=>Math.cos(TAU*i/N)),sin=Float64Array.from({length:H},(_,i)=>-Math.sin(TAU*i/N));
const hann=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(TAU*i/N));
const turned=Int32Array.from({length:N},(_,i)=>{let r=0;for(let b=0;b<13;b++)r|=(i>>b&1)<<12-b;return r});
// Power by frequency in steps of 48000/8192 Hz.
export function spectrum(x){
  const P=new Float64Array(H),re=new Float64Array(N),im=new Float64Array(N);let count=0;
  for(let o=0;o+N<=x.length;o+=H,count++){
    im.fill(0);for(let i=0;i<N;i++)re[turned[i]]=x[o+i]*hann[i];
    for(let l=2;l<=N;l<<=1)for(let i=0,h=l/2,q=N/l;i<N;i+=l)for(let k=0,t=0;k<h;k++,t+=q){
      const u=i+k,v=u+h,a=re[v]*cos[t]-im[v]*sin[t],b=re[v]*sin[t]+im[v]*cos[t];
      re[v]=re[u]-a;im[v]=im[u]-b;re[u]+=a;im[u]+=b
    }
    for(let i=1;i<H;i++)P[i]+=re[i]**2+im[i]**2
  }
  return P.map(v=>v/count/(N*.375*N/2))
}
const curve=f=>{const q=f*f;return (12194**2*q*q/((q+20.6**2)*Math.sqrt((q+107.7**2)*(q+737.9**2))*(q+12194**2)))**2*1.585};
// Loudness to the ear in dB (A), 0 for a full sine at 1 kHz plus 3.
export const loudness=x=>dB(spectrum(x).reduce((s,v,i)=>s+v*curve(i*RATE/N),0));

// x: two seconds at steady revs.
export function measure(x,rpm){
  const f0=rpm/120,cycle=RATE/f0,P=spectrum(x),bands=[0,0,0,0,0],edges=[100,200,400,1000,3000,8000];
  let all=0,center=0;
  P.forEach((v,i)=>{
    const f=i*RATE/N;
    if(f<100||f>=16000)return;
    all+=v;center+=v*f;const b=edges.findIndex((e,k)=>f>=e&&f<edges[k+1]);if(b>=0)bands[b]+=v
  });
  // Multiples of half the crank speed over whole cycles.
  const n=Math.floor(Math.floor(x.length/cycle)*cycle),orders=Array.from({length:24},(_,k)=>{
    let re=0,im=0;
    for(let i=0;i<n;i++){const a=TAU*(k+1)*i/cycle,v=x[i]*(1-Math.cos(TAU*i/n));re+=v*Math.cos(a);im+=v*Math.sin(a)}
    return dB(re*re+im*im)
  }),top=Math.max(...orders);
  // The rest without what a small loudspeaker cannot play.
  const y=new Float64Array(x.length),keep=Math.exp(-TAU*100/RATE),slow=1-Math.exp(-1/(RATE*.008)),level=[];
  let h=0,was=0,sum=0,peak=0,e=0;
  for(let i=0;i<x.length;i++){
    h=keep*(h+x[i]-was);was=x[i];y[i]=h;sum+=h*h;peak=Math.max(peak,Math.abs(h));
    e+=slow*(h*h-e);if(i>RATE*.1&&i%48===0)level.push(dB(e))
  }
  let dip=0,laps=0,same=0,pairs=0;
  for(let i=0,T=1000/f0;i+T<level.length;i+=T,laps++){const part=level.slice(Math.floor(i),Math.floor(i+T));dip+=Math.max(...part)-Math.min(...part)}
  for(let o=0;o+2*cycle+2<y.length;o+=cycle,pairs++){
    let ab=0,aa=0,bb=0;
    for(let i=0;i<cycle;i++){const u=Math.round(o)+i,z=u+cycle,k=Math.floor(z),v=y[k]+(y[k+1]-y[k])*(z-k);ab+=y[u]*v;aa+=y[u]**2;bb+=v*v}
    same+=ab/Math.sqrt(aa*bb)
  }
  return {bands:bands.map(v=>dB(v/all)),center:center/all,crest:20*Math.log10(peak/Math.sqrt(sum/x.length)),dip:dip/laps,same:same/pairs,orders:orders.map(v=>v-top)}
}
// What misses its place, in words, and how many places were looked at. `beat` is about the
// kind of engine, the rest about its tone.
export function judge(id,state,m){
  const e=TONES[id],want=e[state],tone=[],beat=[];let count=0;
  const check=(list,name,v,low,high)=>{count++;if(!(v>=low&&v<=high))list.push(`${name} ${+v.toFixed(3)}, not ${low} to ${high}`)};
  m.bands.forEach((v,i)=>{const [at,off]=want.bands[i];check(tone,'band '+(i+1),v,at-off,at+off)});
  for(const k of ['center','crest','dip','same'])check(tone,k,m[k],...want[k]);
  if(state==='town'){
    const o=k=>m.orders[k-1],[first]=e.strong;
    for(const k of e.strong)check(beat,'beat '+k,o(k),-12,0);
    for(const k of e.nulls??[])check(beat,'gap at beat '+k,(o(k-1)+o(k+1))/2-o(k),e.nullBy,99);
    if(e.weakBy)check(beat,'others',o(first)-Math.max(...m.orders.filter((_,i)=>(i+1)%first)),e.weakBy,99);
    if(e.any)check(beat,'uneven beats',Math.max(...e.any.map(o)),e.above,0);
    for(const [k,[low,high]] of Object.entries(e.window??{}))check(beat,'beat '+k,o(k),low,high)
  }
  return {count,tone,beat}
}
// The same for the other revs: how strong some of the beats are.
export const judgeAlso=({rpm,load,...places},m)=>Object.entries(places).filter(([k,[low,high]])=>!(m.orders[k-1]>=low&&m.orders[k-1]<=high))
  .map(([k,[low,high]])=>`beat ${k} at ${rpm} ${m.orders[k-1].toFixed(1)}, not ${low} to ${high}`);
// The tone from 1.2 to 9 kHz that stands out most, in dB over the sound right next to it: [dB, hertz].
export function whistle(x){
  const P=spectrum(x);let most=[-99,0];
  for(let k=205;k<1536;k++){
    let near=0;for(let j=8;j<28;j++)near+=(P[k-j]+P[k+j])/40;
    const over=dB(P[k]/near);if(over>most[0])most=[over,k*RATE/N]
  }
  return most
}
