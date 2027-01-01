import {Litter} from './leaf-fall.js';
import {copySurvey} from './terrain-sample.js';

// Emit explicit path and gutter positions, then one compact instruction per
// nearby tree. Rust performs the seeded scatter, occupancy search, ground
// sampling and InstanceBuffer packing. Hold no WASM views while collecting.
const broken=new WeakSet();
let spare;
export function collectLitter(wasm,w,x,z,size,older){
  // The pier apron continues beyond the special waterfront grade.
  if(!wasm?.litter_build||broken.has(wasm)||!(size===8||size===16)||
    x<=149&&x+size>=144&&z+size>=-1&&z<=3.7||
    (older&&(!(older instanceof Float32Array)||older.length%16))||
    !copySurvey(wasm,w,x,z,size))return;
  return new Scatter(wasm,x,z,size,older)
}
class Scatter{
  constructor(wasm,x,z,size,older){
    this.wasm=wasm;this.x=x;this.z=z;this.size=size;this.older=older;
    this.count=0;this.commands=spare??new Float64Array(9*64);spare=null
  }
  store(a,b,c,d,e,f,g,h,j){
    const at=9*this.count++;
    if(at===this.commands.length){
      const grown=new Float64Array(2*at);
      grown.set(this.commands);this.commands=grown
    }
    const p=this.commands;
    p[at]=a;p[at+1]=b;p[at+2]=c;p[at+3]=d;p[at+4]=e;
    p[at+5]=f;p[at+6]=g;p[at+7]=h;p[at+8]=j
  }
  add(w,x,z,a,width,col,species=3,cluster=false){
    this.store(x,z,a,width,col[0],col[1],col[2],species,cluster?1:0)
  }
  tree(x,z,radius,shift,id,species,count,young){
    if(!Number.isSafeInteger(id))this.invalid=true;
    this.store(x,z,radius,shift,id*742+983,species,count,young?1:0,2)
  }
  finish(){
    const {commands,wasm,x,z,size,older,count}=this;
    try{
      const prior=(older?.length??0)/16;
      if(this.invalid||prior>65536||count>16384)return;
      const ptr=wasm.litter_input(count,prior),buffer=wasm.memory.buffer;
      const [input,previous]=new Uint32Array(buffer,ptr,2);
      new Float64Array(buffer,input,count*9).set(commands.subarray(0,count*9));
      if(prior)new Float32Array(buffer,previous,older.length).set(older);
      const layout=wasm.litter_build(x,z,size,this.seed??0,this.seed!==undefined);
      const memory=wasm.memory.buffer;
      const [n,pos,box]=new Uint32Array(memory,layout,3);
      const ground=new Litter();
      if(n){
        const bounds=new Float64Array(memory,box,6);
        ground.bounds.min.fromArray(bounds);
        ground.bounds.max.fromArray(bounds,3);
        ground.buffer=new Float32Array(memory,pos,n*16).slice();
        ground.used=n*16
      }
      return ground
    }catch{broken.add(wasm)}
    finally{if(commands.byteLength<=512*1024)spare=commands}
  }
}
