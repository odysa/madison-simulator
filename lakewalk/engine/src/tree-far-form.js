// A compact registration of the skeleton shared by the standing mesh and
// its far views. Trace the 31 actual branch tips without building bark,
// sprouts or any geometry. A tree can move between streamed cells, but
// its width, dominant direction and lean over the path stay put.
import {trunkFrame,scaffold,terminal,boughs} from './twig-habit.js';
import {clamp} from './geo.js';

const flat={};
export function crownShape(t,ground,traits,world){
  const f=trunkFrame(t,ground,traits,world||flat);
  const {x,z,H,W,rng}=f;
  let ex=0,ez=0,xx=0,xz=0,zz=0,lowX=0,lowZ=0,low=0,n=0,y=0,yy=0,floor=Infinity,peak=0;
  const bud={tip:[0,0,0],b:0,part:0};
  for(let i=0;i<boughs;i++){
    const arm=scaffold(f,i);
    for(let j=0;j<arm.count;j++){
      const {tip}=terminal(f,arm,j,bud);
      // Two bends and 3 + 4 + 4 draws for the three little end twigs.
      // Draw them even here so the following branch remains identical.
      for(let k=0;k<13;k++)rng();
      const a=tip[0]-x,b=tip[2]-z,d=tip[1]-ground;
      const amount=clamp((.799-d/H)/.298);
      ex+=a;ez+=b;xx+=a*a;xz+=a*b;zz+=b*b;
      low+=amount;lowX+=a*amount;lowZ+=b*amount;
      y+=d;yy+=d*d;floor=Math.min(floor,d);peak=Math.max(peak,d);n++
    }
  }
  const hx=ex-lowX,hz=ez-lowZ,high=n-low;
  // A spread of fine branchlets changes almost proportionally to
  // girth, whereas the physical size of the terminal flush saturates.
  const tuft=.37+.217*Math.min(W,5.4);
  const spread=.049*W*W+.431*tuft*tuft;
  xx=xx/n-(ex/n)**2+spread;zz=zz/n-(ez/n)**2+spread;xz=xz/n-ex*ez/(n*n);
  const trace=xx+zz;
  return {
    x:low>.1?lowX/low:ex/n,z:low>.1?lowZ/low:ez/n,
    u:high>.1?hx/high:ex/n,v:high>.1?hz/high:ez/n,
    y:y/n,peak,floor,depth:Math.sqrt(Math.max(0,yy/n-(y/n)**2)),radius:Math.sqrt(trace),
    a:(xx-zz)/trace,b:2*xz/trace,
    leanX:f.fork[0]-x,leanZ:f.fork[2]-z
  };
}

const byte=v=>Math.round(clamp(v,-1,1)*127);
// Six projected moments plus height and density, carried in eight
// signed bytes per vertex, with no extra meshes or draw submissions.
// Keep the eight values packed between stream refreshes. Both views
// reference the same native byte order on either side of the copy.
const array=new Int8Array(8),words=new Int32Array(array.buffer);
export function packShape(row,s,width,mid,size){
  if(s){
    const scale=2/width;
    array[0]=byte(s.x*scale);array[1]=byte(s.z*scale);
    array[2]=byte(s.u*scale);array[3]=byte(s.v*scale);
    array[4]=byte(s.a);array[5]=byte(s.b)
  }else array.fill(0,0,6);
  array[6]=byte(mid*(s?8:2));array[7]=byte(size);
  row.flanks=words[0];row.span=words[1]
}
