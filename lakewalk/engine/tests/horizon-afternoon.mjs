// Run with node tests/horizon-afternoon.mjs. A recording renderer checks
// the real camera and materials without a browser or a GPU.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus,RAD,inPolygon} from '../src/geo.js';
import {buildHorizon} from '../src/horizon.js';
import {Light} from '../src/light.js';
import {Lake} from '../src/lake.js';
import {Weather} from '../src/weather.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2),load('backdrop'));
const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1.7,.065,11200);
const previous={},frames=[];
const renderer={
  target:previous,fail:false,
  getRenderTarget(){return this.target},
  setRenderTarget(t){this.target=t},
  render(s,mirror){
    if(s===weather.environment.pass){
      assert.equal(this.target,weather.environment.map);
      assert.equal(mirror,weather.environment.camera);
      return
    }
    assert.equal(s,scene);
    assert.equal(mirror,weather.mirrorCam);
    assert.equal(this.target,weather.rt);
    assert.equal(weather.water.visible,false);
    if(this.fail)throw Error('interrupted mirror');
    frames.push(weather.sky.material.uniforms.sun.value.clone());
  }
};
const palette=new T.Texture();
palette.userData.skies=new T.Texture();
const light=new Light(renderer,palette,1,world);
// Seed both resource slots as if they had already been decoded. This uses
// the actual asynchronous preset switch without fetching browser images.
const fields=[
  [palette.userData.skies,new T.Texture(),new T.Texture()],
  [new T.Texture(),new T.Texture(),new T.Texture()]
];
light.u.skyField.value=fields[0][1];
light.crowns={uniforms:{crowns:{value:fields[0][2]}}};
light.states[1]=fields[1];
light.plants={uniforms:{trees:{value:null}}};
const weather=new Weather(scene,world,light);
const lake=new Lake(scene,world,light);
const {waterUniforms:u,horizon,water}=weather;
const sun=light.sun,shared=light.u.sun;
const sources=new Set();
scene.traverse(o=>{if(o.isMesh)sources.add(o.material)});
assert(sources.has(weather.sky.material)&&sources.has(lake.group.getObjectByName('Wake ripples').material));
assert(sources.has(lake.group.getObjectByName('Goodspeed Family Pier').material));
assert(sources.size>=6);
const direction=(az,el)=>new T.Vector3(Math.sin(az*RAD)*Math.cos(el*RAD),Math.sin(el*RAD),
  -Math.cos(az*RAD)*Math.cos(el*RAD));
const day=direction(125,37),late=direction(244,16);
async function switchSun(afternoon){
  const expected=afternoon?late:day;
  await light.setAfternoon(afternoon);
  assert.equal(light.afternoon,afternoon);
  assert.equal(light.sun,sun,'sun vector replaced');
  assert.equal(light.u.sun,shared,'uniform wrapper replaced');
  assert(sun.distanceTo(expected)<.00001,'incorrect azimuth or elevation');
  for(const mat of sources){
    assert.equal(mat.uniforms.sun,shared,'sun reference disconnected from a lake material');
    assert.equal(mat.uniforms.sun.value,sun);
    assert.equal(mat.uniforms.skyDome.value,fields[+afternoon][0]);
    assert.equal(mat.uniforms.skyField.value,fields[+afternoon][1]);
  }
}

// A clean build at each preset must yield identical unlit buffers. In
// particular, normals cannot overwrite the 128 m block transition keys.
const attrs=horizon.geometry.attributes,{tile,normal,blockN}=attrs;
assert(blockN.normalized&&blockN.array instanceof Int8Array);
assert.equal(blockN.count,tile.count);
assert.equal(blockN.itemSize,3);
const n=new T.Vector3();
let changed=0,facades=0;
for(let i=0;i<tile.count;i++){
  n.fromBufferAttribute(blockN,i);
  if(tile.getX(i)<2.5){
    assert.equal(n.lengthSq(),0);
    continue
  }
  assert(Math.abs(n.length()-1)<.006);
  assert(Math.abs(normal.getX(i)%128)<.001&&Math.abs(normal.getZ(i)%128)<.001);
  if((n.dot(day)>0)!==(n.dot(late)>0))changed++;
  facades++
}
assert(facades>7000&&changed>4000,'too few facades respond to a change of sunlight');
// A reversed winding on the waterfront originally lit the lake-facing
// walls from inside the hotel. Check every edge of the traced footprints.
const sides=new Map(),point=attrs.position;
const edge=(x,z,X,Z)=>[x,z,X,Z].map(v=>v.toFixed(1)).join();
for(let i=0;i<point.count-1;i++){
  if(tile.getX(i)!==3||Math.abs(point.getY(i)-.006)>.0001||Math.abs(point.getY(i+1)-.006)>.0001)continue;
  const k=edge(point.getX(i),point.getZ(i),point.getX(i+1),point.getZ(i+1));
  sides.set(k,[blockN.getX(i),blockN.getZ(i)]);
}
let walls=0;
for(const b of world.buildings){
  if(b.x<=490||b.z>=15||b.r<6||b[4]<14)continue;
  const ring=b[6][0];
  for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
    const x=ring[i],z=ring[i+1],X=ring[j],Z=ring[j+1];
    const dir=sides.get(edge(x,z,X,Z))||sides.get(edge(X,Z,x,z));
    assert(dir,'waterfront wall absent at '+[x,z]);
    const [dx,dz]=dir;
    assert(!inPolygon(b[6],(x+X)*.5+dx*.1,(z+Z)*.5+dz*.1),'inverted wall on '+b[0]);
    walls++;
  }
}
assert(walls>300);
await switchSun(true);
const alternative=buildHorizon(world,light);
for(const key of ['position','normal','tint','blockN','tile']){
  assert.deepEqual(alternative.geometry.attributes[key].array,attrs[key].array,'lighting baked into '+key);
}
alternative.geometry.dispose();
alternative.material.dispose();

// Point the camera down the reflected sun ray at Goodspeed Family Pier.
// The ray should hit the same water point in the real and mirror cameras.
const up=new T.Vector3(0,1,0);
camera.position.set(147.8,2.57,-36.8);
function aim(){
  const reflected=sun.clone().reflect(up);
  const point=camera.position.clone().addScaledVector(reflected,camera.position.y/sun.y);
  assert(Math.abs(point.y)<1e-6);
  camera.lookAt(point);
  camera.updateMatrixWorld(true);
  return point;
}
function render(now,quality,force,expectedCalls){
  const count=frames.length;
  weather.reflect(renderer,scene,camera,now,quality,force);
  assert.equal(frames.length-count,expectedCalls);
  assert.equal(renderer.target,previous);
  assert(water.visible);
  if(expectedCalls){
    assert(u.hasMirror.value>.8);
    assert(frames.at(-1).equals(sun));
    assert.notEqual(weather.mirrorSun,sun);
    assert(weather.mirrorSun.equals(sun));
  }
}
for(const afternoon of [false,true,false]){
  await switchSun(afternoon);
  const point=aim();
  render(11,1,true,1);
  const reflected=point.clone().applyMatrix4(u.mirrorVP.value);
  assert(Math.hypot(reflected.x,reflected.y)<1e-6,'glitter and sky reflections drifted apart');
  const toSun=point.clone().sub(weather.mirrorCam.position).normalize();
  assert(toSun.distanceTo(sun)<1e-6);
  if(afternoon)assert(Math.abs(camera.position.distanceTo(point)*Math.cos(16*RAD)-8.963)<.01);
  render(11,1,false,0);
  render(11,1,true,1);
}
// No camera or clock change. An unforced lighting change should invalidate
// once, then return to the throttled cadence. Quality 0 remains mirror-free.
await switchSun(true);
render(11,1,false,1);
render(11.01,1,false,0);
render(11.01,0,true,0);
assert.equal(u.hasMirror.value,0);
await switchSun(false);
render(11.01,2,false,1);
render(11.04,2,false,0);
render(11.08,2,false,1);
render(4,2,false,1);
renderer.fail=true;
assert.throws(()=>weather.reflect(renderer,scene,camera,4.01,2,true),/interrupted mirror/);
assert.equal(renderer.target,previous);
assert(water.visible);
assert.equal(u.hasMirror.value,0);
renderer.fail=false;
render(4.01,2,false,1);

lake.dispose();
console.log({materials:sources.size,facades,changed,walls,normalBytes:blockN.array.byteLength,passes:frames.length});
