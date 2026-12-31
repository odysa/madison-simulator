// Small deterministic campus subsets. No draw calls or synthetic triangles
// contribute to the recorded BVH times. Only source preparation runs here.
import * as T from 'three';
import {building} from '../../src/architecture.js';
import {Batch} from '../../src/mesh.js';
import {stand} from '../../src/foliage.js';
import {terrainGeo} from '../../src/ground.js';
import {Terrace} from '../../src/terrace.js';
import {nearbyGeometry} from '../../src/ray-world.js';
import {places} from './verify.mjs';

const locales=[['terrace',2],['bascom',2],['lakeshore',2],['state',1],['terrace',0]];
export function rayScene(w){
  const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{highQuality:{value:2}}};
  const scene=new T.Scene(),terrace=new Terrace(scene,w,light);
  const game={light,scene,terrace,lake:{}};
  return (id,q)=>{
    const {x,z}=places.find(p=>p.id===id);
    const distance=[32,44,54][q],limit=[24000,51000,86000][q];
    const eye=new T.Vector3(x,w.floor(x,z)+1.6,z);
    const roots=[];
    const add=(o,name)=>{o.name=name;scene.add(o);roots.push(o);};
    const batch=new Batch();
    for(const b of w.buildingsGrid.near(x,z,distance)){
      if(!b.sharedFacade && Math.hypot(b.x-x,b.z-z)<=distance+b.r)building(batch,b,w,0);
    }
    const i=Math.floor(x/128),j=Math.floor(z/128);
    if(batch.idx.length)add(batch.mesh(light.solid),'b'+i+'_'+j);
    const trees=Array.from(w.treesGrid.near(x,z,36)).filter(t=>Math.hypot(t[0]-x,t[1]-z)<=36);
    light.u.highQuality.value=q;
    if(trees.length)add(stand(trees,w,light,0),'t'+Math.floor(x/48)+'_'+Math.floor(z/48));
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
      const dx=Math.max(a*128-x,x-(a+1)*128,0),dz=Math.max(b*128-z,z-(b+1)*128,0);
      if(Math.hypot(dx,dz)>distance)continue;
      const g=terrainGeo(w,a*128,b*128,2,8);
      if(g)add(new T.Mesh(g,light.solid),'g'+a+'_'+b);
    }
    terrace.update(x,z);
    const {added,transfer}=nearbyGeometry(game,eye,distance,new Set());
    for(const root of roots)scene.remove(root);
    return {job:{id:id+'-q'+q,eye:eye.toArray(),sets:added,distance,limit,extraRows:32},transfer};
  };
}

export async function runRays(world,rounds,progress){
  const make=rayScene(world);
  const worker=new Worker(new URL('./worker.mjs',import.meta.url),{type:'module'});
  const reports=[];
  try{
    for(const [id,q] of locales){
      progress('Geometry · '+id+' / Q'+q);
      const {job,transfer}=make(id,q);
      const report=await new Promise((resolve,reject)=>{
        worker.onerror=event=>reject(Error(event.message));
        worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
        worker.postMessage({job,rounds},transfer);
      });
      reports.push(report);
      progress(report.id+' · '+report.count+' triangles. BVH median ms · '+
        Object.entries(report.stats).map(([k,v])=>k+' '+v.p50.toFixed(2)).join(' / '));
    }
  }finally{worker.terminate();}
  return reports;
}
