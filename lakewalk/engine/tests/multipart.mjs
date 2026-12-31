// Several disjoint footprints can share one map relation. Build each
// in isolation. A roof and the walls underneath it must stay on one lot.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import * as T from 'three';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';

const load=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=load('height'),world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const groups=new Map();
for(const b of world.buildings){
  const parts=groups.get(b[0])||[];
  parts.push(b);
  groups.set(b[0],parts)
}
let sites=0,parts=0,worst=0,roofs=0;
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const ray=new T.Raycaster();
for(const group of groups.values()){
  if(group.length<2)continue;
  sites++;
  for(const b of group){
    parts++;
    for(let lod=0;lod<3;lod++){
      const m=new Batch();
      building(m,b,world,lod);
      let outer=0;
      for(let i=0;i<m.pos.length;i+=3){
        outer=Math.max(outer,Math.hypot(m.pos[i]-b.x,m.pos[i+2]-b.z))
      }
      const label=b[1]+' ('+b.x+', '+b.z+') LOD '+lod;
      assert(m.idx.length>0,label);
      worst=Math.max(worst,outer-b.r);
      assert(outer<=b.r+3,label+' extends '+(outer-b.r)+' m beyond its footprint radius');
      if(b[0]===-3999699||b[0]===-20179749){
        const mesh=m.mesh(mat);
        ray.set(new T.Vector3(b.x,b[3]+40,b.z),new T.Vector3(0,-1,0));
        const hit=ray.intersectObject(mesh,false)[0];
        assert(hit&&hit.point.y>=b[3]+.6*b[4],label+' missing roof');
        roofs++;
        mesh.geometry.dispose()
      }
    }
  }
}
assert(sites>=5&&parts>=16);
assert(roofs>=30);
console.log({sites,parts,worst,roofs})
