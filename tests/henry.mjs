// node tests/henry.mjs — Library Mall to both storefronts beyond the old east edge.
import {squareStop} from '../src/capitol-square.js';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,RAD,closest,dist} from '../src/geo.js';
import {squareGrade} from '../src/henry.js';
import {Roadside} from '../src/roadside.js';
import {crossingTreatment} from '../src/crossings.js';
import {lanes} from '../src/road-controls.js';
import {isStateRoad,stateHalfWidth} from '../src/state-street.js';
import {Street} from '../src/street.js';
import {People,lanePoint} from '../src/people.js';
import {Terrace} from '../src/terrace.js';
import {PLACES} from '../src/places.js';
import {Player} from '../src/player.js';
import {Guide} from '../src/guide.js';
import {WorldStream} from '../src/stream.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {LETTERS} from '../src/landmark-surfaces.js';

const hooks=registerHooks({load:(url,c,next)=>url.endsWith('.css')?
  {format:'module',source:'',shortCircuit:true}:next(url,c)});
const {Atlas}=await import('../src/atlas.js');
hooks.deregister();
const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
assert.deepEqual(read('henry'),readFileSync(new URL('../src/henry.json',import.meta.url)));
const block=JSON.parse(read('henry')),city=JSON.parse(read('campus'));
const h=read('height');
const world=new Campus(structuredClone(city),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
// The two opposing doors at the first addresses beyond the walking
// grid previously sat over four metres below the rendered street.
for(const id of [655263771,245018513]){
  const m=new Batch();m.doors=[];
  building(m,world.buildings.find(b=>b[0]===id),world,0);
  const d=m.doors.find(q=>q.x>1024&&Math.abs(q.z-250)<14);
  assert(d&&Math.abs(d.y-squareGrade(world.henryField,d.x,d.z))<.12,'doorway grade '+id)
}
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),sun:new T.Vector3(.68,.6,.46),u:{}};
new Terrace(scene,world,light);
const street=new Street(scene,world,light);
const stream=new WorldStream(scene,world,light);
const atlas=Object.assign(Object.create(Atlas.prototype),{world});
const mall=PLACES.find(p=>p.id==='library');
const shops=[
  {id:'ovation',name:'Ovation 309',x:786,z:288.4,yaw:135,pitch:0,way:880849781,door:[788.04,290.49]},
  {id:'globe',name:'The Globe',x:795.4,z:210.1,yaw:45,pitch:0,way:425416196,door:[796.32,209.18]}
];

// Cross the old player boundary and the edge of the height survey on State Street.
for(let x=617;x<=874;x++){
  const z=241+(x-618)/44;
  assert.equal(world.collide(x,z,.385),null,'blocked State Street at '+x);
  assert(!world.onLawn(x,z),'grass on State Street at '+x);
  assert(Math.abs(world.floor(x,z)-world.floor(x-1,z))<.3,'step at '+x);
}
for(let z=128;z<=384;z++)
  assert(Math.abs(world.altitude(768.001,z)-world.survey(768,z))<.002,'survey seam at '+z);
for(const [x,z] of [[788,216],[785,273]])
  assert(!world.onLawn(x,z),'grass strip along sidewalk at '+[x,z]);
stream.schedule(794,245);
for(const x of [768,896])for(const z of [0,128,256,384])
  assert(stream.jobs.some(j=>j.kind==='g'&&j.x===x&&j.z===z),'missing ground at '+[x,z]);
for(const [x,z] of [[800,127],[800,385],[875,225],[896,275],[1085,225],[1240,405]])
  assert.equal(world.collide(x,z,.302),'boundary','escaped onto terrain buffer at '+[x,z]);

// Four streets once kept two lanes here whatever the map said. Everything
// else in the block is pinned: renew the hash after a deliberate change.
const widened=[['West Johnson Street',820.3,12.3,4],['North Broom Street',793,9.9,3],
  ['West Dayton Street',1024,9.9,3],['West Washington Avenue',1022.1,9.9,3]];
const rest=structuredClone(block);
for(const [name,x,width,count] of widened){
  const same=r=>r[3]===name&&r[4][0]===x;
  const road=block.roads.find(same);
  assert.equal(road[1],width,'width of '+name);
  assert.equal(lanes(road,road[4][0],road[4][1]).count,count,'lanes on '+name);
  rest.roads.find(same)[1]=7
}
for(const name of ['North Fairchild Street','West Gorham Street'])
  for(const r of block.roads)if(r[3]===name)assert.equal(lanes(r,...r[4]).count,2,'lanes on '+name);
assert.equal(createHash('sha256').update(JSON.stringify(rest)).digest('hex'),
  'f06e96f75402ca43c3650bbb504195542bb14cef0ddd3fe85846bf4284610f82','other block data');
// A street that crosses x=768 has one width on both sides.
const ends=([,,,,p])=>[[p[0],p[1]],[p.at(-2),p.at(-1)]].filter(([x])=>x===768);
let seams=0;
for(const r of block.roads)for(const [,z] of ends(r))for(const c of city.roads)
  if(ends(c).some(([,b])=>Math.abs(b-z)<.06)){
    assert.deepEqual(r.slice(0,2),c.slice(0,2),'seam of '+(r[3]||'a path')+' at '+z);
    seams++
  }
assert.equal(seams,32);

// Look down on the finished curbs a hand behind both edges. They stand all
// along except at crossings, drives and side streets, never on the pavement.
const roadside=new Roadside(scene,world,light),ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
const rise=(x,z)=>{
  const y=world.altitude(x,z);
  ray.set(new T.Vector3(x,y+2,z),down);
  return (ray.intersectObjects(roadside.group.children,false)[0]?.point.y??y)-y
};
function curbs(name,from,beyond=[]){
  const road=block.roads.find(r=>r[3]===name&&r[4][0]===from),r=road[1]*.5,gaps=[];
  const line=[...road[4],...beyond];
  const others=world.roads.filter(q=>q[3]!==name&&([1,2,3,5].includes(q[0])||isStateRoad(q[3],q[4])));
  const half=q=>isStateRoad(q[3],q[4])?stateHalfWidth:q[1]*.5;
  for(let i=2;i<line.length;i+=2){
    const [a,b,c,d]=line.slice(i-2,i+2),length=dist(a,b,c,d),u=(c-a)/length,v=(d-b)/length;
    for(let s=.5;s<length;s++){
      const x=a+u*s,z=b+v*s;
      do roadside.update(x,z,2);while(roadside.jobs.length);
      for(const side of [-1,1]){
        for(const f of [.1,.5,.9])assert(rise(x-v*r*f*side,z+u*r*f*side)<.05,'curb across '+name+' at '+[x,z]);
        const X=x-v*(r+.17)*side,Z=z+u*(r+.17)*side;
        if(X<1020&&rise(X,Z)<.08&&!others.some(q=>closest(q[4],X,Z).dist<half(q)+2.2))gaps.push(X)
      }
    }
  }
  assert(!gaps.length,'curb of '+name+' open at '+gaps)
}
curbs('North Broom Street',793,[760,478.1]);
curbs('West Dayton Street',1024);
curbs('West Johnson Street',820.3);

// Every crosswalk over a wider street reaches both curbs and keeps its paint.
let walks=0;
for(const r of world.roads)if(r[0]===5&&Math.max(r[4][0],r[4].at(-2))>768)for(const [name,x] of widened){
  const p=r[4],road=block.roads.find(q=>q[3]===name&&q[4][0]===x),from=q=>closest(road[4],...q).dist;
  if(from(p.slice(2,4))>1)continue;
  for(const end of [p.slice(0,2),p.slice(-2)])assert(from(end)>road[1]*.5+.2,'crosswalk of '+name+' ends in the street at '+end);
  walks++
}
assert.equal(walks,4);
const paint=roads=>roads.filter(r=>r[0]===5&&r[4][0]>768).map(r=>crossingTreatment(r[4]));
assert.deepEqual(paint(world.roads),paint(block.roads),'crosswalk paint');

// Trunks and posts stand behind the curbs, and none of them was lost.
const johnson=block.roads.find(r=>r[3]==='West Johnson Street'&&r[4][0]===820.3);
const local=world.trees.filter(([x,z])=>x>768&&x<1024&&z>0&&z<512);
assert.equal(local.length,block.trees.length);
for(const [x,z,h] of local)for(const r of block.roads)
  if(r[0]===1)assert(closest(r[4],x,z).dist>r[1]*.5+.37+h*.012,'tree in the curb at '+[x,z]);
for(const [kind,x,z] of [['street_lamp',850.65,226.2],['bus_stop',853.93,223.08]])
  assert(street.tiles.get(x,z).some(o=>o.kind===kind&&dist(o.x,o.z,x,z)<.01),'missing '+kind);
// A bicycle still fits along both sidewalks from corner to corner.
for(const x of [893.3,964.7,817.8]){
  const p=block.roads.find(r=>r[0]===0&&r[4][0]===x)[4];
  for(let i=2;i<p.length;i+=2)for(let s=0;s<=1;s+=.02){
    const a=p[i-2]+(p[i]-p[i-2])*s,b=p[i-1]+(p[i+1]-p[i-1])*s;
    if(a>820&&a<873&&b>128)assert.equal(world.collide(a,b,.33),null,'blocked sidewalk at '+[a,b])
  }
}

// Students keep to the sidewalk and never blink out behind a trunk.
const people=new People(scene,world,light),eye=new T.PerspectiveCamera();
eye.position.set(858,world.floor(858,222)+1.7,222);
eye.updateMatrixWorld();
people.update(eye,0,1/60,1);
const walk=people.routes.find(({line:[p]})=>p&&dist(p.x,p.z,964.7,118.3)<1);
for(let s=0;s<walk.length*2;s+=.1){
  const {x,z,dx,dz}=lanePoint(walk,walk.agents[0],s);
  if(x>873)continue;
  assert(!people.clearance.blocked(x,z,dx,dz,walk.agents[0]),'student hidden at '+[x,z]);
  assert(closest(johnson[4],x,z).dist>johnson[1]*.5+.5,'student in the street at '+[x,z])
}

for(const shop of shops){
  const {id,x,z,yaw,way,door}=shop;
  assert(!world.onLawn(x,z),'grass at '+id);
  const batch=new Batch(),b=world.buildings.find(b=>b[0]===way);
  assert(b,'missing footprint for '+id);
  batch.doors=[];
  building(batch,b,world,0);
  const entry=batch.doors.find(d=>d.name===shop.name);
  assert(entry&&Math.hypot(entry.x-door[0],entry.z-door[1])<.02,'door moved at '+id);
  const [dx,dz]=entry.facing;
  assert(Math.abs(Math.hypot(dx,dz)-1)<.001);
  assert.equal(world.collide(entry.x+1.6*dx,entry.z+1.6*dz,.33),null,'blocked entrance at '+id);
  assert.equal(world.collide(entry.x-dx,entry.z-dz,.22),'building','missing wall at '+id);
  assert(batch.tile.includes(LETTERS),'missing storefront signage at '+id);
  const mesh=batch.mesh(new T.MeshBasicMaterial({side:T.DoubleSide}));
  const ray=new T.Raycaster(new T.Vector3(x,world.floor(x,z)+1.65,z),
    new T.Vector3(Math.sin(yaw*RAD),0,-Math.cos(yaw*RAD)));
  const hit=ray.intersectObject(mesh,false)[0];
  assert(hit&&Math.hypot(hit.point.x-door[0],hit.point.z-door[1])<.5,'misaligned entrance at '+id);
  mesh.geometry.dispose();
  mesh.material.dispose();
}

// Check actual model door records, including narrow chamfers and shop rows.
// A standing point one stride beyond each threshold must be reachable.
const blockDoors=[];
for(const b of world.buildings){
  if(b.x<605||b.x>895||b.z<128||b.z>384)continue;
  const batch=new Batch();
  batch.doors=[];
  building(batch,b,world,0);
  for(const d of batch.doors){
    if(!d.name||d.x<=618||d.x>=874||d.z<128||d.z>384)continue;
    const [dx,dz]=d.facing;
    const x=d.x+1.5*dx,z=d.z+1.5*dz;
    assert.equal(world.collide(x,z,.33),null,'blocked door at '+d.name);
    assert.equal(world.collide(d.x-dx,d.z-dz,.22),'building','missing wall at '+d.name);
    assert(Math.abs(d.y-world.floor(x,z))<.42,'floating threshold at '+d.name);
    blockDoors.push({id:d.name,x,z,yaw:Math.atan2(-dx,dz)/RAD,pitch:0})
  }
}
for(const name of ['Triangle Market','The Soap Opera','Ragstock','Windsor','Lumen House','OLIV',
  'Plaza Tavern','Jazzman','ReThreads','Skylight Apartments','Sotto','Baked Wings and Things'])
  assert.equal(blockDoors.filter(d=>d.id===name).length,1,'check storefront for '+name);
assert.equal(world.collide(742.1,250.6,.33),'furniture','missing pub enclosure');
assert.equal(world.collide(740.2,251,.33),null,'pub entrance blocked');
assert.equal(world.collide(717.01,236.9,.22),'furniture','missing shelter rear screen');
for(let x=713.6;x<720.5;x+=.2)assert.equal(world.collide(x,238.51,.33),null,'bus aisle at '+x);

// Stop 10078 used to be a full brick shop. The eastward path now continues past this shelter.
for(let x=868;x<=874;x+=.125)assert.equal(world.collide(x,250.9,.33),null,'eastbound bus aisle at '+x);
assert.equal(world.collide(872.99,250.07,.18),'furniture','west post');
assert.equal(world.collide(873.61,252.47,.18),'building','glass screen');
const east=street.tiles.get(876,251);
for(const k of ['bus_shelter','bench','waste_basket'])
  assert(east.some(o=>o.kind===k&&Math.hypot(o.x-876,o.z-251)<5),'east station '+k);
for(const lod of [0,1,2]){
  const shelter=world.buildings.find(b=>b[0]===1310765325);
  const batch=new Batch();batch.doors=[];
  building(batch,shelter,world,lod);
  assert.equal(batch.doors.length,0);
  assert.equal(batch.idx.length/3,lod?72:168);
}
const row=stream.blocks.get(452,210);
assert.deepEqual(row.filter(b=>b.x===452.65&&b.z===210.25).map(b=>b[0]),[1441901390]);
assert.equal(world.buildings.filter(b=>b[0]===425645645).length,1,'packed index retained');
const stops=[mall,...shops,squareStop];
const junction={id:'State and Henry',x:800,z:242,yaw:309,pitch:14};
const trips=stops.flatMap(from=>stops.filter(to=>from!==to).map(to=>[from,to]));
for(const door of blockDoors)trips.push([junction,door]);
for(const [mode,radius] of [['walk',.219],['bike',.302],['recumbent',.33]]){
  for(const [from,to] of trips){
    const state={mode},player=new Player(world,state,{step(){}},()=>{});
    const guide=new Guide(player,atlas),label=mode+' from '+from.id+' to '+to.id;
    player.relocate(from);
    state.target=to;
    assert(guide.start(),'no route for '+label);
    for(let i=0;guide.active&&i<9000;i++){
      guide.tick(.1);
      assert.equal(world.collide(state.x,state.z,radius),null,label);
      assert(world.floor(state.x,state.z)>.14,'missing ground on '+label);
    }
    assert.equal(guide.reason,'arrived',label);
    assert(Math.hypot(state.x-to.x,state.z-to.z)<.015,'missed viewpoint on '+label);
  }
}
console.log('State Street extension passed.',{doors:blockDoors.length,trips:trips.length*3});
