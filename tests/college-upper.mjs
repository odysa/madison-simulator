// node tests/college-upper.mjs
// The second floor of College Library without a browser. Ride the elevator,
// run, walk to every chair, sit down, meet a friend on each floor, then look
// for gaps in the walls, overlapping light patches and signs that do not fit.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {People} from '../src/people.js';
import {IndoorPeople} from '../src/indoor-people.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {contacts} from '../src/college-contact.js';
import {Player} from '../src/player.js';
import {FriendMotion} from '../src/room-motion.js';
import {pose as decode,sample} from '../src/room-wire.js';
import {collegeModel} from '../src/college-model.js';
import {upperModel} from '../src/college-upper.js';
import {storeys} from '../src/college-visit.js';
import {stairAt} from '../src/college-stairs-plan.js';
import {alcove,upper} from '../src/college-upper-plan.js';
import {floor,local,pose,spawn,exits,counters} from '../src/college-plan.js';
import {drawSigns,drawBoard,spots as signs,sheetSize} from '../src/college-upper-signs.js';
import {freeChairs,occupiedChair,selectChair,sitDown,standUp} from '../src/indoor-chair.js';
import {findSite,validateInterior,approach,elevator,clearWalk,indoorMeeting,entrance,stepOut,nearestDoor,gap} from '../src/indoor-sites.js';
import {grounded,together} from '../src/indoor-level.js';
import {parts,position} from './visitor-skin.mjs';
import {bodies,checkSolids,flood,index,lighting,point,walk} from './college-access.mjs';
import {sightlines} from './see-through.mjs';

const first=collegeModel(),second=upperModel(true);
const room=validateInterior({...findSite('college'),...storeys(first,second),spawn,exits,counters});
const s={mode:'walk',interior:room.id},p=new Player({},s,{step(){}},()=>{});
const up=(x,z,yaw=0)=>({...pose(x,z,yaw),y:upper});
const [below,above]=room.elevators;

// Up and down, as often as one likes. Each ride ends clear of the doors,
// out of reach of the button, and a few steps from the way back.
function ride(){
  assert.equal(below.label,'Elevator to floor 2');assert.equal(above.label,'Elevator to floor 1');
  assert(gap(below,above)<.001&&below.y===floor&&above.y===upper);
  assert(p.enter(room,spawn)&&!elevator(room,s),'The entrance has no elevator');
  for(let i=0;i<6;i++){
    const stop=room.elevators[i%2],next=room.elevators[1-i%2];
    assert(p.enter(room,stop)&&s.foot===stop.y);
    assert.equal(elevator(room,s),stop);
    for(const yaw of [0,90,270])assert(!elevator(room,{...s,yaw}),'Facing away');
    assert(!elevator(room,{...s,...pose(-20.669,17.6,180)}),'Too far');
    assert.equal(elevator(room,{...s,foot:next.y}),next);
    assert(p.enter(room,stop.arrive));
    assert.equal(s.foot,next.y);assert.equal(p.eye,next.y+1.65);
    assert(!elevator(room,s)&&clearWalk(room,stop.arrive,next,.3));
    // The way outside is the same from either floor.
    assert.equal(nearestDoor(room.exits,s),0);
    assert.equal(entrance({...stepOut(room,0),foot:floor}).site.id,room.id)
  }
  for(const [id,area] of [['second-floor','Quiet study · 2191'],['reflection-space','Prayer and Reflection Space']]){
    const link=findSite('college',id).arrival;
    assert(link,'No direct link to '+id);
    assert.equal(approach(room,-1,link),link);
    assert(p.enter(room,link)&&s.foot===upper);
    assert.equal(room.areaAt(s.x,s.z,s.foot),area);
    // Nobody dances in the prayer space. The floor below it is not part of it.
    assert.equal(room.quietAt(s.x,s.z,s.foot),id==='reflection-space');
    assert(!room.quietAt(s.x,s.z,floor));
    // Entering through the front door still begins on the first floor.
    assert(p.enter(room,approach(room,0,link))&&s.foot===floor)
  }
  assert.equal(room.areaAt(below.x,below.z,floor),'College Library');
  assert.equal(room.areaAt(above.x,above.z,upper),'Second floor lobby');
  for(const [x,z,name] of [[0,18.5,'Second floor'],[0,5,'Lake seats · 2209'],[30,20,'Media Lab · 2250'],[39.3,30,'Media Lab · 2250']]){
    const q=pose(x,z);assert.equal(room.areaAt(q.x,q.z,upper),name);assert(!room.quietAt(q.x,q.z,upper))
  }
}

// Run and hop from the lobby and the aisles into tables, carrels and walls.
// The way stays on this floor, and a ride ends the hop it began in.
function hurry(){
  let far=0,high=0;
  for(const [x,z,yaw] of [[-20.669,19.3,270],[-31.2,20.4,0],[-31.2,20.4,90],[-25.2,18.5,318],[-27.9,48.9,180],[-44.9,9.05,90],[-36.4,34.6,56],[-13.2,19.2,90],[0,15,0],[13.6,9.4,300],[21,20.5,60],[34.8,25.2,180],[30.4,16.8,330]]){
    assert(p.enter(room,up(x,z,yaw)));
    p.keys.add('KeyW');
    for(let i=0;i<150;i++){
      const {x,z}=s;
      if(i%30===9)assert(p.jump());
      p.tick([.016,.033,.12][i%3],true);
      assert(s.foot===upper&&!room.blocked(s.x,s.z,.22,upper)&&clearWalk(room,{x,z,y:upper},s,.05),'In the way at '+local(s.x,s.z));
      far+=Math.hypot(s.x-x,s.z-z);high=Math.max(high,p.hop)
    }
  }
  assert(far>35&&high>.2&&high<.4,JSON.stringify({far,high}));
  assert(p.enter(room,above)&&p.jump());p.tick(.05);
  assert(p.airborne&&p.eye>upper+1.65);
  assert(p.enter(room,above.arrive)&&!p.airborne&&p.eye===floor+1.65);
  return Math.round(far)
}

function places(){
  // Down to the size of a person with a backpack.
  const goals={window:[-29.9,3.6],corner:[-22.7,3.1],pods:[-23,9.7],alcove:[-44.4,7.2],bay:[-41.4,33],rings:[-31.6,30.9],
    carrels:[-26.1,25],rooms:[-29,50.6],end:[-41.1,50.4],doors:[-20.669,19.62],
    corridor:[0,18.5],lake:[-13,8],lakeEast:[13.6,4],lab:[30,20],loans:[21,27],rows:[34.8,33],street:[39.3,30],design:[30,9],stairs:[-12.54,22.5],eastStairs:[13.09,22.5]};
  const free=freeChairs(room).filter(c=>c.y>upper),areas=[];
  // The corridor, the lake seats and the Media Lab came with #460, and the
  // pods, egg chairs and armchairs can be used since then.
  assert.equal(second.seats.length,342);
  assert.equal(free.length,321);
  assert.equal(freeChairs(room).length,491);
  let metres=0;
  for(const r of [.224,.265,.34]){
    const {state,parent,area}=flood(room,below.arrive,r);
    areas.push(area);
    assert.deepEqual(Object.keys(goals).filter(k=>state[index(...goals[k])]!==2),[],'Out of reach at '+r);
    // Study rooms, staff rooms, studios and storage stay closed.
    for(const [x,z] of [[-25.7,54.5],[-28.4,54.5],[-31.4,54.5],[-34.8,54.5],[-39,53],[-20.4,9],[-18.6,17],[-11,14],[-8,14],[7.5,14],[11,14],[0,25],[17,12],[36,15],[17,30],[-20.669,21.6],[-44,16],[-23,40]])
      assert(state[index(x,z)]!==2&&room.blocked(...Object.values(pose(x,z)).slice(0,2),.01,upper),'Open at '+[x,z]);
    if(r===.34)for(const at of Object.values(goals))metres+=walk(room,parent,index(...at),point,below.arrive);
    if(r!==.265)continue;
    for(const chair of free){
      let from;
      for(let yaw=0;yaw<360&&!from;yaw+=8)for(const d of [.84,.72,1,1.2]){
        const a=yaw*Math.PI/180,x=chair.x-d*Math.sin(a),z=chair.z+d*Math.cos(a),q={x,z,yaw,y:upper};
        if(state[index(...local(x,z))]===2&&!room.blocked(x,z,r,upper)&&selectChair(room,{...q,foot:upper})===chair){from=q;break}
      }
      assert(from,'No way to seat '+room.seats.indexOf(chair));
      assert(p.enter(room,from)&&sitDown(p,chair)&&s.foot===upper);
      assert.equal(occupiedChair(room,s),chair);
      assert(Math.abs(p.eye-chair.y-.766)<1e-9);
      assert(!(selectChair(room,{...from,foot:floor})?.y>upper),'Offered from the floor below');
      const guest=indoorMeeting(room,{...s,y:s.foot});
      assert(guest&&guest.y===upper,'No place beside seat '+room.seats.indexOf(chair));
      assert(standUp(p)&&s.foot===upper&&gap(s,from)===0)
    }
  }
  return {free:free.length,areas,metres:Math.round(metres)}
}

// Quiet single readers, each at a table of their own, none in the alcove.
function readers(){
  const alone=room.readers.map(([i])=>room.seats[i]);
  assert.equal(alone.length,21);
  for(const [i,a] of alone.entries()){
    assert(['2191','2209','2250'].includes(a.room));
    assert(!freeChairs(room).includes(a));
    for(let j=0;j<i;j++)assert(gap(a,alone[j])>2.4,'Two readers together at '+[i,j])
  }
  // The one chair in the alcove stays free for whoever comes in.
  const [l,n,r,b]=alcove,within=c=>{const [x,z]=local(c.x,c.z);return x>l&&x<r&&z>n&&z<b};
  assert.deepEqual(second.seats.filter(within).map(c=>c.room),['reflection']);
  assert(!alone.some(within)&&freeChairs(room).some(within));
  bodies(second,second.seats,upper);
  checkSolids(second)
}

// Their hands lie on the table, with the shade under them, and their cups
// stand on it.
function hands(){
  const pack=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
  const visitors=decodeVisitors(pack.buffer.slice(pack.byteOffset,pack.byteOffset+pack.byteLength));
  const people=new People(new T.Scene(),{walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0},
    {solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors});
  const scene=new T.Scene(),cast=new IndoorPeople({...room,tables:[],attendants:[],scene},people);
  assert.equal(cast.cast.length,21);
  const view=new T.PerspectiveCamera(62,1.73,.05,330),tops={uniforms:{}},renderer={info:{render:{frame:0}}};
  contacts(tops,visitors,second.seats,[],second.cups,upper);
  let clock=0,most=0;const styles=new Set();
  for(const one of cast.cast){
    view.position.set(one.x+2.3*one.dx,upper+1.65,one.z+2.3*one.dz);view.lookAt(one.body.center);
    let low=Infinity,tips;
    for(let i=0;i<48;i++){
      cast.tick(clock+=.047,.047,view,2);
      const a=one.actor;
      assert(a?.mesh.visible&&a.seated);assert.equal(a.mesh.position.y,upper);
      tips??=[13,14].map(j=>parts(a,j));
      for(const ids of tips)for(const id of ids){
        const q=position(a,id);if(q.z*a.scale>.314)low=Math.min(low,q.y*a.scale-a.tableHeight)
      }
      scene.updateMatrixWorld(true);renderer.info.render.frame++;
      tops.onBeforeRender(renderer,scene,view);
      const {handBase,handCount}=tops.uniforms;
      assert(handCount.value>0);
      for(let t=0;t<handCount.value;t++)assert(handBase.value[t*4+1]>.72&&handBase.value[t*4+1]<.76,'Shade at '+handBase.value[t*4+1]);
      most=Math.max(most,cast.cast.reduce((n,e)=>n+(e.actor?.mesh.visible?e.actor.mesh.geometry.index.count/3:0),0))
    }
    assert(Math.abs(low)<.0025,one.actor.source.id+' hand at '+low);
    styles.add(one.actor.source.id)
  }
  assert(styles.size>5&&most<89000);
  cast.dispose();
  assert.equal(scene.children.length,0);
  const tables=sightlines(second.pages);
  for(const [x,y,z] of second.cups)assert(Math.abs(tables([x,y+.03,z],[0,-1,1e-9])-.03)<.007,'Cup in the air at '+[x,y,z]);
  return {cups:second.cups.length,people:styles.size}
}

function friends(){
  // The same place in the plan, a floor apart.
  let spots=0;
  for(let x=-41.5;x<-15;x+=1.7)for(let z=1;z<50;z+=1.7){
    const q=pose(x,z),low={...q,y:floor},high={...q,y:upper};
    if(room.blocked(q.x,q.z,.3,floor)||room.blocked(q.x,q.z,.3,upper))continue;
    assert(!together(room,low,high)&&together(room,low,low)&&together(room,high,high));
    const motion=new FriendMotion();
    for(const [i,at] of [low,high].entries()){
      assert(p.enter(room,at)&&s.foot===at.y);
      const packet=sample(i+1,s,p,room.id,0,false,true);
      motion.receive(packet,300*(i+1),true);
      // A ride is a clean cut. Nobody floats up through the ceiling.
      assert.equal(motion.samples.length,1);
      const peer=decode(packet),next=indoorMeeting(room,peer);
      assert(grounded(room,peer));
      if(next)assert(next.y===at.y&&p.enter(room,next)&&s.foot===at.y);
      assert(!indoorMeeting(room,{...peer,y:(floor+upper)*.5}))
    }
    spots++
  }
  assert(spots>90,'Compared '+spots);
  return spots
}

// Stand all over the room, with the light and the pictures aside, and look
// for a place where two walls do not meet.
function closed(){
  const eyes=[];
  for(let z=.8;z<51.4;z+=1.3)for(let x=-45.9;x<41.4;x+=1.3){
    if(stairAt(x,z))continue;
    const q=pose(x,z);if(!second.stage.blocked(q.x,q.z,.25))eyes.push([x,z])
  }
  const {rays,found}=sightlines(second.pages).gaps(eyes);
  assert(eyes.length>400&&rays>200000);
  assert.deepEqual(found,[],'The room is open at these places');
  return rays
}

function light(){
  // Bake again (docs/college-visit.md) when these numbers change.
  lighting(second,2407628);
  assert.deepEqual(second.size,[2048,1227]);
  assert.equal(second.lamps.length,458);
  let bytes=0;
  for(const [name,size] of [['light',second.size],['sun',second.size],['probes',[1536,1024]]]){
    const data=readFileSync(new URL('../public/inside/hcw-2f-'+name+'.webp',import.meta.url)),kind=data.toString('ascii',12,16);
    const pair=kind==='VP8X'?[1+data.readUIntLE(24,3),1+data.readUIntLE(27,3)]:
      kind==='VP8L'?[1+(data.readUInt32LE(21)&16383),1+(data.readUInt32LE(21)>>>14&16383)]:
        [data.readUInt16LE(26)&16383,data.readUInt16LE(28)&16383];
    assert.deepEqual(pair,size,name+' sheet');
    bytes+=data.length
  }
  assert(bytes<1150000,'Second-floor pictures: '+bytes);
  // Nobody sees all of it at once: college-visit.mjs counts what is drawn.
  const triangles=second.pages.reduce((n,q)=>n+q.idx.length/3,0);
  assert(second.pages.length<44&&triangles<190000,triangles+' triangles');
  return {bytes,triangles}
}

// Lettering is drawn on the visitor's device, so use fonts that are there.
function lettering(){
  const said=[],pen={fillRect(){},fillText(text,x,y,most){
    assert(most>0&&x>0&&y>0);said.push(text);
    assert.match(this.font,/^bold [\d.]+px Arial,.*sans-serif$/)
  }};
  const canvas={getContext:()=>pen};
  drawSigns(canvas);drawBoard(canvas,'up');
  for(const text of ['Room 2191','2191A','2191B','2191C','2191D','Study room','REFLECTION SPACE','Prayer and Reflection Space','Elevator','You are here'])
    assert(said.includes(text),'No sign says '+text);
  assert(!said.some(text=>/1191|lift|new/i.test(text)));
  const boxes=Object.values(signs);
  for(const [i,[x,y,w,h]] of boxes.entries()){
    assert(x+w<=sheetSize[0]&&y+h<=sheetSize[1]);
    for(const [u,v,k,l] of boxes.slice(0,i))assert(x+w<u||u+k<x||y+h<v||v+l<y,'Signs overlap on the sheet')
  }
  return said.length
}

ride();
const ran=hurry(),walked=places();
readers();
console.log('College Library, second floor',{ran,...walked,...hands(),...light(),friends:friends(),sightlines:closed(),lines:lettering()});
