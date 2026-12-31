// node tests/indoor.mjs
// Find connected paths on a grid, then walk them using the actual first-
// person controller, chair footprints and wall tests.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {position,parts} from './visitor-skin.mjs';
import {Player} from '../src/player.js';
import {People} from '../src/people.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {IndoorPeople} from '../src/indoor-people.js';
import {findSite,validateInterior,gap,approach,clearWalk,entrance,stepOut,indoorMeeting} from '../src/indoor-sites.js';
import {roomModel} from '../src/rathskeller-room.js';
import {spawn,exits,counters,staff,floor} from '../src/rathskeller-plan.js';
const {stage,seats}=roomModel();
const room=validateInterior({...findSite('union'),spawn,exits,counters,staff,seats,
  scene:new T.Scene(),blocked:(...args)=>stage.blocked(...args)});
const count={trips:0,metres:0,contacts:0,meetings:0,actors:0,poses:0,maxTris:0};
assert.equal(room.floor,floor);
assert.equal(room.entries.length,4);
assert.equal(counters.length,3);
for(const [i,p] of room.entries.entries()){
  const d=stepOut(room,i);
  assert.equal(entrance({...p,foot:room.floor}).i,i);
  assert.equal(entrance({...d,foot:room.floor}).i,i);
  assert(!entrance({...p,mode:'kayak'}));
  assert(!entrance({...p,mode:'sail'}));
  assert(!entrance({...p,foot:room.floor+2}));
  assert(Math.abs((d.yaw-p.yaw+360)%360-180)<1e-6)
}
const {bounds:[x0,z0,x1,z1]}=room;
const step=.215,cols=Math.ceil((x1-x0)/step),rows=Math.ceil((z1-z0)/step);
const free=new Uint8Array(cols*rows);
const at=n=>({x:x0+n%cols*step,z:z0+Math.floor(n/cols)*step});
for(let n=0;n<free.length;n++){
  const p=at(n);free[n]=!room.blocked(p.x,p.z,.27)
}
const reach=p=>{
  let best=2,spot;
  for(let n=0;n<free.length;n++)if(free[n]){
    const q=at(n),d=gap(p,q);
    if(d<best&&clearWalk(room,p,q,.234)){best=d;spot=n}
  }
  assert.notEqual(spot,undefined);return spot
};
function nav(p){
  const home=reach(p),prev=new Int32Array(free.length).fill(-1),queue=[home];
  prev[home]=home;
  for(let i=0;i<queue.length;i++){
    const n=queue[i];
    for(const off of [1,-1,cols,-cols]){
      const a=n+off;
      if(free[a]&&prev[a]===-1&&Math.abs(a%cols-n%cols)<2){prev[a]=n;queue.push(a)}
    }
  }
  return (q,end)=>{
    const route=[q];
    for(let n=end;n!==home;n=prev[n]){
      assert(prev[n]>=0,'unreachable '+JSON.stringify(q));route.push(at(n))
    }
    route.push(at(home),p);route.reverse();
    const smooth=[p];
    for(let i=0;i<route.length-1;){
      let j=i+1;
      assert(clearWalk(room,route[i],route[j],.224));
      while(j<route.length-1&&clearWalk(room,route[i],route[j+1],.264))j++;
      smooth.push(route[j]);i=j
    }
    return smooth
  }
}
const state={mode:'walk'},player=new Player({},state,{step(){}},()=>{});
const starts=[spawn,...exits.map((p,i)=>approach(room,i))];
const ends=[spawn,...exits,...counters,...starts.slice(1)];
const destinations=ends.map(reach);
for(const origin of starts){
  const seek=nav(origin);
  for(const [i,end] of ends.entries()){
    if(gap(origin,end)<.2)continue;
    const route=seek(end,destinations[i]);
    assert(player.enter(room,origin));
    for(const p of route.slice(1)){
      player.stop();
      const before=gap(state,p);
      state.yaw=Math.atan2(p.x-state.x,state.z-p.z)*180/Math.PI;
      player.keys.add('KeyW');
      if(i&1)player.keys.add('ShiftLeft');
      for(let k=0;k<900&&gap(state,p)>.038;k++){
        const moved=player.tick(1/48);
        count.metres+=moved;count.contacts++;
        assert.equal(state.foot,floor);
        assert.equal(player.eye,floor+1.65);
        assert(!stage.blocked(state.x,state.z,.224))
      }
      assert(gap(state,p)<=.038,'Stuck after '+before+' m toward '+JSON.stringify(p))
    }
    count.trips++
  }
}
count.metres=Math.round(count.metres);
assert(!player.enter(room,seats[0]));
assert(!player.enter(room,{x:NaN,z:NaN}));
for(const q of ends){
  const p={...q,mode:'walk',interior:room.id};
  assert(!indoorMeeting(room,{...p,interior:2}));
  assert(!indoorMeeting(room,{...p,mode:'bike'}));
  const present=[];
  for(let i=0;i<3;i++){
    const s=indoorMeeting(room,p,present);
    assert(s,'no room for player '+(i+2)+' at '+JSON.stringify(p));
    assert(clearWalk(room,p,s,.085)&&!room.blocked(s.x,s.z,.32));
    assert(!present.some(a=>gap(a,s)<1.18));
    count.meetings++;
    present.push({...s,interior:room.id})
  }
}
const asset=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(asset.buffer.slice(asset.byteOffset,asset.byteOffset+asset.byteLength));
const w={walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0};
const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors};
const people=new People(new T.Scene(),w,light);
const guests=new IndoorPeople(room,people);
const camera=new T.PerspectiveCamera(61,1.63,.05,120);
assert.equal(guests.cast.length,room.attendants.length+2*room.tables.length);
let t=0;
for(const e of guests.cast){
  assert(room.blocked(e.x,e.z,.185),'visitor intrudes on an aisle');
  camera.position.set(e.x+2.22*e.dx,floor+1.65,e.z+2.22*e.dz);
  camera.lookAt(e.body.center);
  for(let i=0;i<90;i++){
    t+=1/24;guests.tick(t,1/24,camera,i%3);
    let tris=0;
    for(const {actor:a} of guests.cast)if(a?.mesh.visible){
      assert.equal(a.visitor.shader.defines.INDOOR_VISITOR,1);
      assert(a.visitor.pose.every(m=>m.elements.every(Number.isFinite)));
      assert(Math.abs(a.mesh.position.y-floor)<1e-6);
      tris+=a.mesh.geometry.index.count/3;
      count.poses++
    }
    count.maxTris=Math.max(count.maxTris,tris);
    assert.equal(guests.shadows.count,guests.cast.filter(v=>v.actor?.mesh.visible).length*3)
  }
  assert(e.actor?.mesh.visible);count.actors++
}
// Measure the actual skin over each ledge. One hand stays on the surface
// while the other hand rises to greet a customer.
let tableSamples=0,maxGap=0;
for(const [idx,e] of guests.cast.filter(g=>g.agent.counter).entries()){
  const edge=[.311,.445,.404][idx];
  for(const d of [6.4,2.6]){
    camera.position.set(e.x+d*e.dx,floor+1.65,e.z+d*e.dz);
    camera.lookAt(e.body.center);
    const fingers=[];
    for(let j=0;j<154;j++){
      t+=.045;guests.tick(t,.045,camera,d>3?0:2);
      const a=e.actor;
      for(let k=0;k<2;k++){
        if(k===1&&a.offer>.004)continue;
        const ids=fingers[k]??=parts(a,13+k);
        let h=Infinity;
        for(const i of ids){
          const point=position(a,i);
          if(point.z*a.scale>edge)h=Math.min(h,point.y*a.scale-a.tableHeight)
        }
        maxGap=Math.max(maxGap,Math.abs(h));tableSamples++;
        assert(Math.abs(h)<.003,a.source.id+' hand at '+h)
      }
    }
  }
}
assert(tableSamples>1100);
count.palms=tableSamples;count.gapMm=+(maxGap*1000).toFixed(2);
assert(count.maxTris<90000);
assert.equal(people.group.children.length,0);
guests.dispose();
assert.equal(room.scene.children.length,0);
console.log('Memorial Union',count);
