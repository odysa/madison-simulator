// Drawing helpers of the chrome cruiser, next to those in motorcycle-shape.js.
import {ShapeUtils,Vector2} from 'three';
import {TAU} from './geo.js';
import {rgb,vec,plus,unit,cross} from './mesh.js';
import {shell,block as box,sweep,both,curve,net,whole,steel,lamp,chrome,joints} from './motorcycle-shape.js';
import {cruiser} from './motorcycle-cruiser.js';

export const {wheels,grips}=cruiser;
// Tints. Chrome this bright is polished, a darker one is brushed.
export const polished=0xf0f0ef,brushed=0xc5c6c5,machined=0xcbcccb,oxblood=0x3f1b1a,ink=0x16171a,frame=0x1b1b1d,hide=0x363638;

// Both fork legs are one straight line, two degrees flatter than the steering head.
export const leg=y=>.823-(y-.316)*.6085;

// Fewer points for the far levels. A Shape with `loose` set, in metres, drops
// the points of a profile or an outline that lie closer than that to its line.
const off=(p,a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],l=Math.hypot(u,v);return l>1e-9?Math.abs(u*(p[1]-a[1])-v*(p[0]-a[0]))/l:Math.hypot(p[0]-a[0],p[1]-a[1])};
const slim=(line,by)=>{
  let far=by,k=0;line.forEach((p,i)=>{const d=off(p,line[0],line.at(-1));if(i&&i<line.length-1&&d>far){far=d;k=i}});
  return k?[...slim(line.slice(0,k+1),by),...slim(line.slice(k),by).slice(1)]:[line[0],line.at(-1)]
};
export const rounder=(m,ring)=>{
  if(!m.loose)return ring;
  const k=ring.reduce((k,p,i)=>Math.hypot(p[0]-ring[0][0],p[1]-ring[0][1])>Math.hypot(ring[k][0]-ring[0][0],ring[k][1]-ring[0][1])?i:k,0);
  const out=[...slim(ring.slice(0,k+1),m.loose),...slim([...ring.slice(k),ring[0]],m.loose).slice(1,-1)];
  return out.length>2?out:ring
};
// A flat outline in [z,y] given thickness from x0 to x1. The side at x0 lies
// against the machine and stays open. With `lean` the outer face looks up a
// little, so that chrome there mirrors the sky.
export function solid(m,outline,x0,x1,color,id,{bevel=0,lean=0}={}){
  if(m.loose)bevel=0;
  let ring=rounder(m,outline);const s=Math.sign(x1-x0);
  if(ring.reduce((a,p,i)=>{const q=ring[(i+1)%ring.length];return a+p[0]*q[1]-q[0]*p[1]},0)<0)ring=[...ring].reverse();
  const n=ring.length,way=(p,q)=>{const a=q[0]-p[0],b=q[1]-p[1],l=Math.hypot(a,b);return [b/l,-a/l]};
  const small=ring.map((p,i)=>{const a=way(ring[(i+n-1)%n],p),b=way(p,ring[(i+1)%n]),k=bevel/Math.max(.35,1+a[0]*b[0]+a[1]*b[1]);return [p[0]-(a[0]+b[0])*k,p[1]-(a[1]+b[1])*k]});
  const layers=[[ring,x0],...(bevel?[[ring,x1-s*bevel]]:[]),[small,x1]],top=(layers.length-1)*n,turn=f=>s>0?[...f].reverse():f,faces=[];
  for(const f of ShapeUtils.triangulateShape(small.map(p=>new Vector2(...p)),[])){
    const [a,b,c]=f.map(i=>small[i]),up=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])>0;
    faces.push(turn(up?f:[...f].reverse()).map(i=>i+top))
  }
  for(let k=0;k<top;k+=n)for(let i=0;i<n;i++){const j=(i+1)%n;faces.push(s>0?[k+i,k+i+n,k+j+n,k+j]:[k+j,k+j+n,k+i+n,k+i])}
  const mid=ring.reduce((a,p)=>a+p[1]/n,0);
  shell(m,layers.flatMap(([r,x],i)=>r.map(([z,y])=>[i?x-s*lean*(y-mid):x,y,z])),faces,color,id,{crease:.4})
}
// A pillow: an outline whose edge rolls over in steps of [inward, x].
export function pillow(m,ring,x0,steps,color,id,lean=0){
  const n=ring.length,mid=ring.reduce((a,p)=>a+p[1]/n,0),turn=Math.sign(ring.reduce((a,p,i)=>{const q=ring[(i+1)%n];return a+p[0]*q[1]-q[0]*p[1]},0));
  const way=(p,q)=>{const a=q[0]-p[0],b=q[1]-p[1],l=Math.hypot(a,b)*turn;return [b/l,-a/l]},s=Math.sign(steps[0][1]-x0);
  const inset=k=>ring.map((p,i)=>{const a=way(ring[(i+n-1)%n],p),b=way(p,ring[(i+1)%n]),t=k/Math.max(.5,1+a[0]*b[0]+a[1]*b[1]);return [p[0]-(a[0]+b[0])*t,p[1]-(a[1]+b[1])*t]});
  const rings=[[0,x0],...(m.loose?steps.filter((_,i)=>i%2===0).slice(0,2):steps)].map(([k,x],i)=>inset(k).map(([z,y])=>[i?x-s*lean*(y-mid):x,y,z])),top=rings.at(-1),o=(rings.length-1)*n,faces=[];
  for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){const k=(j+1)%n;faces.push([(i-1)*n+j,(i-1)*n+k,i*n+k,i*n+j])}
  for(const f of ShapeUtils.triangulateShape(top.map(p=>new Vector2(p[2],p[1])),[]))faces.push(f.map(i=>i+o));
  shell(m,rings.flat(),faces,color,id,{crease:1.25,about:[x0,mid,ring.reduce((a,p)=>a+p[0]/n,0)]})
}
export const block=(m,at,size,tilt,color,id,cut=0)=>box(m,at,size,tilt,color,id,m.loose?0:cut);

// A profile of [radius, height, tone, surface] turned about any axis. Going up
// it faces outward, going in it faces along the axis. A row given twice makes a
// crisp edge. u runs round the axis and v is the radius, like spun().
export function turned(m,at,axis,rows,n,color,id){
  if(m.loose)rows=slim(rows,m.loose);
  const up=unit(axis),x=unit(cross(up,Math.abs(up[1])>.9?[0,0,1]:[0,1,0])),z=cross(x,up),dye=rgb(color),first=m.tile.length,k=rows.length;
  const slope=rows.map((_,j)=>{
    const p=rows[Math.max(0,j-1)],q=rows[Math.min(k-1,j+1)],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1;
    return [(q[1]-p[1])/l,(p[0]-q[0])/l]
  });
  for(let i=0;i<=n;i++){
    const a=TAU*i/n,out=plus(x.map(v=>v*Math.cos(a)),z,Math.sin(a));
    rows.forEach(([r,h,tone=1,own=id],j)=>{
      const [c,s]=slope[j];
      m.v(plus(plus(at,up,h),out,r),plus(out.map(v=>v*c),up,s),tone===1?dye:dye.map(v=>v*tone),i/n,r,own);
      if(!i||!j)return;
      const [q,g]=rows[j-1],b=first+i*k+j,o=b-k;
      if(q===r&&g===h)return;
      if(q)m.idx.push(o-1,o,b-1);
      if(r)m.idx.push(o,b,b-1)
    })
  }
}
// The round face of a lamp, slightly domed. u and v go across it, from the
// rider's right to the left and from the bottom up.
export function lens(m,at,out,r,n,color,dome=.1,id=lamp){
  const rings=dome&&n>9?[[1,0],[.55,.72]]:[[1,0]],first=m.tile.length,dye=rgb(color),z=unit(out),x=unit(cross([0,1,0],z)).map(v=>v*Math.sign(z[2]||1)),y=[0,z[2],-z[1]].map(v=>v*Math.sign(z[2]||1));
  const add=(a,q,h)=>{
    const c=Math.cos(a)*q,s=Math.sin(a)*q,side=plus(x.map(v=>v*c),y,s);
    m.v(plus(plus(at,side,r),z,h*dome*r),unit(plus(z,side,2*dome)),dye,.5+c/2,.5+s/2,id)
  };
  for(const [q,h] of rings)for(let i=0;i<n;i++)add(TAU*i/n,q,h);
  add(0,0,1);
  const mid=m.tile.length-1,turn=z[2]>0?(a,b,c)=>m.idx.push(a,b,c):(a,b,c)=>m.idx.push(a,c,b);
  for(let i=0;i<n;i++){
    const j=(i+1)%n,last=first+(rings.length-1)*n;
    if(rings.length>1){turn(first+i,first+j,first+n+j);turn(first+i,first+n+j,first+n+i)}
    turn(last+i,last+j,mid)
  }
}
// Head of a bolt that faces along `out`.
export function bolt(m,at,out,r,n=6,color=0xc9cdcf,id=steel){
  const up=unit(out),x=unit(cross(up,Math.abs(up[1])>.9?[0,0,1]:[0,1,0])),z=cross(x,up),at_=i=>plus(plus(at,x,r*Math.cos(i*TAU/n)),z,r*Math.sin(i*TAU/n));
  shell(m,Array.from({length:n},(_,i)=>at_(i)),[Array.from({length:n},(_,i)=>i)],color,id,{about:plus(at,up,-1)})
}
// Outline of a bar with round ends in [z,y]: middle, half length, half width
// and the way it points, as an angle from +z up.
export const capsule=([z,y],long,wide,turn,k=3)=>[0,1].flatMap(e=>Array.from({length:k+1},(_,i)=>{
  const a=Math.PI*(e+i/k-.5),u=(e?-1:1)*(long-wide)+wide*Math.cos(a),v=wide*Math.sin(a),c=Math.cos(turn),s=Math.sin(turn);
  return [z+u*c-v*s,y+u*s+v*c]
}));
// Outline of a rectangle with round corners: half width, half height, corner.
export const oblong=([w,h,c],[ox,oy]=[0,0])=>[[w-c,h],[w-c*.29,h-c*.29],[w,h-c],[w,c-h],[w-c*.29,c*.29-h],[w-c,-h],[c-w,-h],[c*.29-w,c*.29-h],[-w,c-h],[-w,h-c],[c*.29-w,h-c*.29],[c-w,h]].map(([a,b])=>[a+ox,b+oy]);

// Closed rings of points joined into one body, with a crease angle of its own.
// `ends` closes both ends (2), only the last one (1) or none (0).
export function loftRings(m,rings,color,id,crease=.75,ends=2){
  const n=rings[0].length,points=rings.flat(),faces=[];
  for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){const k=(j+1)%n;faces.push([(i-1)*n+j,(i-1)*n+k,i*n+k,i*n+j])}
  if(ends)faces.push(rings[0].map((_,j)=>points.length-n+j));if(ends>1)faces.push(rings[0].map((_,j)=>j));
  shell(m,points,faces,color,id,{crease,about:points.reduce((s,p)=>plus(s,p,1/points.length),[0,0,0])})
}

// A round tire. Half its cross-section as [from the middle, radius]. v is the
// share of the radius, which the shader needs for the tread.
export function tire(m,{y,z,r},half,n,color=0x26262a,id=18){
  const from=m.tile.length,rows=[...half.slice(1).reverse().map(([x,q])=>[q,-x]),...half.map(([x,q])=>[q,x])];
  turned(m,[0,y,z],[1,0,0],rows,n,color,id);
  for(let i=from;i<m.tile.length;i++)m.uv[2*i+1]/=r
}
export {shell,sweep,both,curve,net,whole,vec,plus,unit,cross,TAU,chrome,joints};
