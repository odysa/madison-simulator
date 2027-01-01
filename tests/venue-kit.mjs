// Run with node tests/venue-kit.mjs. A small building of three levels: walking,
// stairs, openings, glass, elevators, the small map, geometry and baked light.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {DoubleSide} from 'three';
import {Player} from '../src/player.js';
import {rect,arc} from '../src/venue-plan.js';
import {VenueBuilder,assemble} from '../src/venue-build.js';
import {decodeLight,encodeLight,hour,plainLight} from '../src/venue-light.js';
import {bake} from '../scripts/venue-bake.mjs';
import {clearWalk,elevator,elevatorStops,floorKey,validateInterior} from '../src/indoor-sites.js';
import {stepHeight,together} from '../src/indoor-level.js';
import {IndoorMap} from '../src/indoor-map.js';
import {Finishes,unlit} from '../src/venue-finish.js';

const well=rect(0,-3,6.6,1.6),hall=rect(-8,-6,8,6),half=.93;
// Two flights with a landing between them.
const climb=(y0,y1)=>({zone:'stair',w:1.8,landings:[{y:(y0+y1)/2,poly:rect(4.4,-2.8,6.2,1)}],
  runs:[{a:[0,-1.9],b:[4.4,-1.9],y0,y1:(y0+y1)/2},{a:[4.4,.1],b:[0,.1],y0:(y0+y1)/2,y1}]});
const plan={name:'Test hall',origin:{x:100,z:-50},angle:.3,floor:7,
  levels:[{y:0,h:4},{y:4,h:4},{y:8,h:4}],
  spawn:{u:-5,v:4,yaw:0},exits:[{u:-2,v:4.9,yaw:0}],
  floors:[{zone:'one',area:'Lobby',poly:hall,finish:'terrazzo'},
    {level:1,zone:'two',area:'Gallery',poly:hall,holes:[well,rect(-6,-4,-3,0)],finish:'maple'},
    {level:2,zone:'three',area:'Loft',poly:hall,holes:[well],ceiling:{h:3.8,finish:'acoustic'}}],
  walls:[{zone:'one',path:hall,closed:true,h:12,open:[{span:2,at:8,w:10,y0:.1,y1:3,kind:'glass'}]},
    {zone:'one',path:[[-8,1.9],[8,1.9]],h:4,open:[{at:half*6,w:1.2,y1:2.3}]},
    {level:2,zone:'three',path:arc(-5,2,1.5,0,270,9),h:2}],
  columns:[{u:7,v:4,r:.25,zone:'one'}],stairs:[climb(0,4),climb(4,8)],
  elevators:[{u:-7,v:-5,yaw:0}],
  lamps:[{u:-4,v:-4.8,y:3.9,zone:'one'},{u:4,v:4,y:3.9,zone:'one'},{level:2,u:0,v:4,y:3.79,zone:'three'}]};
const model=assemble({plan,furnish:b=>{b.in('two',1).box(0xaa2233,-2,.4,4,1,.8,1);b.sign(0,2,5.85,2,.4,0,{text:'A'})}}),{walk}=model;
const room=validateInterior({id:30,name:'Test hall',bounds:[88,-62,112,-38],entries:[{x:0,z:0,yaw:0}],counters:[],...walk.visit()});

// Real steps with the W key, up both stairs and down again.
const s={mode:'walk'},p=new Player({},s,{step(){}},()=>{});
assert.ok(p.enter(room,room.spawn));
const at=(u,v)=>walk.point(u,v);
function go(points){
  for(const q of points.map(a=>at(...a))){
    p.stop();s.yaw=(Math.atan2(q.x-s.x,s.z-q.z)*180/Math.PI+360)%360;p.keys.add('KeyW');
    for(let k=0;k<900&&Math.hypot(q.x-s.x,q.z-s.z)>.05;k++){
      const foot=s.foot;
      p.tick(Math.min(1/60,Math.max(.003,Math.hypot(q.x-s.x,q.z-s.z)/1.95)),false);
      assert.ok(Math.abs(s.foot-foot)<=.15,'a jump in height');
      assert.ok(!room.blocked(s.x,s.z,.2,s.foot))
    }
    assert.ok(Math.hypot(q.x-s.x,q.z-s.z)<=.05,'blocked near '+walk.inside(s.x,s.z)+' at '+s.foot)
  }
}
const up=[[-.8,-1.9],[5.3,-1.9],[5.3,.1],[-.8,.1]],gate=[-8+half*6,3.4];
go([gate,[gate[0],1],[-.8,1],...up]);assert.ok(Math.abs(s.foot-11)<1e-6);assert.equal(room.areaAt(s.x,s.z,s.foot),'Gallery');
go([...up]);assert.ok(Math.abs(s.foot-15)<1e-6);assert.equal(room.areaAt(s.x,s.z,s.foot),'Loft');
go([...up].reverse());go([...up].reverse());assert.ok(Math.abs(s.foot-7)<1e-6);

// Wander everywhere. Nobody falls, sinks, leaves or stops being able to move.
let seed=7;
const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
for(let level=0;level<3;level++)for(let i=0;i<60;i++){
  let u,v,y=7+4*level,{x,z}=at(u=-8+16*rnd(),v=-6+12*rnd());
  if(room.blocked(x,z,.224,y))continue;
  for(let k=0,a=rnd()*7;k<260;k++){
    const X=x+.12*Math.cos(a),Z=z+.12*Math.sin(a),h=stepHeight(room,X,Z,.224,y);
    if(h===null){a=rnd()*7;continue}
    assert.ok(Math.abs(h-y)<=.15);[x,z,y]=[X,Z,h];[u,v]=walk.inside(x,z);
    assert.ok(Math.abs(u)<7.7&&Math.abs(v)<5.7,'left the building');
    const open=walk.surface(u,v,y-7);
    assert.ok(open&&Math.abs(walk.y+7-y)<.01,'nothing underfoot')
  }
  assert.ok([0,1,2,3,4,5,6,7].some(k=>stepHeight(room,x+.06*Math.cos(k*.785),z+.06*Math.sin(k*.785),.224,y)!==null),'stuck')
}
const spot=(u,v,level)=>({...at(u,v),y:7+4*level});
assert.ok(room.blocked(...Object.values(at(-4.5,-2)),.05,11),'over the opening');
assert.ok(!room.blocked(...Object.values(at(-4.5,-2)),.3,7),'under the opening');
assert.ok(room.blocked(...Object.values(at(4,-1.9)),.2,7),'under a low stair');
assert.ok(!clearWalk(room,spot(-6,1,0),spot(-6,4,0)),'through a wall');
assert.ok(clearWalk(room,spot(gate[0],1,0),spot(gate[0],4,0)),'through its doorway');
assert.ok(!together(room,spot(6,4,1),spot(6,4,2))&&together(room,spot(6,4,1),spot(-6,4,1)));
// Every floor reaches every other, the next one up first.
const lift=level=>({...spot(-7,-5,level),foot:7+4*level,yaw:walk.angle*57.2958});
assert.deepEqual([0,1,2].map(l=>elevatorStops(room,lift(l)).map(p=>p.to)),[[2,3],[3,1],[2,1]]);
assert.equal(elevator(room,lift(0),3).arrive.y,15);assert.equal(elevator(room,lift(0)).to,2);
for(const e of room.elevators)assert.ok(!room.blocked(e.arrive.x,e.arrive.z,.3,e.arrive.y));
// A number key belongs to the elevator only while its buttons are in reach.
{
  const press=(key,{tag='BODY',panel=null,...lift}={},more={})=>{
    let kept=false,rode=0;
    floorKey({key,target:{tagName:tag},preventDefault(){kept=true},...more},{offsetParent:{},ownerDocument:{querySelector:()=>panel},
      querySelector:q=>q.includes('"3"')?{click(){rode++}}:null,...lift});
    return [kept,rode]
  };
  assert.deepEqual(press('3'),[true,1]);assert.deepEqual(press('1'),[true,0]);assert.deepEqual(press('3',{},{repeat:true}),[true,0]);
  for(const off of [{hidden:true},{offsetParent:null},{tag:'INPUT'},{panel:{}}])assert.deepEqual(press('3',off),[false,0]);
  assert.deepEqual(press('w'),[false,0]);assert.match(readFileSync(new URL('../src/indoors.js',import.meta.url),'utf8'),/floorKey\(e,lift\),true\)/)
}
// The small map follows the level. Two connected levels keep working.
const map=new IndoorMap(room);
assert.deepEqual([7,8.9,9,12.9,13.1,15].map(y=>map.levels[map.level(y)].name),['1F','1F','2F','2F','3F','3F']);
assert.deepEqual(room.flights.map(f=>[f.from,f.to]),[[0,1],[1,2]]);
assert.equal(room.outline(1).floors[0].length,3);

// A ceiling stops exactly at the corners of a slanted opening.
const size=ring=>Math.abs(ring.reduce((n,p,i)=>{const q=ring[(i+1)%ring.length];return n+p[0]*q[1]-q[0]*p[1]},0)/2);
const gap=[[-3.1,-3.2],[.4,-2.9],[2.3,-1.1],[2.2,.7],[1.1,2.6],[-2.8,2.2],[-4.4,.3]],bare=new VenueBuilder(plan,walk).in('one');
bare.sheet(null,0xffffff,{poly:hall,holes:[gap],y:3},false);
const {xyz:spots,idx:corners}=bare.part('paint');
let drawn=0;
for(let i=0;i<corners.length;i+=3)drawn+=size([0,1,2].map(k=>[spots[3*corners[i+k]],spots[3*corners[i+k]+2]]));
assert.ok(Math.abs(drawn-size(hall)+size(gap))<1e-3,'the ceiling covers '+drawn);

// A lower level, a slope with one rail, a wall that hangs over an opening and
// a slab edge left out in front of glass.
{
  const low={name:'Low',origin:{x:0,z:0},levels:[{y:-3,mark:'LL',title:'Lower Level'},{y:0,mark:1}],spawn:{u:0,v:0,yaw:0},exits:[],
    floors:[{zone:'a',poly:hall},{level:1,zone:'b',poly:hall,holes:[well],bare:[[3.3,-3]]}],
    stairs:[{zone:'a',ramp:true,rail:1,kind:'solid',runs:[{a:[-6,4],b:[6,4],y0:-3,y1:0}]}],
    walls:[{level:1,zone:'b',path:[[-8,0],[8,0]],y:1}],elevators:[{u:-7,v:-5,yaw:0}]};
  const m=assemble({plan:low}),b=m.walk,under=m.parts.find(p=>p.zone==='b');
  assert.deepEqual(b.levels.map(l=>[l.mark,l.y]),[['LL',-3],[1,0]]);assert.equal(b.elevators[0].label,'Elevator to floor 2');
  assert.ok(Math.abs(b.floorAt(0,4,-1.5)+1.5)<1e-6&&b.blocked(0,4.93,.1,-1.5)&&!b.blocked(0,3.2,.1,-1.5),'one rail on a slope');
  assert.deepEqual(b.flights(),[]);
  const faces=test=>{let n=0;for(let i=0;i<under.count;i++)n+=test(under.xyz.subarray(3*i,3*i+3),under.norm.subarray(3*i,3*i+3));return n};
  assert.ok(faces(([,y],n)=>n[1]<-.9&&Math.abs(y-1.004)<1e-4)>1,'the wall is open from below');
  assert.ok(!faces(([,,v],n)=>n[2]>.9&&Math.abs(v+3)<1e-4)&&faces(([,,v],n)=>n[2]<-.9&&Math.abs(v-1.6)<1e-4),'edges of the slab')
}
// Every face looks away from its solid, and every index has a vertex.
for(const {xyz,norm,idx,count,zone,mat} of model.parts)for(let i=0;i<idx.length;i+=3){
  const [a,b,c]=[0,1,2].map(k=>{assert.ok(idx[i+k]<count);return [...xyz.subarray(3*idx[i+k],3*idx[i+k]+3)]});
  const e=b.map((x,k)=>x-a[k]),f=c.map((x,k)=>x-a[k]),n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],o=3*idx[i];
  assert.ok(n[0]*norm[o]+n[1]*norm[o+1]+n[2]*norm[o+2]>=-1e-7,zone+' '+mat+' is inside out')
}
// Bake with few rays. Lit floors, dark night windows and honest views.
const light=await bake(model,{rays:16,bounces:1,threads:0}),bytes=encodeLight(model,light),back=decodeLight(model,bytes);
assert.ok(gzipSync(bytes).length<model.vertices*4);
for(const k of ['lamp','day'])for(let i=0;i<light[k].length;i+=3){
  const [a,b]=[light,back].map(l=>(l[k][i]+l[k][i+1]+l[k][i+2])/3);
  assert.ok(Math.abs(b-Math.min(4,a))<.01+.03*a,`${k} ${a} became ${b}`);
  for(let c=i;c<i+3;c++)assert.ok(a>3.9||Math.abs(back[k][c]-light[k][c])<.02+.07*a,`${k} ${light[k][c]} became ${back[k][c]}`)
}
assert.ok(back.day.some(x=>x>.3)&&back.lamp.some(x=>x>.8));
const sees=(level,zone,u=-7,v=-5)=>{
  const g=back.view,row=g.cells[level][Math.floor((v-g.z)/g.size)*g.wide+Math.floor((u-g.x)/g.size)],i=g.zones.indexOf(zone);
  return !!(g.bits[row*g.bytes+(i>>3)]>>(i&7)&1)
};
assert.ok(sees(0,'one')&&sees(1,'two')&&sees(2,'stair'));
assert.ok(sees(0,'one',7,4)&&!sees(0,'three',7,4),'through the wall and the ceiling');
const other=assemble({plan:{...plan,columns:[{...plan.columns[0],u:6.9}]}});
assert.throws(()=>decodeLight({...other,vertices:model.vertices},bytes),/out of date/);
assert.equal(plainLight(model).lamp.length,3*model.vertices);
assert.ok(hour().bright>.9);
const dark={value:{x:0,y:1,z:0}},night=hour({u:{climate:dark,dusk:{value:{x:0,y:1,z:0}},keyLight:{value:{x:.6,y:1,z:1}}}});
assert.ok(night.day.every(x=>x<.03)&&night.lamp[0]>.9&&night.zenith[2]<.03);
// WebGL shows a hall as WebGPU develops it: the same curve, and both sides of a face.
{
  const sky=readFileSync(new URL('../src/native-sky.js',import.meta.url),'utf8'),shader={fragmentShader:'#include <colorspace_fragment>'};
  unlit({}).onBeforeCompile(shader);
  const plain=text=>text.replaceAll('vec3f','vec3').replace(/\s/g,'');
  // develop() now returns early for outdoor and film views. The normal hall
  // path follows both branches and calls the shared highlight roll-off.
  const shoulder=sky.match(/fn shoulder\([\s\S]*?\n}/)?.[0];
  const develop=sky.match(/fn develop\([\s\S]*?\n}/)?.[0];
  assert(shoulder&&develop,'missing WebGPU display functions');
  const hall=develop.match(/let\s+y\s*=\s*luma\(color\);[\s\S]*$/)?.[0];
  assert(hall&&plain(hall).includes('srgb(shoulder(color))'),'missing standard hall tone mapping');
  const pass=shoulder+hall;
  for(const part of ['vec3(.951,.99,1.057),vec3(1.015,1.,.987),smoothstep(.08,.54','.156*(vec3(1.)-exp(-max(c-knee,vec3(0.))/.156))','.63+.257*smoothstep(.887,1.51,peak)','.16*s*(vec3(1.)-s)*(s*2.-vec3(.867))'])
    for(const text of [pass,shader.fragmentShader])assert(plain(text).includes(part),'the two renderers differ in '+part);
  const made=new Finishes([]);assert.equal(made.get('paint').side,DoubleSide);assert.equal(made.get('glass').side,DoubleSide);made.dispose()
}
console.log('ok',model.vertices,'vertices');
