// Real visitor skins, an artificial clock and a flat floor. No renderer,
// network connection or recorded motion is needed for this check.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {CHARACTERS} from '../src/characters.js';
import {People} from '../src/people.js';
import {Company} from '../src/room-avatars.js';
import {DANCES,DANCE_MS,HIDDEN_DANCES,danceBeat,dancePose} from '../src/room-dance.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {parts,position} from './visitor-skin.mjs';

const raw=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.61,.64,.48),visitors};
const world={floor:()=>0,walls:[]},settings={reduce:false};
const game={scene,light,world,settings,life:{people:new People(scene,world,light)}};
const company=new Company(game,1);
const start=5000;
let now=start;
const original=performance;
globalThis.performance={now:()=>now};
const peer={id:'friend',name:'Visitor',seat:3};
const base={mode:'walk',x:0,z:0,y:0,yaw:180,forward:0,side:0,interior:0};
const draw=(ms,updates={},d=3)=>{
  now=start+ms;
  company.begin();
  company.draw(peer,{...base,...updates},Infinity,now*.001,.04,d,2);
  company.end();
  return company.records.get(peer.id).actor
};
const point=(bone,length=0)=>new T.Vector3(0,length,0).applyMatrix4(bone);
const toe=bone=>new T.Vector3(0,-.082,.193).applyMatrix4(bone);
const sides=['l','r'];
const shoes=actor=>sides.map(s=>actor.matrices[s+'shoe']);
const fresh=kind=>peer.dance={kind,started:start};
assert.deepEqual(DANCES.map(v=>v.kind),['step','twist','groove']);
assert.equal(DANCE_MS,4800);
const stats={poses:0,wristSpeed:0,hipSpeed:0,minSole:1,maxSole:-1,tipSlip:0};
for(const {id} of CHARACTERS){
  peer.character=id;
  delete peer.dance;
  const actor=draw(0),rest=shoes(actor).map(m=>m.clone());
  const soles=parts(actor,5,10).filter(i=>actor.mesh.geometry.attributes.position.getY(i)<.053);
  assert(soles.length);
  const sidesOf=soles.map(i=>actor.mesh.geometry.attributes.jointIds.getX(i)===5?0:1);
  for(const kind of [...DANCES.map(v=>v.kind),...HIDDEN_DANCES]){
    fresh(kind);
    let height=0,twist=0,x=0,last;
    for(let t=0;t<=DANCE_MS;t+=40){
      const a=draw(t),m=a.matrices;
      assert.equal(a,actor);assert.equal(actor.visitor.asset.id,id);
      assert([...actor.u.pose.value,...actor.visitor.pose].every(m=>m.elements.every(Number.isFinite)));
      assert.equal(actor.mesh.position.length(),0,'root must stay still');
      const wrist=sides.map(s=>point(m[s+'fore'],.279)),hip=point(m.body);
      height=Math.max(height,...wrist.map(p=>p.y-point(m.head).y));
      twist=Math.max(twist,Math.abs(m.body.elements[8]));
      x=Math.max(x,Math.abs(hip.x));
      if(last){
        stats.wristSpeed=Math.max(stats.wristSpeed,...wrist.map((p,i)=>p.distanceTo(last.wrist[i])/.04));
        stats.hipSpeed=Math.max(stats.hipSpeed,hip.distanceTo(last.hip)/.04)
      }
      const soleHeights=[Infinity,Infinity];
      for(let i=0;i<soles.length;i++){
        const side=sidesOf[i];
        soleHeights[side]=Math.min(soleHeights[side],position(a,soles[i]).y)
      }
      const low=Math.min(...soleHeights);
      stats.minSole=Math.min(stats.minSole,low);
      stats.maxSole=Math.max(stats.maxSole,low);
      assert(low>-.002&&low<.0025,kind+' '+id+' airborne or underground '+low);
      for(const [i,shoe] of shoes(a).entries()){
        if(!t||t===DANCE_MS)assert(shoe.equals(rest[i]),kind+' did not return to rest');
        if(kind==='step'){
          if(last&&soleHeights[i]<.00105&&last.soleHeights[i]<.00105){
            const slip=point(shoe).distanceTo(last.feet[i]);
            stats.tipSlip=Math.max(stats.tipSlip,slip);
            assert(slip<.003,'planted foot sliding '+slip)
          }
        }else if(kind==='jntm'){
          if(soleHeights[i]<.00105){
            const foot=toe(shoe),anchor=toe(rest[i]);
            assert(Math.hypot(foot.x-anchor.x,foot.z-anchor.z)<1e-6,'planted toe must stay anchored')
          }
        }else{
          const foot=toe(shoe),anchor=toe(rest[i]);
          assert(Math.hypot(foot.x-anchor.x,foot.z-anchor.z)<1e-6,'toe must stay planted')
        }
        const s=sides[i],arm=m[s+'arm'],fore=m[s+'fore'];
        assert(point(arm,.31).distanceTo(point(fore))<1e-5,'separated elbow');
        assert(Math.abs(point(arm).distanceTo(point(fore))-.31)<1e-5);
        assert(wrist[i].distanceTo(point(m.head))>.22,'hand through face');
        const ankle=point(shoe),knee=point(m[s+'shin']);
        assert(Math.abs(knee.distanceTo(ankle)-.447)<.001,'disconnected lower leg')
      }
      last={hip,wrist,feet:shoes(a).map(m=>point(m)),soleHeights};
      stats.poses++
    }
    if(kind==='step')assert(x>.20,'lateral weight transfer');
    if(kind==='twist')assert(twist>.4,'counter-rotation');
    if(kind==='groove')assert(height>.23,'wrist rises to the crown');
    settings.reduce=true;
    fresh(kind);
    const still=draw(1800),hold=point(still.matrices.body);
    assert(hold.distanceTo(point(draw(3120).matrices.body))<1e-5);
    assert(shoes(still).every((m,i)=>m.equals(rest[i])));
    settings.reduce=false;
    fresh(kind);
    const near=point(draw(1620).matrices.body);
    assert(near.distanceTo(point(draw(1620,{},42).matrices.body))<1e-5,'LOD changed the motion')
  }
}
assert(stats.wristSpeed<7&&stats.hipSpeed<1.6);
// Try a lawn across and along a slope. Keep the standing solver's shoe
// orientation, allowing for the thickness of the sole on a cross-slope.
world.floor=(x,z)=>x*.147-z*.079;
const soles=parts(draw(0),5,10);
for(const yaw of [0,80,144])for(const {kind} of DANCES){
  fresh(kind);
  for(let t=40;t<DANCE_MS;t+=120){
    const actor=draw(t,{yaw});
    let low=1;
    for(const i of soles){
      const p=position(actor,i,true);
      low=Math.min(low,p.y-world.floor(p.x,p.z))
    }
    assert(Math.abs(low)<.015,'lost contact on a hill')
  }
}
// A ledge at either side leaves enough room for the in-place tap only.
world.floor=x=>Math.abs(x)>.24?-.2:0;
fresh('step');
for(let t=0;t<DANCE_MS;t+=80){
  const actor=draw(t);
  assert(shoes(actor).every(m=>Math.abs(point(m).x)<.15));
  assert(Math.abs(point(actor.matrices.body).x)<.1)
}
world.floor=()=>0;
// At the direction change the head and wrists should continue across
// the centreline without a one-frame reversal of their velocity.
fresh('step');
const sample=t=>{
  const m=draw(t).matrices;
  return [point(m.lfore,.279),point(m.rfore,.279),new T.Vector3(0,0,.25).applyMatrix4(m.head)]
};
const before=sample(2396),middle=sample(2400),after=sample(2404);
for(let i=0;i<middle.length;i++){
  const a=middle[i].clone().sub(before[i]),b=after[i].clone().sub(middle[i]);
  assert(a.distanceTo(b)/.004<.055,'abrupt arm or head reversal at the fourth count')
}
const old=fresh('step');
assert.equal(danceBeat(old,true,true,start+50),0,'do not drag feet during network interpolation');
assert(danceBeat(old,true,false,start+150)>0);
assert.equal(danceBeat({kind:'unknown',started:0},true,false,250),0);
assert.equal(danceBeat({kind:'step',started:start+1},true,false,start),0);
assert.equal(danceBeat(old,true,false,start+DANCE_MS),0);
for(const event of [{forward:1.2},{x:.4},{mode:'bike'},{mode:'kayak'},{mode:'recumbent'},
  {piloting:{x:0,y:6,z:4}},{fishing:{dx:2,dz:-13,dy:-.8,pitch:16,tension:.1}}]){
  fresh('groove');
  const {rfore,head}=draw(1800).matrices;
  assert(point(rfore,.279).y>point(head).y+.18);
  draw(1840,event);
  assert.equal(danceBeat(peer.dance,true,false,start+1900),0);
  assert(point(draw(2000).matrices.rfore,.279).y<1.12,'interrupted dance resumed')
}
game.outdoorChairs={id:0,floor:0,grid:{get:()=>[{...base,foot:0,y:.46,tableX:0,tableZ:.79,tableY:.76}]}};
fresh('step');
assert(draw(2200).seated);
assert.equal(danceBeat(peer.dance,true,false,start+2360),0);
game.outdoorChairs=null;
game.software=true;
fresh('groove');
assert(point(draw(0).matrices.lfore,.279).y>1.7,'missed the first pose on a slow device');
game.software=false;
fresh('groove');draw(2500);
delete peer.dance;
assert(point(draw(2540).matrices.lfore,.279).y<1.12);
// The fallback outfit has no imported sole profiles or skin uniforms.
light.visitors=null;company.remove(peer.id);
for(const {kind} of DANCES){
  fresh(kind);
  const actor=draw(1580);
  assert(!actor.visitor);
  assert(actor.u.pose.value.every(m=>m.elements.every(Number.isFinite)))
}
company.dispose();
// Verify radial horn-dance heading stays rock-steady across the 4.2 s loop wrap
// and returns smoothly to the original heading once after the 8.4 s event ends.
{
  const flatWorld={floor:()=>0,collide:()=>false,walls:[],street:{near:()=>[]}};
  const crowd=new People(new T.Scene(),flatWorld,{solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.61,.64,.48),visitors});
  const cam=new T.PerspectiveCamera(60,1.6,.1,200);
  cam.position.set(10,1.7,5);cam.lookAt(10,1,0);cam.updateMatrixWorld();cam.updateProjectionMatrix();
  const agent={idle:true,ride:false,style:4,scale:1,coffee:false,start:0,speed:1,x:10,z:0,dx:-1,dz:0};
  crowd.lastX=cam.position.x;crowd.lastZ=cam.position.z;
  crowd.routes=[{agents:[agent]}];
  crowd.triggerDance(0,0,50,8.4,'jntm',dancePose,0);
  const angDiff=(a,b)=>Math.abs(((a-b+3*Math.PI)%(2*Math.PI))-Math.PI);
  const outYaw=Math.atan2(10,0),origYaw=Math.atan2(-1,0);
  const sample=t=>{
    crowd.update(cam,t,1/60,1,null,cam.position);
    const a=crowd.active.get(agent);
    assert(a&&a.mesh.visible,'NPC must remain visible');
    a.mesh.updateMatrixWorld();
    const worldToe=toe(a.matrices.lshoe).applyMatrix4(a.mesh.matrixWorld);
    return {yaw:a.mesh.rotation.y,worldToe};
  };
  sample(0);
  for(const t of [1.0,2.5,3.95,4.20,4.45,6.0,8.0]){
    const {yaw}=sample(t);
    assert(angDiff(yaw,outYaw)<1e-4,`heading drifted at t=${t}: got ${yaw}, expected ${outYaw}`);
  }
  // Check 60 Hz frame-to-frame world left-toe stability right across the 4.20 s midpoint wrap.
  let prevToe=null;
  for(let k=0;k<=48;k++){
    const t=3.80+k/60;
    const {yaw,worldToe}=sample(t);
    assert(angDiff(yaw,outYaw)<1e-4,`midpoint heading spin at t=${t.toFixed(3)}`);
    if(prevToe)assert(worldToe.distanceTo(prevToe)<.005,`world toe jump at t=${t.toFixed(3)}: ${worldToe.distanceTo(prevToe)}`);
    prevToe=worldToe;
  }
  const after=sample(8.55);
  assert(angDiff(after.yaw,origYaw)<1e-4,`heading did not return after 8.4 s: ${after.yaw}`);
}
globalThis.performance=original;
assert.equal(game.life.people.group.children.length,0);
console.log('Dances, skin contacts, reduced motion and gesture interruptions passed',stats)
