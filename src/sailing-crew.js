import * as T from 'three';
import {clamp} from './geo.js';
import {release} from './mesh.js';
import {Visitor,placeLimb as limb} from './life-visitor.js';
import {bend,handRelease} from './sailing-rules.js';
import {vestGeometry} from './sailing-vest.js';
import {bottom} from './sailing-hull.js';
import {controllerMesh,ELBOWS_OUT,Gaze,REACH,SEATED_DROP,TILT,WRIST} from './drone-controller.js';

const M=T.Matrix4,V=T.Vector3;
const basis=new M(),head=new M(),frame=new M(),euler=new T.Euler();
const up=new V(0,1,0),x=new V(),y=new V(),z=new V();
const hip=new V(),ankle=new V(),knee=new V(),pole=new V();
const shoulder=new V(),elbow=new V(),wrist=new V(),grasp=new V();
const d=new V(),h=new V(),knuckles=new V(),tip=new V(),sideways=new V(),facing=new V();
const chair=new V(),position=new V();
const slices=new WeakMap();

// The exported visitors have a contiguous body before the face and hair.
// Reuse those same buffers in first person, omitting only the head. The
// shared source geometry and its draw range must not be mutated.
function bodyOnly(g){
  let body=slices.get(g);
  if(body)return body;
  const {region}=g.attributes;
  let count=0;
  while(count<g.index.count&&region.getX(g.index.getX(count))<.5)count+=3;
  body=new T.BufferGeometry();
  for(const [name,a] of Object.entries(g.attributes))body.setAttribute(name,a);
  body.setIndex(g.index);body.setDrawRange(0,count);
  body.boundingSphere=g.boundingSphere;
  slices.set(g,body);
  return body
}
function bendJoint(a,b,guide,first,second,middle){
  d.subVectors(b,a);
  const span=Math.max(.0001,d.length());
  d.multiplyScalar(1/span);
  const k=.5*(span+(first*first-second*second)/span);
  const rise=Math.sqrt(Math.max(.0002,first*first-k*k));
  h.copy(guide).addScaledVector(d,-guide.dot(d)).normalize();
  middle.copy(a).addScaledVector(d,k).addScaledVector(h,rise)
}
function forearmFrame(target,axis,from,sign,free){
  z.copy(axis);
  y.subVectors(target,from).multiplyScalar(1-free);
  y.addScaledVector(tip.set(-sign*.66,-.25,-.42),.125+.293*free);
  y.addScaledVector(z,-z.dot(y)).normalize();
  x.crossVectors(y,z).normalize();
  wrist.copy(target).addScaledVector(x,.031*sign).addScaledVector(y,-.069).addScaledVector(z,-.003);
  frame.makeBasis(x,y,z).setPosition(wrist)
}

// A Visitor's bind transforms and shader retain the original body shape,
// expression, skin and clothing. Solve its 15 bones in the boat frame.
export class SailingCrew{
  constructor(root,light,material,id='f09',remote=false){
    Object.assign(this,{remote,root,light});
    const asset=light.visitors?.get(id)||light.visitors?.get('f09');
    if(!asset)return;
    const u={...light.u,alpha:{value:1},expression:{value:new T.Vector2()},
      focus:{value:new T.Vector4()},motion:{value:new T.Vector4(4,0,0,0)}};
    const visitor=this.visitor=new Visitor(asset,{u,style:4,scale:1,idle:true,seated:true});
    visitor.shader.uniforms.seatedScale.value=0;
    // Fit the shared shoulder contact shade to the two PFD straps.
    visitor.shader.uniforms.gear.value.y=.105/visitor.bind[1].elements[0];
    visitor.shader.uniforms.grasp.value.set(1.01,1.01);
    this.shoes=new T.Vector4();
    this.mesh=new T.Mesh(asset.geometry,visitor.shader);
    this.mesh.name='Dinghy skipper';
    this.mesh.userData.shared=true;
    this.vest=new T.Mesh(vestGeometry(visitor,remote),material);
    this.vest.name='Personal flotation device';
    this.vest.matrixAutoUpdate=false;
    root.add(this.mesh,this.vest);
    this.far=false
  }
  leg(i,sign,turn,lift,yaw){
    const {bind:b,pose:o,soles}=this.visitor;
    const j=3+5*i,w=Math.abs(turn);
    hip.copy(chair).addScaledVector(sideways,sign*.088);
    const over=4*w*(1-w),across=turn*sign<0?over:0;
    // In a tack the aft foot steps behind the case before it changes
    // sides. When settled both shoes lie underneath the hiking straps.
    const station=.274+.472*w+.16*sign*turn+.232*across;
    ankle.set(-(.143-.024*lift)*turn-.18*sign*(1-w),
      bottom(station)+.082+.121*over,station);
    const angle=yaw+.14*turn+.081*sign;
    // Pass each arch to the cockpit material in the boat's own frame.
    this.shoes.setComponent(2*i,ankle.x+.072*Math.sin(angle));
    this.shoes.setComponent(2*i+1,ankle.z+.072*Math.cos(angle));
    basis.makeRotationY(angle).setPosition(ankle);
    o[j+2].multiplyMatrices(basis,b[j+2]);
    ankle.copy(soles[i].foot).applyMatrix4(o[j+2]);
    pole.copy(facing).addScaledVector(sideways,.26*sign).addScaledVector(up,.554);
    bendJoint(hip,ankle,pole,.437,.422,knee);
    limb(o[j],b[j],hip,knee,.459,sideways);
    limb(o[j+1],b[j+1],knee,ankle,.447,sideways)
  }
  arm(i,sign,turn,controls){
    const {bind:b,pose:o,shoulder:origins,shader}=this.visitor;
    const j=6+5*i;
    shoulder.copy(origins[i]).applyMatrix4(this.vest.matrix);
    const aft=turn*sign>0,free=handRelease(turn*.68);
    // Release, pass under the boom and exchange controls during the tack.
    grasp.copy(aft?controls.handle:controls.collection).lerp(tip.set(-.228*sign,.723,.299),free);
    const axis=aft?controls.handoff:controls.sheets;
    knuckles.copy(axis).negate();
    const release=tip.set(-sign*.32,-.407,.897).normalize();
    knuckles.lerp(release,free).normalize();
    shader.uniforms.grasp.value.setComponent(i,1.015-.85*free);
    pole.copy(sideways).multiplyScalar(.83*sign).addScaledVector(facing,-.644).addScaledVector(up,-1);
    forearmFrame(grasp,knuckles,shoulder,sign,free);
    bendJoint(shoulder,wrist,pole,.31,.279,elbow);
    forearmFrame(grasp,knuckles,elbow,sign,free);
    bendJoint(shoulder,wrist,pole,.31,.279,elbow);
    limb(o[j],b[j],shoulder,elbow,.31,sideways);
    limb(o[j+1],b[j+1],elbow,wrist,.279,sideways);
    o[13+i].multiplyMatrices(frame,b[13+i])
  }
  // Both hands leave the boat for the drone's controller.
  holdController(yaw){
    if(!this.controller)this.root.add(this.controller=controllerMesh(this.light));
    const mesh=this.controller,origins=this.visitor.shoulder;
    grasp.copy(origins[0]).add(origins[1]).multiplyScalar(.5).applyMatrix4(this.vest.matrix);
    grasp.addScaledVector(facing,REACH).addScaledVector(up,-SEATED_DROP);
    mesh.position.copy(grasp);
    mesh.rotation.set(TILT,yaw,0,'YXZ');
    mesh.updateMatrix();
    for(let i=0;i<2;i++)this.controllerArm(i,i?1:-1)
  }
  controllerArm(i,sign){
    const {bind:b,pose:o,shoulder:origins,shader}=this.visitor,j=6+5*i;
    shoulder.copy(origins[i]).applyMatrix4(this.vest.matrix);
    wrist.set(sign*WRIST[0],WRIST[1],WRIST[2]).applyMatrix4(this.controller.matrix);
    pole.copy(sideways).multiplyScalar(ELBOWS_OUT*sign).addScaledVector(facing,-.3).addScaledVector(up,-1);
    bendJoint(shoulder,wrist,pole,.31,.279,elbow);
    limb(o[j],b[j],shoulder,elbow,.31,sideways);
    limb(o[j+1],b[j+1],elbow,wrist,.279,sideways);
    y.subVectors(wrist,elbow).normalize();
    z.crossVectors(sideways,y).normalize();
    x.crossVectors(y,z).normalize();
    o[13+i].multiplyMatrices(frame.makeBasis(x,y,z).setPosition(wrist),b[13+i]);
    shader.uniforms.grasp.value.setComponent(i,.962)
  }
  watchDrone({drone,time},yaw){
    const gaze=this.gaze??=new Gaze();
    this.root.worldToLocal(d.set(drone.x,drone.y,drone.z)).sub(position);
    gaze.follow(d.x,d.y,d.z,yaw,time-(this.watchedAt??time));
    this.watchedAt=time;
    head.makeRotationFromEuler(euler.set(gaze.nod,yaw+gaze.turn,0,'YXZ')).setPosition(position)
  }
  update(pose,controls,t,helm,piloting){
    const actor=this.visitor;
    if(!actor)return;
    const {asset,bind:b,pose:o,shader:{uniforms:u}}=actor;
    this.mesh.geometry=helm?bodyOnly(asset.geometry):this.far&&asset.distant?asset.distant:asset.geometry;
    const {crew,heel}=pose,{duck}=controls;
    const turn=clamp(crew/.68,-1,1);
    const hike=bend(.824,.974,Math.abs(crew));
    const yaw=Math.PI+1.213*turn;
    const pitch=.139+.566*duck-.187*hike+.023*Math.sin(1.64*t);
    chair.set(.62*crew,.534-.094*duck,.639+.194*duck);
    sideways.set(Math.cos(yaw),0,-Math.sin(yaw));
    facing.set(Math.sin(yaw),0,Math.cos(yaw));
    const body=this.vest.matrix;
    body.makeRotationFromEuler(euler.set(pitch,yaw,.174*heel,'YXZ')).setPosition(chair);
    this.vest.matrixWorldNeedsUpdate=true;
    basis.makeRotationFromEuler(euler.set(.097,yaw,0,'YXZ')).setPosition(chair);
    o[0].multiplyMatrices(basis,b[0]);
    o[1].multiplyMatrices(body,b[1]);
    position.copy(actor.head).applyMatrix4(body);
    head.makeRotationFromEuler(euler.set(.065+.209*duck+.024*Math.sin(t*1.9),
      Math.PI+.47*turn+.084*Math.sin(.84*t),-.331*heel,'YXZ')).setPosition(position);
    if(piloting)this.watchDrone(piloting,yaw);
    o[2].multiplyMatrices(head,b[2]);
    for(let i=0;i<2;i++){
      const sign=i?1:-1;
      this.leg(i,sign,turn,hike,yaw);
      if(!piloting)this.arm(i,sign,turn,controls)
    }
    if(piloting)this.holdController(yaw);
    if(this.controller)this.controller.visible=!!piloting;
    const blink=1-bend(.015,.118,Math.abs(t%4.18-1.325));
    u.motion.value.y=Math.sin(t*1.618);
    u.expression.value.set(blink,.218);
    u.focus.value.set(.053*Math.sin(1.54*t)-.131*turn,-.046+.016*Math.cos(t),.11,0)
  }
  dispose(){
    this.mesh?.removeFromParent();
    if(this.vest)release(this.vest);
    if(this.controller)release(this.controller);
    this.visitor?.shader.dispose()
  }
}
