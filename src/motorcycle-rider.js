// A rider for the motorcycle: the game's own visitor in a full-face helmet.
//   const helmet=new Helmet(machine,bike);       // adds itself to machine.root
//   animateStudent(actor,entry,floor,time);      // the usual idle pose first
//   seatRider(actor,bike,{time,resting,upright,tuck,lean,look,bars}); // then hands, feet and head
//   helmet.wear(actor); actor.visitor.update(actor,grade);
// Create the actor with idle and paddling set and ride off, so that it sits
// upright at the hips and gets no bicycle helmet. Put actor.mesh and machine.root
// at the same place. resting 0..1 puts the left foot on the road, upright 0..1
// straightens the back for hands that hold something else than the bars. tuck 0..1 lies down behind
// the screen. lean is that of the machine, in radians to the right: the rider moves into the bend a
// little and holds the head up. look turns the head to the right. bars is the matrix that turns the
// bars, see Motorcycle.moves.
import * as T from 'three';
import {Shape,shell,crown,clear,joints} from './motorcycle-shape.js';
import {reachTarget,shoulderPoint} from './people.js';
import {race} from './life-visitor-material.js';
import {TAU} from './geo.js';

const V=T.Vector3;
const hips=new V(),target=new V(),axis=new V(),palm=new V(),up=new V();
const mix=T.MathUtils.lerp;

export function seatRider(actor,{pose,grips:[a,b]},{time=0,resting=0,upright=0,tuck=0,lean=0,look=0,bars=null}={}){
  const {foot,toe,rest,hand}=pose,m=actor.matrices,{style}=actor,breath=actor.u.motion.value.y;
  const back=mix(mix(pose.lean-.05*resting,pose.tuck,tuck),.06,upright)+.005*breath;
  // The shoulders follow the bars, or one hand would not reach its grip at the lock.
  const twist=bars?.55*Math.atan2(bars.elements[8],bars.elements[10]):0;
  m.body.makeRotationFromEuler(actor.euler.set(back,twist,.12*lean,'YXZ')).setPosition(hips.set(...pose.hips).setX(-.05*lean));
  // The neck bends back to keep the eyes on the road.
  const neck=shoulderPoint(actor,0,style,breath);
  m.head.makeRotationFromEuler(actor.euler.set(.02+.10*tuck+.012*Math.sin(.9*time+style),.035*Math.sin(.5*time+style)-look,-.55*lean,'YXZ')).setPosition(neck);
  for(const [s,j] of [['l',-1],['r',1]]){
    // The ball of the foot is on the peg, the knees are outside the tank.
    const down=j>0?resting:0,[x,y,z]=foot.map((v,i)=>mix(v,rest[i],down));
    target.set(j*x,y,z);
    reachTarget(m[s+'thigh'],m[s+'shin'],new V(hips.x+j*.089,hips.y,hips.z),target,.459,.447,1,-j*mix(pose.knee,pose.kneeRest,down));
    m[s+'shoe'].makeRotationFromEuler(actor.euler.set(mix(toe[0],0,down),j*mix(toe[1],.35,down),0,'YXZ')).setPosition(target);
    // Hands close round the grips.
    axis.set(j*(b[0]-a[0]),b[1]-a[1],b[2]-a[2]).normalize();
    target.set(j*hand[0],hand[1],hand[2]);
    if(bars){axis.transformDirection(bars);target.applyMatrix4(bars)}
    reachTarget(m[s+'arm'],m[s+'fore'],shoulderPoint(actor,j,style,breath),target,.31,.279,-1,j*pose.arm);
    // Palm frame: y from wrist to knuckles, z along the grip to the little finger.
    palm.set(-j*.02,-.16,1);if(bars)palm.transformDirection(bars);
    palm.addScaledVector(axis,-palm.dot(axis)).normalize();up.crossVectors(palm,axis).normalize();
    m[j<0?'front':'rear'].makeBasis(up,palm,axis).setPosition(target.set(0,.279,0).applyMatrix4(m[s+'fore']))
  }
}

// A full-face helmet around the head joint and its clear shield. The
// machine alone can be shown without them.
const helm=[[-.104,.040,-.030],[-.088,.082,-.012],[-.055,.108,.002],[-.010,.124,.010],[.045,.131,.012],[.105,.132,.008],[.158,.123,.002],[.206,.096,-.006],[.236,.056,-.012],[.248,.012,-.014]];
export function helmet(level=2){
  const m=new Shape(),n=[10,16,30][level],rows=level?helm:helm.filter((_,i)=>i%2);
  // Longer front to back than across, with a chin bar that juts forward.
  const at=(y,r,z,a)=>{
    const f=Math.max(0,Math.cos(a)),chin=Math.exp(-(((y+.045)/.05)**2));
    return [r*.985*Math.sin(a),y+.012*chin*f,z+.012+r*Math.cos(a)*(Math.cos(a)>0?1.16+.20*chin*f:1.27)]
  };
  const points=[],faces=[];
  for(const [y,r,z] of rows)for(let i=0;i<n;i++)points.push(at(y,r,z,i*TAU/n));
  for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){const k=(i+1)%n;faces.push([(j-1)*n+i,(j-1)*n+k,j*n+k,j*n+i])}
  faces.push(Array.from({length:n},(_,i)=>(rows.length-1)*n+i));
  m.on(joints.head,()=>shell(m,points,faces,0xffffff,crown,{crease:1.3,about:[0,.06,.01]}));
  return m.build()
}
export function shield(level=2){
  const m=new Shape(),n=level>1?14:7,points=[],faces=[],rows=[[.028,.1335],[.060,.137],[.100,.1375],[.142,.131]];
  for(const [y,r] of rows)for(let i=0;i<=n;i++){const a=(i/n-.5)*2.5;points.push([r*.995*Math.sin(a),y,.021+r*1.175*Math.cos(a)])}
  for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){const a=(j-1)*(n+1)+i,b=a+n+1;faces.push([a,a+1,b+1,b])}
  m.on(joints.head,()=>shell(m,points,faces,0xdfe8ec,clear,{crease:2,about:[0,.06,0],uv:(p,i)=>[(i%(n+1))/n,Math.floor(i/(n+1))/3]}));
  return m.build()
}

// Hair, buns and hats are pressed into the helmet. The figure itself stays as
// it is. A changed copy of its points is kept for everyone who looks the same.
const pressed=new WeakMap(),middle=new V(0,.082,.016),slack=.004;
let hull;
function press({position,jointIds},bones){
  if(!hull){
    const {index,attributes}=helmet(1);
    hull=Array.from({length:index.count/3},(_,i)=>[0,1,2].map(k=>new V().fromBufferAttribute(attributes.position,index.getX(3*i+k))))
  }
  const points=position.clone(),neck=new V(...bones.Head).add(middle),ray=new T.Ray(middle),p=new V(),hit=new V();
  for(let i=0;i<points.count;i++){
    if(jointIds.getX(i)!==2)continue;
    const r=p.fromBufferAttribute(points,i).sub(neck).length();
    // No part of the shell is closer than this.
    if(r<.1)continue;
    ray.direction.copy(p).divideScalar(r);
    for(const t of hull)if(ray.intersectTriangle(...t,false,hit)){
      const most=hit.distanceTo(middle)-slack;
      if(r>most)points.setXYZ(i,...p.setLength(most).add(neck).toArray());
      break
    }
  }
  return points
}
function underHelmet(geometry,bones){
  const {attributes}=geometry,{position,jointIds}=attributes;
  if(pressed.has(geometry)||!jointIds)return pressed.get(geometry)??geometry;
  if(!pressed.has(position))pressed.set(position,press(attributes,bones));
  const g=new T.BufferGeometry();
  for(const [name,a] of Object.entries(attributes))g.setAttribute(name,name==='position'?pressed.get(position):a);
  g.setIndex(geometry.index);g.boundingSphere=geometry.boundingSphere;
  pressed.set(geometry,g).set(g,g);
  return g
}
// Shell and clear shield share the motorcycle's finish, so they cost two draws.
export class Helmet{
  constructor(machine,bike){
    this.machine=machine;this.jacket=bike.jacket;
    const {shop,finish}=machine;
    this.shell=new T.Mesh((shop.helmet??=[helmet(1),shield(1)])[0],finish[0]);
    this.shield=new T.Mesh(shop.helmet[1],finish[1]);this.shield.renderOrder=11;
    this.shell.frustumCulled=this.shield.frustumCulled=false;
    machine.root.add(this.shell,this.shield)
  }
  wear(actor){
    race(actor.visitor?.shader,this.jacket);
    this.machine.moves[joints.head].copy(actor.matrices.head);
    actor.mesh.geometry=underHelmet(actor.mesh.geometry,actor.source?.joints)
  }
}
