// Offline garment construction. Work in millimetres in the exported
// A-pose. Positions go back to the same metre streams as the FBX source.
// New cloth sits in the body's material group so it never adds a draw.
import {Vector3,Quaternion} from 'three';

const {round,max,min,hypot,sin,cos,PI}=Math;
export const tau=2*PI;
export const mix=(a,b,t)=>a+(b-a)*t;
export const clip=(x,lo=0,hi=1)=>min(hi,max(lo,x));
export function ease(a,b,v){
  const t=clip((v-a)/(b-a));
  return t*t*(3-2*t)
}
export function curve(points,x){
  for(let i=1;i<points.length;i++)if(x<points[i][0]){
    const [x0,a]=points[i-1],[x1,b]=points[i];
    return mix(a,b,clip((x-x0)/(x1-x0)))
  }
  return points.at(-1)[1]
}
export function tint(rgb,k=1){
  const c=Array.isArray(rgb)?rgb:[rgb>>16,(rgb>>8)&255,rgb&255];
  return [c[0]*k,c[1]*k,c[2]*k]
}
export function blend(a,b,t){
  a=tint(a);b=tint(b);
  return a.map((v,i)=>mix(v,b[i],t))
}
// Only body vertices use these values. They occupy the expression
// stream, which is otherwise unused below the head. Knit and weave UVs
// are expressed in fabric metres to preserve the size of a stitch.
export const weave=Object.freeze({knit:1,canvas:2,cord:3,trim:4,zip:5,metal:6});

function unit(n){
  const m=hypot(...n);
  if(!(m>.0000001))throw Error('Missing fabric normal');
  return n.map(c=>c/m)
}
const byte=x=>round(clip(x,0,255));
export class Garment{
  constructor(source){
    const {id,joints,geometry}=source;
    this.id=id;this.female=id[0]==='f';
    this.J=Object.fromEntries(Object.entries(joints).map(([k,values])=>[k,values.map(x=>1000*x)]));
    const {position:p,normal,uv,region,weights,jointIds,mimic}=geometry.attributes;
    this.v=Array.from({length:p.count},(_,i)=>{
      const read=attr=>Array.from({length:attr.itemSize},(_,j)=>attr.array[i*attr.itemSize+j]);
      const point=read(p).map(c=>1000*c);
      return {p:point,original:point.slice(),n:read(normal).map(v=>v/127),
        uv:read(uv),r:region.getX(i),j:read(jointIds),w:read(weights),m:read(mimic)}
    });
    this.tris=Array.from(geometry.index.array);
    this.original=this.v.length;
    this.markEyes()
  }
  // The two corneas are separate islands. Identify them by connectivity
  // rather than assuming identical UV locations across all thirteen heads.
  markEyes(){
    const {v,tris,J}=this;
    const parents=v.map((_,i)=>i);
    const top=i=>parents[i]===i?i:parents[i]=top(parents[i]);
    for(let i=0;i<tris.length;i+=3){
      const a=tris[i];
      if(v[a].r!==1)continue;
      parents[top(tris[i+1])]=top(a);
      parents[top(tris[i+2])]=top(a)
    }
    const groups=new Map();
    for(let i=0;i<v.length;i++)if(v[i].r===1){
      const key=top(i);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(v[i])
    }
    const [x,y,z]=J.REye;
    let eyes=0;
    for(const vertices of groups.values()){
      if(vertices.length<30||vertices.length>120)continue;
      if(!vertices.every(({p})=>hypot(Math.abs(p[0])-Math.abs(x),p[1]-y,p[2]-z)<21))continue;
      // No eyelid, jaw or brow deformation should reach the eyeball.
      // The simultaneous jaw and brow maximum tags this otherwise rigid
      // island unambiguously. The shader handles this before expression.
      for(const eye of vertices)eye.m=[0,0,255,255];
      eyes++
    }
    if(eyes!==2)throw Error(this.id+' eye components '+eyes)
  }
  vertex({p,n,uv=[0,0],color,kind=weave.canvas,bone=1}){
    if(!color||!p.every(Number.isFinite)||!uv.every(Number.isFinite))throw Error('Bad garment point');
    const weights=Array.isArray(bone)?byte(255*bone[2]):255;
    const a=Array.isArray(bone)?bone[0]:bone,b=Array.isArray(bone)?bone[1]:0;
    const j=[a,b,0,0],w=[weights,255-weights,0,0];
    if(w[1]>w[0]){
      j[0]=b;j[1]=a;w[0]=255-weights;w[1]=weights
    }
    this.v.push({p:p.map(x=>round(x*10)*.1),n:unit(n),
      uv:uv.map(x=>round(x*10000)*.0001),r:0,j,w,
      m:[...tint(color).map(byte),128+kind]});
    return this.v.length-1
  }
  // Each profile is a strip of rings. A repeated end vertex allows the
  // cloth to meet at a back seam without a texture interpolation jump.
  loft(sides,rows,point,{closed=true,flip=false}={}){
    const cols=sides+1;
    const coords=[];
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)
      coords.push(point(i/sides,j,i));
    const grid=(i,j)=>coords[clip(j,0,rows-1)*cols+(closed?(i+sides)%sides:clip(i,0,sides))];
    const delta=(a,b)=>new Vector3().fromArray(a.p).sub(new Vector3().fromArray(b.p));
    const start=this.v.length;
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const v=coords[j*cols+i];
      if(!v.n){
        const du=delta(grid(i+1,j),grid(i-1,j));
        const dv=delta(grid(i,j+1),grid(i,j-1));
        v.n=du.cross(dv).multiplyScalar(flip?-1:1).toArray()
      }
      const k=this.vertex(v);
      if(i&&j){
        const a=k-1-cols,b=k-cols,c=k-1;
        if(flip)this.tris.push(a,c,b,c,k,b);
        else this.tris.push(a,b,c,c,b,k)
      }
    }
    return start
  }
  line(path,color,{bone=1,sides=6,kind=weave.cord}={}){
    // Parallel transport the frame as a cord bends over a collar.
    const U=new Vector3(1,0,0),V=new Vector3(),D=new Vector3(),prev=new Vector3();
    const last=new Vector3(),step=new Quaternion();
    let length=0;
    this.loft(sides,path.length,(u,j,i)=>{
      const [x,y,z,r,shade=1]=path[j];
      if(!i){
        D.fromArray(path[min(j+1,path.length-1)]).sub(prev.fromArray(path[max(0,j-1)])).normalize();
        if(j)U.applyQuaternion(step.setFromUnitVectors(last,D));
        else if(Math.abs(U.dot(D))>.986)U.set(0,0,1);
        last.copy(D);
        U.addScaledVector(D,-U.dot(D)).normalize();
        V.crossVectors(D,U).normalize();
        if(j)length+=prev.distanceTo(new Vector3(x,y,z))
      }
      const span=U.clone().multiplyScalar(cos(u*tau)).addScaledVector(V,sin(u*tau));
      const offset=span.clone().multiplyScalar(r);
      return {p:[x+offset.x,y+offset.y,z+offset.z],n:span.toArray(),
        color:tint(color,shade),uv:[u*.001*r*tau,length*.001],kind,bone}
    })
  }
  binary(){
    const {v,tris}=this;
    if(v.length>=65535||tris.length%3)throw Error(this.id+' garment capacity');
    const parts=[];
    const stream=data=>{
      const part=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
      parts.push(part,Buffer.alloc((-part.length)&3))
    };
    stream(Float32Array.from(v.flatMap(p=>p.p.map(x=>x*.001))));
    stream(Int8Array.from(v.flatMap(p=>p.n.map(x=>round(127*clip(x,-1,1))))));
    stream(Float32Array.from(v.flatMap(p=>p.uv)));
    stream(Uint8Array.from(v,p=>p.r));
    for(const k of ['j','w','m'])stream(Uint8Array.from(v.flatMap(p=>p[k])));
    stream(Uint16Array.from(tris));
    return parts
  }
}
