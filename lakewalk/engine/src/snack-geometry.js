import * as T from 'three';
import {Batch,rgb,shade,unit,cross,plus,vec} from './mesh.js';

// Author in mm at food scale. Batch stores metres in the camera frame.
// IDs 9–11, 15–17 belong to the paddler's glove, cuff and shell.
export const Surface=Object.freeze({
  paper:1,kraft:2,wrap:3,enamel:4,steel:5,wood:6,glass:7,bead:8,
  ale:12,foam:13,drink:14,
  coffee:18,crema:19,ice:20,fry:21,crisp:22,bread:23,bun:24,sausage:25,
  char:26,barbecue:27,meat:28,cheese:29,tomato:30,leaf:31,pasta:32,
  cream:33,wafer:34,chocolate:35,patty:36,pickle:37,seed:38,sauce:39,
  broth:40,bubble:41,pastry:42,froth:43,crumb:44,fruit:45,onion:46,
  inside:47,glaze:48,linen:49
});
export const Part=Object.freeze({dish:0,right:1,left:2,side:3,float:4,mouthful:5,broth:6});
export const tau=2*Math.PI;
const {cos,sin,abs,max,min}=Math;
export const mix=(a,b,q)=>a+(b-a)*q;
export const clip=(x,a=0,b=1)=>max(a,min(b,x));
export const ease=(a,b,x)=>{const t=clip((x-a)/(b-a));return t*t*(3-2*t)};
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// A continuous field in the ingredient's own local frame. The incommensurate
// waves give crumbs and baked ridges repeatable, non-radial silhouettes.
export function grain(x,y,z){
  return .454*sin(x-.857*y+.612*z)*cos(.647*x+.352*y+.937*z)
    +.282*cos(1.792*y-.171*z+.764*sin(x+z))
    +.169*sin(3.216*x+1.816*y-2.077*z)*cos(.415*x-1.608*y+2.017*z)
    +.097*cos(5.83*z+2.993*y+2.317*x)
}
export class Course extends Batch{
  constructor(seed=8741){
    super();
    this.state=seed;this.frame=null;this.part=0;this.gate=0
  }
  random(a=0,b=1){
    this.state=(Math.imul(1664525,this.state)+1013904223)>>>0;
    return a+(b-a)*this.state/4294967296
  }
  pick(values){return values[Math.floor(this.random(0,values.length))]}
  using(part,make){
    const saved=this.part;this.part=part;make();this.part=saved
  }
  // 1…6 means at least that many portions remain. 7…12 selects the
  // newly exposed face of a partially eaten piece at a specific level.
  when(gate,make){
    const old=this.gate;this.gate=gate;make();this.gate=old
  }
  place(center,rotation,make){
    const old=this.frame;
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation));
    m.setPosition(...center);
    if(old)m.premultiply(old);
    this.frame=m;make();this.frame=old
  }
  v(p,n,k,u,v,id){
    const a=id+64*this.part+512*this.gate;
    this.pos.push(...p);this.ns.push(...n);this.col.push(...k);
    this.uv.push(u,v);this.tile.push(a)
  }
  add(p,n,k,u,v,id){
    let [x,y,z]=p,[a,b,c]=n;
    if(this.frame){
      const t=this.frame.elements;
      [x,y,z]=[t[0]*x+t[4]*y+t[8]*z+t[12],t[1]*x+t[5]*y+t[9]*z+t[13],t[2]*x+t[6]*y+t[10]*z+t[14]];
      [a,b,c]=[t[0]*a+t[4]*b+t[8]*c,t[1]*a+t[5]*b+t[9]*c,t[2]*a+t[6]*b+t[10]*c]
    }
    this.pos.push(x*.001,y*.001,z*.001);this.ns.push(a,b,c);
    this.col.push(...k);this.uv.push(u,v);this.tile.push(id+64*this.part+512*this.gate)
  }
}

// Curved quads with crease-free normals across wrapped seams. Texture
// coordinates default to the unit square, or may carry local measurements.
export function surface(m,rows,cols,color,id,fn,wrap=true,flip=false){
  const start=m.tile.length,width=cols+1,points=[];
  const base=rgb(color);
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++)points.push(fn(j/cols,i/rows,i,j));
  for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
    const q=i*width+j,p=points[q],tone=p[3]??1;
    const a=points[q-(j?1:wrap?1-cols:0)],b=points[q+(j<cols?1:wrap?1-cols:0)];
    const c=points[i?q-width:q],d=points[i<rows?q+width:q];
    const U=vec(a,b),V=vec(c,d);
    let normal=unit(flip?cross(U,V):cross(V,U));
    if(!normal[0]&&!normal[1]&&!normal[2])normal=[0,1,0];
    m.add(p,normal,Array.isArray(tone)?tone:tone===1?base:shade(base,tone),p[4]??j/cols,p[5]??i/rows,id);
    if(i&&j){
      const k=start+q;
      if(flip)m.idx.push(k-width-1,k-width,k,k-width-1,k,k-1);
      else m.idx.push(k-width-1,k-1,k,k-width-1,k,k-width)
    }
  }
}

// A lathed cross-section, outside bottom to top, optionally returning
// inside the open rim. Profile rows are [height, radius, tint, depth radius].
export function turn(m,x,z,profile,color,id,count=40,shape){
  const r=profile[0][1],lengths=[0];
  for(let i=1;i<profile.length;i++){
    const a=profile[i-1],b=profile[i];
    lengths.push(lengths[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))
  }
  surface(m,profile.length-1,count,color,id,(u,v,i)=>{
    const [y,w,t=1,d=w]=profile[i],a=tau*u;
    const p=[x+max(.004,w)*cos(a),y,z+max(.004,d)*sin(a),t,tau*max(r,w)*u,lengths[i]];
    return shape?shape(p,a,i):p
  })
}
export function bead(m,center,radii,color,id,sides=12,rings=7,bend){
  const [x,y,z]=center,[rx,ry,rz]=radii;
  surface(m,rings,sides,color,id,(u,v)=>{
    const a=tau*u,b=(v-.5)*3.1409,c=cos(b);
    const px=c*cos(a),py=sin(b),pz=c*sin(a);
    const p=[x+rx*px,y+ry*py,z+rz*pz,.88+.12*py];
    return bend?bend(p,px,py,pz,u,v):p
  })
}
export function rim(m,x,y,z,r,wire,color,id,sides=36,rings=6,depth=r){
  surface(m,rings,sides,color,id,(u,v)=>{
    const a=tau*u,h=tau*v;
    return [x+(r+wire*cos(h))*cos(a),y+wire*sin(h),z+(depth+wire*cos(h))*sin(a),.94+.06*sin(h)]
  })
}

// Transport an oval section down a bent centreline. A pair of nearby
// small end radii rounds a sauce ribbon or a piece of pasta.
export function strand(m,points,color,id,sides=8,initial){
  let side=initial,distance=0;
  const rows=points.map((p,i)=>{
    const axis=unit(vec(points[i-1]||p,points[i+1]||p));
    if(!side||abs(dot(side,axis))>.992)side=abs(axis[0])>.89?[0,0,1]:[1,0,0];
    const across=unit(cross(side,axis));
    side=unit(cross(axis,across));
    if(i)distance+=Math.hypot(...vec(points[i-1],p));
    return {p,side,across,distance}
  });
  surface(m,rows.length-1,sides,color,id,(u,v,i)=>{
    const {p,side,across,distance}=rows[i];
    const r=p[3],d=p[4]??r,a=tau*u,q=plus(plus(p,side,r*cos(a)),across,d*sin(a));
    return [...q,p[5]??1,tau*r*u,distance]
  })
}

// A small uneven flake or kernel, inexpensive enough for several hundred
// pieces of breading. Its underside disappears into the parent surface.
export function flake(m,p,n,width,length,height,angle,color,id){
  const ref=abs(n[1])>.94?[0,0,1]:[0,1,0],east=unit(cross(n,ref)),up=cross(n,east);
  const t=plus(east.map(k=>k*cos(angle)),up,sin(angle)),b=cross(n,t);
  const start=m.tile.length;
  for(let j=0;j<5;j++){
    const a=j*tau/5,c=cos(a),s=sin(a);
    const u=plus(plus(p,t,width*c),b,length*s);
    const normal=unit(plus(plus(n,t,c*1.53),b,s*1.13));
    m.add(u,normal,shade(color,.811+.087*s),.5+.5*c,.5+.5*s,id)
  }
  m.add(plus(plus(p,t,.19*width),n,height),unit(plus(n,b,.16)),rgb(color),.53,.486,id);
  for(let i=0;i<5;i++)m.idx.push(start+i,start+(i+1)%5,start+5)
}
