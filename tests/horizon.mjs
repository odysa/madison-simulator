// Node-side tests for the real USGS data, shoreline registration and
// reflections. tests/horizon-live.mjs additionally checks the WebGL runtime.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {waterline} from '../src/waterfront.js';
import {shoreField,buildHorizon} from '../src/horizon.js';
import {terrainGeo} from '../src/ground.js';
import {Weather} from '../src/weather.js';
import {RayReflections} from '../src/ray-reflections.js';
import {RayBudget} from '../src/ray-budget.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=load('height'),data=load('backdrop');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2),data);
const scene=new T.Scene(),light={u:{highQuality:{value:2}},plants:{uniforms:{trees:{value:null}}}};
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
const south=new Map();
let shoreCount=0,trees=0,ridges=0,wets=0,buildings=0;
const key=(x,z)=>x.toFixed(1)+','+z.toFixed(1);
for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),kind=tile.getX(i);
  if(kind===0){
    const r=(z+10112)/64,c=(x+8960)/64;
    assert.equal(r%2,0);assert.equal(c%2,0);
    const h=data[r*213+c];
    if(normal.getX(i))south.set(x+','+z,[normal.getX(i),y]);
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

// Near the camera the backdrop stays under the detailed ground on the south
// edge of the map. It used to rise through the last 100 m of South Park Street.
// The row on the edge has a second height for this, the row before it sinks to -3.
// The ends of that row are on the west and east edges. They do not sink and need one too.
for(let x=-3584;x<=768;x+=128)assert(south.has(x+',1280'),'hill on the south edge at '+x);
for(const x of [-3584,768])assert(south.has(x+',1152'),'hill in the corner at '+x);
assert.match(horizon.material.vertexShader,/sunk=-3\.;/);
assert.match(horizon.material.vertexShader,/if\(tile<\.5&&normal\.x>0\.\)\{farSide=1\.;sunk=normal\.x;\}/);
assert.match(horizon.material.vertexShader,/p\.y=mix\(sunk,p\.y,reveal\)/);
assert.equal(south.size,37);
for(const [low,high] of south.values()){
  assert(low>0,'gap behind the south edge');
  assert(low<high,'far away the hill must still cover the edge');
}
let sloping=0;
for(let i=0;i<index.count;i+=3){
  const t=[0,1,2].map(j=>index.getX(i+j)).map(k=>[p.getX(k),p.getZ(k),tile.getX(k)]);
  if(t.some(([x,z,kind])=>kind||z<1152||z>1280||x<-3584||x>768))continue;
  const [a,b,c]=t.map(([x,z])=>[x,south.get(x+','+z)?.[0]??-3,z]);
  const d=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
  const left=Math.min(a[0],b[0],c[0]);
  sloping++;
  for(let x=left;x<=left+128;x+=2)for(let z=1152;z<=1280;z+=2){
    const u=((b[2]-c[2])*(x-c[0])+(c[0]-b[0])*(z-c[2]))/d;
    const v=((c[2]-a[2])*(x-c[0])+(a[0]-c[0])*(z-c[2]))/d;
    if(u<0||v<0||u+v>1)continue;
    assert(u*a[1]+v*b[1]+(1-u-v)*c[1]<world.altitude(x,z)-.05,'hill on the ground at '+[x,z]);
  }
}
assert.equal(sloping,68);

// The wooded 128 m backdrop used to cover the State Street windows and
// the foot of the Capitol. Check the actual triangles, including when
// the camera is right by the station and the west tiles have sunk away.
const seams=new Set(),grades=new Map([[1024,11.05],[1056,12],[1088,12.8],
  [1120,14],[1152,15.5],[1184,19.6],[1216,22.5]]);
for(let i=0;i<p.count;i++){
  if(tile.getX(i)!==1)continue;
  const z=p.getZ(i);
  if(p.getX(i)===1024&&z>=128&&z<=384){
    close(p.getY(i),world.altitude(1024,z),.001);
    seams.add(z)
  }
}
for(let z=128;z<=384;z+=2)assert(seams.has(z),'missing State Street edge at '+z);
const ray=new T.Raycaster();
ray.ray.direction.set(0,-1,0);
for(const [x,y] of grades){
  const z=249.9+(x-1024)*.026;
  ray.ray.origin.set(x,60,z);
  // Only ground and hills. The shader substitutes the streamed
  // buildings for the skyline boxes when standing in this district.
  const hits=ray.intersectObject(horizon,false).filter(hit=>tile.getX(hit.face.a)<1.5);
  assert(hits.length,'no ground east of State Street at '+x);
  close(hits[0].point.y,y,.48);
  assert.equal(tile.getX(hits[0].face.a),1,'hill occludes square at '+x)
}
for(const id of [359839962,314912398,655263773,245018511,314912396]){
  const front=world.buildings.find(b=>b[0]===id);
  assert(front[3]>8.8,'buried shopfront '+id)
}
assert.equal(world.east.east,874);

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
    this.calls++;
    assert.equal(this.target,weather.rt);
    assert.equal(water.visible,false);
    assert.equal(light.u.highQuality.value,2,'Keep High skyline detail and shadows in the mirror');
    assert.equal(s,scene);
    assert.equal(m,weather.mirrorCam);
    assert(m.projectionMatrix.elements.every(Number.isFinite));
    assert(m.projectionMatrixInverse.elements.every(Number.isFinite));
  }
};
renderer.target=renderer.prior;
const cam=new T.PerspectiveCamera(64,1.7,.065,11200);

// The Terrace spawn sees the lake, but the local ray pass reaches only
// 19 m. Even with no other reflective mesh, keep its clear and uniforms.
const rays={rayHeader:{value:new T.Vector4(1)},rayViewport:{value:new T.Vector4()},rayReflection:{value:null}};
const reflections=new RayReflections({light:{u:rays},rayBudget:new RayBudget(),image:{width:900,height:500},
  renderer:{setRenderTarget(){},render(){},getClearAlpha(){return 1},setClearAlpha(){}}});
for(const [x,z,active] of [[41.15,30.75,false],[45.2,2.49,true],[147.8,-36.8,true],
  [-697,-100.7,true],[41.15,30.75,false],[-1242,-1420,true],[world.bounds[0]-1,0,true]]){
  cam.position.set(x,5,z);
  reflections.render(water,cam,2,-1);
  assert.equal(reflections.scene.children[0].visible,active);
  assert(rays.rayViewport.value.x>0);
  assert.equal(rays.rayReflection.value,reflections.target.texture)
}
reflections.release();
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
// South-facing views on Terrace deck, Lakeside Steps, and Lakeshore Path
// also keep the lake behind the camera and must skip the mirror pass.
for(const [x,y,z] of [[49.2,2.6,6.67],[45.2,2.2,2.49],[-697,4.2,-100.7]]){
  cam.position.set(x,y,z);cam.lookAt(x,y-.2,z+10);
  weather.reflect(renderer,scene,cam,8.27,1,true);
  assert.equal(u.hasMirror.value,0,`expected mirror culled facing south at (${x},${z})`);
  assert.equal(renderer.calls,frameCount+1);
}
cam.position.set(-49.3,8.72,125.2);
cam.lookAt(-49.3,8.62,124.2);
renderer.render=()=>{throw Error('intentional prepass failure')};
assert.throws(()=>weather.reflect(renderer,scene,cam,8.5,2,true),/intentional/);
assert.equal(renderer.target,renderer.prior);assert(water.visible);
assert.equal(light.u.highQuality.value,2);
// Only tiles touching lake level or the Terrace cutout need fragment discard;
// dry inland tiles clamp their LOD skirts above lake level to preserve early-Z.
for(const [x,z] of [[0,0],[-640,-128]]){
  const g=terrainGeo(world,x,z,4,1);
  assert(g?.userData.needsClip,`Expected clip on tile (${x},${z})`);
  g.dispose()
}
for(const [x,z] of [[-256,256],[256,128],[-128,384]]){
  const g=terrainGeo(world,x,z,8,1);
  assert(g&&!g.userData.needsClip,`Unexpected clip on inland tile (${x},${z})`);
  const pos=g.attributes.position.array;
  for(let i=1;i<pos.length;i+=3)assert(pos[i]>=.002,`Skirt dipped below lake on (${x},${z})`);
  g.dispose()
}
console.log('Mendota horizon and water passed',{shoreCount,ridges,wetCells:wets,localCrowns:trees/4,
  skylineTriangles:index.count/3,lakeTriangles:indices.length/3,mirrorViews:frameCount});
