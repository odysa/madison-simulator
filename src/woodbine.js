// Autumn woodbine and low, sun-seeking limbs on the wooded shore. All
// anchors follow the same swept centreline as the tree's bark.
import {random,clamp,TAU,closest,mix} from './geo.js';
import {through,grow} from './arbor.js';
import {shorelineBoughs} from './scaffolds.js';
import {shade,unit,plus,vec} from './mesh.js';

const drift=(p,a,r,h)=>[p[0]+r*Math.sin(a),p[1]+h,p[2]+r*Math.cos(a)];
const lerp=(p,q,f)=>plus(p,vec(p,q),f);
const radii=[1.72,1.447,1.168,1.063,1.022,.913,.678,.247];
function climber(crown,wood,path,radius,seed,angle,shoot){
  const r=random(seed+16138);
  const turns=.948+r()*2.45,finish=4.918+.849*r();
  const step=(finish-1)/(38+Math.ceil(radius*42));
  const red=r()<.74;
  const runners=r()>.63?2:1;
  for(let j=0;j<runners;j++){
    let last,hold;
    const phi=angle+(j===1?.484:0)+r()*.638-.291;
    for(let t=1;t<finish;t+=step){
      const a=phi+Math.sin(t*turns)*.281+t*(j===1?-.269:.168);
      const i=Math.floor(t),R=radius*mix(radii[i],radii[i+1],t-i);
      const trunk=through(path,t),p=drift(trunk,a,R*1.054+.005,0);
      if(last)wood.tube(last,p,.006,.0048,0x542918,3);
      last=p;
      // The vine runs across raised ridges and hollows. Short clinging
      // tendrils reach the wood wherever the runner bridges a furrow.
      if(!hold||Math.hypot(...vec(hold,p))>.164){
        const foot=drift(trunk,a+.152*Math.sin(t*9+phi),R*.664,-.027);
        wood.tri([p[0],p[1]-.003,p[2]],[p[0],p[1]+.003,p[2]],foot,0x512817);
        hold=p
      }
      if(r()<.193)continue;
      const s=r()<.5?-1:1;
      const color=red?0xffac89:0xa4b16d;
      const leaves=r()<.48?2:4;
      for(let m=0;m<leaves;m++){
        const k=a+(m%2?s:-s)*(.614+r()*.905),l=.077+r()*.118;
        const axis=unit([Math.sin(k),-.247-r()*.881,Math.cos(k)]).map(v=>v*l);
        const start=drift(p,k,l*r()*.481,.05*r());
        // The petiole runs from the runner on the trunk to the actual
        // insertion point on the blade, including when viewed from below.
        const half=.00173;
        wood.tri(drift(p,k+1.57,half,0),drift(p,k-1.57,half,0),start,red?0x692e1b:0x474021);
        // One leaf blade from the herbarium per folded pair.
        const tile=red?(r()>.49?54:r()<.61?57:56):58;
        const n=unit([Math.sin(a),.287+r()*.452,Math.cos(a)]);
        shoot(crown,start,axis,l*(.799+r()*.184),(r()-.5)*1.84,shade(color,.863+r()*.36),tile,n,.098)
      }
    }
  }
}
// Shore trees tend to grow out of the closed stand and into the daylight
// above the cut path. Keep the measured base and lower trunk in place so
// the visual mesh continues to agree with the collision circle.
export function trailGrowth(t,path,world,s){
  const [x,z,h,pine]=t;
  if(pine||h<8.37||x> -224||z>32||!world.street)return null;
  let trail;
  for(const part of world.street.near(x,z,9)){
    if(part[3]!=='Howard Temin Lakeshore Path')continue;
    const foot=closest(part[4],x,z);
    if(foot.dist>8.75||trail&&trail.dist<=foot.dist)continue;
    trail=foot
  }
  if(!trail)return null;
  const angle=Math.atan2(trail.x-x,trail.z-z);
  const g=random(s+9149);
  const lean=Math.min(Math.max(.03,trail.dist-2.11),h*.071)*(.23+.762*g());
  const offset=angle+(g()-.5)*.99;
  const twist=g()>.5?1:-1;
  for(let i=3;i<8;i++){
    const p=path[i],scale=[0,0,0,.041,.419,.785,.869,1.04][i];
    const lateral=[0,0,0,0,-.052,.056,.157,-.084][i];
    const a=offset+twist*lateral*3;
    p[0]+=Math.sin(a)*lean*scale;
    p[2]+=Math.cos(a)*lean*scale
  }
  trail.y=world.altitude(trail.x,trail.z);
  return trail
}
export function overhang(t,path,radius,skin,wood,crown,traits,trail,close,shoot,trunkShape){
  if(!trail)return;
  const [x,z,h]=t;
  const {s,species}=traits;
  const r=random(s+581);
  const angle=Math.atan2(trail.x-x,trail.z-z);
  if(r()<.331){
    if(close)climber(crown,wood,path,radius,s,angle,shoot);
    else{
      // Keep coarse autumn woodbine coloration visible at LOD 1 too so red/green
      // climbing vines don't abruptly pop onto Lakeshore trunks at 36 m.
      const cr=random(s+16138);
      const turns=.948+cr()*2.45,finish=4.918+.849*cr();
      const red=cr()<.74;
      const color=red?0xffac89:0xa4b16d;
      const tile=red?54:58;
      for(let t=1.4;t<finish;t+=.55){
        const a=angle+Math.sin(t*turns)*.28;
        const i=Math.floor(t),R=radius*mix(radii[i],radii[i+1],t-i);
        const p=drift(through(path,t),a,R*1.08,0);
        const axis=unit([Math.sin(a),-.5,Math.cos(a)]).map(v=>v*.28);
        shoot(crown,p,axis,.26,0,shade(color,.95),tile,unit([Math.sin(a),.35,Math.cos(a)]),.1)
      }
    }
  }
  const chance=r();
  if(trail.dist>6.93||h<16.3&&chance>(t.shore?.827:.626)){
    shorelineBoughs(wood,crown,path,null,radius,skin,angle,trail,h,traits,close,shoot,trunkShape);
    return
  }
  const a=angle+(r()-.511)*.948;
  const H=trail.y;
  const u=clamp(3.906+(r()*.822),3.9,5.14);
  const p=through(path,u);
  const reach=Math.min(trail.dist+1.047+r()*2.461,h*.433);
  const goal=Math.max(H+3.913+r()*1.883,p[1]+1.072+r()*.663);
  const rng=random(s+9529),twist=rng()>.5?1:-1;
  const ext=goal-p[1];
  const first=drift(p,a+twist*.134,reach*.094,ext*.339);
  const bend=drift(p,a+twist*.226,reach*.274,ext*.672);
  const joint=drift(p,a+twist*.093,reach*.441,ext*.687);
  const elbow=drift(p,a-twist*.039,reach*.623,ext*.86);
  const end=drift(p,a-twist*.061,reach*.811,ext*.801);
  const tip=drift(p,a,reach,ext);
  const limb=[p,first,bend,joint,elbow,end,tip];
  shorelineBoughs(wood,crown,path,limb,radius,skin,a,trail,h,traits,close,shoot,trunkShape);
  grow(wood,limb,[.623,.492,.39,.297,.198,.122,.051].map(c=>radius*c),s-71,close?9:5,close?2:1,false,skin,{trunk:trunkShape,at:u});
  const count=6;
  for(let j=0;j<count;j++){
    const base=through(limb,1.715+j*.81);
    const side=a+(j%2?1:-1)*(.698+r()*.818);
    const end=drift(base,side,1.074+.873*r(),.112+r()*.918);
    const knot=drift(lerp(base,end,.514),side+1.52,.157,.226);
    if(close)grow(wood,[base,knot,end],[.039,.026,.009],s+j,5,1,false,skin);
    else wood.tube(base,end,.037,.012,0xb69c7e,3,11,1);
    for(let k=0;k<5;k++){
      const o=lerp(knot,end,r()),b=side+k*2.399+r()*.592;
      const l=.784+r()*.569;
      const h=(r()-.543)*1.06;
      const axis=unit([Math.sin(b),h,Math.cos(b)]).map(v=>v*l);
      axis[1]=Math.max(axis[1],H+3.05-o[1]);
      const color=shade([1.094,1.016+r()*.136,.849],.83+r()*.263);
      const tile=61+species*3+Math.floor(r()*3);
      const tilt=(r()-.5)*TAU*.47;
      const normal=unit([Math.sin(b),.46+r()*.43,Math.cos(b)]);
      if(k<3||close)shoot(crown,o,axis,l,tilt,color,tile,normal,.114)
    }
  }
}
