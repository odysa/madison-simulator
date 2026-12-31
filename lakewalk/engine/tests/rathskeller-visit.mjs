// Exercise the real loader, world, batches, elevations and teardown in Node.
// The only stub replaces a browser Image with the actual WebP header size.
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createRathskeller} from '../src/rathskeller.js';
import {Campus} from '../src/geo.js';
import {Terrace} from '../src/terrace.js';
import {inside,angle,floor,pose} from '../src/rathskeller-plan.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
world.backdrop=load('backdrop');
const shared=new T.Texture(),value={value:shared};
let leaked=false;
shared.addEventListener('dispose',()=>{leaked=true});
const light={solid:new T.ShaderMaterial(),afternoon:false,
  u:{skyDome:value,palette:value,sun:{value:new T.Vector3(.654203,.601815,.458079)}},
  crowns:{uniforms:{crowns:value}}
};
const street=new T.Scene(),scene=new T.Scene();
new Terrace(street,world,light);
const terrace=JSON.stringify(world.terraceSeats);
const previous=T.TextureLoader.prototype.loadAsync;
let fail=false,loaded=0,released=0;
T.TextureLoader.prototype.loadAsync=async path=>{
  assert.match(path,/^\.\/inside\/rath-(?:tiles|light|sun|prints|probes)\.webp$/);
  if(fail&&path.includes('probes'))throw Error('Interrupted transfer');
  const b=readFileSync(new URL('../public/'+path,import.meta.url));
  assert.equal(b.toString('ascii',8,12),'WEBP');
  const ext=b[15]===88;
  const width=ext?1+b.readUIntLE(24,3):b.readUInt16LE(26)&16383;
  const height=ext?1+b.readUIntLE(27,3):b.readUInt16LE(28)&16383;
  const t=new T.Texture({width,height});
  t.addEventListener('dispose',()=>released++);
  loaded++;
  return t
};

function sightCheck(room,hall,outside){
  const lens=new T.PerspectiveCamera(52,1,.04,240),ray=new T.Raycaster();
  const walls=hall.children.filter(o=>o.name!=='Lamp glow'&&o.name!=='Hearths');
  const points=[
    room.spawn,...room.exits,...room.counters,
    pose(-13.1,4.98,29),pose(-9.3,-4.45,164,-45),pose(0,16.516,183),pose(0,7.31,0,8),
    pose(-8.67,7.39,90),pose(8.67,7.33,270),pose(14.31,-3.42,270),pose(51.375,-22.013,127)
  ];
  assert(room.staff.every(t=>room.visibleAt(t.x,t.z)));
  let hidden=0,panes=0,visible=0,invisible=0;
  for(const p of points){
    assert(!room.blocked(p.x,p.z,.18));
    lens.position.set(p.x,floor+1.65,p.z);
    lens.rotation.set(p.pitch*Math.PI/180,-p.yaw*Math.PI/180,0,'YXZ');
    room.tick(.31,.03,lens);
    assert(room.visibleAt(p.x,p.z));
    invisible+=room.staff.filter(t=>!room.visibleAt(t.x,t.z)).length;
    if(!outside.visible)hidden++;
    visible+=walls.filter(o=>o.visible).length;
    // A ray query ignores the object's draw flag. Every first hit must
    // therefore survive the independent room visibility test.
    for(const [x,y] of [[0,0],[.73,.65],[-.75,-.61]]){
      ray.setFromCamera({x,y},lens);
      const wall=ray.intersectObjects(walls,false)[0]?.object;
      assert(wall,'Open room shell at '+JSON.stringify(p));
      assert(wall.visible,wall.name+' culled at '+JSON.stringify(p));
      if(wall.name==='windows'){panes++;assert(outside.visible)}
    }
  }
  assert(hidden>=3&&panes>=4&&invisible>=6);
  assert(visible<points.length*11,'Excess hidden surfaces');
  console.log({views:points.length,meanPages:+(visible/points.length).toFixed(2),panes,hidden})
}

// The view through the east doors faces Alumni Park's curved garden
// beds, stone walks and lawn. The indoor copy of the Union must have
// actual window openings at this level. A missing filter can otherwise
// put opaque proxy geometry between the player and the exits.
function checkView(visit,exterior,compact){
  const terrace=exterior.getObjectByName('Promenade and U-shaped seating stairs');
  const sheet=terrace.material.uniforms.shadowSheet.value;
  assert(sheet.isDataTexture);
  const {width,height,data}=sheet.image,hz=compact?4:8;
  assert.deepEqual([width,height],[160*hz,76*hz]);
  const cover=(x,z)=>data[4*(Math.floor(z*hz)*width+Math.floor((x+25)*hz))+3];
  assert.deepEqual([cover(78,40),cover(78,44),cover(78,62)],[0,126,255]);
  for(const mesh of [terrace,exterior.getObjectByName('Union and Armory exterior elevations')]){
    const p=mesh.geometry.getAttribute('position');
    for(let i=0;i<p.count;i++){
      const y=p.getY(i)-floor;
      if(y>.025&&y<3.54)assert(visit.blocked(p.getX(i),p.getZ(i),.189),
        mesh.name+' inside walkable floor at '+p.getX(i)+', '+p.getZ(i))
    }
  }
}

try{
  for(const compact of [false,true]){
    light.afternoon=compact;
    const then=performance.now();
    const visit=await createRathskeller({scene,compact,world,light});
    assert.equal(scene.children.length,1);
    const root=scene.children[0];
    root.updateMatrixWorld(true);
    const entry=visit.spawn;
    const p=new T.Vector3(entry.x,floor,entry.z);
    const [u,v]=inside(p.x,p.z);
    const hall=root.children[0];
    const actual=hall.localToWorld(new T.Vector3(u,0,v));
    assert(p.distanceTo(actual)<.000001);
    assert(!visit.blocked(entry.x,entry.z));
    assert.equal(visit.exits.length,4);
    assert.equal(visit.counters.length,3);
    assert.deepEqual(visit.staff.map(t=>t.room),visit.counters.map(t=>t.id));
    assert.equal(visit.seats.length,132);
    checkView(visit,root.children[1],compact);
    if(!compact)sightCheck(visit,hall,root.children[1]);
    assert.equal(hall.rotation.y,-angle);
    for(const door of visit.exits){
      const x=Math.sin(door.yaw*Math.PI/180),z=-Math.cos(door.yaw*Math.PI/180);
      // Walk from the exit point up to the glazed door and try standing
      // immediately beyond it, on the same Terrace the visit came from.
      assert(!visit.blocked(door.x,door.z,.37));
      assert(visit.blocked(door.x+x*1.031,door.z+z*1.031,.34));
      const a=door.x+x*2.461,b=door.z+z*2.461;
      assert(!world.collide(a,b,.31),'exterior door blocked '+JSON.stringify(door));
      assert(Math.abs(world.floor(a,b)-floor)<.111)
    }
    const shaders=new Set(),geometry=new Set();
    let triangles=0;
    root.traverse(node=>{
      if(!node.geometry)return;
      const g=node.geometry;
      geometry.add(g);shaders.add(node.material);
      triangles+=g.index.count/3;
      for(const data of Object.values(g.attributes))assert(data.array.every(Number.isFinite),node.name+' non-finite vertex')
    });
    // A fresh overview or handoff must not inherit the previous visitor's
    // portal mask when the caller has no perspective camera yet.
    visit.tick(.315,0);
    assert(root.children[1].visible);
    assert(hall.children.every(mesh=>mesh.visible));
    assert(visit.staff.every(t=>visit.visibleAt(t.x,t.z)));
    const core=hall.children[0].material;
    assert.equal(core.uniforms.late.value,compact?1:0);
    light.afternoon=!compact;
    visit.tick(1.46,.05,new T.PerspectiveCamera());
    assert.equal(core.uniforms.late.value,compact?0:1);
    assert.equal(core.uniforms.seconds.value,1.46);
    assert.equal(visit.counters[2].id,'lakeview-lounge');
    assert.equal(geometry.size,root.getObjectsByProperty('isMesh',true).length);
    assert(geometry.size<=26&&shaders.size<=8&&triangles<233000);
    let freed=0;
    for(const item of [...shaders,...geometry])item.addEventListener('dispose',()=>freed++);
    visit.dispose();visit.dispose();
    assert(!visit.visibleAt(entry.x,entry.z));
    assert.equal(freed,shaders.size+geometry.size);
    assert.equal(released,loaded);
    assert.equal(scene.children.length,0);
    assert.equal(JSON.stringify(world.terraceSeats),terrace);
    assert(!leaked);
    console.log({compact,meshes:geometry.size,shaders:shaders.size,triangles,ms:Math.round(performance.now()-then)})
  }
  fail=true;
  await assert.rejects(createRathskeller({scene,world,light}),/Interrupted transfer/);
  assert.equal(scene.children.length,0);
  assert.equal(released,loaded);
  assert(!leaked)
}finally{
  T.TextureLoader.prototype.loadAsync=previous
}
