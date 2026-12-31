// Node-side tests for the real USGS data, shoreline registration and
// reflections. tests/horizon-live.mjs additionally checks the WebGL runtime.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {waterline} from '../src/waterfront.js';
import {shoreField,buildHorizon} from '../src/horizon.js';
import {Weather} from '../src/weather.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=load('height'),data=load('backdrop');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2),data);
const scene=new T.Scene(),light={u:{reflectionSky:{},dayHour:{value:9},cloudCover:{value:0},
  highQuality:{value:1},celestialDir:{value:new T.Vector3(0,1,0)}},plants:{uniforms:{trees:{value:null}}}};
const weather=new Weather(scene,world,light);
const {horizon,water,waterUniforms:u}=weather;
const close=(a,b,err=1e-6)=>assert(Math.abs(a-b)<err,a+' != '+b);

// Sample exactly at world-grid coordinates using the GLSL uniform transform.
const {data:bytes,width,height:rows}=u.shore.value.image,st=u.shoreUV.value;
assert.equal(width,2177);assert.equal(rows,1537);
assert.equal(data.length,width*rows+213*225);
assert.equal(u.shore.value.minFilter,T.LinearFilter);
assert.equal(u.shore.value.magFilter,T.LinearFilter);
assert.equal(u.shore.value.wrapS,T.ClampToEdgeWrapping);
assert.equal(u.shore.value.unpackAlignment,1);
function measured(x,z){
  const i=(x*st.x+st.z)*width-.5,j=(z*st.y+st.w)*rows-.5;
  close(i,Math.round(i));close(j,Math.round(j));
  return bytes[Math.round(j)*width+Math.round(i)]/6-1;
}
assert.equal(measured(46,28),-1);
assert.equal(measured(46,0),1);
assert.equal(measured(46,-6),7);
assert.equal(measured(46,-42),41.5);
assert.equal(measured(-128,-256),41.5);
const edge=u.seating.value.image.data;
for(let i=0;i<edge.length;i++){
  const x=55.7+i*88.3/(edge.length-1);
  close(edge[i]*8/255-2,waterline(x),.016);
}
assert.throws(()=>shoreField({bounds:world.bounds,backdrop:data.subarray(1)}),/Invalid/);
assert.equal(buildHorizon({},light),null);

// One indexed batch for all banks, ridges, treetops and skyline blocks.
assert(scene.children.includes(horizon)&&scene.children.includes(water));
assert.equal(horizon.layers.isEnabled(1),false);
for(const mesh of [horizon,water]){
  const {attributes,index}=mesh.geometry;
  assert(index.array instanceof Uint16Array);
  assert(index.array.every(i=>i<attributes.position.count));
  for(const a of Object.values(attributes))assert(a.array.every(Number.isFinite));
}
const {attributes:{position:p,tile,normal},index}=horizon.geometry;
assert(index.count/3<45000);
const bank=new Set(),surveyed=new Set(world.trees.map(t=>t[0].toFixed(1)+','+t[1].toFixed(1)));
let shoreCount=0,trees=0,ridges=0,wets=0,buildings=0;
const key=(x,z)=>x.toFixed(1)+','+z.toFixed(1);
for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),kind=tile.getX(i);
  if(kind===0){
    const r=(z+10112)/64,c=(x+8960)/64;
    assert.equal(r%2,0);assert.equal(c%2,0);
    const h=data[r*213+c];
    if(h===255){assert(y<0);wets++}
    else if(y>6){assert(y>=h&&y<115);ridges++}
  }else if(kind===1&&y<0){
    bank.add(key(x,z));shoreCount++;
  }else if(kind===2&&surveyed.has(key(x,z))){
    trees++;
  }else if(kind===3){
    assert(Math.abs(normal.getX(i)%128)<.01);
    assert(Math.abs(normal.getZ(i)%128)<.01);
    buildings++;
  }
}
const path=world.shore[0];
for(let i=0;i<path.length;i+=2)assert(bank.has(key(path[i],path[i+1])),'missing shore vertex '+i/2);
assert(ridges>8500&&wets>1600&&trees/4>2450&&buildings>5000&&shoreCount>1500);

// The moving, concentric lake mesh is continuous and faces upward.
const surface=water.geometry,pos=surface.attributes.position,indices=surface.index.array;
assert(indices.length/3<5600);
const used=new Map();
for(let i=0;i<indices.length;i+=3){
  const [a,b,c]=indices.subarray(i,i+3);
  const ab=new T.Vector3().fromBufferAttribute(pos,b).sub(new T.Vector3().fromBufferAttribute(pos,a));
  const ac=new T.Vector3().fromBufferAttribute(pos,c).sub(new T.Vector3().fromBufferAttribute(pos,a));
  assert(ab.cross(ac).y>0,'inverted or collapsed water triangle');
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
    const k=Math.min(u,v)+Math.max(u,v)*65536;used.set(k,1+(used.get(k)||0));
  }
}
for(const [key,count] of used){
  assert(count===1||count===2);
  if(count===1){
    for(const i of [key%65536,key>>16])assert(Math.hypot(pos.getX(i),pos.getZ(i))>12000,'hole in water surface');
  }
}
// Verify reflection handedness and clipping at a range of camera rolls,
// aspect ratios, eye heights and look directions.
const renderer={
  prior:{},target:null,calls:0,
  getRenderTarget(){return this.target},
  setRenderTarget(to){this.target=to},
  render(s,m){
    if(s===weather.environment.pass){
      assert.equal(this.target,weather.environment.map);
      assert.equal(m,weather.environment.camera);
      return
    }
    this.calls++;
    assert.equal(this.target,weather.rt);
    assert.equal(water.visible,false);
    assert.equal(s,scene);
    assert.equal(m,weather.mirrorCam);
    assert(m.projectionMatrix.elements.every(Number.isFinite));
    assert(m.projectionMatrixInverse.elements.every(Number.isFinite));
  }
};
renderer.target=renderer.prior;
const cam=new T.PerspectiveCamera(64,1.7,.065,11200);
for(const [x,z,y,aspect] of [[45.2,2.49,2.16,1.7],[-1242,-1420,5.05,.55],[147.8,-36.8,2.57,2.15]])
for(const roll of [-.15,0,.11])for(const yaw of [-1.5,-.6,.21,2.2]){
  cam.aspect=aspect;cam.updateProjectionMatrix();
  const ahead=new T.Vector3(x+Math.sin(yaw)*8,0,z-Math.cos(yaw)*8);
  cam.position.set(x,y,z);cam.lookAt(ahead);cam.rotateZ(roll);
  const calls=renderer.calls;
  weather.reflect(renderer,scene,cam,8,1,true);
  const mirror=weather.mirrorCam;
  assert.equal(renderer.calls,calls+1);
  assert.equal(renderer.target,renderer.prior);
  assert.equal(water.visible,true);
  assert.deepEqual(water.position.toArray(),[x,0,z]);
  assert.deepEqual(mirror.position.toArray(),[x,-y,z]);
  assert(u.hasMirror.value>.8);
  const clipY=h=>ahead.clone().setY(h).project(mirror).z;
  assert(clipY(.15)>-1&&clipY(-.15)<-1);
  close(clipY(.012),-1);
  const point=ahead.clone().add(new T.Vector3(.7,0,.41));
  const reflected=point.clone().applyMatrix4(u.mirrorVP.value),direct=point.project(cam);
  close(reflected.x,-direct.x);
  close(reflected.y,direct.y);
}
const frameCount=renderer.calls;
cam.position.x+=.5;
// A throttled prepass still updates the centre of the rings.
weather.reflect(renderer,scene,cam,8.01,1);
assert.equal(renderer.calls,frameCount);assert.equal(water.position.x,cam.position.x);
weather.reflect(renderer,scene,cam,8.13,1);
assert.equal(renderer.calls,frameCount+1);
weather.reflect(renderer,scene,cam,8.19,0,true);
assert.equal(u.hasMirror.value,0);
cam.lookAt(cam.position.x,12,cam.position.z-1);
weather.reflect(renderer,scene,cam,8.25,2,true);
assert.equal(u.hasMirror.value,0);assert.equal(renderer.calls,frameCount+1);
// On North Park by Langdon the lake lies behind southbound travelers.
cam.aspect=1.6;cam.updateProjectionMatrix();
cam.position.set(-49.3,8.72,125.2);
cam.lookAt(-49.3,8.62,126.2);
weather.reflect(renderer,scene,cam,8.26,1,true);
assert.equal(u.hasMirror.value,0);assert.equal(renderer.calls,frameCount+1);
cam.lookAt(-49.3,8.62,124.2);
renderer.render=()=>{throw Error('intentional prepass failure')};
assert.throws(()=>weather.reflect(renderer,scene,cam,8.5,2,true),/intentional/);
assert.equal(renderer.target,renderer.prior);assert(water.visible);
console.log('Mendota horizon and water passed',{shoreCount,ridges,wetCells:wets,localCrowns:trees/4,
  skylineTriangles:index.count/3,lakeTriangles:indices.length/3,mirrorViews:frameCount});
