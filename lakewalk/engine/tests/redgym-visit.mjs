// Runtime harness. The WebP headers come from the actual indoor sheets.
// Only HTMLImageElement decoding is replaced, to exercise both quality
// levels, morning and afternoon, and an interrupted load without WebGL.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {createRedGym} from '../src/redgym.js';
import {approach,spawn,exits,floor,upper,half,pose,roomPoint,inside} from '../src/redgym-plan.js';
import {fanAxis} from '../src/redgym-details.js';
import {eyes} from './redgym-bake.mjs';

const file=path=>readFileSync(new URL('../public/'+path,import.meta.url));
const terrain=name=>gunzipSync(file('world/'+name+'.gz'));
const h=terrain('height');
const world=new Campus(JSON.parse(terrain('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
assert(!world.collide(approach.x,approach.z,.46));
assert(Math.abs(world.floor(approach.x,approach.z)-floor)<.122);
// Inside the armory, the outdoor model remains a solid building.
assert.equal(world.collide(spawn.x,spawn.z,.26),'building');

const scene=new T.Scene();
const skies=[new T.Texture(),new T.Texture()],trees=[new T.Texture(),new T.Texture()];
const palette=new T.DataArrayTexture();
const light={afternoon:false,u:{palette:{value:palette},skyDome:{value:skies[0]}},crowns:{uniforms:{crowns:{value:trees[0]}}}};
let borrowed=false;
for(const t of [...skies,...trees,palette])t.addEventListener('dispose',()=>{borrowed=true});
function setAfternoon(enabled){
  light.afternoon=enabled;
  light.u.skyDome.value=skies[+enabled];
  light.crowns.uniforms.crowns.value=trees[+enabled]
}
const original=T.TextureLoader.prototype.loadAsync;
let failure='',loaded=0,freed=0;
T.TextureLoader.prototype.loadAsync=async path=>{
  assert.match(path,/^\.\/inside\/(?:rath-tiles|redgym-(?:light|sun|prints|probes|yarn))\.webp$/);
  if(failure==='transfer'&&path.endsWith('-probes.webp'))throw Error('Interrupted image');
  const b=file(path),ext=b[15]===88;
  assert.equal(b.toString('ascii',8,12),'WEBP');
  const lossless=b[15]===76,bits=b.readUInt32LE(21);
  const width=lossless?1+(bits&16383):ext?1+b.readUIntLE(24,3):b.readUInt16LE(26)&16383;
  const height=lossless?1+((bits>>14)&16383):ext?1+b.readUIntLE(27,3):b.readUInt16LE(28)&16383;
  if(path.endsWith('-sun.webp'))assert(lossless,'Separate solar masks require lossless encoding');
  const t=new T.Texture({width,height});
  if(failure==='stale'&&path.endsWith('-sun.webp'))t.image.width-=4;
  t.addEventListener('dispose',()=>freed++);
  loaded++;return t
};

function sightCheck(room,hall,portrait){
  const camera=new T.PerspectiveCamera(portrait?76:63,portrait?.547:1.759,.041,171);
  const ray=new T.Raycaster();
  const walls=hall.children.filter(o=>o.name!=='Opal light'&&o.name!=='Glass');
  const fan=hall.getObjectByName('Fan');
  const axis=new T.Vector3(fanAxis.x,fanAxis.y,fanAxis.z);
  const places=[spawn,...exits,
    ...eyes.map(([u,y,v,yaw,pitch])=>pose(u,v,yaw,pitch,floor+y-1.65)),
    pose(-1.714,-12.12,180,3,floor),pose(-1.714,-12.12,180,-6),
    pose(-1.714,-7.277,2,0,floor),pose(-1.714,-7.277,2,0),
    pose(-1.714,-7.379,173,8,floor),pose(-1.714,-7.379,173,8),
    pose(6.427,-2.518,273,18,half),pose(6.601,-5.686,253,-36,half),
    pose(.175,-38.021,175,5),pose(1.248,-25.745,29,7),
    pose(-2.412,-26.026,110,14),pose(-2.893,-19.131,82,22)];
  for(let i=1;i<6;i++){
    const u=.99+i*.7;
    for(const v of [-5.471,-2.51]){
      const {x,z}=roomPoint(u,v),y=room.floorAt(x,z);
      places.push(pose(u,v,v< -4?281:255,62-i*10,y))
    }
  }
  let missed=0,hits=0,drawn=0;
  for(const [i,p]of places.entries()){
    const [u,v]=inside(p.x,p.z);
    assert(!room.blocked(p.x,p.z,.18,p.y),'blocked camera '+[u,v,p.y]);
    camera.position.set(p.x,p.y+1.65,p.z);
    camera.rotation.set(p.pitch*Math.PI/180,-p.yaw*Math.PI/180,0,'YXZ');
    room.tick(i+.41,.04,camera);
    hall.updateMatrixWorld(true);
    assert(room.visibleAt(p.x,p.z,p.y),'hidden player at '+[u,v,p.y]);
    assert(fan.visible===false||axis.clone().applyMatrix4(fan.matrix).distanceTo(axis)<1e-8);
    missed+=room.seats.filter(t=>!room.visibleAt(t.x,t.z,t.y)).length;
    drawn+=walls.filter(o=>o.visible).length;
    // Three raycasts ignore draw flags. Verify the independent portal
    // test keeps the nearest opaque surface at the centre and edges.
    for(const [x,y] of [[0,0],[.94,.91],[-.926,.838],[.437,-.52],[-.923,-.854]]){
      ray.setFromCamera({x,y},camera);
      const hit=ray.intersectObjects(walls,false)[0];
      assert(hit,'Open room shell at '+[u,v,p.y,x,y]);
      assert(hit.object.visible,'Portal dropped '+hit.object.name+' at '+[u,v,p.y,x,y]);
      hits++
    }
  }
  assert(missed>100&&drawn/places.length<17);
  return {hits,average:Math.round(drawn/places.length*10)/10}
}
try{
  for(const [compact,software]of [[false,false],[true,true],[false,true]]){
    light.software=software;
    const creation=performance.now();
    setAfternoon(compact);
    const room=await createRedGym({scene,compact,world,light});
    const ms=Math.round(performance.now()-creation);
    assert.equal(scene.children.length,1);
    const root=scene.children[0],hall=root.children[0];
    root.updateMatrixWorld(true);
    assert.deepEqual(room.spawn,spawn);
    assert.deepEqual(room.exits,exits);
    assert.equal(room.floor,floor);
    assert.equal(room.upper,upper);
    assert.equal(room.stairs.length,4);
    for(const ascent of [true,false]){
      const path=ascent?room.stairs:room.stairs.slice().reverse();
      let y=ascent?floor:upper;
      for(let i=1;i<path.length;i++){
        const a=path[i-1],b=path[i];
        for(let t=0;t<=64;t++){
          const x=a.x+(b.x-a.x)*t/64,z=a.z+(b.z-a.z)*t/64;
          assert(!room.blocked(x,z,.404,y),'Map centreline must clear the rail');
          const h=room.floorAt(x,z,y);
          assert(Math.abs(y-h)<.057&&(ascent?h-y:y-h)>-1e-8);
          y=h
        }
        if(i<=2)assert.equal(y,half)
      }
      assert(Math.abs(y-(ascent?upper:floor))<1e-7)
    }
    assert.equal(room.seats.length,36);
    assert(!room.staff.length&&!room.counters.length);
    assert.equal(room.areaAt(spawn.x,spawn.z,floor),'Entrance Hall');
    const buffers=new Set(),materials=new Set();
    let triangles=0;
    for(const {name,geometry:g,material}of hall.children){
      buffers.add(g);
      materials.add(material);
      triangles+=g.index.count/3;
      for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),name);
      if(name==='Opal light')continue;
      const d=g.getAttribute('coat').array;
      const exterior=name.endsWith(' outlook');
      for(const id of g.index.array){
        assert(id<g.getAttribute('position').count);
        assert.equal(d[id*4+3]===21,exterior);
        assert.equal(d[id*4+3]===22,name==='Glass')
      }
    }
    const stats=sightCheck(room,hall,compact);
    room.tick(.254,.015);
    assert(hall.children.every(o=>o.visible));
    assert(room.seats.every(t=>room.visibleAt(t.x,t.z,t.y)));
    const {uniforms:u,defines}=hall.getObjectByName('Stair').material;
    assert.equal(!!defines.REDGYM_COMPACT,compact);
    assert.equal(!!defines.REDGYM_SOFTWARE,software);
    assert.equal(u.sprays.value,palette);
    assert.equal(hall.getObjectByName('Stair outlook').material.defines.REDGYM_TWIGS,1);
    assert.equal(u.late.value,Number(compact));
    assert.equal(u.skyDome.value,skies[+compact]);
    assert.equal(u.canopy.value,trees[+compact]);
    setAfternoon(!compact);
    room.tick(1.73,.013);
    assert.equal(u.skyDome.value,skies[+!compact]);
    assert.equal(u.canopy.value,trees[+!compact]);
    assert.equal(u.late.value,Number(!compact));
    assert.equal(u.seconds.value,1.73);
    assert.equal(buffers.size,hall.children.length);
    assert(materials.size===4&&buffers.size<=25&&triangles<125000);
    let released=0;
    for(const item of [...materials,...buffers])item.addEventListener('dispose',()=>released++);
    room.dispose();room.dispose();
    assert(!room.visibleAt(spawn.x,spawn.z,spawn.y));
    assert.equal(released,buffers.size+materials.size);
    assert.equal(freed,loaded);
    assert(!borrowed);
    assert(!scene.children.length);
    console.log({compact,software,ms,triangles,batches:buffers.size,...stats})
  }
  for(failure of ['transfer','stale']){
    await assert.rejects(createRedGym({scene}),failure==='transfer'?/Interrupted/:/out of date/);
    assert.equal(scene.children.length,0);
    assert.equal(loaded,freed);
    assert(!borrowed)
  }
}finally{
  T.TextureLoader.prototype.loadAsync=original
}
