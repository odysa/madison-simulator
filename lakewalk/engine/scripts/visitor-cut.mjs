// The clothes on the original rigs occupy distinct UV islands. Recover
// the pieces by connectivity, keeping each turned cuff, wrist and belt
// clean even where they coincide in the rest pose.
import {ease,mix} from './visitor-shape.mjs';
const {abs,min,max,hypot}=Math;
export const cut=Object.freeze({
  skin:0,denim:1,shell:2,thermal:3,shoe:4,lining:5,trim:6,sleeve:7,sock:8,pump:9,crew:10
});

function piece(id,vertices){
  let lo=Infinity,hi=-Infinity,outer=-Infinity,inner=Infinity;
  let head=false,hand=false;
  for(const {original:[x,y],j:[bone]} of vertices){
    lo=min(lo,y);hi=max(hi,y);inner=min(inner,abs(x));outer=max(outer,abs(x));
    if(bone===2)head=true;
    if(bone>=13)hand=true
  }
  if(id==='f05'&&hi<127)return cut.pump;
  if(id==='f05'&&hi<195&&lo>19)return cut.sock;
  if(hi<486)return cut.shoe;
  if(lo<675)return cut.denim;
  if(outer>548&&inner>236&&hand){
    if((id==='m09'||id==='m16')&&hi>1262)return cut.thermal;
    return cut.skin
  }
  if(outer>478&&inner>368)return cut.trim;
  if(head||lo>1499||hi>1640)return cut.trim;
  if(id==='f04'&&outer<96&&lo>=1300)return cut.trim;
  if(id==='f14'&&outer<82&&lo>1257)return cut.trim;
  // The shirt tucked inside the split lower coat, and both pieces of
  // thermal knit inside the unbuttoned upper half of the field jacket.
  if(id==='f09'&&lo>875&&hi<1180&&outer<93&&inner<30)return cut.lining;
  if(id==='f07'&&lo>1210&&hi<1398&&outer<60)return cut.lining;
  if(id==='m04'&&outer<112&&lo>1131&&hi<1572)return lo<1301?cut.lining:cut.trim;
  if(outer>270&&inner>94)return cut.sleeve;
  if((id==='f09'||id==='f05')&&outer<108&&hi>1389)return cut.lining;
  if(id==='m07'&&outer<77&&lo>1396&&hi<1560)return cut.crew;
  if(id==='m07'&&outer<112&&lo>1278)return cut.lining;
  return cut.shell
}

export function partition(model){
  const {v,tris,id}=model;
  const parent=v.map((_,i)=>i);
  const root=i=>parent[i]===i?i:parent[i]=root(parent[i]);
  for(let i=0;i<tris.length;i+=3){
    const k=tris[i];
    if(v[k].r!==0)continue;
    parent[root(tris[i+1])]=root(k);
    parent[root(tris[i+2])]=root(k)
  }
  const pieces=new Map();
  for(let i=0;i<v.length;i++){
    if(v[i].r!==0)continue;
    const k=root(i);
    if(!pieces.has(k))pieces.set(k,[]);
    pieces.get(k).push(v[i])
  }
  for(const part of pieces.values()){
    const role=piece(id,part);
    for(const p of part)p.cut=role
  }
}

// Measure the end of a light thermal sleeve along the sloped forearm.
function sleeveLength(J,x,y,z){
  const [u,v,w]=J['L Hand'],[a,b,c]=J['L Forearm'];
  const dx=u-a,dy=v-b,dz=w-c;
  return ((u-x)*dx+(v-y)*dy+(w-z)*dz)/hypot(dx,dy,dz)
}

export function coverage(model,v){
  const [x,y,z]=v.original,a=abs(x);
  const {J,female}=model;
  const arm=ease(female?137:173,female?226:266,a);
  const thermal=v.cut===cut.thermal;
  const length=thermal?sleeveLength(J,a,y,z):0;
  const exposed=thermal?1-ease(26,32,length):+(v.cut===cut.skin);
  const upper=v.cut===cut.shell||v.cut===cut.sleeve||v.cut===cut.lining||v.cut===cut.crew||thermal;
  const cloth=upper?1.-exposed:0;
  return {cloth,torso:cloth*(1-arm),arm:cloth*arm,exposed}
}

// Roll lapels inside the scarf. Soften the shoulder padding but keep the
// two sides of the armhole together as it deforms under the pack.
export function easeShoulder(model,v){
  const {id}=model;
  const [x,y,z]=v.original,a=abs(x);
  if(model.female){
    const amount=id==='f05'?1.:id==='f07'||id==='f09'?.693:.529;
    const cap=ease(114,171,a)*ease(237,189,a)*ease(1368,1441,y);
    v.p[1]-=amount*cap*(14.86+3.7*ease(86,36,abs(z+65)));
    const soft=ease(127,155,a)*ease(244,176,a)*ease(1337,1423,y);
    v.p[0]-=Math.sign(x)*soft*amount*5.81
  }
  if(!['m07','f05','f09'].includes(id))return;
  const [,,z0]=model.J.Head;
  const start=model.J.Head[1]-151;
  const tuck=ease(start,start+121,y)*ease(119,61,a);
  // The inner sweatshirt closes the gap below the neck. Crush only
  // the outer flannel collar under the hood, leaving the crew neck up.
  const inner=v.cut===cut.crew?ease(67,42,a)*ease(6,45,z):0;
  v.p[1]-=tuck*mix(id==='m07'?56:44,-18,inner);
  v.p[2]=mix(v.p[2],z0+(v.p[2]-z0)*mix(.736,.902,inner),tuck)
}
