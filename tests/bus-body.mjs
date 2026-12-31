// Paint, pose and shadows of the buses around the visitor, without a GPU.
import assert from 'node:assert/strict';
import * as T from 'three';
import {world as w,net} from './bus-near.mjs';
import {upperLevel} from '../src/overpasses.js';
import {body,place,follow,stand,vehicles} from '../src/bus-chassis.js';
import {coaches} from '../src/bus-coach.js';
import {edit,coachFinish} from '../src/bus-paint.js';
import {Coaches} from '../src/bus-body.js';

const line=key=>net.lines.find(l=>l.key===key);

// ---- the shader is made by edits of the traffic shader
assert.throws(()=>edit('void main(){}',[['nothing like this','x']]),/has changed near/);
for(const m of coachFinish({})){
  for(const part of ['livery(uv)','lettering(uv,coach.x','coach.y,2.)','opacity=.31'])
    assert.ok(m.fragmentShader.includes(part),part);
  assert.ok(m.vertexShader.includes('part*bend.w'))
}

// ---- pose: every wheel of the drawn bus stands where the chassis put it
const light={u:{},sun:new T.Vector3(.62,.64,.47)},group=new T.Group();
const all=new Coaches(group,light,w),camera=new T.PerspectiveCamera();
const turn=(p,a,b,at,s)=>{
  const x=p[a]-at[0],y=p[b]-at[1];
  p[a]=at[0]+Math.cos(s)*x-Math.sin(s)*y;p[b]=at[1]+Math.sin(s)*x+Math.cos(s)*y
};
const ground=(coach,d,left=0)=>{
  const c=coaches[coach.kind],p=new T.Vector3(left,0,c.nose-d),{x,y,w:twist}=coach.own.bend.value;
  if(c.long&&d>c.joint){
    const joint=[c.nose-c.joint,0];
    turn(p,'x','y',[0,0],twist);turn(p,'z','y',joint,y);turn(p,'z','x',joint,x)
  }
  coach.mesh.updateMatrixWorld();return coach.mesh.localToWorld(p)
};
let bent=0,worst=0,aside=0;
for(const [key,kind] of [['80 short loop','long'],['A east','long'],['28 west','short']]){
  const l=line(key),b=body(vehicles[kind]),coach=all.createBody(vehicles[kind]);
  assert.equal(coach.kind,kind);place(b,l,0);
  for(let s=0;s<l.length;s+=3){
    follow(b,l,s);b.stand=stand(b,w,upperLevel,b.stand);b.sign=null;coach.pose(b);
    bent=Math.max(bent,Math.abs(coach.own.bend.value.x));
    for(const [i,a] of b.stand.axles.entries()){
      const p=ground(coach,coaches[kind].axles[i]);
      const e=Math.hypot(p.x-a.x,p.z-a.z);
      aside=Math.max(aside,e);
      worst=Math.max(worst,Math.abs(p.y-a.y-.009))
    }
  }
}
assert.ok(bent>.6,'a long bus bends on Route 80');
assert.ok(worst<.09&&aside<.12,`${worst} ${aside}`);
// Fields that only the driver of the buses knows.
{
  const b=place(body(vehicles.long),line('A west'),700),coach=all.createBody('long');
  coach.pose(Object.assign(b,{sign:net.runs.find(r=>r.line===b.line),doors:{right:0,left:1},braking:1,fade:.4,turn:2}));
  const {ride,coach:own}=coach.own;
  assert.deepEqual(ride.value.toArray(),[2,1,.4,0]);
  assert.equal(own.value.z,1);assert.equal(own.value.w,1);assert.ok(own.value.x>=0);
  assert.ok(coach.glass.visible);
  b.doors={right:1,left:0};b.sign=null;b.braking=false;b.inside=true;coach.pose(b);
  assert.ok(!coach.glass.visible&&coach.people.visible,'dark glass before the eyes of a passenger');
  assert.deepEqual([ride.value.y,ride.value.w,own.value.x,own.value.z],[0,1,-1,0])
}
for(const b of [...all.bodies])b.dispose();
assert.equal(group.children.filter(o=>o.name==='Bus').length,0);

// ---- near shapes for the nearest few, everything below 60,000 triangles
{
  const list=[];
  for(const s of [600,626,652,678,704,730,756,782])
    list.push([all.createBody('long'),place(body(vehicles.long),line('A west'),s)]);
  const eye=list[3][1];camera.position.set(eye.x,8,eye.z+4);
  for(const [q,most,far] of [[0,3,32],[1,6,52],[2,6,52]]){
    for(const [c,b] of list)c.pose(b);
    all.update(camera,q);
    const near=list.filter(([c])=>c.near);
    assert.ok(near.length&&near.length<=most,`${q} ${near.length}`);
    for(const [,b] of near)assert.ok(Math.hypot(b.x-eye.x,b.z-eye.z)<far+18);
    let faces=0;for(const [c] of list)faces+=c.mesh.geometry.index.count/3;
    assert.ok(faces<=60000,`${faces} triangles`);
    assert.ok(list.every(([c])=>c.mesh.visible))
  }
  all.update(camera,2);
  assert.ok(list.every(([c])=>!c.mesh.visible),'no new pose, not drawn')
}
// ---- the shadow lies on the bridge, not on the street below it
{
  const l=line('A west'),b=body(vehicles.long),coach=all.createBody('long');
  const {position,footprint}=all.shadows;let raised=0;
  for(const s of [700,...Array.from({length:l.deck.length/2},(_,i)=>(l.deck[2*i]+l.deck[2*i+1])/2)]){
    place(b,l,s);b.stand=stand(b,w,upperLevel);b.fade=1;coach.pose(b);all.update(camera,2);
    const [front]=b.stand.bodies;let used=0;
    for(let i=0;i<77;i++){
      if(!footprint.getW(i))continue;
      const X=position.getX(i),Z=position.getZ(i);
      if(Math.hypot(X-b.x,Z-b.z)>5)continue;
      used++;assert.ok(Math.abs(position.getY(i)-front.y)<.5,`${s} ${position.getY(i)-front.y}`)
    }
    assert.ok(used>12,`${s}: ${used}`);
    if(front.y-w.altitude(b.x,b.z)>3)raised++
  }
  assert.ok(raised,'Campus Drive has bridges')
}
// Both bodies of a long bus know each other's shadow, a short bus has none.
{
  const l=line('80 short loop'),b=place(body(vehicles.long),l,5525),coach=all.createBody('long');
  coach.pose(b);all.update(camera,2);
  const {position,mate,hull,geometry}=all.shadows;
  assert.equal(geometry.drawRange.count,2*60*6);
  for(const [i,o] of [[0,b.boxes[1]],[77,b.boxes[0]]])for(let k=i;k<i+77;k+=19){
    const [A,B]=[mate.getX(k),mate.getY(k)];
    assert.ok(Math.hypot(o.x+A*o.dz+B*o.dx-position.getX(k),o.z-A*o.dx+B*o.dz-position.getZ(k))<1e-3);
    assert.ok(Math.abs(hull.getZ(k)-o.half)<1e-6)
  }
  const small=place(body(vehicles.short),line('28 west'),900);
  all.createBody('short').pose(small);all.update(camera,2);
  assert.ok([...Array(77).keys()].every(k=>hull.getZ(k)===0))
}
all.dispose();assert.equal(group.children.length,0);
console.log('Buses: paint, pose and shadows',{height:+worst.toFixed(3),aside:+aside.toFixed(3)});
