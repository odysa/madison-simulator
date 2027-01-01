// One limb contains at most 15 forks. The shape of each parent branch
// still comes from the original scaffold and the ground under this tree.
// Use a fixed-size Rust scratchpad so this stage cannot grow the survey
// buffer. The pending JS numbers also survive an interrupted limb.
import {addTip} from './near-canopy.js';

const broken=new WeakSet(),views=new WeakMap();
const stride=20;
function view(wasm){
  const old=views.get(wasm);
  if(old?.memory===wasm.memory.buffer)return old;
  const layout=wasm.bud_input(),memory=wasm.memory.buffer;
  const [header,input,output,detail]=new Uint32Array(memory,layout,4);
  const result={memory,header:new Float64Array(memory,header,24),input:new Float64Array(memory,input,15*stride),
    output:new Float64Array(memory,output,60*stride),detail:new Float64Array(memory,detail,60*6)};
  views.set(wasm,result);
  return result
}
export function buds(crown,frame,near,close,crop,layered,maturity,primary,tips,world){
  const {wasm}=crown;
  const {s,species,Y,h,W,form,clipped,trail,nx,nz,walk}=frame;
  if(!wasm?.bud_grow||broken.has(wasm)||!Number.isSafeInteger(s)||s<0)return;
  const jobs=new Float64Array(15*stride);
  // Roots use 24 small() draws, then each scar uses another one.
  let seed=(s+9866+Math.imul(24+s%3,0x6d2b79f5))>>>0;
  let count=0;
  function write(i,p){
    jobs[i]=p[0];jobs[i+1]=p[1];jobs[i+2]=p[2]
  }
  return {
    fork(tip,p,joint,base,normal,shade,d,growth,season){
      const i=count++*stride;
      write(i,tip);write(i+3,p);write(i+6,joint);write(i+9,base);write(i+12,normal);
      jobs[i+15]=shade;jobs[i+16]=d;jobs[i+17]=growth;jobs[i+18]=season
    },
    flush(f,sunward,flush,fallback){
      const survey=world.elevation,shared=survey?.buffer===wasm.memory.buffer;
      const addr=shared?survey.byteOffset:0,size=shared?survey.length:0;
      const first=crown.count,vertices=crown.tile.length,indices=crown.indices,nt=tips.length;
      try{
        const {header,input,output,detail}=view(wasm);
        header[0]=Y;header[1]=h;header[2]=W;header[3]=maturity;header[4]=form;header[5]=species;
        header[6]=primary[0];header[7]=primary[1];header[8]=primary[2];header[9]=clipped;
        header[10]=near;header[11]=close;header[12]=crop;header[13]=layered;
        header[14]=trail?.x;header[15]=trail?.y;header[16]=trail?.z;header[17]=nx;header[18]=nz;
        header[19]=walk??NaN;header[20]=f;header[21]=sunward;header[22]=flush;
        input.set(jobs);
        const n=wasm.bud_grow(count,seed);
        if(!n||n>count*4||!header.length)throw Error('Invalid twig output');
        const step=close?8:6;
        crown.append(output,n,step);
        if(close)for(let i=0;i<n;i++){
          const j=i*6,k=i*stride,pair=detail[j],width=detail[j+5];
          if(pair<0&&!width)continue;
          const p=[output[k+1],output[k+2],output[k+3]];
          const color=[output[k+9],output[k+10],output[k+11]];
          if(pair>=0)tips.push({offset:vertices+i*8,root:p,shade:color,variant:pair});
          if(width)addTip(tips,p,[detail[j+2],detail[j+3],detail[j+4]],width,
            output[k+8]+.732,color.map(c=>c*1.061),detail[j+1])
        }
        seed=header[23];
        count=0;
        return true
      }catch{
        if(shared&&survey.buffer!==wasm.memory.buffer)world.elevation=new Int16Array(wasm.memory.buffer,addr,size);
        broken.add(wasm);
        crown.count=first;crown.tile.length=vertices;crown.indices=indices;tips.length=nt;
        fallback(seed,jobs,count);
        return false
      }
    }
  }
}
