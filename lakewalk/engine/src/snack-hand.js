import * as T from 'three';
import {paddlerHand} from './cockpit-gloves.js';
import {Paddler} from './kayak-arms.js';
import {unit,vec,cross,plus} from './mesh.js';
import {clip,mix,ease,tau,Part} from './snack-geometry.js';

const {sin,cos,abs,max,min,hypot}=Math;
const fingerX=[-33.2,-11,11.4,31.7],fingerWidth=[11,11.8,11,9.7];
const curl=[0,.137,.234,.337,.431,.531,.618,.708,.803,.887,.944,.976,1];
const pad=[1,1.05,1,.981,.96,.948,.91,.897,.849,.84,.77,.5,.091];
const thumbX=[-17,-24,-31,-37,-43,-48,-51,-53,-53,-51,-47,-43,-39,-37];
const thumbWidth=[16,18,19,17.7,16.5,14.4,13.3,12.9,11.3,10.4,9.5,8.3,4.8,.93];

// Keep the shared glove's cuts, fabric UVs and jacket. Re-pose each padded
// digit around the actual taper of the paper cup, cone or utensil. Radii
// are measured in mm at the centre of the grip, slope in mm/mm.
export function grip(radius,slope=0,shape=null){
  return {radius,slope,shape,out:max(0,radius-28)*.48,back:max(0,radius-34)*.72}
}
// Distance to the support under a pad along the pad's radial line.
// A folded pastry flares quickly, and sandwich paper is almost square.
export function contactRadius({radius,slope,shape},u,v=1,w=0){
  if(!shape)return max(6,radius-slope*u);
  if(typeof shape==='function')return shape(u,v,w);
  if(shape==='samosa'){
    const x=.65622*v+.75456*w,z=-.75456*v+.65622*w;
    const r=clip(36.413-.49*u,16.97,51.61);
    const cut=ease(.39,.97,z/max(.01,hypot(v,w)))*ease(18.,34.,-u);
    return r*hypot(v,w)/max(.001,hypot(x,z/.709))*(1.-.166*cut)
  }
  const wrap=ease(-2.,12.71,u),lip=clip(64.02-.341*(u-5.35),52.,63.);
  if(shape==='toast'){
    const x=.73916*v+.67352*w,z=-.67352*v+.73916*w;
    const r=mix(56.41,lip,wrap),power=mix(2.66,3.766,wrap);
    const a=(abs(x)**power+abs(z/.897)**power)**(1/power);
    return r*hypot(v,w)/max(.001,a)
  }
  return mix(shape==='bagel'?52.51:54.343,lip,wrap)
}
export function bindHand(m,side,g){
  const {radius,slope,out,back,support}=g,start=m.tile.length;
  const pizza=support==='slice',ear=support==='ear',open=support&&!ear;
  const fit=(u,v,w)=>contactRadius(g,u,v,w);
  m.using(side===1?Part.right:Part.left,()=>paddlerHand(m,side));
  const local=k=>[(m.pos[k*3]*side-.29)*1e3,m.pos[k*3+1]*1e3,m.pos[k*3+2]*1e3];
  const put=(k,u,v,w)=>{
    m.pos[k*3]=side*(.29+u*.001);
    m.pos[k*3+1]=(v-out)*.001;
    m.pos[k*3+2]=(w-back)*.001
  };
  // Keep the inside of each soft finger pad within 1 mm of the grip.
  // Transport its cross-section around the finger centreline.
  function finger(first,n,rows){
    let up=[0,1,0];
    for(let j=0;j<rows.length;j++){
      const [u,v,w,r]=rows[j];
      // The mitten web is broader than its centreline segments. Average
      // the tangent over its width to avoid folds inside the thumb.
      const span=n===12?3:1;
      const axis=unit(vec(rows[max(0,j-span)],rows[min(rows.length-1,j+span)]));
      const across=unit(cross(axis,up));
      up=unit(cross(across,axis));
      for(let k=0;k<=n;k++){
        const b=tau*k/n-Math.PI;
        const p=plus(plus([u,v,w],across,sin(b)*r),up,cos(b)*r);
        const a=hypot(p[1],p[2]),f=max(1,(fit(p[0],p[1],p[2])-.84)/a);
        put(first+j*(n+1)+k,p[0],p[1]*f,p[2]*f)
      }
    }
  }
  let base=start;
  for(let i=0;i<4;i++){
    const x=fingerX[i],size=fingerWidth[i],reach=[91,96,90,77][i];
    const angle=min(3.154,reach/(fit(x)+size*.931)+.097);
    finger(base,8,curl.map((f,k)=>{
      // Under a tray the hand opens flat. Under pizza the index
      // shortens slightly and the digits converge with the narrowing slice.
      if(open){
        const u=pizza?x+(.13*(11-x))*f:x+(i-1.6)*3.12*f;
        const w=6.-reach*f*(pizza?.641:.913);
        const v=32.-ease(0,.41,f)*(pizza?11.17+.524*(i-1.516)**2:4.39)-2.324*f*f;
        return [u,v,w,pad[k]*size]
      }
      const fan=ear?[-15.1,1.7,-.12,16.69][i]*ease(.038,.578,f):0.;
      const u=x+sin(f*Math.PI)*[1.7,.1,-.88,-2.4][i]+fan;
      const r=pad[k]*size*(ear?.949:1.),a=mix(-.231-.037*i,angle,f);
      const h=fit(u,cos(a),-sin(a))+max(.817*size,r)+2.73*(1-ease(0,.279,f))-.616;
      return [u,cos(a)*h,-sin(a)*h,r]
    }));
    base+=curl.length*9
  }
  const wide=clip((radius-14)/25);
  const end=mix(3.427,2.119,wide)-.573*(1.-ease(9.1,19.13,radius));
  const padThumb=ear?[
    [-17,4,51],[-23,7,47],[-29,8,43],[-32,7,39],[-33,4,34],
    [-33,1,30],[-32,-3,26],[-31,-6,21],[-30,-9,17],
    [-29,-12,13],[-29,-14,10],[-29,-15,8],[-29,-15,6],[-29,-15,4]
  ]:pizza?[
    [-17,4,51],[-23,7,47],[-30,6,43],[-35,3,39],[-38,-4,36],
    [-39,-12,32],[-38,-19,26],[-36,-24,19],[-34,-26,12],
    [-31,-26,6],[-27,-26,2],[-24,-25,-2],[-21,-24,-5],[-19,-23,-7]
  ]:[
    [-16,4,49],[-21,6,47],[-25,4,44],[-28,-1,42],[-31,-9,41],
    [-34,-17,39],[-36,-24,35],[-36,-28,31],[-35,-31,26],
    [-34,-32,21],[-33,-31,16],[-33,-30,12],[-32,-28,9],[-31,-28,7]
  ];
  finger(base,12,thumbX.map((x,k)=>{
    if(support){
      const [x,y,z]=padThumb[k];
      return [x,y+(pizza?.874:0.),z,thumbWidth[k]]
    }
    const f=k/(thumbX.length-1),u=x+wide*max(0,k-4)*.831,r=thumbWidth[k];
    const angle=mix(1.231,end,ease(.2,1.08,f));
    const reach=fit(u,cos(angle),sin(angle))+max(5,r)+mix(16.64,-.79,ease(0,.629,f));
    return [u,cos(angle)*reach,sin(angle)*reach,r]
  }));
  base+=thumbX.length*13;
  const palm=base;
  for(let i=0;i<372;i++){
    const [u,y,z]=local(base+i);
    const fade=1-ease(3,61,z),change=(mix(fit(u,y,z),radius-slope*u,ease(9.,38.,z))-17)*fade;
    let v=y+change+out*(1-fade),w=z+back*(1-fade);
    const len=max(.01,hypot(v,w)),push=max(0,fit(u,v,w)-.841-len);
    v+=push*v/len;w+=push*w/len;
    put(base+i,u,v,w)
  }
  // Recompute the loft normals over the modified pressure points. Adjacent
  // vertices on the two ends of each UV seam share the same normal.
  function normals(first,rows,n,order){
    const dir=side*order;
    const p=k=>[m.pos[3*k],m.pos[3*k+1],m.pos[3*k+2]];
    for(let i=0;i<rows;i++)for(let j=0;j<=n;j++){
      const k=first+i*(n+1),h=k+j;
      const u=vec(p(k+(j+n-1)%n),p(k+(j+1)%n));
      const v=vec(p(i?h-n-1:h),p(i===rows-1?h:h+n+1));
      const r=unit(dir>0?cross(u,v):cross(v,u));
      m.ns[h*3]=r[0];m.ns[h*3+1]=r[1];m.ns[h*3+2]=r[2]
    }
  }
  for(let i=0;i<4;i++)normals(start+i*117,13,8,1);
  normals(start+468,14,12,1);
  normals(palm,12,30,-1)
}

const one=new T.Vector3(1,1,1);
// Independent paddle frames keep both sleeves anchored when one hand
// lifts a fork or when the other hand remains under a paper bowl.
export class SnackArms{
  constructor(){
    this.solver=new Paddler();
    this.joints=Array.from({length:4},()=>new T.Matrix4());
    this.fist={position:new T.Vector3(),quaternion:new T.Quaternion()}
  }
  pose(matrix,side,center,q,shape){
    const {fist,solver}=this,index=side<0?0:2;
    fist.position.set(-.29*side,shape.out*.001,shape.back*.001).applyQuaternion(q).add(center);
    fist.quaternion.copy(q);
    matrix.compose(fist.position,q,one);
    solver.fit(fist);
    this.joints[index].copy(solver.joints[index]);
    this.joints[index+1].copy(solver.joints[index+1])
  }
}
