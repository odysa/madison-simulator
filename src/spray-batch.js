import * as T from 'three';
import {bough} from './botany.js';
import {fin,fascicles} from './twig-conifer.js';
import {fitProjections,shootSlope} from './shoot.js';

// A crown is a sequence of folded leaves, pairs of pine fins, close
// tufts and climbing vines. Retain their original order and seeded growth.
// Delay growable WASM allocations until after the last survey read.
const stride=20;
const broken=new WeakSet();
// Single synchronous producer in each realm. Take a reusable buffer out
// of the pool while collecting and return it only after the last copy.
let spare;
export function sprayBatch(wasm,trees,close=false){
  if(wasm?.spray_mesh&&!broken.has(wasm)&&trees>0&&trees<=128)return new Sprays(wasm,trees,close)
}
class Sprays{
  constructor(wasm,trees,close){
    this.close=close;
    this.tile={length:0};this.indices=0;
    this.wasm=wasm;
    this.count=0;
    this.data=spare??new Float64Array(stride*192*trees);
    spare=null
  }
  append(src,n,vertices){
    const end=this.count+n;
    if(end*stride>this.data.length){
      const grown=new Float64Array(Math.max(end*stride,2*this.data.length));
      grown.set(this.data);
      this.data=grown
    }
    this.data.set(src.subarray(0,n*stride),this.count*stride);
    this.count=end;
    this.tile.length+=n*vertices;this.indices+=12*n
  }
  next(){
    const i=this.count++*stride;
    if(i===this.data.length){
      const grown=new Float64Array(i*2);
      grown.set(this.data);
      this.data=grown
    }
    return i
  }
  shoot(p,a,w,t,c,layer,n,fold){
    const i=this.next(),d=this.data;
    this.tile.length+=this.close||layer<60.5||layer>69.5?8:6;this.indices+=12;
    d[i]=layer;
    d[i+1]=p[0];d[i+2]=p[1];d[i+3]=p[2];
    d[i+4]=a[0];d[i+5]=a[1];d[i+6]=a[2];
    d[i+7]=w;d[i+8]=t;
    d[i+9]=c[0];d[i+10]=c[1];d[i+11]=c[2];
    d[i+12]=n[0];d[i+13]=n[1];d[i+14]=n[2];
    d[i+15]=fold
  }
  fin(p,u,v,f,len,w,roll,c,droop){
    const i=this.next(),d=this.data;
    this.tile.length+=6;this.indices+=12;
    d[i]=35;
    d[i+1]=p[0];d[i+2]=p[1];d[i+3]=p[2];
    d[i+4]=u[0];d[i+5]=u[1];d[i+6]=u[2];
    d[i+7]=v[0];d[i+8]=v[1];d[i+9]=v[2];
    d[i+10]=f[0];d[i+11]=f[1];d[i+12]=f[2];
    d[i+13]=len;d[i+14]=w;d[i+15]=roll;
    d[i+16]=c[0];d[i+17]=c[1];d[i+18]=c[2];
    d[i+19]=droop
  }
  tuft(p,u,x,y,len,breadth,c,seed){
    // Same axes as a fin, followed by the seed for all 16 needles.
    this.fin(p,u,x,y,len,breadth,seed,c,0);
    this.data[(this.count-1)*stride]=35.25;
    this.tile.length+=42;this.indices+=36
  }
  lateral(corners,left,right,col,v,tex){
    for(let j=0;j<4;j++){
      const i=this.next(),d=this.data,p=corners[j],n=j===0||j===3?left:right;
      d[i]=-1;d[i+1]=p[0];d[i+2]=p[1];d[i+3]=p[2];
      d[i+4]=n[0];d[i+5]=n[1];d[i+6]=n[2];
      d[i+7]=col[0];d[i+8]=col[1];d[i+9]=col[2];
      d[i+10]=j===0||j===3?0:1;d[i+11]=j<2?v:1;d[i+12]=tex;d[i+13]=j===0?1:0
    }
    this.tile.length+=4;this.indices+=6
  }
  // Match enrollLaterals before quantizing positions or colours. The
  // original paired shoots precede the newly enrolled low branches.
  laterals(tips,first,offset,ground){
    const d=this.data;
    let next=0;
    for(let i=first*stride;i<this.count*stride;i+=stride){
      const layer=d[i];
      if(layer===-1){offset++;continue}
      if(layer>60.5&&layer<69.5){
        const code=layer+.03125;
        if(code%1<.125&&d[i+2]-ground<15.3){
          const variant=6+(Math.floor(code)-61)%3;
          d[i]+=.25-.015625;
          tips.push({variant:variant+(code%1>.0625?6:0),offset,
            root:[d[i+1],d[i+2],d[i+3]],shade:[d[i+9],d[i+10],d[i+11]]})
        }else if(code%1>=.25){
          while(next<tips.length&&!tips[next].root)next++;
          if(tips[next]?.offset===offset){
            if(code%.25>.0625)tips[next].variant+=6;
            next++
          }
        }
      }
      offset+=8
    }
  }
  expand(){
    const {wasm,count,data}=this;
    if(!count||count>32768||this.tile.length>262144)return;
    try{
      const ptr=wasm.spray_input(count);
      new Float64Array(wasm.memory.buffer,ptr,count*stride).set(data.subarray(0,count*stride));
      const layout=this.close?wasm.spray_near(shootSlope):wasm.spray_mesh(shootSlope),buffer=wasm.memory.buffer;
      const g=standMesh(buffer,layout,this.close,this.tile.length,this.indices);
      if(data.byteLength<=2*1024*1024)spare=data
      return g
    }catch{broken.add(wasm)}
  }
  // Reuse the commands after a trap. Re-running the growth rules here
  // could read a detached survey if the worker's memory has grown.
  replay(batch){
    const d=this.data,vec=i=>[d[i],d[i+1],d[i+2]];
    for(let i=0;i<this.count*stride;i+=stride){
      if(d[i]===-1){
        const k=batch.tile.length;
        if(d[i+13])batch.idx.push(k,k+1,k+2,k,k+2,k+3);
        batch.v(vec(i+1),vec(i+4),vec(i+7),d[i+10],d[i+11],d[i+12])
      }else if(d[i]===35.25){
        fascicles(batch,vec(i+1),vec(i+4),vec(i+7),vec(i+10),d[i+13],d[i+14],vec(i+16),d[i+15])
      }else if(d[i]===35){
        fin(batch,vec(i+1),vec(i+4),vec(i+7),vec(i+10),d[i+13],d[i+14],d[i+15],vec(i+16),d[i+19])
      }else{
        const first=batch.tile.length;
        bough(batch,vec(i+1),vec(i+4),d[i+7],d[i+8],vec(i+9),d[i],vec(i+12),d[i+15],true);
        fitProjections(batch,first)
      }
    }
    return batch.geometry()
  }
}

// Both bark and foliage copy their results before another job can grow
// the arena. Typed arrays passed to Three must remain transferable.
export function standMesh(buffer,layout,close,expected,count){
  const [n,pos,normal,uv,tint,tile,index,bounds,indices]=new Uint32Array(buffer,layout,9);
  if(n!==expected||count!==undefined&&count!==indices)throw Error('Incomplete stand mesh');
  const g=new T.BufferGeometry();
  const attribute=(key,addr,size,Type=Float32Array,normalized=false)=>{
    const values=new Type(buffer,addr,n*size).slice();
    g.setAttribute(key,new T.BufferAttribute(values,size,normalized))
  };
  attribute('position',pos,3);
  if(close)attribute('normal',normal,3);
  else attribute('normal',normal,3,Int16Array,true);
  attribute('uv',uv,2);
  attribute('tint',tint,3);
  attribute('tile',tile,1);
  const ids=new Uint32Array(buffer,index,indices);
  g.setIndex(new T.BufferAttribute(n>=65536?ids.slice():new Uint16Array(ids),1));
  const sphere=new Float64Array(buffer,bounds,4);
  g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(sphere),sphere[3]);
  return g
}
