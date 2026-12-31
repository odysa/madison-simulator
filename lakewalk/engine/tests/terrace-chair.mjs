import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,RAD} from '../src/geo.js';
import {Player} from '../src/player.js';
import {CampusLife} from '../src/life.js';
import {Terrace} from '../src/terrace.js';
import {terraceChairs} from '../src/terrace-chair.js';
import {freeChairs,occupiedChair,selectChair,sitDown,standUp} from '../src/indoor-chair.js';
import {FriendMotion} from '../src/room-motion.js';
import {Company,crewMember} from '../src/room-avatars.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {meetingPoint} from '../src/room-meet.js';
import {sample,pose,validSample} from '../src/room-wire.js';
import {parts,position} from './visitor-skin.mjs';

const bytes=name=>gunzipSync(readFileSync('public/world/'+name+'.gz'));
const world=new Campus(JSON.parse(bytes('campus')),new Int16Array(bytes('height').buffer));
const asset=bytes('visitors'),visitors=decodeVisitors(asset.buffer.slice(asset.byteOffset,asset.byteOffset+asset.byteLength));
const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors};
const scene=new T.Scene();
new Terrace(scene,world,light);
const life=new CampusLife(scene,world,light),guests=life.people.terrace.agents;
const area=terraceChairs(world,guests);
const company=new Company({scene,world,light,life,outdoorChairs:area});
const s={mode:'walk'},p=new Player(world,s,{step(){}},()=>{});
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const chairs=freeChairs(area),total=world.terraceSeats.reduce((n,t)=>n+t.seats.length,0);
const guestCount=guests.filter(g=>g.seated).length;
assert(guestCount>=5);
let sat=0,placements=0,meet=0,approaches=0,poses=0,clearance=Infinity,lowest=Infinity,missed=[];
const shore=[];
let narrow=0,stepped=0;
for(const [index,c] of chairs.entries()){
  assert(!guests.some(g=>gap(g,c)<.49));
  assert(world.collide(c.x,c.z,.219));
  let approach;
  for(const angle of [0,24,-24,48,-48,72,-72,93,-93,106,-106,12,-12,36,-36,60,-60,84,-84]){
    const yaw=(c.yaw+angle+360)%360;
    for(const d of [.89,.68,1.21,.51,.36]){
      const x=c.x-d*Math.sin(yaw*RAD),z=c.z+d*Math.cos(yaw*RAD);
      const start={mode:'walk',x,z,yaw,foot:world.floor(x,z)};
      if(world.collide(x,z,.224))continue;
      placements++;
      assert(!occupiedChair(area,pose(sample(1,start,p,0,0,false,false))));
      if(selectChair(area,start)!==c)continue;
      assert.notEqual(selectChair(area,start,[c]),c);
      if(!approach&&!world.collide(x,z,.34))approach=start;
      if(world.collide(x,z,.33)){
        for(const mode of ['bike','recumbent']){
          p.stop();Object.assign(s,start);
          assert(sitDown(p,c,area));
          const ok=p.makeRoomForCycle(mode);
          if(!ok)assert(p.chair);
          if(p.chair)standUp(p);
          assert(Math.abs(s.foot-start.foot)<.146&&gap(s,start)<.721);
          if(ok){
            assert(!world.collide(s.x,s.z,mode==='bike'?.302:.33));
            stepped++
          }else assert.equal(gap(s,start),0);
          narrow++
        }
      }
      approaches++
    }
  }
  if(!approach){missed.push(index);continue}
  const start=approach;
  if(c.z<10&&Math.cos(c.yaw*RAD)>.7)shore.push({index,c,start});
  p.relocate(start);
  assert(gap(s,start)<.0001);
  assert.equal(selectChair(area,s),c);
  const motion=new FriendMotion();
  motion.receive(sample(1,s,p,0,0,false,false),0,false);
  assert(sitDown(p,c,area)&&!sitDown(p,c,area));
  p.turnView(-53,11);
  p.tick(.5);
  assert.equal(gap(s,c),0);
  assert(Math.abs(p.eye-c.y-.766)<.00001);
  const frame=sample(2,s,p,0,0,false,false),peer=pose(frame);
  assert(validSample(frame));
  assert.equal(occupiedChair(area,peer),c);
  assert(!occupiedChair(area,{...peer,interior:1}));
  assert(!occupiedChair(area,{...peer,y:peer.y-.6}));
  assert(!occupiedChair(area,{...peer,forward:1}));
  if(meetingPoint(world,{mode:'walk'},peer))meet++;
  motion.receive(frame,460,false);
  for(let i=0;i<460;i+=16){
    const moving=motion.read(i+310,area);
    assert(i<230?gap(moving,start)<.008:occupiedChair(area,moving)===c)
  }
  if(sat%17===0){
    for(let seat=0;seat<4;seat++){
      const friend={name:'Peer',seat,id:'p'+seat};
      for(let i=0;i<=10;i++){
        company.begin();
        company.draw(friend,{...peer,yaw:c.yaw+75*Math.sin(i*.69)},i%2?i*.067:4,i*1.395,.067,3,1);
        company.end();
        const shadow=company.shadows.tables;
        assert(shadow.mesh.visible&&shadow.vertices.array.every(Number.isFinite));
        assert(company.shadows.values.every(Number.isFinite));
        const {actor,chair}=company.records.get(friend.id);
        assert.equal(chair,c);
        assert.equal(actor.visitor.asset.id,crewMember(light,seat));
        assert.equal(actor.seated,true);
        assert(Number.isFinite(actor.look));
        assert(actor.visitor.pose.every(m=>m.elements.every(Number.isFinite)));
        if(!(i%2))for(const v of parts(actor,14)){
          const tip=position(actor,v);
          if(tip.z>c.depth-.51)clearance=Math.min(clearance,tip.y-actor.tableHeight)
        }
        for(const side of ['lshoe','rshoe']){
          const shoe=new T.Vector3(0,-.082,0).applyMatrix4(actor.matrices[side]).applyMatrix4(actor.mesh.matrix);
          lowest=Math.min(lowest,shoe.y-world.floor(shoe.x,shoe.z))
        }
        poses++
      }
      company.begin();company.draw(friend,{...peer,...start},5,3,.016,2,1);company.end();
      assert(!company.records.get(friend.id).actor.seated)
    }
  }
  assert(standUp(p)&&gap(s,start)<.0001);
  assert(!world.collide(s.x,s.z,.33));
  assert(sitDown(p,c,area));
  p.keys.add('KeyW');p.tick(.1);
  assert(!p.chair&&!world.collide(s.x,s.z,.219));
  sat++
}
assert(narrow>200&&stepped>narrow*.97);
console.log({narrow,stepped,total,guestCount,chairs:chairs.length,sat,placements,approaches,meet,poses,lowest,clearance,missed,shore:shore.length});
if(process.env.SHOW)console.log(JSON.stringify(shore));
assert(approaches>1700&&placements>approaches);
assert(sat===chairs.length&&sat===meet&&shore.length);
assert(poses>350&&lowest>-.02&&clearance>-.005)
