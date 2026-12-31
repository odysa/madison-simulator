// Test network pose data, standing room, animation and teardown in Node.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {sample,validSample,pose,roomCode,humanCode} from '../src/room-wire.js';
import {FriendMotion} from '../src/room-motion.js';
import {closestPlace,invitation,inviteURL,invitedPiers,meetingPoint,pierMismatch} from '../src/room-meet.js';
import {swim} from '../src/waterfront.js';
import {berthRadius} from '../src/water-access.js';
import {People} from '../src/people.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {SailingBoat} from '../src/sailing-boat.js';
import {Company,crewMember} from '../src/room-avatars.js';
import {Campus} from '../src/geo.js';
import {PLACES} from '../src/places.js';
import {Terrace} from '../src/terrace.js';
import {Street} from '../src/street.js';
import {identities,roomEndpoint} from '../src/friend-room.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const body=load('visitors');
const visitors=decodeVisitors(body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors};
new Terrace(scene,world,light);new Street(scene,world,light);
const game={world,scene,light,life:{people:new People(scene,world,light)}};
assert.equal(roomEndpoint(new URL('file:///game.html')),null);
assert.equal(roomEndpoint(new URL('http://127.0.0.1:5173/')),null);
assert.equal(roomEndpoint(new URL('https://example.org/')),null);
assert.match(roomEndpoint(new URL('https://odysa.github.io/madison-simulator/')),/\/api\/lakeside\/v1$/);
const code=roomCode();
const state={...PLACES[0],mode:'bike',yaw:359.7,afternoon:true};
state.foot=world.floor(state.x,state.z);
const link=inviteURL(code,state,'https://example.org/campus/?rt=on&debug=1#start');
assert.equal(inviteURL(code,state,'https://test:placeholder@example.org/campus/'),link);
assert.deepEqual([...new URL(link).searchParams.keys()],['start','mode','light','piers']);
assert.equal(new URL(link).hash,'#room='+code);
assert.equal(invitedPiers(new URL(link)),false);
for(const suffix of ['?piers=summer','?piers=summer#room=bad','#room='+code,'?piers=sun#room='+code])
  assert.equal(invitedPiers(new URL('https://example.org/'+suffix)),undefined);
const ambiguous=new URL(link);
ambiguous.search+='&%70iers=summer';
assert.equal(invitation(ambiguous),code);
assert.equal(invitedPiers(ambiguous),undefined);
ambiguous.hash+='&%72oom='+code;
assert.equal(invitation(ambiguous),null);
assert.equal(invitedPiers(ambiguous),undefined);
assert.equal(invitation('#room=%'),null);
assert.equal(invitation(link),code);
assert.equal(invitation(humanCode(code).toLowerCase()),code);
assert.equal(invitation(''),null);assert.equal(invitation('A'.repeat(17)),null);
assert.equal(closestPlace(state).id,state.id);
const player={forward:3.36,side:0};
const first=sample(1,state,player,0,255,false,true);
assert(validSample(first));
assert(validSample(first.with(1,79630)),'N Henry must fit in shared east coordinates');
assert(!validSample(first.with(1,179201)));
const motion=new FriendMotion();
motion.receive(first,1000,true);
motion.receive(sample(2,{...state,yaw:.3,z:state.z-.2},player,0,0,false,true),1060,true);
motion.receive(first,1100,true);
assert.equal(motion.samples.length,2);
const mid=motion.read(1142);
assert(Math.min(mid.yaw,360-mid.yaw)<.05);
assert(Math.abs(mid.z-(state.z-.1))<=.005);
assert.equal(motion.read(4200).forward,0);
assert(Math.abs(motion.read(4200).z-(state.z-.2))<.01);
motion.receive(sample(3,{...state,x:state.x+855},player,0,0,false,false),1300,false);
assert.equal(motion.samples.length,1);
motion.receive(sample(4,{...state,mode:'walk'},player,1,0,false,false),1575,false);
assert.equal(motion.samples.length,1);
const sailing={boom:1.55,heel:-.38,rudder:1,load:1,crew:-1};
const sail=sample(3,{...state,mode:'sail'},{...player,sail:{pose:()=>sailing}},0,0,false,true);
assert(validSample(sail));assert.deepEqual(pose(sail).sail,sailing);
const cast={dx:-95,dz:95,dy:-45,pitch:180,tension:1};
const fish=sample(4,{...state,mode:'kayak'},player,0,1,false,false,cast);
assert(validSample(fish));assert.deepEqual(pose(fish).fishing,cast);
for(const invalid of [first.slice(1),first.concat(0),first.with(0,0),first.with(6,Infinity),
  first.with(2,-179201),first.with(5,19),sail.with(5,3),sail.with(13,156),
  fish.with(16,.5),fish.with(13,-9501),fish.with(17,101),fish.with(5,1)]){
  assert(!validSample(invalid))
}
let met=0;
for(const p of PLACES){
  const friend={...p,y:world.floor(p.x,p.z),mode:'walk'};
  const spot=meetingPoint(world,state,friend);
  if(spot){
    met++;
    assert.equal(spot.mode,'bike');
    assert(!world.collide(spot.x,spot.z,.41));
    assert(Math.hypot(spot.x-p.x,spot.z-p.z)>1.5);
    const alternative=meetingPoint(world,state,friend,[spot]);
    if(alternative)assert(Math.hypot(spot.x-alternative.x,spot.z-alternative.z)>=1.3)
  }
  assert.equal(meetingPoint(world,state,{...friend,interior:1}),null);
  assert.equal(meetingPoint(world,state,{...friend,x:NaN}),null)
}
assert(met>=15,'Missing meeting points at landmarks: '+met);
const host={...PLACES[0],y:world.floor(state.x,state.z),mode:'walk'};
assert(!pierMismatch(world,host));
const guest=meetingPoint(world,{...state,mode:'walk'},host);
assert(guest);
const bearing=Math.atan2(guest.x-host.x,host.z-guest.z);
assert(Math.cos(host.yaw*Math.PI/180-bearing)>.88,'stationary walkers should see each other');
assert(Math.cos(guest.yaw*Math.PI/180-bearing)<-.999);
// Different clients round their exact standing position onto the wire.
// Reciprocal meetings at the Terrace must still land on a valid step.
let peer=guest;
for(let i=0;i<14;i++){
  const remote=pose(sample(i+1,peer,player,0,0,true,false));
  peer=meetingPoint(world,{...state,mode:'walk'},remote);
  assert(peer&&!world.collide(peer.x,peer.z,.52));
  assert(Math.abs(peer.foot-remote.y)<1.46)
}
// Test the two Henry entrances before and after installing the district.
const spur={north:128,south:384,east:874};
const patch=world.east?world:{minX:-3584,maxX:618,minZ:-1792,maxZ:1280,east:spur,
  collide:()=>null,floor:()=>7};
for(const [x,z,yaw] of [[795.4,210.1,45],[786,288.4,135],[871,242,90]]){
  const y=patch.floor(x,z);
  const host={x,z,y,yaw,mode:'walk'};
  const meeting=meetingPoint(patch,state,host);
  assert(meeting&&meeting.x>618&&meeting.x<=874&&meeting.z>=128&&meeting.z<=384);
  assert.equal(patch.collide(meeting.x,meeting.z,.52),null);
  for(const b of [{z:127.9},{z:384.1},{x:874.1},{mode:'kayak'}])
    assert.equal(meetingPoint(patch,state,{...host,...b}),null)
}
// At these positions a summer visitor can walk and an October visitor
// can paddle. The link must work in both directions with opposite saves.
for(const summerPiers of [true,false]){
  for(const [x,z] of [swim.point(0,32),[160,-38.7]]){
    world.setPiers(summerPiers);
    const here={x,z,yaw:2,mode:summerPiers?'walk':'kayak',foot:world.floor(x,z),summerPiers};
    const remote=pose(sample(1,here,player,0,0,true,false));
    const url=new URL(inviteURL(code,here,link));
    assert.equal(invitation(url),code);
    assert.equal(invitedPiers(url),summerPiers);
    world.setPiers(!summerPiers);
    assert(pierMismatch(world,remote));
    assert.equal(meetingPoint(world,state,remote),null);
    world.setPiers(invitedPiers(url));
    assert(!pierMismatch(world,remote));
    const m=meetingPoint(world,state,remote);
    assert(m);
    assert.equal(summerPiers?world.collide(m.x,m.z,.52):world.collideWater(m.x,m.z,berthRadius),null);
    if(!summerPiers){
      const next=meetingPoint(world,state,{...remote,yaw:152});
      assert(next);
      const launch=world.findWater(next.x,next.z);
      assert.equal(launch.x,next.x);
      assert.equal(launch.z,next.z)
    }
  }
}
// A kayaker can paddle farther into the narrow Porter slips than a
// fresh boat can launch. A guest should face the host from a real berth.
const slip={mode:'kayak',x:-995.59,z:-185.8,yaw:89.9,y:0};
const berth=meetingPoint(world,state,slip);
assert(berth);
assert.equal(world.collideWater(berth.x,berth.z,berthRadius),null);
assert(Math.cos(berth.yaw*Math.PI/180-Math.atan2(slip.x-berth.x,berth.z-slip.z))>.999);
const another=meetingPoint(world,state,slip,[berth]);
assert(another&&Math.hypot(another.x-berth.x,another.z-berth.z)>=4);
const crowdedSlip={...slip,x:-983.8,z:-187.5,yaw:306.4},alongside=[];
for(let i=0;i<3;i++){
  const newcomer=meetingPoint(world,state,crowdedSlip,alongside);
  assert(newcomer&&!world.collideWater(newcomer.x,newcomer.z,berthRadius));
  assert(alongside.every(p=>Math.hypot(p.x-newcomer.x,p.z-newcomer.z)>=4));
  alongside.push(newcomer)
}
// The extra search can cross a low dock, never a narrow bank, boat
// or swimming enclosure, even if the final berth itself is clear.
const paddler={x:0,z:0,y:0,yaw:0,mode:'kayak'};
const inlet={minX:-50,maxX:50,minZ:-50,maxZ:50,collideWater:(x,z,r)=>x<r?'shore':null};
assert.equal(meetingPoint(inlet,state,{...paddler,x:-.04}),null);
for(const obstacle of ['shore','mooring','swim','boundary','pier']){
  const ring={...inlet,collideWater:(x,z,r)=>Math.abs(Math.hypot(x,z)-2)<.06+r?obstacle:null};
  assert.equal(!!meetingPoint(ring,state,paddler),obstacle==='pier',obstacle)
}
const wet={x:50,z:-235,y:0,mode:'sail',yaw:81};
const lake=meetingPoint(world,state,wet);
assert(lake);assert.equal(lake.mode,'sail');
assert.equal(meetingPoint(world,{...state,mode:'kayak'},wet).mode,'kayak');
assert.equal(meetingPoint(world,state,{...wet,mode:'kayak'}).mode,'kayak');assert(!world.collideWater(lake.x,lake.z,3));
assert(Math.hypot(wet.x-lake.x,wet.z-lake.z)>7.5);
const peers=identities.map((v,seat)=>({...v,seat,id:'test'+seat}));
const base=scene.children.length;
let poses=0;
const company=new Company(game);
for(const mode of ['walk','bike','recumbent','kayak']){
  const formats=new Set();
  for(let frame=0;frame<144;frame++){
    company.begin();
    for(const peer of peers){
      const speed=frame>85&&frame<118?0:mode==='walk'?1.45:4.31;
      const x=35.4+peer.seat*1.77,z=(mode==='kayak'?-115:24)-speed*frame/60;
      const s={mode,x,z,y:mode==='kayak'?0:world.floor(x,z),yaw:Math.sin(frame/45)*13,
        forward:speed,side:0,paused:!speed};
      if((mode==='walk'||mode==='kayak')&&frame>=81&&frame<=121)
        s.fishing={dx:1.6,dz:-33,dy:0,pitch:29,tension:.6};
      company.draw(peer,s,frame/60,frame/60,1/60,[3,19,42][frame%3],1);
      const r=company.records.get(peer.id);
      const {actor,parts}=r;
      assert.equal(actor.mesh.visible,true);
      assert(actor.visitor);
      formats.add(actor.source.id);
      for(const matrix of [...actor.u.pose.value,...actor.visitor.pose]){
        assert(matrix.elements.every(Number.isFinite),mode+' '+peer.name+' invalid joint')
      }
      if(s.fishing){
        const end=new T.Vector3().fromBufferAttribute(r.cast.points,r.cast.points.count-1);
        assert(end.distanceTo(new T.Vector3(s.x+1.6,0,s.z-33))<.0001)
      }
      if(parts.paddle)assert.equal(parts.paddle.visible,!s.fishing);
      if(parts.front){
        assert(actor.visitor.helmet&&actor.props.visible);
        assert(Math.abs(parts.front.rotation.x-r.travel/.248)<.0001);
        for(const [bone,sign] of [['lshoe',-1],['rshoe',1]]){
          const v=new T.Vector3(0,.073,.086);
          v.add(new T.Vector3().setFromMatrixPosition(actor.matrices[bone]));
          parts.drive.updateMatrix();
          assert(v.distanceTo(new T.Vector3(.137*sign,0,.147*sign).applyMatrix4(parts.drive.matrix))<.00001)
        }
      }
      poses++
    }
    assert.equal(formats.size,4);
    company.end()
  }
}
assert.equal(game.life.people.active.size,0);
for(const p of peers){
  company.hide(p.id);
  assert.equal(company.records.get(p.id).actor.mesh.visible,false)
}
game.createFriendBoat=visitor=>new SailingBoat(scene,light,{remote:true,visitor});
const skippers=new Set();
for(let tick=0;tick<36;tick++){
  company.begin();
  for(const peer of peers){
    const s={...wet,x:wet.x+peer.seat*9,z:wet.z-tick/16,yaw:64+tick/3,sail:sailing,forward:3.15,side:0};
    company.draw(peer,s,Infinity,tick/24,1/24,16,1);
    const {actor,boat}=company.records.get(peer.id);
    assert(!actor.mesh.visible&&boat.root.visible&&boat.remote,'sailing visitor');
    assert(boat.crew.visitor);
    assert.equal(boat.id,crewMember(game.light,peer.seat));
    skippers.add(boat.id);
    assert(Math.abs(boat.root.position.x-s.x)<1e-6&&Math.abs(boat.root.position.z-s.z)<1e-6);
    if(tick===35){
      company.hide(peer.id);
      assert(!boat.root.visible)
    }
    poses++
  }
  company.end()
}
assert.equal(skippers.size,4);
company.dispose();
assert.equal(scene.children.length,base);
assert.equal(game.life.people.group.children.length,0);
assert.equal(company.records.size,0);assert.equal(company.frames.geometries.size,0);
console.log({met,water:lake.mode,poses,avatars:4});
