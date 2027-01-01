// Reuse the survey for all sixteen 4 m patches in a High landscape tile.
// Capture exactly which patches can see each street / paving bin. The
// space threshold is a conjunction, so order within this shortlist is free.
import {copySurvey} from './terrain-sample.js';
import {withLawnSite} from './meadow-site.js';
import {reserveMeadow,shadeMeadow} from './grass-field.js';
import {roadMargin,regularBed} from './lawn-ground.js';

const masks=new Map();
function bins(grid,X,Z,visit){
  if(grid.step!==40)throw Error('Unexpected layout');
  const x0=Math.floor((X-2)/40),x1=Math.floor((X+18)/40);
  const z0=Math.floor((Z-2)/40),z1=Math.floor((Z+18)/40);
  masks.clear();
  for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
    const cell=grid.cells.get(i+65536*j);
    if(!cell)continue;
    // The query radius is 3.462 m. Patch centres are even and the
    // survey boundaries are multiples of 40, so the last hit is at 2 m.
    let mask=0;
    for(let a=0;a<4;a++)if(X+4*a>=40*i-4&&X+4*a<40*i+40+4)mask|=15<<4*a;
    let rows=0;
    for(let b=0;b<4;b++)if(Z+4*b>=40*j-4&&Z+4*b<40*j+40+4)rows|=0x1111<<b;
    mask&=rows;
    for(const item of cell)masks.set(item,(masks.get(item)||0)|mask)
  }
  for(const [item,mask] of masks)visit(item,mask);
  masks.clear()
}

function prepare(wasm,w,X,Z){
  const paths=[];
  let words=0;
  function add(p,mask,kind,pad){
    words+=4+p.length;
    paths.push([p,mask,kind,pad])
  }
  bins(w.street,X,Z,([type,width,mat,name,p],mask)=>add(p,mask,0,roadMargin(type,width,mat,name)));
  bins(w.paved,X,Z,(area,mask)=>{
    for(const p of area[1])add(p,mask,1,.013);
    const islands=w.islands.get(area);
    if(islands)for(const rings of islands)for(const p of rings)add(p,mask,1,.013)
  });
  for(const [type,rings] of w.areasGrid.get(X,Z))if(type===5||type===8)add(rings[0],65535,2,.022);
  if(words>131072)throw Error('Large site');
  const addr=wasm.bed_input(words);
  const data=new Float64Array(wasm.memory.buffer,addr,words);
  let k=0;
  for(const [p,mask,kind,pad] of paths){
    data[k++]=mask;data[k++]=kind;data[k++]=pad;data[k++]=p.length;
    data.set(p,k);k+=p.length
  }
}
const broken=new WeakSet();
export function nativeBed(wasm,w,X,Z,size,seed){
  if(!wasm?.bed_build||broken.has(wasm)||size!==16||X%16||Z%16||w.areasGrid?.step!==128||
    !regularBed(X,Z,size)||!copySurvey(wasm,w,X-2,Z-2,size+4))return;
  try{
    prepare(wasm,w,X,Z);
    const ptr=reserveMeadow(wasm,144);
    const n=withLawnSite(w,()=>wasm.bed_build(X,Z,seed),true);
    if(n>144)throw Error('Invalid tuft count');
    if(n)shadeMeadow(wasm,n);
    const next=wasm.bed_seed();
    const memory=wasm.memory.buffer;
    return {
      count:n,next,
      roots:new Float32Array(memory,ptr,n*16),
      colors:new Float32Array(memory,ptr+144*64,n*3)
    }
  }catch{masks.clear();broken.add(wasm)}
}
