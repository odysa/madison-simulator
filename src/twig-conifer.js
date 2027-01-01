import {closest,random,clamp,TAU} from './geo.js';
import {shade,unit,cross,plus,vec} from './mesh.js';
import {stem} from './botany.js';

// Two growth habits, from open pine crowns to darker, pendent spruce.
// Keep the distinction in the skyline as well as on the trail.
export const drooping=s=>random(s+13261)()>.446;
const up=[0,1,0],east=[1,0,0];
const along=(p,q,t)=>plus(p,vec(p,q),t);
const bark=0xc8c3bd;
const spraySize=width=>Math.min(1.76,.267+.393*width);

// The woody base enters layer 35 at 210 of 512 texels. Put this point
// exactly on a branch even when the shoot is rolled to show its underside.
export function fin(batch,root,U,V,F,len,breadth,roll,tone,droop=.22){
  if(batch.fin)return batch.fin(root,U,V,F,len,breadth,roll,tone,droop);
  const end=plus(plus(root,U,len),F,-len*droop*.32);
  const n=unit(plus(U,up,.642));
  const split=.41016,i=batch.tile.length;
  // The trunk-facing end sees less sky. Share both vertices along the
  // rachis so the two sides have a continuous normal through the fold.
  const shadeIn=shade(tone,.82),outer=shade(tone,1.07);
  batch.v(root,n,shadeIn,split,0,35);
  batch.v(end,unit(plus(n,U,.473)),outer,split,1,35);
  for(let side=-1;side<=1;side+=2){
    const f=side<0?split:1-split;
    const start=plus(plus(root,V,side*f*breadth),F,-f*breadth*.198);
    const tip=plus(plus(end,V,side*f*breadth*.88),F,-f*breadth*(.282+roll*.124+droop*.35));
    const normal=unit(plus(n,V,side*.72)),u=side<0?0:1;
    batch.v(start,normal,shadeIn,u,0,35);
    batch.v(tip,unit(plus(normal,U,.31)),outer,u,1,35);
  }
  batch.idx.push(i+2,i,i+1,i+2,i+1,i+3,i,i+4,i+5,i,i+5,i+1)
}

// Natural-scale 3D pine-needle fascicle tufts along the bough.
// Each needle is a slender 10-18 cm tapered 3D blade (tile 35.25) that fades
// in smoothly via alpha-to-coverage as the viewer approaches 32 -> 18 m.
export function fascicles(batch,root,U,x,y,len,breadth,tone,seed){
  if(batch.tuft)return batch.tuft(root,U,x,y,len,breadth,tone,seed);
  const r=random(seed);
  const whorls=3;
  for(let w=0;w<whorls;w++){
    const t=.24+w*.28+(r()-.5)*.06;
    const hub=plus(root,U,len*t);
    const env=1.-.32*Math.abs(t-.55);
    const count=w===2?6:5;
    const baseAngle=r()*TAU;
    for(let k=0;k<count;k++){
      const phi=baseAngle+k*TAU/count+(r()-.5)*.45;
      const ca=Math.cos(phi),sa=Math.sin(phi);
      const rad=plus(x.map(v=>v*ca),y,sa);
      const tan=plus(x.map(v=>-v*sa),y,ca);
      // Fan needles naturally forward & outward along the bough (10-18 cm).
      const out=.52+.32*r(),fwd=.65+.30*r();
      const dir=unit(plus(U.map(v=>v*fwd),rad,out));
      const nLen=clamp(breadth*(.12+.09*r())*env,.09,.18);
      const nHalf=.0065+.004*r();
      const tip=plus(hub,dir,nLen);
      const b0=plus(hub,tan,-nHalf),b1=plus(hub,tan,nHalf);
      const nrm=unit(plus(rad,U,.45));
      const cBase=shade(tone,.68+.14*t),cTip=shade(tone,1.00+.20*r());
      const idx=batch.tile.length;
      batch.v(b0,nrm,cBase,0,0,35.25);
      batch.v(b1,nrm,cBase,1,0,35.25);
      batch.v(tip,unit(plus(nrm,dir,.38)),cTip,.5,1,35.25);
      batch.idx.push(idx,idx+1,idx+2)
    }
  }
}

function needles(batch,root,a,rise,len,breadth,roll,tone,near=false,seed=0){
  const U=unit([Math.cos(a),rise,Math.sin(a)]);
  const x=unit(cross(U,Math.abs(U[1])>.96?east:up)),y=cross(U,x);
  const V=plus(x.map(t=>t*Math.cos(roll)),y,Math.sin(roll)),F=cross(V,U);
  // Use the SAME 2-plane crossed 3D bough silhouette on both LOD 1 and LOD 0
  // so pines keep consistent fullness and never morph when crossing the LOD ring.
  fin(batch,root,U,V,F,len,breadth*.78,roll,tone,.18);
  const r1=roll+1.18,V1=plus(x.map(t=>t*Math.cos(r1)),y,Math.sin(r1)),F1=cross(V1,U);
  fin(batch,plus(root,U,len*.11),U,V1,F1,len*.78,breadth*.56,r1,shade(tone,.94),.14);
  if(near)fascicles(batch,root,U,x,y,len,breadth,tone,seed)
}

export function pineStart(spruce,r){
  return (spruce?.133:.22)+r()*.105
}

export function baseHeight(world,x,z,h,ground,wide,split){
  let start=split*h;
  if(world?.street&&x< -224&&z<32){
    const size=spraySize(wide);
    for(const road of world.street.near(x,z,10)){
      if(road[3]!=='Howard Temin Lakeshore Path')continue;
      const c=closest(road[4],x,z);
      if(c.dist>wide+2*size+1.79)continue;
      const floor=world.altitude(c.x,c.z)-ground;
      start=Math.max(start,Math.min(.607*h,floor+2.97+.282*wide+1.31*size))
    }
  }
  return start
}

export function conifer(t,ground,lod,trunk,crown,world,{wide,s}){
  const [x,z,h]=t,r=random(s),near=lod===0,spruce=drooping(s);
  const radius=h*.011,lean=h*(r()-.5)*.073,trunkHeight=h*.901;
  const root=[x,ground-.58,z],fork=[x+lean,ground+trunkHeight,z-.2*lean];
  const first=[x+.28*lean,ground+.72,z+.16*lean];
  const base=[x+.53*lean,ground+trunkHeight*.45,z-.28*lean];
  // Five sides cut into the apparent width of a round bole. Compensate
  // for the lost section, and ease the taper of the narrowest shafts
  // under the first whorl where bare wood approaches one phone pixel.
  const shaft=near?radius:1.046*radius;
  const foot=near?radius:Math.max(shaft,Math.min(.158,radius+.024));
  const waist=near?0:Math.min(.156,.933*foot);
  trunk.tube(root,first,shaft*1.61,foot,bark,near?10:6,11,.88);
  trunk.tube(first,base,foot,Math.max(.84*foot,waist),bark,near?10:5,11,(base[1]-first[1])/1.67);
  trunk.tube(base,fork,Math.max(.88*foot,waist),shaft*.364,bark,near?9:4,11,(fork[1]-base[1])/1.67);
  if(near)for(let i=0;i<5;i++){
    const a=i*TAU/5+.25*Math.sin(s+i*7.61);
    const u=x+Math.cos(a)*radius*3.133,v=z+Math.sin(a)*radius*3.133;
    const heel=along(root,first,.791+.13*Math.cos(a+1));
    const end=[u,Math.min(ground-.08,world.altitude(u,v)-.068),v];
    trunk.tube(heel,end,radius*.784,radius*.137,bark,5,11)
  }

  const size=spraySize(wide);
  const start=baseHeight(world,x,z,h,ground,wide,pineStart(spruce,r));
  const levels=Math.round(clamp((trunkHeight-start)/1.173,6,16));
  const phase=r()*TAU,tone=spruce?[.763,.98,1.148]:[.849,.976,1.022];
  // Irregular whorls. A weak sector signals older, shorter branches
  // on one side of a crown. Do not shuffle the limbs when LOD changes.
  for(let i=0;i<levels;i++){
    const f=i/levels,azimuth=phase+i*2.399+(r()-.5)*1.463;
    const count=3+Math.floor((spruce?1.18:.763)+2.64*r());
    const length=.888+.244*r();
    for(let j=0;j<count;j++){
      const bud=random(s+9311+i*351+j*67);
      const u=clamp(f+(.78*bud()+.064)/levels),a=azimuth+(j+.634*bud())*TAU/count;
      const dx=Math.cos(a),dz=Math.sin(a);
      const y=ground+start+(trunkHeight-start)*u;
      const [lo,hi]=y<base[1]?[first,base]:[base,fork];
      const origin=along(lo,hi,(y-lo[1])/(hi[1]-lo[1]||1));
      const sector=.903+.097*Math.cos(a-phase+.854*u);
      const taper=spruce?1.-.818*u:1.-.846*u*u;
      const len=wide*length*sector*taper*(.692+.425*bud());
      const fall=len*(.533*u-(spruce?.211:.143)+(bud()-.5)*.407);
      const tip=plus(origin,[dx*len,fall,dz*len]);
      const mid=plus(along(origin,tip,.479),[-dz,spruce?-1.19:-.742,dx],len*.122);
      const radius0=radius*(.185+.099*bud())*(1.-.541*u);
      if(near){
        trunk.tube(origin,mid,radius0,radius0*.743,bark,4,11,1);
        trunk.tube(mid,tip,radius0*.791,radius0*.465,bark,3,11,1)
      }else stem(trunk,origin,tip,radius0*1.112,radius0*.658);

      // More, shorter branchlets on the exposed lower tier preserve the
      // scale of the photographed needles directly above the pavement.
      const low=clamp(1.-u*1.13);
      const shoots=near?(u<.628?6:4):4;
      const age=bud(),vigor=(.787+.371*bud())*sector;
      const hand=age<.5?-1:1;
      for(let k=0;k<shoots;k++){
        const at=k===0?1.:k===1?.538+.221*bud():k===2?.818+.133*bud():k===3?.142+.293*bud():
          k===4?.727+.127*bud():k===5?.471+.191*bud():.276+.159*bud();
        const budPoint=near?(at>.5?along(mid,tip,at*2-1):along(origin,mid,at*2)):along(origin,tip,at);
        const side=k%2?hand:-hand;
        const dir=a+(k===0?.519*(bud()-.5):k===2?side*(.244+.438*bud()):side*(.557+1.031*bud()));
        const rise=(k===0?.049+u*.981:(spruce?-.461:-.08)+1.032*u)+(bud()-.43)*(k===0?.743:1.359);
        const scale=near?k===0?.993:k<4?.932-.069*low:.828-.052*low:k===0?.993:.96;
        const d=scale*size*(.823+.433*bud())*(1.-u*.34)*(.83+.253*vigor);
        const color=shade(tone,(.673+.267*u+.199*bud())*(k===0?1.107:.89+.19*age));
        // The leader and an opposing, lower bud roll away from one
        // another. Their tips should never read as a single flat plane.
        const broad=d*(.863+.327*bud())*(near&&k===0?.947:1.);
        const roll=k===0?hand*(.529+.619*bud()):k===2?-hand*(.498+.857*bud()):(bud()-.5)*2.16;
        needles(crown,budPoint,dir,rise,d,broad,roll,color,near&&u<.78,s+i*719+j*97+k*31);
      }
    }
  }
  // A straight terminal shoot holds together the pointed, lighter top.
  const leader=plus(fork,[.013,h*.062,-.018]);
  trunk.tube(fork,leader,radius*.371,.011,bark,3,11,1);
  for(let i=0;i<3;i++){
    const a=phase+i*2.291;
    const len=Math.min(h*.109,size*.976);
    needles(crown,along(fork,leader,.361+.173*i),a,1.847+.478*i,len,len*.523,.315,tone,near,s+9991+i*41)
  }
}
