import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,RAD} from '../src/geo.js';
import {Player} from '../src/player.js';
import {CampusLife} from '../src/life.js';
import {Terrace} from '../src/terrace.js';
import {outdoorChairs} from '../src/terrace-chair.js';
import {freeChairs,occupiedChair,selectChair,sitDown,standUp} from '../src/indoor-chair.js';
import {FriendMotion} from '../src/room-motion.js';
import {Company} from '../src/room-avatars.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {meetingPoint} from '../src/room-meet.js';
import {sample,pose,validSample} from '../src/room-wire.js';
import {classify} from '../src/native-surface.js';
import {
  EBLING_CIRCLE,EBLING_ARCS,EBLING_OPENINGS,EBLING_RETAINING_WALL,
  picnicFireCircleSeats,eblingDirectApproach,inEblingCircle,inOpening,onBenchArc
} from '../src/picnic-point-site.js';
import {PicnicPoint,buildEblingGeometry} from '../src/picnic-point.js';

const bytes=name=>gunzipSync(readFileSync('public/world/'+name+'.gz'));
const world=new Campus(JSON.parse(bytes('campus')),new Int16Array(bytes('height').buffer));
const asset=bytes('visitors'),visitors=decodeVisitors(asset.buffer.slice(asset.byteOffset,asset.byteOffset+asset.byteLength));
const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors};
const scene=new T.Scene();

// 1. Original 3D geometry & distance culling + WebGPU/WebGL 2 rendering hook
const picnic=new PicnicPoint(scene,world,light);
assert.equal(picnic.group.visible,false,'hidden before first update');
picnic.update(41,31); // Memorial Union Terrace (~1.9 km away)
assert.equal(picnic.group.visible,false,'culled when far from Picnic Point');
picnic.update(EBLING_CIRCLE.x,EBLING_CIRCLE.z);
assert.equal(picnic.group.visible,true,'visible at Ebling Circle');
assert.equal(picnic.mesh.castShadow,true);
assert.equal(picnic.mesh.receiveShadow,true);

const geo=buildEblingGeometry(world);
const pos=geo.attributes.position,nrm=geo.attributes.normal,tile=geo.attributes.tile;
assert(pos.count>4000,'detailed masonry geometry');
assert(pos.array.every(Number.isFinite),'all vertex positions finite');
assert(nrm.array.every(Number.isFinite),'all vertex normals finite');
assert(geo.index.count>pos.count,'indexed triangle mesh');
// Every tile ID used by the model must be a standard light.solid palette tile (0..75),
// guaranteeing identical WebGL 2 and WebGPU shading without custom shader divergence.
const usedTiles=new Set();
for(let i=0;i<tile.count;i++){
  const t=tile.getX(i);
  assert(t>=0&&t<76,'standard palette tile id '+t);
  usedTiles.add(t)
}
assert(usedTiles.has(46)&&usedTiles.has(37)&&usedTiles.has(11)&&usedTiles.has(12),'uses limestone, coping, bark and split wood tiles');
const cls=classify(light.solid,geo,picnic.mesh);
assert.equal(cls.kind,0,'classified as standard WebGPU solid surface');
assert.ok(!cls.skip,'not skipped on WebGPU');

// Bounding box sanity around Ebling Circle
geo.computeBoundingBox();
assert(geo.boundingBox.min.x<EBLING_CIRCLE.x-5&&geo.boundingBox.max.x>EBLING_CIRCLE.x+3.8);
assert(geo.boundingBox.min.z<EBLING_CIRCLE.z-5&&geo.boundingBox.max.z>EBLING_CIRCLE.z+3.8);
assert(geo.boundingBox.min.y>=EBLING_CIRCLE.y-.35&&geo.boundingBox.max.y<=EBLING_CIRCLE.y+1.4);

// 2. Terrain leveling, gravel conversion, lawn exclusion, and preservation of Picnic Point pin & lake steps
assert(Math.abs(world.floor(EBLING_CIRCLE.x,EBLING_CIRCLE.z)-EBLING_CIRCLE.y)<.03,'circle center leveled');
assert.equal(world.onLawn(EBLING_CIRCLE.x,EBLING_CIRCLE.z),false,'no lawn inside fire circle clearing');
assert(inEblingCircle(EBLING_CIRCLE.x,EBLING_CIRCLE.z));
assert(!inEblingCircle(-1242,-1420));

// Picnic Point pin & lake steps remain intact and walkable
assert.equal(world.collide(-1242,-1420,.26),null,'Picnic Point pin unobstructed');
for(const [sx,sz] of [[-1252.1,-1419.8],[-1248.4,-1420.3],[-1245.7,-1420.2],[-1242.8,-1419.7],[-1240.5,-1419.2]]){
  assert.equal(world.collide(sx,sz,.26),null,`lake steps point [${sx},${sz}] unobstructed`);
}
// Ebling Circle OSM paths converted from red brick (3) to gravel (4)
for(const r of world.roads){
  if(r[0]!==0)continue;
  const pts=r[4];
  let inside=true;
  for(let i=0;i<pts.length;i+=2)if(Math.hypot(pts[i]-EBLING_CIRCLE.x,pts[i+1]-EBLING_CIRCLE.z)>9.5){inside=false;break}
  if(inside)assert.notEqual(r[2],3,'Ebling Circle paths are gravel, not red brick')
}

// 3. Collision: fire pit, two curved bench arcs, outer retaining wall, and TWO WALKABLE OPENINGS
const {x:cx,z:cz,pitOuter,benchMid,benchInner,benchOuter,y:baseY}=EBLING_CIRCLE;
assert.equal(world.collide(cx,cz,.26,baseY),'stone','central unlit fire pit blocks walking');
assert.equal(world.collide(cx,cz,.26,baseY+1.2),null,'camera passes cleanly above low fire pit');

// Curved stone bench arcs block walking at ground level, pass overhead for 3rd-person camera
for(const arc of EBLING_ARCS){
  for(let i=1;i<=5;i++){
    const ang=arc.start+(arc.end-arc.start)*(i/6);
    const bx=cx+Math.cos(ang)*benchMid,bz=cz+Math.sin(ang)*benchMid;
    assert(onBenchArc(ang));
    assert.equal(world.collide(bx,bz,.26,baseY),'bench',`bench arc ${arc.id} blocks walking`);
    assert.equal(world.collide(bx,bz,.20,baseY+1.4),null,`3rd-person camera clears bench arc ${arc.id}`);
  }
}

// Walkable walking ring between central fire pit and curved stone wall
for(let i=0;i<24;i++){
  const ang=i/24*Math.PI*2;
  const wx=cx+Math.cos(ang)*2.35,wz=cz+Math.sin(ang)*2.35;
  assert.equal(world.collide(wx,wz,.26,baseY),null,`interior ring clear at angle ${(ang/RAD).toFixed(0)} deg`);
}

// Both accessible openings (East toward lake steps, South toward main loop) are completely walkable!
for(const gap of EBLING_OPENINGS){
  assert.equal(inOpening(gap.angle),gap.id);
  for(const offsetDeg of [-8,0,8]){
    const ang=gap.angle+offsetDeg*RAD;
    for(let r=1.85;r<=5.2;r+=.25){
      const px=cx+Math.cos(ang)*r,pz=cz+Math.sin(ang)*r;
      assert.equal(world.collide(px,pz,.26,baseY),null,`opening ${gap.id} clear at r=${r.toFixed(2)} offset=${offsetDeg} deg`)
    }
  }
}

// Outer curved retaining wall blocks walking along its OSM polyline
for(const [rx,rz] of EBLING_RETAINING_WALL){
  assert.equal(world.collide(rx,rz,.26,baseY),'stone','retaining wall blocks walking')
}

// 4. Seat interaction, 3rd-person avatar pose, drinking/photo compatibility, multiplayer meeting
new Terrace(scene,world,light);
const life=new CampusLife(scene,world,light);
const area=outdoorChairs(world,life.people.terrace.agents);
const terraceCount=area.seats.filter(s=>!s.bench).length;
const benchSeats=picnicFireCircleSeats(world);
assert.equal(benchSeats.length,17,'17 curved stone wall seats across both arcs');
assert.equal(area.seats.filter(s=>s.bench).length,benchSeats.length);
// Terrace seat indices remain strictly 0..terraceCount-1 (preserves Terrace direct-link index 12)
assert(area.seats.slice(0,terraceCount).every(s=>!s.bench),'Terrace seats stay first');
assert(area.seats.slice(terraceCount).every(s=>s.bench),'Picnic Point seats appended after Terrace seats');

const company=new Company({scene,world,light,life,outdoorChairs:area});
const state={mode:'walk'},player=new Player(world,state,{step(){}},()=>{});
const picnicChairs=freeChairs(area).filter(c=>c.bench);
assert.equal(picnicChairs.length,benchSeats.length);

for(const c of picnicChairs){
  // Seat center lies inside stone bench collision so only deliberate sit reaches it
  assert(world.collide(c.x,c.z,.219),'seat center inside stone bench collision');
  assert.equal(c.place,'Picnic Point');
  assert.equal(c.label,'Seated at Picnic Point');
  assert.equal(c.noTable,true);
  assert(Math.abs(c.y-c.foot-EBLING_CIRCLE.benchHeight)<.005);

  // Stand inside the fire circle in front of the stone wall, looking toward the seat
  const a=c.yaw*RAD;
  const sx=c.x+Math.sin(a)*.82,sz=c.z-Math.cos(a)*.82;
  const start={mode:'walk',x:sx,z:sz,yaw:(c.yaw+180)%360,foot:world.floor(sx,sz)};
  assert.equal(world.collide(sx,sz,.26),null,'approach spot inside circle is clear');
  player.relocate(start);
  assert.equal(selectChair(area,state),c,'selectChair picks the stone bench seat ahead');

  // Cannot sit backwards from behind the stone wall
  const bx=c.x-Math.sin(a)*.92,bz=c.z+Math.cos(a)*.92;
  const behind={mode:'walk',x:bx,z:bz,yaw:c.yaw,foot:world.floor(bx,bz)};
  assert.notEqual(selectChair(area,behind),c,'cannot sit backwards through stone wall');

  // Sit down cleanly -> eyes at bench height + 0.766, facing inward across fire pit
  assert(sitDown(player,c,area)&&!sitDown(player,c,area));
  player.tick(.25);
  assert(Math.hypot(state.x-c.x,state.z-c.z)<1e-6);
  assert(Math.abs(player.eye-(c.y+.766))<1e-5);

  // Multiplayer wire sample & occupiedChair detection + meeting point
  const wire=sample(2,state,player,0,0,false,false),peer=pose(wire);
  assert(validSample(wire));
  assert.equal(occupiedChair(area,peer),c);
  assert.ok(meetingPoint(world,{mode:'walk'},peer),'friend can meet seated player at Ebling Circle');

  // FriendMotion interpolation snaps cleanly onto the bench without sliding through stone
  const motion=new FriendMotion();
  motion.receive(sample(1,start,player,0,0,false,false),0,false);
  motion.receive(wire,460,false);
  assert.equal(occupiedChair(area,motion.read(770,area)),c);

  // 3rd-person / peer seated avatar pose has finite bones & shoes on ground, zero NaN shadows
  const friend={name:'Peer',seat:0,id:'picnic-peer'};
  company.begin();
  company.draw(friend,peer,4,1.2,.016,3,1);
  company.end();
  const rec=company.records.get(friend.id);
  assert.equal(rec.chair,c);
  assert.equal(rec.actor.seated,true);
  assert(rec.actor.visitor.pose.every(m=>m.elements.every(Number.isFinite)));
  assert(company.shadows.values.every(Number.isFinite),'contact shadows finite without table');

  // Stand up returns cleanly to clear interior spot
  assert(standUp(player));
  assert(Math.hypot(state.x-sx,state.z-sz)<1e-4);
  assert.equal(world.collide(state.x,state.z,.26),null);

  // WASD movement stands up smoothly
  assert(sitDown(player,c,area));
  player.keys.add('KeyW');player.tick(.1);player.keys.delete('KeyW');
  assert(!player.chair&&!world.collide(state.x,state.z,.219));
}

// 5. Direct-link (?start=picnic&sit=1) approach selects the northwest skyline seat
const direct=eblingDirectApproach(world);
assert.equal(world.collide(direct.x,direct.z,.26),null,'direct approach unobstructed');
player.relocate(direct);
const picked=selectChair(area,state);
assert.ok(picked&&picked.bench&&picked.arc==='main','direct approach selects main skyline arc seat');
assert(picked.yaw>105&&picked.yaw<160,'direct seat faces SE across fire pit toward Lake Mendota & skyline');

console.log({
  vertices:pos.count,
  triangles:geo.index.count/3,
  benchSeats:picnicChairs.length,
  terraceSeats:terraceCount,
  directSeatYaw:+picked.yaw.toFixed(1)
});
