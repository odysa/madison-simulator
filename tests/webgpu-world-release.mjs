// Simulate stream replacement using actual campus tiles and Three r188's
// render store. Keep each detached object accountable across both passes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {makeStore} from './webgpu-release-driver.mjs';
import {Campus} from '../src/geo.js';
import {Street} from '../src/street.js';
import {Roadside} from '../src/roadside.js';
import {creekSpans} from '../src/campus-surfaces.js';
import {Drift} from '../src/foliage.js';
import {DistantShadow} from '../src/distant-shadow.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),lights=new T.EventDispatcher();
const light={u:{},solid:new T.ShaderMaterial(),depth:new T.ShaderMaterial(),sun:new T.Vector3(.65,.60,.46)};
const store=makeStore(),main={buildKey:0},shadow={buildKey:1};
const rows=[];
function replace(name,root,action){
  const materials=new Set(),geometry=new Map(),panes=new Map();
  root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const g=mesh.geometry;
    geometry.set(g,0);
    g.addEventListener('dispose',()=>geometry.set(g,geometry.get(g)+1));
    if(name.startsWith('Street')&&mesh!==root&&mesh.material.transparent){
      const paint=mesh.material;
      panes.set(paint,0);
      paint.addEventListener('dispose',()=>panes.set(paint,panes.get(paint)+1))
    }else materials.add(mesh.material);
    store.get(mesh,mesh.material,scene,camera,lights,main,null);
    store.get(mesh,light.depth,scene,camera,lights,shadow,null)
  });
  assert.ok(geometry.size>0,name+' missing draws');
  materials.add(light.depth);
  const shared=()=>{throw Error(name+' retired shared material')};
  for(const m of materials)m.addEventListener('dispose',shared);
  const before=store._renderObjects.size;
  action();
  for(const m of materials)m.removeEventListener('dispose',shared);
  assert.ok([...geometry.values()].every(n=>n===1),name+' retired each local geometry once');
  if(name.startsWith('Street'))assert.ok(panes.size>0,name+' missing panes');
  assert.ok([...panes.values()].every(n=>n===1),name+' retired each transparent material once');
  rows.push({name,before,remaining:store._renderObjects.size});
  store.dispose()
}

const street=new Street(scene,world,light);
street.update(140,230,1,0);
const [key,entry]=[...street.visible].find(([,t])=>!t.lod&&t.items.some(o=>o.kind==='food-cart'));
replace('Street LOD',entry.mesh,()=>street.build(key,entry.items,1));
replace('Street departure',street.visible.get(key).mesh,()=>street.update(0,-630,1,0));

const road=new Roadside(scene,world,light);
do{road.update(-55,227,0)}while(road.jobs.length);
assert.ok(road.group.children.some(obj=>obj.children.length),'road depth meshes');
replace('Curb chunks',road.group,()=>road.schedule(-545,573.5,0,[0,0]));
assert.ok(road.rails.group.children.some(obj=>obj.children.length),'rail depth meshes');
replace('Rail chunks',road.rails.group,()=>road.rails.update(0,-630,0));

const bridges=road.bridges,span=creekSpans[0];
bridges.update(span.x,span.z,2);
replace('Temin detail change',bridges.active.get(span),()=>bridges.update(span.x+50,span.z,2));
replace('Temin departure',bridges.active.get(span),()=>bridges.update(-1296.65,290,0));
replace('Ashman departure',bridges.ashman,()=>bridges.update(0,-630,0));

const drift=new Drift(scene,world,light);
drift.update(0,75,false);
const original=drift.node;
assert.ok(original);
drift.update(0,75,true);
assert.equal(drift.node,original,'still mode keeps the same drift');
replace('Falling leaves',drift.node,()=>drift.update(10,75,false));

const far=new DistantShadow(world,{}),canopy=new T.Texture();
far.rebuild(0,75,light.sun,canopy);
assert.equal(far.scene.children.length,2);
replace('Distant shadow',far.scene,()=>far.rebuild(40,75,light.sun,canopy));
assert.equal(far.scene.children.length,2);
console.table(rows);
for(const {name,remaining} of rows)assert.equal(remaining,0,name+' retained draws')
