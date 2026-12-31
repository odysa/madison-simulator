import * as T from 'three';
import {random,TAU} from './geo.js';
import {windAt} from './wind.js';
import {cruiseWind} from './sailing-rules.js';

const N=32,period=26,rate=12;
const cos=Float64Array.from({length:N},(_,i)=>Math.cos(i*TAU/N));
const sin=Float64Array.from({length:N},(_,i)=>Math.sin(i*TAU/N));

// Positive exponential transform. Amplitudes already include Fourier
// series weights, so neither row nor column pass needs normalisation.
export function inverseLine(a,start,stride){
  for(let i=1,j=0;i<N;i++){
    let bit=N>>1;
    for(;j&bit;bit>>=1)j^=bit;
    j^=bit;
    if(i>=j)continue;
    const x=start+i*stride,y=start+j*stride;
    for(let k=0;k<2;k++){
      const t=a[x+k];a[x+k]=a[y+k];a[y+k]=t
    }
  }
  for(let half=1;half<N;half*=2){
    for(let i=0;i<N;i+=2*half)for(let j=0;j<half;j++){
      const x=start+(i+j)*stride,y=x+half*stride,k=j*N/(2*half);
      const r=a[y]*cos[k]-a[y+1]*sin[k],s=a[y+1]*cos[k]+a[y]*sin[k];
      a[y]=a[x]-r;a[y+1]=a[x+1]-s;
      a[x]+=r;a[x+1]+=s
    }
  }
}

const modes=[],rng=random(8372);
for(let z=-13;z<=13;z++)for(let x=-13;x<=13;x++){
  const f=Math.hypot(x,z);
  if(f<2||f>13)continue;
  const k=TAU*f/period;
  modes.push({x:x/f,z:z/f,omega:Math.sqrt(9.81*k),phase:TAU*rng(),
    gain:(.5+rng())*.042/f,peak:9.81/k,
    i:2*((z&31)*N+(x&31)),j:2*((-z&31)*N+(-x&31))})
}

// Pack both horizontal slopes into the real and imaginary components.
// Opposite frequencies produce a travelling cosine along each wave axis.
export function spectrum(t,a=new Float32Array(N*N*2)){
  const wind=windAt(t);
  a.fill(0);
  for(const m of modes){
    const alignment=(wind.x*m.x+wind.z*m.z)/wind.speed;
    if(alignment<=0)continue;
    const ratio=m.peak/(wind.speed*wind.speed);
    const amp=m.gain*alignment*alignment*Math.exp(-ratio*ratio)*wind.speed/cruiseWind;
    const phase=m.phase-m.omega*t;
    const c=.5*amp*Math.cos(phase),s=.5*amp*Math.sin(phase);
    a[m.i]+=m.x*c-m.z*s;a[m.i+1]+=m.z*c+m.x*s;
    a[m.j]+=m.x*c+m.z*s;a[m.j+1]+=m.z*c-m.x*s
  }
  for(let i=0;i<N;i++)inverseLine(a,2*i*N,2);
  for(let i=0;i<N;i++)inverseLine(a,2*i,2*N);
  return a
}

export class LakeSpectrum{
  constructor(){
    this.data=new Uint8Array(N*N*4);
    const texture=new T.DataTexture(this.data,N,N);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.magFilter=texture.minFilter=T.LinearFilter;
    this.u={chopField:{value:texture},chopMix:{value:-1}};
    this.frame=new Float32Array(N*N*2);
    this.tick=-Infinity;
    this.data.fill(128);texture.needsUpdate=true
  }
  write(t,offset){
    const a=spectrum(t,this.frame);
    for(let i=0;i<a.length;i+=2){
      const j=i*2+offset;
      this.data[j]=Math.max(0,Math.min(255,Math.round(128+550*a[i])));
      this.data[j+1]=Math.max(0,Math.min(255,Math.round(128+550*a[i+1])))
    }
  }
  update(t,enabled){
    if(!enabled){this.u.chopMix.value=-1;return}
    const k=Math.floor(t*rate);
    if(k!==this.tick){
      if(k===this.tick+1){
        for(let i=0;i<this.data.length;i+=4){
          this.data[i]=this.data[i+2];this.data[i+1]=this.data[i+3]
        }
      }else this.write(k/rate,0);
      this.write((k+1)/rate,2);
      this.tick=k;this.u.chopField.value.needsUpdate=true
    }
    this.u.chopMix.value=t*rate-k
  }
}
