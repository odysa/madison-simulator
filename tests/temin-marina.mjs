// Probe the actual pier polygons and final Float32 triangles independently
// of the height function. Test summer and fall with the live player controller.
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {terrainGeo} from '../src/ground.js';
import {scales,steps} from '../src/terrain-geometry.js';
import {Woodland} from '../src/woodland.js';
import {Player} from '../src/player.js';
import {Street} from '../src/street.js';
import {Terrace} from '../src/terrace.js';

const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{}};
new Terrace(scene,w,light);
const street=new Street(scene,w,light);
const tables=[...new Set([...street.tiles.cells.values()].flat())].filter(o=>
  o.kind==='picnic_table'&&o.x>-68&&o.x<-60&&o.z<-10&&o.z>-18);
assert(tables.length>=4);

// Stub only the asset dimensions. The real shoreline scatterer must still
// populate the natural bank west of the marina.
const box=new T.BoxGeometry(),assets=Array.from({length:8},()=>[{height:1,lods:[box,box]}]);
const wood=new Woodland(scene,w,light,{assets});
wood.update(-90,-25,2,true);
const rocks=[...wood.cells.values()].flat().filter(o=>o.k<3);
assert(rocks.some(o=>o.x< -120));
assert(!rocks.some(o=>o.x> -114&&o.x< -40&&Math.abs(o.z+12.2-(o.x+27.9)*.232)<1.5));

const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
let probes=0,trips=0,maxStep=0;
for(const [lod,step] of steps.entries()){
  const mesh=new T.Mesh(terrainGeo(w,-128,-128,step,scales[lod]),light.solid);
  const probe=(x,z)=>{
    ray.ray.origin.set(x,10,z);
    const hit=ray.intersectObject(mesh,false)[0];
    assert(hit&&Math.abs(hit.point.y-.86)<.003,'ground at '+[step,x,z,hit?.point.y]);
    assert(Math.abs(w.floor(x,z)-.86)<.001,'floor at '+[x,z]);
    probes++
  };
  for(const {x,z} of tables)probe(x,z);
  // Follow every bend in the permanent timber edge, east to west.
  for(const x0 of [-27.9,-98.4]){
    const [pier]=w.piers.find(([p])=>p[0]===x0);
    for(let i=0;pier[i]>(x0===-27.9?-98.4:-114.4);i+=2){
      const [a,b,c,d]=pier.slice(i,i+4);
      for(let x=a;x>=c;x-=.375){
        const edge=b+(d-b)*(x-a)/(c-a);
        for(const inset of [0,.65,1.65,3])probe(x,edge+inset)
      }
    }
  }
  mesh.geometry.dispose()
}
assert(probes>3600);
const road=w.roads.find(([,,,name,p])=>name==='Howard Temin Lakeshore Path'&&p.includes(-24.8))[4];
const route=[];
for(let i=road.indexOf(-24.8);road[i]>=-108.6;i+=2)route.push([road[i],road[i+1]]);
assert(route.length>=8);
for(const summer of [false,true]){
  w.setPiers(summer);
  for(const mode of ['walk','bike','recumbent'])for(const off of [-.65,0,.65]){
    for(const [[x,z],...waypoints] of [route,[...route].reverse()]){
      const state={mode},player=new Player(w,state,{step(){},ring(){}},()=>{});
      player.relocate({x,z:z+off,yaw:0,pitch:0});
      player.keys.add('KeyW');
      for(const [u,v] of waypoints){
        let budget=1000;
        while(Math.hypot(u-state.x,v+off-state.z)>.1){
          assert(--budget>0,'blocked '+[mode,state.x,state.z]);
          state.yaw=Math.atan2(u-state.x,state.z-v-off)*180/Math.PI;
          const foot=state.foot;
          player.tick(1/90);
          maxStep=Math.max(maxStep,Math.abs(state.foot-foot))
        }
      }
      trips++
    }
  }
}
assert(maxStep<.012,'vertical step '+maxStep);
console.log({probes,trips,maxStep});
