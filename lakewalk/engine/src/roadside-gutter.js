import {random} from './geo.js';
import {shade} from './mesh.js';
import {finish} from './roadside-material.js';

// Interpolate on the same diagonal as the two triangles of a curb band.
// On a steep grade even a small item placed relative to the ground mesh
// alone can poke through a separate cast-concrete slab.
function band(A,B,j,length){
  const a=A[j],b=B[j],c=B[j+1],d=A[j+1];
  return (along,across,up=0)=>{
    const x=.5+along/length,t=across;
    const u=Math.min(x,t),v=x-u,w=t-u,s=1-u-v-w;
    return [s*a[0]+v*b[0]+u*c[0]+w*d[0],
      s*a[1]+v*b[1]+u*c[1]+w*d[1]+up,s*a[2]+v*b[2]+u*c[2]+w*d[2]]
  }
}

// Madison inlets have a cast-iron saddle inset into the curb and a dark
// opening through the riser. Several also have a slotted gutter grate.
export function inlet(m,drain){
  const {A,B,length,nx,nz}=drain;
  const channel=band(A,B,1,length),riser=band(A,B,3,length);
  const lip=band(A,B,4,length),cap=band(A,B,5,length);
  const up=[0,1,0],face=[-nx,.257,-nz],trim=[-.72*nx,.71,-.72*nz];
  const width=.406;
  const mouth=(s,t)=>{
    const q=riser(s,t);
    q[0]-=nx*.0047;q[2]-=nz*.0047;
    return q
  };
  const top=(s,t)=>{
    const q=lip(s,t,.0037);
    q[0]-=nx*.002;q[2]-=nz*.002;
    return q
  };
  m.quad(mouth(-width,.01),mouth(width,.01),mouth(width,1),mouth(-width,1),
    0xd4ac8e,finish.inlet,width*2,.092,-width,-.024,face);
  m.quad(mouth(-width,1),mouth(width,1),top(width,.96),top(-width,.96),
    0xdaaa8a,finish.iron,width*2,.028,0,0,trim);
  m.quad(top(-width,.96),top(width,.96),cap(width,1,.004),cap(-width,1,.004),
    0xdba788,finish.iron,width*2,.153,0,0,up);
  // A lower lip sits on the gutter, leaving the throat above it open.
  m.quad(channel(-width,.91,.005),channel(width,.91,.005),
    mouth(width,.039),mouth(-width,.039),0xc6a082,finish.iron,width*2,.061,0,0,up);
  if(drain.slotted){
    const x=.388;
    m.quad(channel(-x,0,.004),channel(x,0,.004),channel(x,.937,.004),channel(-x,.937,.004),
      0xebe7e7,finish.grate,x*2,.387,-x,-.1935,up);
  }
}

// Fallen maples are pinned along their midrib. Each of the two blades
// curls separately, using the same leaf scans as the surrounding trees.
function curledLeaf(m,contact,x,z,r,angle,tile,tint,age,lift){
  const c=Math.cos(angle),s=Math.sin(angle);
  const spread=r*(.794+.17*age),start=m.tile.length;
  for(const direction of [-1,1])for(const side of [-1,0,1]){
    const span=side*spread,tip=direction*r;
    const X=x+span*c-tip*s,Z=z+span*s+tip*c;
    const curl=side*(.068+.134*age)+.046*direction;
    const h=r*(.06+curl*side+.053*direction)+lift;
    const q=contact(X,Z/.321,h);
    const normal=[-curl*c,.983,-curl*s];
    m.v(q,normal,tint,(side+1)*.5,(direction+1)*.5,tile)
  }
  m.idx.push(start,start+3,start+1,start+1,start+3,start+4,
    start+1,start+4,start+2,start+2,start+4,start+5)
}

const fallColors=[48,49,48,50,51,52,52,52,53,53,54,55,56,56,56,57,59,59,60,60];

// Larger windrows near a tree or the upstream side of a drain. Keep the
// raised pieces on the concrete channel and off all pedestrian ramps.
export function gutterLitter(m,A,B,length,trees,drain=false){
  if(length<.446)return;
  const x=A[1][0],z=A[1][2];
  const r=random(Math.round(x*6317)*677+Math.round(z*1153));
  let cover=0;
  for(const t of trees){
    const dx=t[0]-x,dz=t[1]-z;
    const shade=1-(dx*dx+dz*dz)/(t[2]*t[2]*.392+2);
    if(shade>cover)cover=shade
  }
  if(!drain&&r()>.246+cover*.474)return;
  const count=drain?8+Math.floor(7*r()):1+Math.floor((3+cover*11)*r()*r());
  const contact=band(A,B,1,length);
  const center=drain?(A[1][1]>B[1][1]?-.398:.398):(r()-.5)*(length-.274);
  const hue=fallColors[Math.floor(r()*fallColors.length)];
  for(let i=0;i<count;i++){
    const size=.037+.049*r();
    const t=.023+1.36*size;
    const s=Math.max(-length*.5+t,Math.min(length*.5-t,center+(r()-.5)*(.164+.811*r())));
    const d=.321-t-r()*r()*(.321-2*t);
    const tile=r()<.456?hue:fallColors[Math.floor(r()*fallColors.length)];
    const tint=shade([1.063,.926,.812],.824+.418*r());
    const lift=(drain?.0076:.0015)+Math.min(i,8)*.00091;
    curledLeaf(m,contact,s,d,size,r()*6.2832,tile,tint,r(),lift)
  }
}
