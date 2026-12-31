// Offline garment coordinates. A stripe runs around the biceps and a
// plaid check across the forearm regardless of how the UVs are packed.
import {clip,ease,mix} from './visitor-shape.mjs';
import {cut} from './visitor-cut.mjs';

const {hypot,atan2,abs,min,max,sin,cos}=Math;

function axis(a,b){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
  const length=hypot(x,y,z),r=hypot(x,y);
  const ux=-y/r,uy=x/r,vx=-z*uy/length,vy=z*ux/length,vz=r/length;
  function project(x0,y0,z0,field){
    const u=x0-a[0],v=y0-a[1],w=z0-a[2];
    field.s=(x*u+y*v+z*w)/length;
    field.u=ux*u+uy*v;
    field.v=vx*u+vy*v+vz*w
  }
  return {project,length}
}

export function sleeveFrame({joints}){
  const read=name=>joints['L '+name].map(x=>1000*x);
  const elbow=read('Forearm');
  const upper=axis(read('UpperArm'),elbow),lower=axis(elbow,read('Hand'));
  const a={},b={};
  return p=>{
    const t=ease(elbow[0]-28,elbow[0]+22,p.a);
    upper.project(p.a,p.y,p.z,a);
    lower.project(p.a,p.y,p.z,b);
    const u=mix(a.u,b.u,t),v=mix(a.v,b.v,t);
    p.turn=atan2(u,v);
    p.reach=mix(a.s,b.s+upper.length,t);
    p.elbow=p.reach-upper.length;
    p.remaining=lower.length-p.elbow
  }
}

// Recover local fold contrast from the undyed source. Reject neighboring
// chart islands, including folded linings that are touching in 3D. The
// printed jerseys receive a fresh surface so old graphics do not bleed.
export function folds(panel,map){
  const {size,active,cut:part}=panel;
  const lum=new Float32Array(active.length),fold=new Float32Array(active.length);
  const offsets=[2,-2,size*2,-size*2,7,-7,size*7,-size*7,
    11+size*12,-11+size*12,11-size*12,-11-size*12];
  for(let i=0;i<active.length;i++)if(active[i])
    lum[i]=.246*map[i*4]+.668*map[i*4+1]+.086*map[i*4+2];
  for(let i=0;i<active.length;i++){
    if(!active[i]||part[i]===cut.skin)continue;
    const x=panel.x[i],y=panel.y[i],z=panel.z[i];
    let value=0,n=0;
    for(let j=0;j<offsets.length;j++){
      const q=i+offsets[j];
      if(!active[q]||part[i]!==part[q])continue;
      const dx=x-panel.x[q],dy=y-panel.y[q],dz=z-panel.z[q];
      if(dx*dx+dy*dy+dz*dz>5184)continue;
      const weight=j<4?1.2:j<8?1:.77;
      value+=weight*lum[q];n+=weight
    }
    if(n>0){
      const mean=value/n;
      fold[i]=clip((lum[i]-mean)/(mean+29),-.402,.354)
    }
  }
  return fold
}

export function drape(p){
  const {x,y,z,turn,a,cut:section,id,fold}=p;
  const sleeve=section===cut.sleeve||section===cut.thermal;
  const down=id==='f05'||id==='f09';
  const panel=id==='m16'||id==='m09'||id==='m20';
  const stripe=panel&&z>26&&y>946&&y<1441&&a<176;
  const plain=section===cut.thermal;
  const preserve=plain||stripe?0.:down?.142:id==='f04'||id==='m04'?.221:.483;
  const pleat=fold*preserve;
  let drape=0;
  if(sleeve){
    const crease=p.elbow+.17*z+8.3*sin(turn);
    const where=ease(134,4,abs(p.elbow));
    const across=crease*.131+.628*cos(turn*2+.83*crease*.011);
    drape=where*(.638*cos(across)+.386*sin(across*2.013+.46*turn));
    const wrist=ease(72,8,abs(p.remaining-63));
    drape+=wrist*.47*sin(.214*p.remaining+1.13*sin(turn))
  }else if(section===cut.shell&&a<183){
    const fall=y-1061-.093*x+.146*z;
    const free=ease(177,36,abs(fall))*ease(19,133,a);
    const knee=sin(.017*x+.021*z);
    const wave=fall*.113+3.3*knee+.0014*x*x;
    drape=free*(.713*sin(wave)+.412*sin(.072*fall+.382*wave+1.396))
  }
  const stitch=down?.349:1.;
  p.light(1.+pleat+.071*stitch*drape);
  p.high+=pleat*1.463+.943*stitch*drape
}
