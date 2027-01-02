import * as T from 'three';
import {characterStyle} from './characters.js';
import {placeLimb,Visitor} from './life-visitor.js';
import {lower} from './kayak-arms.js';

const V=T.Vector3,M=T.Matrix4;
// Pose slots of a visitor. The right side comes first.
const PELVIS=0,CHEST=1;
const limbs=side=>side>0?
  {thigh:3,shin:4,shoe:5,arm:6,fore:7,hand:13,index:0}:
  {thigh:8,shin:9,shoe:10,arm:11,fore:12,hand:14,index:1};
const right=limbs(1),left=limbs(-1);
// Where the right shoulder sits from the eye, and how far an upper arm may
// stretch to stay joined to an elbow that a cockpit has placed.
const SOCKET=[.215,-.27,.09],LONGEST_ARM=.37;
const THIGH=.459,SHIN=.447,ARM=.31,FOREARM=.279;
const HIDDEN=new M().makeScale(0,0,0);
// Cockpits look along -Z, so the wearer's own +X points left.
const across=new V(-1,0,0);
// A shoe's toe and instep, along a pedal's +Y and +Z.
const lastToPedal=new M().makeBasis(new V(-1,0,0),new V(0,0,1),new V(0,1,0));
const parts={
  arms:{keep:[right.arm,right.fore,left.arm,left.fore],trunk:null},
  legs:{keep:[PELVIS,right.thigh,right.shin,right.shoe,left.thigh,left.shin,left.shoe],trunk:PELVIS}
};
// Shirt fabric over the shoulder moves mostly with the chest, but a sleeve
// without it ends in mid-air. Keep shoulder-cap fabric near the upper-arm
// axis while excluding chest/back torso vertices that flare out as shards.
const SHOULDER_WEIGHT=.02,SHOULDER_RADIUS=.095;
// The glove's cuff covers the wrist, watch included. Keep the hidden cut edge
// inside the cuff throat, then release quickly so the visible forearm keeps volume.
const UNDER_CUFF=.03,CUFF_THROAT=.048,OUT_OF_CUFF=.070,TUCKED=.023,LOOSE=.07;
// An opening this close to the shoulder is closed with a rounded end.
const SHOULDER_END=.09,ROUNDING=.45;
const cut=new WeakMap();

function strongest({jointIds,weights},k){
  let best=0;
  for(let i=1;i<4;i++)if(weights.getComponent(k,i)>weights.getComponent(k,best))best=i;
  return jointIds.getComponent(k,best)
}
function weightOf({jointIds,weights},k,joint){
  let sum=0;
  for(let i=0;i<4;i++)if(jointIds.getComponent(k,i)===joint)sum+=weights.getComponent(k,i);
  return sum
}
// The bones of one sleeve in the model's rest pose.
function sleeveBones(joints,name,side){
  const [shoulder,elbow,wrist]=['UpperArm','Forearm','Hand'].map(bone=>new V(...joints[`${name} ${bone}`]));
  const up=shoulder.clone().sub(elbow).normalize(),fore=elbow.clone().sub(wrist).normalize();
  return {side,shoulder,wrist,up,fore}
}
function tuck(p,{wrist,fore}){
  const along=p.sub(wrist).dot(fore);
  if(along<OUT_OF_CUFF){
    p.addScaledVector(fore,-along);
    const t=Math.max(0,(along-CUFF_THROAT)/(OUT_OF_CUFF-CUFF_THROAT));
    p.clampLength(0,TUCKED+(LOOSE-TUCKED)*t);
    p.addScaledVector(fore,Math.max(UNDER_CUFF,along))
  }
  return p.add(wrist)
}

// Follow the open edges around the shoulder and fan each loop to a point.
// Seams split vertices, so edges are matched by position.
function closeShoulders(position,order,bones){
  const key=k=>[0,1,2].map(j=>Math.round(position.getComponent(k,j)*1e5)).join();
  const p=new V(),edges=new Map();
  for(let i=0;i<order.length;i+=3)for(let j=0;j<3;j++){
    const a=order[i+j],b=order[i+(j+1)%3],back=key(b)+'|'+key(a);
    if(edges.has(back))edges.delete(back);
    else edges.set(key(a)+'|'+key(b),[a,b])
  }
  const next=new Map();
  for(const [a,b] of edges.values()){
    // Two loops can touch, so a point may start more than one edge.
    const from=key(a);
    if(next.has(from))next.get(from).push([a,b]);
    else next.set(from,[[a,b]])
  }
  const caps=[];
  while(next.size){
    const loop=[];
    let at=next.keys().next().value;
    while(next.has(at)){
      const ways=next.get(at),edge=ways.pop();
      if(!ways.length)next.delete(at);
      loop.push(edge);at=key(edge[1])
    }
    const centre=new V();
    for(const [a] of loop)centre.add(p.fromBufferAttribute(position,a));
    centre.divideScalar(loop.length);
    let radius=0;
    for(const [a] of loop)radius+=p.fromBufferAttribute(position,a).distanceTo(centre)/loop.length;
    const {shoulder,up}=centre.x<0?bones[0]:bones[1];
    // Hems and wrists stay open.
    if(p.subVectors(centre,shoulder).dot(up)<=-SHOULDER_END)continue;
    centre.addScaledVector(up,radius*ROUNDING);
    for(const [a,b] of loop)caps.push({a,b,centre,up})
  }
  return caps
}

/** The sleeves or trousers of a character, with nothing left that would
 * hang in front of the lens. Seams follow the limb they belong to. */
export function limbGeometry(asset,part){
  let pieces=cut.get(asset);
  if(!pieces)cut.set(asset,pieces={});
  if(pieces[part])return pieces[part];
  const {keep,trunk}=parts[part],source=asset.geometry.attributes;
  const {position,region}=source,index=asset.geometry.index;
  const bones=part==='arms'&&[sleeveBones(asset.joints,'R',right),sleeveBones(asset.joints,'L',left)];
  const p=new V();
  const wanted=k=>{
    if(region.getX(k)>=.5)return false;
    if(!bones)return keep.includes(strongest(source,k));
    const {side,shoulder,up}=position.getX(k)<0?bones[0]:bones[1];
    const joint=strongest(source,k);
    // The last faces of a plain sleeve end on the hand. Tucking brings that
    // corner back under the cuff.
    if(keep.includes(joint)||joint===side.hand)return true;
    if(weightOf(source,k,side.arm)<=SHOULDER_WEIGHT)return false;
    p.fromBufferAttribute(position,k).sub(shoulder);
    const along=p.dot(up);
    return p.addScaledVector(up,-along).length()<SHOULDER_RADIUS
  };
  const hidden=k=>{
    const {wrist,fore}=position.getX(k)<0?bones[0]:bones[1];
    return p.fromBufferAttribute(position,k).sub(wrist).dot(fore)<UNDER_CUFF
  };
  const used=[],slots=new Map(),kept=[];
  for(let i=0;i<index.count;i+=3){
    const corners=[0,1,2].map(j=>index.getX(i+j));
    if(corners.every(wanted)&&!(bones&&corners.every(hidden)))kept.push(...corners)
  }
  const order=kept.map(k=>{
    if(!slots.has(k)){slots.set(k,used.length);used.push(k)}
    return slots.get(k)
  });
  // A cap repeats the fabric of the edge it grows from.
  const tips=[];
  if(bones)for(const {a,b,centre,up} of closeShoulders(position,kept,bones)){
    order.push(slots.get(b),slots.get(a),used.length);
    tips.push([used.length,centre,up]);used.push(a)
  }
  const geometry=new T.BufferGeometry();
  for(const [name,a] of Object.entries(source)){
    const array=new a.array.constructor(used.length*a.itemSize);
    used.forEach((k,i)=>{for(let j=0;j<a.itemSize;j++)array[i*a.itemSize+j]=a.array[k*a.itemSize+j]});
    geometry.setAttribute(name,new T.BufferAttribute(array,a.itemSize,a.normalized))
  }
  if(bones)used.forEach((k,i)=>{
    if(strongest(source,k)<=CHEST)return;
    tuck(p.fromBufferAttribute(position,k),p.x<0?bones[0]:bones[1]);
    geometry.attributes.position.setXYZ(i,p.x,p.y,p.z)
  });
  for(const [i,centre,up] of tips){
    geometry.attributes.position.setXYZ(i,...centre.toArray());
    geometry.attributes.normal.setXYZ(i,...up.toArray())
  }
  const {jointIds:joints}=geometry.attributes;
  used.forEach((k,i)=>{
    const own=position.getX(k)<0?right:left;
    for(let j=0;j<4;j++){
      const joint=joints.getComponent(i,j);
      // Only the retained bones are posed in the cockpit. A minor thigh
      // weight left on a sleeve would pull its fabric back to world-up.
      if(keep.includes(joint))continue;
      const hand=joint===right.hand||joint===left.hand;
      joints.setComponent(i,j,trunk??(hand?own.fore:own.arm))
    }
  });
  geometry.setIndex(order);
  geometry.name=asset.geometry.name+' '+part;
  return pieces[part]=geometry
}

/** The player's own arms or legs in first person: the same model, texture
 * and shader that friends see. */
export class CharacterLimbs{
  constructor(light,part){
    Object.assign(this,{light,part,id:null});
    this.mesh=new T.Mesh();
    this.mesh.name='Own '+part;
    this.mesh.frustumCulled=false;this.mesh.visible=false;
    // From the cockpit's frame to the campus, for sun and shade.
    this.place=new M();
    this.a=new V();this.b=new V();this.c=new V();this.frame=new M();this.fromEye=new M()
  }
  /** Returns true when the character changed. */
  wear(id){
    if(this.id===id)return false;
    const asset=this.light.visitors?.get(id);
    if(!asset)return false;
    this.id=id;
    this.visitor?.shader.dispose();
    const u={...this.light.u,alpha:{value:1},expression:{value:new T.Vector2()},
      focus:{value:new T.Vector4()},motion:{value:new T.Vector4()}};
    this.visitor=new Visitor(asset,{u,style:characterStyle(id),character:id,scale:1,idle:true});
    const {shader}=this.visitor;
    shader.defines.COCKPIT_VISITOR=1;
    shader.uniforms.cockpit={value:this.place};
    this.indoor=false;
    this.mesh.geometry=limbGeometry(asset,this.part);
    this.mesh.material=shader;this.mesh.visible=true;
    return true
  }
  // Rooms have no outdoor shadow maps to read.
  inside(indoor){
    if(!this.visitor||this.indoor===indoor)return;
    this.indoor=indoor;
    const {shader}=this.visitor;
    if(indoor)shader.defines.INDOOR_VISITOR=1;
    else delete shader.defines.INDOOR_VISITOR;
    shader.needsUpdate=true
  }
  heading(yaw,eye){this.place.makeRotationY(-yaw).setPosition(eye)}
  arm(side,wrist,elbow,shoulder){
    if(!this.visitor)return;
    const {pose,bind}=this.visitor,{arm,fore}=limbs(side);
    placeLimb(pose[arm],bind[arm],shoulder,elbow,ARM,across);
    placeLimb(pose[fore],bind[fore],elbow,wrist,FOREARM,across)
  }
  // Each sleeve rig has a frame at the wrist and one below the elbow, both
  // with +Z running up the arm.
  sleeve(side,joints,parent){
    const i=side<0?0:2,{a,b,c}=this;
    a.setFromMatrixPosition(joints[i]);
    b.set(0,0,lower).applyMatrix4(joints[i]);
    if(parent)for(const v of [a,b])v.applyMatrix4(parent);
    // The jacket these joints were made for had its shoulders ahead of the
    // eyes. A real shirt there would fill the view.
    const holder=this.mesh.parent;
    holder.updateWorldMatrix(true,false);
    c.set(side*SOCKET[0],SOCKET[1],SOCKET[2]).applyMatrix4(this.fromEye.copy(holder.matrixWorld).invert());
    c.sub(b).clampLength(0,LONGEST_ARM).add(b);
    this.arm(side,a,b,c)
  }
  hide(side){
    if(!this.visitor)return;
    const {arm,fore}=limbs(side);
    this.visitor.pose[arm].copy(HIDDEN);this.visitor.pose[fore].copy(HIDDEN)
  }
  leg(side,hip,knee,foot){
    if(!this.visitor)return;
    const {pose,bind,soles}=this.visitor,{thigh,shin,shoe,index}=limbs(side);
    pose[shoe].multiplyMatrices(foot,lastToPedal).multiply(bind[shoe]);
    const ankle=this.a.copy(soles[index].foot).applyMatrix4(pose[shoe]);
    placeLimb(pose[thigh],bind[thigh],hip,knee,THIGH,across);
    placeLimb(pose[shin],bind[shin],knee,ankle,SHIN,across)
  }
  hips(centre,lean){
    if(!this.visitor)return;
    const {pose,bind}=this.visitor;
    this.frame.makeRotationFromEuler(new T.Euler(lean,Math.PI,0,'YXZ')).setPosition(centre);
    pose[PELVIS].multiplyMatrices(this.frame,bind[PELVIS])
  }
  // The cut geometry is kept with its model for the next wearer.
  dispose(){this.visitor?.shader.dispose()}
}
