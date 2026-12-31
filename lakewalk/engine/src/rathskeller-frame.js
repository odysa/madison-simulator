import {Walkable,pi,turn,pose,floor} from './rathskeller-plan.js';

export const plaster=0, oak=1, oakY=2, pewter=3, terrazzo=4, cork=5, linen=6, leather=7,
  ceramic=8, brass=9, paint=10, panel=11, walnut=12, ceiling=13, print=14, stone=15,
  lead=16, enamel=17, steel=18, felt=19, art=20, glass=21, outside=22, white=23,
  lampshade=24, hot=25, lightBox=26, printedGlass=27, tile=28, bench=29, walnutY=30,
  board=31, fabric=32, matte=33, iron=34, stripe=35, smoke=36, porcelain=37, brick=38, pattern=39;
export const tints={
  wash:0xc98951,band:0xd59956,seal:0xe4c087,cream:0xece2bf,panel:0x782f29,base:0x4c3029,
  floor:0xb9baa7,coal:0x2c2321,ink:0x392526,pipe:0x544744,frame:0x57402e,seat:0x7d492b,
  golden:0xb27642,metal:0xab8750,lead:0x5f5c51,oyster:0xefe1cb,red:0xa13724
};

export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const len=(a,b)=>{
  const x=a[0]-b[0],y=a[1]-b[1],z=a[2]-b[2];
  return Math.sqrt(x*x+y*y+z*z)
};
export const unit=n=>{
  const k=Math.sqrt(n[0]**2+n[1]**2+n[2]**2)||1;
  return [n[0]/k,n[1]/k,n[2]/k]
};
export const crossed=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const added=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
export function shade(c,f){
  return Math.min(255,(c>>16)*f+.5|0)<<16 | Math.min(255,(c>>8&255)*f+.5|0)<<8 | Math.min(255,(c&255)*f+.5|0)
}

// One independently lit chart per face. Most small curved details only
// need a single sample across, while flat surfaces use about 2–5 cm per
// texel. Assign rows in insertion order so an offline light bake is reused
// in both render qualities. Sample at texel centres without mipmapping.
const LIGHT_WIDTH=2048;
const scale=[18,14,14,10,32,12,10,12,9,9,15,12,13,8,11,13,8,13,9,16,16,0,0,0,0,0,0,0,16,15,12,20,10,9,7,9,6,8,11,9];
function extent(len,q){
  const n=Math.round(len*100000)/100000;
  return n<.052?1:n<.186?2:Math.round(n*q+.00001)+1
}
class Charts{
  constructor(){
    this.height=1;
    this.rows=[];
    this.samples=0;this.large=[];
  }
  take(w,h,target,k,vertices){
    const flip=w<h;
    if(flip)[h,w]=[w,h];
    this.samples+=w*h;
    if(h>8){
      this.large.push([w,h,target,k,target.faces?.length,vertices]);
      return [0,0,w-1,h-1,flip]
    }
    let r=this.rows[h];
    if(!r||r.x+w>LIGHT_WIDTH){
      r=this.rows[h]={x:0,y:this.height};
      this.height+=h
    }
    const x=r.x,y=r.y;
    r.x+=w;
    return [x,y,w-1,h-1,flip]
  }
  // Place the larger patches in descending height order. Short, wide
  // patches backfill the free space at the end of each existing row.
  complete(){
    this.large.sort((a,b)=>b[1]-a[1]||b[0]-a[0]);
    const free=[];
    for(const [w,h,b,k,i,m] of this.large){
      if(w>LIGHT_WIDTH)throw Error('Indoor chart exceeds the atlas');
      let slot=free.find(r=>r.w>=w&&r.h>=h);
      if(!slot){
        slot={x:0,y:this.height,w:LIGHT_WIDTH,h};
        this.height+=h;free.push(slot)
      }
      const {x,y}=slot;
      if(slot.h>h+8)free.push({x,y:y+h,w,h:slot.h-h});
      slot.x+=w;slot.w-=w;
      for(let j=2*k;j<2*k+2*m;j+=2){b.light[j]+=x;b.light[j+1]+=y}
      if(b.faces)b.faces[i+2]=(x<<16)+y
    }
    this.large.length=0
  }
}

// Reuse one typed construction buffer as the pages are built. Keeping
// every intermediate number as a boxed JS value was much more expensive
// than copying out each finished page, especially in mobile browsers.
const channels=[
  ['xyz',Float32Array,3],['norm',Int8Array,3],['tex',Float32Array,2],
  ['light',Uint16Array,2],['finish',Uint8Array,4],['idx',Uint32Array,1.5]
];
function buffer(limit=90112,prior=null){
  const out={limit};
  for(const [key,Type,width] of channels){
    const array=out[key]=new Type(limit*width);
    if(prior)array.set(prior[key])
  }
  return out
}
function normalOf(a,b,d){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
  const u=d[0]-a[0],v=d[1]-a[1],w=d[2]-a[2];
  return unit([y*w-z*v,z*u-x*w,x*v-y*u])
}
const lines=(x,y,w,h)=>[x,y,x+w,y,x+w,y+h,x,y+h];

export class Workshop{
  constructor(bake=false){
    this.stage=new Walkable();this.bake=bake;
    this.scratch=buffer();
    this.density=scale.slice();
    this.pages=[];this.charts=new Charts();
    this.seats=[];this.lamps=[];this.spots=[];this.fires=[];this.panes=[];
    this.origin=[0,0,0];this.c=1;this.s=this.a=0;
  }
  batch(label){
    this.flush();
    this.target={...this.scratch,label,vertices:0,indices:0};
    if(this.bake)this.target.faces=[]
  }
  flush(){
    const b=this.target;
    if(!b)return;
    for(const [key,,width] of channels){
      const keep=key==='idx'?b.indices:b.vertices*width;
      b[key]=key==='idx'&&b.vertices<65536?
        new Uint16Array(b.idx.subarray(0,keep)):b[key].slice(0,keep)
    }
    if(this.bake)b.faces=new Uint32Array(b.faces);
    this.pages.push(b);
    this.target=null
  }
  end(){
    if(this.panes.length){
      this.batch('windows');
      for(const [x,y,z,a,w,h] of this.panes){
        this.at(x,y,z,a,()=>this.face(0,0,0,w,h,0xe2f3ff,glass,[-w*.5,-h*.5,w,h]))
      }
      this.panes.length=0
    }
    this.flush();
    this.scratch=null;
    this.charts.complete();
    this.size=[LIGHT_WIDTH,this.charts.height];
    return this
  }
  point(x,y,z){
    const [u,v,w]=this.origin;
    return [u+x*this.c-z*this.s,v+y,w+x*this.s+z*this.c]
  }
  at(x,y,z,a,func){
    const o=this.origin,A=this.a,c=this.c,s=this.s;
    this.origin=this.point(x,y,z);this.a+=a;
    if(a){this.c=Math.cos(this.a);this.s=Math.sin(this.a)}
    func(this);
    this.origin=o;this.a=A;this.c=c;this.s=s
  }
  side(x,z,a,func){this.at(x,0,z,a,func)}
  along(x,z,u,v,func){
    const w=Math.hypot(u-x,v-z);
    this.at((x+u)*.5,0,(z+v)*.5,Math.atan2(v-z,u-x),()=>func(w,this))
  }
  block(x,z,w,d,round=0){
    const p=this.point(x,0,z);
    this.stage.obstacle(p[0],p[2],w,d,this.a,round)
  }
  post(x,z,r){this.block(x,z,0,0,r)}
  // Single-chair coordinates are measured from the seat top. The back
  // is at local +z, so an occupant faces the negative local z direction.
  seat(h,table,room){
    const [x,y,z]=this.origin;
    this.seats.push({...pose(x,z,this.a*180/pi),y:floor+y+h,tableY:floor+y+table,room})
  }
  window(x,y,z,w,h){
    this.panes.push([...this.point(x,y,z),this.a,w,h]);
    this.block(x,z,w,.089)
  }
  lamp(x,y,z,power,color=0xffc484,radius=.09,kind=0,fall=7,axis=[0,-1,0]){
    const [u,v,w]=axis;
    this.lamps.push([...this.point(x,y,z),power,color,radius,kind,fall,u*this.c-w*this.s,v,w*this.c+u*this.s])
  }
  halo(x,y,z,r,color=0xffac76,strength=.15){
    this.spots.push([...this.point(x,y,z),r,color,strength])
  }
  vertex(p,n,color,f,u,v,x,y){
    const b=this.target,o=this.origin,i=b.vertices++,k=3*i;
    b.xyz[k]=o[0]+p[0]*this.c-p[2]*this.s;
    b.xyz[k+1]=o[1]+p[1];
    b.xyz[k+2]=o[2]+p[2]*this.c+p[0]*this.s;
    b.norm[k]=Math.round(127*(n[0]*this.c-n[2]*this.s));
    b.norm[k+1]=Math.round(127*n[1]);
    b.norm[k+2]=Math.round(127*(n[2]*this.c+n[0]*this.s));
    b.light[2*i]=x;b.light[2*i+1]=y;
    b.tex[2*i]=u;b.tex[2*i+1]=v;
    b.finish[4*i]=color>>16;b.finish[4*i+1]=color>>8&255;
    b.finish[4*i+2]=color&255;b.finish[4*i+3]=f
  }
  // Local metre UVs can be replaced by an atlas rectangle or an explicit
  // four-corner unwrap. The baked coordinates remain independent of both.
  quad(a,b,c,d,color,f=plaster,uv,normals){
    const B=this.target,k=B.vertices;
    if(k+4>B.limit){
      this.scratch=buffer(B.limit*2,B);
      Object.assign(B,this.scratch)
    }
    const triangle=!d;
    if(triangle)d=c;
    const W=Math.max(len(a,b),triangle?0:len(d,c)),H=Math.max(len(a,d),len(b,c)),q=this.density[f];
    const [x,y,w,h,flip]=q?this.charts.take(extent(W,q),extent(H,q),B,k,triangle?3:4):[0,0,0,0,false];
    let N;
    if(!normals)N=normalOf(a,b,d);
    else if(typeof normals[0]==='number')N=normals;
    if(!uv)uv=lines(0,0,W,H);
    else if(uv.length===4)uv=lines(...uv);
    this.vertex(a,N||normals[0],color,f,uv[0],uv[1],x,y);
    this.vertex(b,N||normals[1],color,f,uv[2],uv[3],flip?x:x+w,flip?y+h:y);
    this.vertex(c,N||normals[2],color,f,uv[4],uv[5],x+w,y+h);
    B.idx[B.indices++]=k;B.idx[B.indices++]=k+1;B.idx[B.indices++]=k+2;
    if(!triangle){
      this.vertex(d,N||normals[3],color,f,uv[6],uv[7],flip?x+w:x,flip?y:y+h);
      B.idx[B.indices++]=k;B.idx[B.indices++]=k+2;B.idx[B.indices++]=k+3
    }
    if(this.bake)B.faces.push(k,triangle?3:4,(x<<16)+y,(w<<16)+h,flip?1:0)
  }
  tri(a,b,c,color,f,uv,n){this.quad(a,b,c,null,color,f,uv,n)}
  face(x,y,z,w,h,c,f,uv){
    const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5;
    this.quad([l,b,z],[r,b,z],[r,t,z],[l,t,z],c,f,uv||[l,b,w,h])
  }
  flat(x,y,z,w,d,c,f,uv){
    const l=x-w*.5,r=x+w*.5,a=z-d*.5,b=z+d*.5;
    this.quad([l,y,b],[r,y,b],[r,y,a],[l,y,a],c,f,uv||[l,-b,w,d])
  }
  box(x,y,z,w,h,d,c,f=plaster,open=0){
    const l=x-w*.5,r=x+w*.5,n=z-d*.5,a=z+d*.5,b=y-h*.5,t=y+h*.5;
    const p=[l,b,a],q=[r,b,a],u=[r,t,a],v=[l,t,a],P=[l,b,n],Q=[r,b,n],U=[r,t,n],V=[l,t,n];
    if(!(open&1))this.quad(p,q,u,v,c,f,[l,b,w,h]);
    if(!(open&2))this.quad(Q,P,V,U,c,f,[-r,b,w,h]);
    if(!(open&4))this.quad(P,p,v,V,c,f,[n,b,d,h]);
    if(!(open&8))this.quad(q,Q,U,u,c,f,[-a,b,d,h]);
    if(!(open&16))this.quad(v,u,U,V,c,f,[l,-a,w,d]);
    if(!(open&32))this.quad(P,Q,q,p,c,f,[l,n,w,d])
  }
  tube(a,b,r,s,c,f=brass,count=6,caps=false){
    const axis=unit(sub(b,a)),u=unit(crossed(axis,Math.abs(axis[1])>.99?[0,0,1]:[0,1,0])),v=crossed(axis,u);
    const h=len(a,b),k=(r-s)/h,l=turn/count*r;
    let p=added(a,u,r),q=added(b,u,s),n=unit(added(u,axis,k));
    for(let i=1;i<=count;i++){
      const t=i*turn/count,x=Math.cos(t),y=Math.sin(t),w=[u[0]*x+v[0]*y,u[1]*x+v[1]*y,u[2]*x+v[2]*y];
      const P=added(a,w,r),Q=added(b,w,s),N=unit(added(w,axis,k));
      this.quad(p,P,Q,q,c,f,[l*(i-1),0,l,h],[n,N,N,n]);
      if(caps){
        this.tri(a,P,p,c,f);
        this.tri(b,q,Q,c,f)
      }
      p=P;q=Q;n=N
    }
  }
  rod(a,b,r,c,f=brass,n=6,caps=false){this.tube(a,b,r,r,c,f,n,caps)}
  cyl(x,y,z,r,h,c,f=brass,n=8,caps=true){
    this.rod([x,y-h*.5,z],[x,y+h*.5,z],r,c,f,n,caps)
  }
  // A turned profile with continuous normals around its circumference.
  // Its last two optional fields replace the finish for this band.
  lathe(x,z,profile,color,f=brass,n=10,a0=0,a1=turn){
    for(let j=1;j<profile.length;j++){
      const [lo,r]=profile[j-1],[hi,s,c=color,g=f]=profile[j];
      const h=hi-lo,t=r-s;
      const point=(y,d,a)=>[x+d*Math.sin(a),y,z+d*Math.cos(a)];
      const normal=a=>unit([h*Math.sin(a),t,h*Math.cos(a)]);
      for(let i=0;i<n;i++){
        const a=a0+i*(a1-a0)/n,b=a0+(i+1)*(a1-a0)/n,p=point(lo,r,a),q=point(lo,r,b),
          P=point(hi,s,a),Q=point(hi,s,b),A=normal(a),B=normal(b);
        const uv=[a*r,lo,b*r,lo,b*s,hi,a*s,hi];
        if(!s)this.tri(p,q,P,c,g,uv,[A,B,A]);
        else if(!r){
          // Encode radius on the untextured white diffuser discs. This
          // keeps the luminous core and shaded rim independent of scale.
          const disk=lo===hi&&g===white;
          this.tri(p,Q,P,c,g,[0,disk?-8:lo,b*s,disk?-9:hi,a*s,disk?-9:hi],[A,B,A])
        }
        else this.quad(p,q,Q,P,c,g,uv,[A,B,B,A])
      }
    }
  }
}

// A shallow circular lid or a curved seat. Preserve continuous wood grain
// or let the caller choose a square from the print atlas for its surface.
export function lid(m,x,y,z,r,c,f=oak,n=18,depth=r,uv){
  const at=t=>[x+r*Math.sin(t),y,z+depth*Math.cos(t)];
  const u=p=>uv?[uv[0]+uv[2]*(.5+(p[0]-x)/(2*r)),uv[1]+uv[3]*(.5-(p[2]-z)/(2*depth))]:[p[0],-p[2]];
  const a=[x,y,z];
  for(let i=0;i<n;i++){
    const b=at(i*turn/n),d=at((i+1)*turn/n);
    m.tri(a,b,d,c,f,[...u(a),...u(b),...u(d)])
  }
}
