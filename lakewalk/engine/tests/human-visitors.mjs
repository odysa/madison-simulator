// node tests/human-visitors.mjs
import {position,parts} from './visitor-skin.mjs';
// Exercise the same imported models used by the renderer, including
// distance swaps, mirrored finger curl, footwear, props and table contacts.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {decodeVisitors} from '../src/visitor-library.js';
import {visitorFor} from '../src/life-visitor.js';
import {People,lanePoint} from '../src/people.js';
import {PLACES} from '../src/places.js';
import {Campus} from '../src/geo.js';
import {Terrace} from '../src/terrace.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const body=load('visitors');
const visitors=decodeVisitors(body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength));
const world={walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0};
const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors};
const people=new People(new T.Scene(),world,light);
const P=T.Vector3;
const camera=new T.PerspectiveCamera(66,1.65,.073,1000);
function exercise(path,time,dist,at=[-72,50],quality=2){
 const [x,z]=at;
 people.routes=[path];people.lastX=x+dist;people.lastZ=z;
 const y=world.floor(x,z);
 camera.position.set(x+dist,y+1.63,z);
 camera.lookAt(x,y+.84,z);
 people.update(camera,time,1/60,quality);
 return people.active.get(path.agents[0])
}
function walker(style){
 const agent={ride:false,style,scale:.94+.012*(style%10),start:50,speed:1.37,seed:106007+style*317,lane:.51};
 return {agents:[agent],line:[{x:-72,z:0,s:0},{x:-72,z:100,s:100}],length:100}
}

const seen=new Set();
let worstGap=0,lowest=0,highest=0,steps=0,maximumMismatch=0,props=0;
const metric=n=>Number((n*1000).toFixed(2));
for(let style=0;style<24;style++){
  const path=walker(style),a=exercise(path,0,4);
  const {visitor,mesh,source}=a;
  seen.add(source.id);
  const material=mesh.material;
  assert.equal(visitor.asset,source);
  assert.equal(mesh.geometry,source.geometry);
  assert.equal(material.uniforms.skin.value,visitor.pose);
  if(source.id==='f09')assert(material.uniforms.coatY.value+.038<.733);
  if(a.props){
    props++;
    assert.equal(a.props.parent,mesh);
    assert.equal(a.props.material.uniforms.pose,a.u.pose)
  }
  // An actor can move across the threshold many times. Changing only the
  // index buffer must leave the aligned rig, blink timing and pack intact.
  const initial=visitor.pose.map(m=>m.clone());
  for(const d of [19,23,14,6,21,4]){
    const near=d<16;
    const current=exercise(path,0,d);
    assert.equal(current,a);
    assert.equal(mesh.geometry,near?source.geometry:source.distant);
    assert.equal(mesh.material,material);
    assert.equal(a.visitor,visitor);
    for(let k=0;k<15;k++)assert(visitor.pose[k].equals(initial[k]),'pose popped at distance change')
  }
  const feet=[parts(a,5),parts(a,10)];
  for(let f=0;f<=90;f++){
    exercise(path,f/60,4);
    let supported=false;
    const {pose}=visitor;
    for(let h=0;h<2;h++){
      const side=h===0?'R':'L',shoe=a.matrices[h===0?'lshoe':'rshoe'];
      const ground=z=>new P(0,-.082,z).applyMatrix4(shoe).applyMatrix4(mesh.matrix).y;
      let min=Infinity;
      for(const i of feet[h])min=Math.min(min,position(a,i,true).y);
      assert(Number.isFinite(min));
      lowest=Math.min(lowest,min);highest=Math.max(highest,min);
      if(Math.min(ground(-.069),ground(.193))<.001){
        worstGap=Math.max(worstGap,min);steps++;
        supported=true
      }
      const wrist=7+h*5;
      for(const [name,j,k] of [['Foot',wrist-3,wrist-2],['Hand',wrist,13+h],['Calf',wrist-4,wrist-3]]){
        const p=new P(...source.joints[side+' '+name]);
        const mismatch=p.clone().applyMatrix4(pose[j]).distanceTo(p.applyMatrix4(pose[k]));
        maximumMismatch=Math.max(maximumMismatch,mismatch)
      }
    }
    assert(supported,'an unsupported step');
    for(const m of pose)assert(m.elements.every(Number.isFinite))
  }
}
assert.equal(seen.size,13);
assert(steps>2400&&worstGap<.002&&lowest>-.001&&highest>.03);
assert(maximumMismatch<.0001);
assert(props>8&&props<24);
console.log('Walking and distance changes',{models:seen.size,steps,
  soleMinMm:metric(lowest),soleLiftMm:metric(highest),contactGapMm:metric(worstGap),
  jointGapMm:metric(maximumMismatch),packs:props});

// Check a full pedal cycle, including steering angles beyond the tightest
// bend in any mapped route, with each variety of shoulder width.
let wristGap=0,pedalGap=0,stretch=0,helmets=0;
for(let style=0;style<24;style++){
  const path=walker(style);
  Object.assign(path.agents[0],{ride:true,begin:0,speed:4.5});
  path.circuit={at:t=>({x:-72,z:50,dx:0,dz:1,travel:4.5*t,steering:.78*Math.sin(4*t),lean:0})};
  for(let frame=0;frame<45;frame++){
    const actor=exercise(path,frame/40,3);
    const {matrices:m,visitor,source}=actor;
    assert(actor.props?.visible);
    if(!frame){
      const {x:visor,y:webbing}=visitor.shader.uniforms.gear.value;
      assert(visor===0||visor>.045&&visor<.059);
      assert.equal(!!visor,!!visitor.helmet);
      assert(webbing===0||webbing>.095&&webbing<.126);
      assert.equal(!!webbing,visitor.pack);
      const {joint,tile,position,normal}=actor.props.geometry.attributes;
      // Section normals remain valid as the webbing curves under each
      // arm. A zero-length tangent would turn the shoulder seam black.
      assert(position.array.every(Number.isFinite));
      for(let k=0;k<normal.count;k++){
        const len=Math.hypot(normal.getX(k),normal.getY(k),normal.getZ(k));
        assert(Math.abs(len-1)<.02)
      }
      let shell=0;
      // The bicycle frame also uses enamel. Only head enamel belongs to
      // the shell and the entire crown must lie above the brows.
      for(let k=0;k<tile.count;k++)if(tile.getX(k)===-12&&joint.getX(k)===2){
        assert(position.getY(k)>.085&&position.getY(k)<.281);
        shell++
      }
      assert.equal(shell>180,!!visitor.helmet);
      if(shell>0)helmets++
    }
    for(let i=0;i<2;i++){
      const key=i?'r':'l',side=i?1:-1;
      const sole=new P(0,-.098,.068).applyMatrix4(m[key+'shoe']);
      const pedal=new P(.139*side,0,.165*side).applyMatrix4(m.pedal);
      pedalGap=Math.max(pedalGap,pedal.distanceTo(sole));
      const wrist=new P(...source.joints[i?'L Hand':'R Hand']).applyMatrix4(visitor.pose[13+i]);
      const grip=new P(.231*side,1.102,.396).applyMatrix4(m.steer);
      wristGap=Math.max(wristGap,wrist.distanceTo(grip));
      for(const bone of ['arm','fore','thigh','shin']){
        const axis=new P().setFromMatrixColumn(m[key+bone],1);
        stretch=Math.max(stretch,Math.abs(axis.length()-1))
      }
    }
  }
}
assert(Math.max(wristGap,pedalGap,stretch)<.001&&helmets>=6&&helmets<24);
console.log('Cycling',{helmets,pedalMm:metric(pedalGap),wristMm:metric(wristGap),stretch:+stretch.toFixed(4)});

const campus=new Campus(JSON.parse(load('campus')),new Int16Array(load('height').buffer));
const scene=new T.Scene();
new Terrace(scene,campus,light);
const guests=new People(scene,campus,light);
let handMin=1,cupMin=1,restMax=0,count=0,blink=0,talking=0;
for(const guest of guests.terrace.agents){
  const {x,z,seated}=guest;
  guests.routes=[{agents:[guest]}];guests.lastX=x;guests.lastZ=z;
  camera.position.set(x,campus.floor(x,z)+1.61,z+2.2);
  camera.lookAt(x,campus.floor(x,z)+.9,z);
  const tips=[],sleeves=[];
  if(seated)count++;
  for(let f=0;f<=216;f++){
    guests.update(camera,f/12,1/12,2);
    const a=guests.active.get(guest);
    assert(a?.mesh.visible&&a.visitor);
    if(a.u.expression.value.x>.7)blink++;
    if(a.u.focus.value.z>.4)talking++;
    if(!f){
      tips.push(parts(a,13),parts(a,14));
      sleeves.push(parts(a,7),parts(a,12))
    }
    if(a.visitor.cup){
      const center=a.visitor.cup;
      assert(center.distanceTo(new P().setFromMatrixPosition(a.matrices.pedal))<.0001);
      let contact=0;
      for(const i of tips[0]){
        const p=position(a,i);
        const gap=Math.hypot(p.x-center.x,p.z-center.z)-.039-.087*(p.y-center.y);
        assert(gap>-.0001);
        if(gap<.001)contact++
      }
      assert(contact>10,'hand not resting on cup')
    }
    if(!a.seated)continue;
    const cup=new P().setFromMatrixPosition(a.matrices.pedal).applyMatrix4(a.mesh.matrix);
    for(let side=0;side<2;side++){
      let hand=Infinity;
      for(const points of [tips[side],sleeves[side]])for(const i of points){
        const p=position(a,i,true);
        if(Math.hypot(p.x-a.tableX,p.z-a.tableZ)<.519){
          const gap=p.y-a.mesh.position.y-.763;
          handMin=Math.min(handMin,gap);
          if(points===tips[side])hand=Math.min(hand,gap)
        }
        if(a.coffee&&!(a.visitor.cup&&side===0)&&Math.abs(p.y-cup.y)<.057)
          cupMin=Math.min(cupMin,Math.hypot(p.x-cup.x,p.z-cup.z)-.04)
      }
      if(!(a.visitor.cup&&side===0)&&a.manner.gesture<.01&&Number.isFinite(hand))restMax=Math.max(restMax,hand)
    }
  }
}
assert(count>=6&&blink>10&&talking>100);
assert(handMin>-.003&&restMax<.005&&cupMin>.001&&cupMin<.019);
console.log('Terrace contact',{guests:count,handMm:metric(handMin),cupMm:metric(cupMin),
  restingGapMm:metric(restMax),blink,talking});

// Check the full 544 s waterfront circuit. The same outfit or face
// should never pass its double within a conversational distance.
guests.lastX=Infinity;
camera.position.set(42,2,5);
guests.update(camera,0,.016,2);
const circuit=guests.routes.find(p=>p.shore),promenade=guests.routes.find(p=>p.plaza);
assert(circuit&&promenade);
const queue=[circuit,promenade,guests.terrace].flatMap(route=>
  route.agents.map(agent=>({route,agent,id:visitorFor(light,agent).id})));
for(let t=0;t<=552;t++){
  const nearby=[];
  for(const {route,agent,id} of queue){
    const {x,z}=agent.idle?agent:lanePoint(route,agent,agent.start+agent.speed*t);
    if(x< -24||x>110)continue;
    for(const other of nearby)if(other.id===id)
      assert(Math.hypot(x-other.x,z-other.z)>11,'repeated face on Terrace');
    nearby.push({x,z,id})
  }
}

// Actual mapped approaches. Measure physical toe and heel vertices on
// Temin Path, Bascom Hill, University Avenue and the Terrace promenades.
const trials=[
 ['lakeshore',-966250,36.5],['lakeshore',-966251,8],['bascom',2387816,53.5],['bascom',2387819,7.5],
 ['avenue',5719582,95],['avenue',5719581,9],['terrace',498752,62],['terrace',614142,16.5]
];
for(const [target,seed,start] of trials){
 const site=PLACES.find(p=>p.id===target);
 camera.position.set(site.x,campus.floor(site.x,site.z)+1.61,site.z);
 camera.rotation.set(site.pitch*Math.PI/180,-site.yaw*Math.PI/180,0,'YXZ');
 guests.lastX=Infinity;guests.update(camera,0,.02,1);
 const p=guests.routes.find(p=>p.agents.some(a=>a.seed===seed));
 const agent=p.agents.find(a=>a.seed===seed);
 guests.routes=[{...p,agents:[agent]}];
 let min=Infinity,max=-Infinity,missing=0,ids,asset;
 for(let i=-60;i<=60;i++){
   const t=start+i/20;
   const {x,z,dx,dz}=lanePoint(p,agent,agent.start+t*agent.speed);
   guests.lastX=x;guests.lastZ=z;
   camera.position.set(x+4*dz,campus.floor(x,z)+1.61,z-4*dx);camera.lookAt(x,campus.floor(x,z)+.93,z);
   guests.update(camera,t,.05,1);
   const a=guests.active.get(agent);
   if(!a?.mesh.visible){missing++;continue}
   asset=a.source.id;ids??=parts(a,5,10).filter(i=>a.mesh.geometry.attributes.position.getY(i)<.044);
   let support=Infinity;
   for(const j of ids){
      const q=position(a,j,true),surface=campus.floor(q.x,q.z);
      support=Math.min(support,q.y-surface)
   }
   min=Math.min(min,support);max=Math.max(max,support);
 }
 assert.equal(missing,0);
 assert(min>-.004&&max<.002,'shoe offset on '+target);
 console.log(target,asset,'support mm',metric(min),metric(max))
}
