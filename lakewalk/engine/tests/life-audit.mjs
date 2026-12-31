import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus,RAD,closest} from '../src/geo.js';
import {CampusLife} from '../src/life.js';
import {PLACES} from '../src/places.js';
import {Terrace} from '../src/terrace.js';
import * as T from 'three';
const w=new Campus(JSON.parse(gunzipSync(readFileSync('public/world/campus.gz'))),new Int16Array(gunzipSync(readFileSync('public/world/height.gz')).buffer));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),sun:new T.Vector3(.595,.686,.452).normalize(),u:{}},camera=new T.PerspectiveCamera(65,1.65,.073,10000);
new Terrace(scene,w,light);
const life=new CampusLife(scene,w,light);
let total=0,rides=0,begin=performance.now(),ms=0,frames=0,bad=0,maxTris=0,maxDraws=0;
for(const props of life.street.tiles.cells.values())for(const {kind,x,z} of props){
  for(const [code,width,,,p] of w.street.get(x,z)){
    if([1,2,3].includes(code)&&closest(p,x,z).dist<width*.5)throw Error(kind+' blocks roadway')
  }
}
const frustum=new T.Frustum(),vp=new T.Matrix4();
for(const {id,x,z,yaw,pitch} of PLACES){
  camera.position.set(x,w.floor(x,z)+1.69,z);
  camera.rotation.set(pitch*RAD,-yaw*RAD,0,'YXZ');
  const prop=w.collide(x,z,.38);
  if(prop==='furniture')throw new Error('Furniture blocks '+id);
  camera.updateMatrixWorld(true);
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  let local=0,bikes=0;
  for(let t=0;t<=60;t+=1){
    const start=performance.now();
    life.update(camera,t,.018,1);
    if(t>0){ms+=performance.now()-start;frames++}
    const shadows=life.people.shadows;
    let tris=(shadows.g.drawRange.count+shadows.tables.g.drawRange.count)/3,draws=1+Number(shadows.tables.mesh.visible);
    scene.updateMatrixWorld(true);
    for(const group of [life.people.group,life.street.group])for(const obj of group.children){
      if(obj.visible&&frustum.intersectsObject(obj)){
        tris+=obj.geometry.index.count/3;
        draws++
      }
    }
    maxTris=Math.max(maxTris,tris);maxDraws=Math.max(maxDraws,draws);
    for(const a of life.people.active.values()){
      if(!a.mesh.visible)continue;
      local++;
      if(a.ride)bikes++;
      for(const [name,m] of Object.entries(a.matrices)){
        if(!m.elements.every(Number.isFinite))throw Error('invalid matrix '+name);
      }
      const blocker=w.collide(a.mesh.position.x,a.mesh.position.z,.15);
      if(blocker&&!(a.seated&&blocker==='table'))bad++;
    }
  }
  console.log(id,'collision',prop,'people',Math.round(local/61),'cyclists',(bikes/61).toFixed(1));
  total+=local;rides+=bikes;
}
console.log('total',total,'rides',rides,'clipping',bad,'elapsed',performance.now()-begin,'ms/frame',ms/frames);
console.log('peak tris',maxTris,'peak calls',maxDraws,'costumes',life.people.geometry.size);
if(bad||!rides||!total||maxDraws>60)throw new Error('Check crowd simulation');

