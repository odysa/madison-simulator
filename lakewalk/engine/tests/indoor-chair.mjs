import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Player} from '../src/player.js';
import {People} from '../src/people.js';
import {parts,position} from './visitor-skin.mjs';
import {FriendMotion} from '../src/room-motion.js';
import {Company,crewMember} from '../src/room-avatars.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {sample,pose,validSample} from '../src/room-wire.js';
import {roomModel} from '../src/rathskeller-room.js';
import {spawn,exits,counters,staff} from '../src/rathskeller-plan.js';
import {findSite,validateInterior,gap,indoorMeeting} from '../src/indoor-sites.js';
import {freeChairs,occupiedChair,selectChair,sitDown,standUp} from '../src/indoor-chair.js';

const {stage,seats}=roomModel();
const r=validateInterior({...findSite('union'),spawn,exits,counters,staff,seats,
  scene:new T.Scene(),blocked:(...args)=>stage.blocked(...args)});
const s={mode:'walk'};
const p=new Player({},s,{step(){}},()=>{});
const chairs=freeChairs(r);
assert.equal(chairs.length+r.tables.length*2,seats.length);
assert.equal(r.areaAt(spawn.x,spawn.z),'Der Rathskeller');
for(const [i,name] of ['Der Rathskeller','Der Stiftskeller','Lakeview Lounge'].entries()){
  assert.equal(r.areaAt(counters[i].x,counters[i].z),name)
}
const asset=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(asset.buffer.slice(asset.byteOffset,asset.byteOffset+asset.byteLength));
const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors};
const world={walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0};
const people=new People(new T.Scene(),world,light);
const company=new Company({world,light,interior:r,life:{people}});
let n=0,placed=0,meetings=0,palms=0,closest=Infinity,gapMax=0;
for(const a of chairs){
  let start;
  for(let angle=0;angle<360&&!start;angle+=12){
    for(const d of [.84,.63,1.15]){
      const rad=angle*Math.PI/180,x=a.x-d*Math.sin(rad),z=a.z+d*Math.cos(rad);
      const q={x,z,yaw:angle};
      if(!r.blocked(x,z,.265)&&selectChair(r,q)===a){start=q;break}
    }
  }
  if(!start)continue;
  assert(p.enter(r,start));
  assert(!sitDown(p,seats[r.tables[0][0]]));
  assert.notEqual(selectChair(r,s,[a]),a);
  const motion=new FriendMotion();
  motion.receive(sample(1,s,p,1,0,false,false),0,false);
  assert(sitDown(p,a));
  assert(!sitDown(p,a));
  p.turnView(37,-12);
  p.tick(.31);
  assert.equal(gap(s,a),0);
  assert(Math.abs(p.eye-a.y-.766)<1e-5);
  const frame=sample(++n,s,p,1,0,false,false);
  assert(validSample(frame));
  const remote=pose(frame);
  assert.equal(occupiedChair(r,remote),a);
  assert(!occupiedChair(r,{...remote,interior:0}));
  if(indoorMeeting(r,remote))meetings++;
  motion.receive([2,...frame.slice(1)],480,false);
  for(let i=0;i<480;i+=22){
    const show=motion.read(i+310,r);
    assert(i<240?gap(show,start)<.009:occupiedChair(r,show)===a)
  }
  if(n<=9){
    for(let seat=0;seat<4;seat++){
      const peer={id:'guest'+seat,name:'Guest',seat};
      let tips;
      for(let i=0;i<=24;i++){
        company.begin();
        company.draw(peer,{...remote,yaw:a.yaw+62*Math.cos(i*.33)},i%2?i*.067:4,i*.373,.08,i%3===0?16:4,1);
        company.end();
        const {actor,chair}=company.records.get(peer.id);
        assert.equal(actor.seated,true);
        assert.equal(actor.visitor.asset.id,crewMember(light,seat));
        assert.equal(chair,a);
        assert(actor.visitor.pose.every(m=>m.elements.every(Number.isFinite)));
        assert.equal(actor.seatHeight,a.y-r.floor);
        // The left arm of three visitors rests on a knee. Measure the
        // hand on the table, plus the cuff, between greetings.
        if(i%2===0){
          tips??=[14,12].map(j=>parts(actor,j));
          for(const [k,ids] of tips.entries()){
            let gap=Infinity;
            for(const v of ids){
              const p=position(actor,v);
              if(p.z>.268)gap=Math.min(gap,p.y-actor.tableHeight)
            }
            closest=Math.min(closest,gap);
            if(!k){gapMax=Math.max(gapMax,gap);palms++}
          }
        }
        placed++
      }
      company.begin();company.draw(peer,{...remote,...start},5,3,.016,2,1);company.end();
      assert(!company.records.get(peer.id).actor.seated);
    }
  }
  assert(standUp(p));
  assert.equal(gap(s,start),0);
  assert(!r.blocked(s.x,s.z,.224));
  assert.equal(selectChair(r,{...s,yaw:start.yaw}),a);
  sitDown(p,a);p.keys.add('KeyW');p.tick(.1);
  assert(!p.chair&&!r.blocked(s.x,s.z,.224))
}
company.dispose();
console.log({chairs:seats.length,vacant:chairs.length,approaches:n,meetings,poses:placed,palms,closestMm:+(closest*1000).toFixed(2),gapMm:+(gapMax*1000).toFixed(2)});
assert(closest>-.0025&&gapMax<.0025&&palms>400);
assert.equal(n,chairs.length);
assert.equal(meetings,chairs.length);
assert.equal(placed,900)
