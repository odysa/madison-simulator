import * as T from 'three';
import {bough} from './botany.js';
import {fin} from './twig-conifer.js';
import {fitProjections,shootSlope} from './shoot.js';

// A complete LOD 1 crown is a sequence of folded leaves, pairs of pine
// fins and climbing vines. Retain their original order and seeded growth.
// Only touch WASM after the last tree has read the worker's height field.
const stride=20;
const broken=new WeakSet();
// Single synchronous producer in each realm. Take a reusable buffer out
// of the pool while collecting and return it only after the last copy.
let spare;
export function sprayBatch(wasm,trees){
  if(wasm?.spray_mesh&&!broken.has(wasm)&&trees>0&&trees<=128)return new Sprays(wasm,trees)
}
class Sprays{
  constructor(wasm,trees){
    this.wasm=wasm;
    this.count=0;
    this.data=spare??new Float64Array(stride*192*trees);
    spare=null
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
    d[i]=35;
    d[i+1]=p[0];d[i+2]=p[1];d[i+3]=p[2];
    d[i+4]=u[0];d[i+5]=u[1];d[i+6]=u[2];
    d[i+7]=v[0];d[i+8]=v[1];d[i+9]=v[2];
    d[i+10]=f[0];d[i+11]=f[1];d[i+12]=f[2];
    d[i+13]=len;d[i+14]=w;d[i+15]=roll;
    d[i+16]=c[0];d[i+17]=c[1];d[i+18]=c[2];
    d[i+19]=droop
  }
  expand(){
    const {wasm,count,data}=this;
    if(!count||count>32768)return;
    try{
      const ptr=wasm.spray_input(count);
      new Float64Array(wasm.memory.buffer,ptr,count*stride).set(data.subarray(0,count*stride));
      const layout=wasm.spray_mesh(shootSlope),buffer=wasm.memory.buffer;
      const [n,pos,normal,uv,tint,tile,index,bounds]=new Uint32Array(buffer,layout,8);
      if(n<6*count||n>8*count)return;
      const g=new T.BufferGeometry();
      const attribute=(key,addr,size,Type=Float32Array,normalized=false)=>{
        const values=new Type(buffer,addr,n*size).slice();
        g.setAttribute(key,new T.BufferAttribute(values,size,normalized))
      };
      attribute('position',pos,3);
      attribute('normal',normal,3,Int16Array,true);
      attribute('uv',uv,2);
      attribute('tint',tint,3);
      attribute('tile',tile,1);
      const ids=new Uint32Array(buffer,index,12*count);
      g.setIndex(new T.BufferAttribute(n>=65536?ids.slice():new Uint16Array(ids),1));
      const sphere=new Float64Array(buffer,bounds,4);
      g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(sphere),sphere[3]);
      if(data.byteLength<=2*1024*1024)spare=data
      return g
    }catch{broken.add(wasm)}
  }
  // Reuse the commands after a trap. Re-running the growth rules here
  // could read a detached survey if the worker's memory has grown.
  replay(batch){
    const d=this.data,vec=i=>[d[i],d[i+1],d[i+2]];
    for(let i=0;i<this.count*stride;i+=stride){
      if(d[i]===35){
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
