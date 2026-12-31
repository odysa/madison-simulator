// Run with node tests/indoor-stairs.mjs. Exercise the player, chairs,
// floor picking and friend interpolation over the Red Gym crossing.
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {Player} from '../src/player.js';
import {roomModel} from '../src/redgym-room.js';
import {floor,half,upper,spawn,exits,pose,roomPoint,redGymFloor,redGymArea,inside} from '../src/redgym-plan.js';
import {findSite,entrance,stepOut,validateInterior,gap,approach,clearWalk,indoorMeeting} from '../src/indoor-sites.js';
import {grounded,together,stepHeight} from '../src/indoor-level.js';
import {standUp,sitDown,freeChairs,selectChair,occupiedChair} from '../src/indoor-chair.js';
import {FriendMotion} from '../src/room-motion.js';
import {pose as decode,sample,validSample} from '../src/room-wire.js';

const {stage,seats}=roomModel();
const r=validateInterior({...findSite('redgym'),upper,spawn,exits,seats,counters:[],
  blocked:(...args)=>stage.blocked(...args),floorAt:redGymFloor,areaAt:redGymArea});
const s={mode:'walk'},p=new Player({},s,{step(){}},()=>{});
const near=(v,u,e=.000001)=>assert.ok(Math.abs(v-u)<e,`${v} vs ${u}`);
const stats={walks:0,m:0,frames:0,views:0,samples:0,meets:0,chairs:0};
const points=[[-5.712,-4.045],[-5.712,-5.59],[6.606,-5.59],[6.606,-2.393],
  [-1.714,-2.393],[-1.714,-9.7],[0,-14.53],[0,-19.46],[4.853,-19.46]].map(a=>roomPoint(...a));
assert.equal(r.id,3);
assert.equal(entrance({...stepOut(r,0),foot:floor}).site.id,r.id);
assert.equal(approach(r,0),spawn);
assert.ok(p.enter(r,spawn));
assert.equal(s.foot,floor);
function walk(path,end,fast,frame){
  const motion=new FriendMotion();
  let time=0,seq=0,last=-1e3,lastY=s.foot;
  for(const a of path.slice(1)){
    p.stop();
    s.yaw=(Math.atan2(a.x-s.x,s.z-a.z)*180/Math.PI+360)%360;
    p.keys.add('KeyW');
    if(fast)p.keys.add('ShiftLeft');
    for(let k=0;k<1500&&gap(s,a)>.048;k++){
      const dt=Math.min(frame(k),Math.max(.003,gap(s,a)/(fast?2.87:1.59)));
      const before={...s},m=p.tick(dt);
      assert.ok(m>0&&Math.abs(s.foot-before.foot)<m*.565+.00001);
      assert(!r.blocked(s.x,s.z,.224,s.foot));
      near(redGymFloor(s.x,s.z,s.foot),s.foot);
      near(p.eye,s.foot+1.65,.145);
      stats.frames++;stats.m+=m;time+=dt*1000;
      if(time-last<86)continue;
      const packet=sample(++seq,s,p,r.id,0,false,true);
      assert.ok(validSample(packet));motion.receive(packet,time,true);
      for(const advance of [0,36,67,104,149]){
        const t=motion.read(time+advance,r);
        assert.ok(grounded(r,t),JSON.stringify(t));
        assert.ok(!r.blocked(t.x,t.z,.18,t.y));
        assert.ok(Math.abs(t.y-lastY)<.55);
        stats.samples++;
        if(!advance)lastY=t.y
      }
      last=time
    }
    assert.ok(gap(s,a)<=.048,'blocked at '+inside(s.x,s.z))
  }
  near(s.foot,end);
  stats.walks++
}
for(const fast of [false,true])for(const frame of [()=>1/60,()=>1/24,k=>.014+.097*Math.sin(k*1.31)**2]){
  walk(points,upper,fast,frame);
  assert.equal(redGymArea(s.x,s.z,s.foot),'MSC Lounge');
  walk(points.toReversed(),floor,fast,frame);
  assert.equal(redGymArea(s.x,s.z,s.foot),'Entrance Hall')
}

// Both levels really are walkable here. Never select the other
// level when joining a guest or drawing a line of travel.
for(const v of [-4.561,-7.317,-10.217]){
  const q=pose(-1.714,v,0),low={...q,y:floor};
  assert.ok(!together(r,low,q));
  assert.ok(!clearWalk(r,q,low));
  const motion=new FriendMotion();
  for(const t of [q,low]){
    p.enter(r,t);
    const packet=sample(t===q?1:2,s,p,r.id,0,false,true);
    motion.receive(packet,100*(t===q?1:2),true);
    assert.equal(motion.samples.length,1);
    const peer=decode(packet),next=indoorMeeting(r,peer);
    assert.ok(next&&clearWalk(r,peer,next,.085));
    near(next.y,t.y);
    assert.ok(!indoorMeeting(r,{...peer,y:half}));
    stats.meets++
  }
}
function onStep(x,z,yaw){
  const q=pose(x,z,yaw);
  return {...q,y:redGymFloor(q.x,q.z)}
}
for(const a of [spawn,onStep(3,-5.59,90),onStep(6,-4.5,180),onStep(3,-2.393,270),pose(0,-18,0)]){
  const peers=[];
  for(let i=1;i<=3;i++){
    const peer={...a,mode:'walk',interior:r.id},spot=indoorMeeting(r,peer,peers);
    assert.ok(spot&&clearWalk(r,peer,spot,.085),JSON.stringify(a)+' guest '+i);
    assert(peers.every(o=>gap(o,spot)>=1.18));
    assert.ok(p.enter(r,spot));near(s.foot,spot.y);
    peers.push({...spot,interior:r.id});stats.meets++
  }
}
const rapid=roomPoint(2.7,-2.385);
assert.equal(stepHeight(r,rapid.x,rapid.z,.02,floor),null);

// The ray from the player's eye meets ascending and descending runs,
// including the case when a step is above the flat horizon.
globalThis.innerWidth=1024;globalThis.innerHeight=768;
const camera=new PerspectiveCamera(67,4/3,.06,120);
for(const [a,b,v,h] of [[.44,4.65,-5.59,floor],[4.7,1.1,-5.59,floor],[4.7,1.12,-2.393,upper],[.44,4.5,-2.393,upper]]){
  const u=roomPoint(a,v),dest=roomPoint(b,v);
  assert.ok(p.enter(r,{...u,y:h,yaw:0}));
  camera.position.set(s.x,p.eye,s.z);
  camera.lookAt(new Vector3(dest.x,redGymFloor(dest.x,dest.z,h),dest.z));
  camera.updateMatrixWorld(true);
  const goal=p.moveToPoint(camera,512,384);
  assert.ok(goal&&Math.hypot(goal[0]-dest.x,goal[1]-dest.z)<.1);
  stats.views++
}
const free=freeChairs(r);
assert.equal(free.length,30);
for(const chair of free){
  let start;
  for(let yaw=0;yaw<360&&!start;yaw+=12)for(const d of [.85,.64,1.12]){
    const a=yaw*Math.PI/180,x=chair.x-d*Math.sin(a),z=chair.z+d*Math.cos(a);
    const q={x,z,yaw,y:upper};
    if(!r.blocked(x,z,.265,upper)&&selectChair(r,q)===chair){start=q;break}
  }
  assert.ok(start,'seat '+r.seats.indexOf(chair));
  assert.ok(p.enter(r,start)&&sitDown(p,chair));
  near(s.foot,upper);near(p.eye,chair.y+.766);
  const peer=decode(sample(1,s,p,r.id,0,false,false));
  assert.equal(occupiedChair(r,peer),chair);
  assert(!occupiedChair(r,{...peer,y:floor}));
  const other=indoorMeeting(r,peer);
  if(other){near(other.y,upper);stats.meets++}
  assert(standUp(p));near(s.foot,upper);near(p.eye,upper+1.65);near(gap(s,start),0);
  stats.chairs++
}
console.log('Red Gym',stats);
