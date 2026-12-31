// CPU inventory. See docs/art-direction.md for visual acceptance and owners.
// Run from any directory, with --json for source locations and individual samples.
import * as T from 'three';
import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {Street} from '../src/street.js';
import {Terrace} from '../src/terrace.js';
import {Bicycle} from '../src/bicycle.js';
import {Recumbent} from '../src/recumbent.js';
import {Kayak} from '../src/kayak.js';
import {WalkDrains} from '../src/walk-drain.js';
import {hillStation} from '../src/hill-paths.js';
import {Vehicles} from '../src/room-vehicles.js';
import {SailingBoat} from '../src/sailing-boat.js';
import {Wildlife} from '../src/wildlife.js';
import {Lake} from '../src/lake.js';
import {drive} from '../src/ramp.js';
import {Batch} from '../src/mesh.js';
import {table} from '../src/terrace-seats.js';
import {motorGeometry} from '../src/life-traffic-model.js';
import {grittyPatio} from '../src/frances-patio.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=load('height'),raw=JSON.parse(load('campus'));
function counts(rows){
  const result={};
  for(const [kind] of rows)result[kind]=(result[kind]??0)+1;
  return result;
}
const mapped=counts(raw.props);
const world=new Campus(raw,new Int16Array(height.buffer,height.byteOffset,height.length/2),new Uint8Array(load('backdrop')));
const prepared=counts(world.props);
const light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),crowns:new T.ShaderMaterial(),u:{highQuality:{value:2}}};
const scene=new T.Scene(),terrace=new Terrace(scene,world,light);
drive(scene,world,light);
const lake=new Lake(scene,world,light),street=new Street(scene,world,light);
const inventory={},issues=[];
// Keep structural finishes while allowing detail tags (bolts, decals) to go.
const required={
  'mall-light':[-11],street_lamp:[-11],picnic_table:[12,-13,0],bench:[12,-13,0],
  stop:[-3],bus_stop:[-3],flagpole:[-3],
  'mall-pot':[-14,-15],car:[-1,-2,-3,-4,-5],'Moving cars':[-1,-2,-3,-4,-5]
};

function measure(geometries){
  let triangles=0,bytes=0,untagged=0;
  const tags=new Set();
  for(const g of geometries){
    const n=(g.index?.count??g.attributes.position.count)/3;
    triangles+=n;
    bytes+=g.index?.array.byteLength??0;
    for(const a of Object.values(g.attributes))bytes+=a.array.byteLength;
    if(!g.attributes.tile)untagged+=n;
    else for(const tile of g.attributes.tile.array)tags.add(tile);
    if(!Number.isInteger(n)||g.attributes.position.array.some(v=>!Number.isFinite(v)))throw Error('Invalid triangle mesh');
  }
  return {triangles,bytes,untagged,tags:[...tags].sort((a,b)=>a-b)};
}
function meshes(root){
  const result=[];
  root?.traverse(node=>{if(node.isMesh&&node.geometry.attributes.position)result.push(node.geometry)});
  return result;
}
function add(kind,levels,where={}){
  (inventory[kind]??=[]).push({...where,levels});
  for(const [lod,level] of levels.entries()){
    if(!level.triangles){
      const culled=lod===2&&['touring','bench','car','bicycle_parking','bicycle_rental','waste_basket','mall-pot'].includes(kind);
      if(!culled&&!(kind==='Frances patio'&&lod>0))issues.push({kind,...where,lod,error:'empty mesh'});
      continue;
    }
    for(const id of required[kind]??[]){
      if(!level.tags.includes(id))issues.push({kind,...where,lod,error:'missing finish '+id});
    }
  }
  if(levels.some((level,i)=>i&&level.triangles>levels[i-1].triangles))issues.push({kind,...where,error:'increasing LOD cost'});
}
function batch(draw){
  return [0,1,2].map(lod=>{
    const b=new Batch();
    draw(b,lod);
    return measure(b.idx.length?[b.geometry()]:[]);
  });
}

// Feed one real placement per queued job to isolate costs within the Street
// batches. Leave the camera stationary to bypass visibility and contact passes.
street.x=street.z=0;
street.q=2;
street.contact.update=()=>{};
const placements=[...street.tiles.cells.values()].flat();
for(const o of placements){
  const levels=[0,1,2].map(lod=>{
    street.todo=[{key:'audit',items:[o],lod,d:0}];
    // The streamer's per-frame time limit may expire during a GC pause.
    for(let i=0;street.todo.length&&i<3;i++)street.update(0,0,2,12);
    const entry=street.visible.get('audit');
    if(entry?.items[0]!==o||entry.lod!==lod||street.todo.length)throw Error('Street queue did not consume sample');
    return measure(meshes(entry.mesh));
  });
  add(o.kind,levels,{x:o.x,z:o.z});
}
for(const o of world.terraceSeats)add('Terrace sets',batch((b,lod)=>table(b,world,o,lod)),{x:o.x,z:o.z});
add('Frances patio',batch((b,lod)=>grittyPatio(b,world,lod)));
for(let variant=0;variant<5;variant++){
  add(variant===4?'Moving bus':'Moving cars',[true,false].map(detail=>measure([motorGeometry(variant===4,variant,detail)])),{variant});
}
for(const Rig of [Bicycle,Recumbent,Kayak])add('Rider / '+Rig.name,[measure(meshes(new Rig(light).scene))]);
const vehicles=new Vehicles(light.solid);
for(const mode of ['recumbent','kayak'])add('Remote / '+mode,[measure(meshes(vehicles.create(mode).root))]);
for(const remote of [false,true]){
  const boat=new SailingBoat(new T.Scene(),light,{remote});
  add((remote?'Remote':'Rider')+' / Sailboat',[measure(meshes(boat.root))]);
}
const drains=new WalkDrains(scene,world,light.solid);
for(const {walk,a,b} of drains.parts){
  const p=hillStation(walk,(a+b)/2);
  drains.update(p.x,p.z,2);
}
for(const part of scene.children){
  if(part===terrace.root||part===lake.group)continue;
  const list=meshes(part);
  if(list.length)add(part.name||'Other scenery',[measure(list)]);
}
const {birds}=new Wildlife(new T.Scene(),world,light);
for(const [i,species] of ['Mallard 1','Mallard 2','Gull'].entries()){
  add(species,[i+3,i].map(index=>measure(meshes(birds[index].mesh))));
}
for(const [label,root] of [['Terrace',terrace.root],['Lake',lake.group]]){
  for(const group of root.children){
    const list=meshes(group);
    if(list.length)add(label+' / '+(group.name||group.type),[measure(list)]);
  }
}

const vilas=(inventory.picnic_table??[]).filter(o=>Math.abs(o.x-68.1)<1&&Math.abs(o.z-483.2)<12);
if(vilas.length!==6)issues.push({error:'Expected six East Campus Mall table samples, verify survey anchors'});
const placedKinds=counts(placements.map(o=>[o.kind]));
for(const kind of Object.keys(mapped)){
  if(!placedKinds[kind])issues.push({kind,error:'surveyed kind has no Street placements'});
}
const streetTriangles=[0,1,2].map(lod=>Object.keys(placedKinds).reduce((total,kind)=>
  total+inventory[kind].reduce((subtotal,item)=>subtotal+item.levels[lod].triangles,0),0));
const summary=Object.fromEntries(Object.entries(inventory).map(([kind,samples])=>{
  const levels=samples[0].levels.map((_,i)=>{
    const items=samples.map(s=>s.levels[i]),n=items.map(s=>s.triangles).sort((a,b)=>a-b);
    return {drawn:n.filter(Boolean).length,p95:n[Math.ceil(n.length*.95)-1],max:n.at(-1),
      tags:[...new Set(items.flatMap(m=>m.tags))].sort((a,b)=>a-b)};
  });
  return [kind,{instances:samples.length,levels}];
}));

// Review index only. A direct solid binding might be a mask or a fallback.
// Match call sites, including shaders assembled from JS template strings.
const src=new URL('../src/',import.meta.url);
const patterns={
  solid:/\b(?:light|l|materials|this)\.solid\b(?!\s*=|\.(?:near|get|extent|insert)\b)/,basic:/\b(?:MeshBasicMaterial|SpriteMaterial|LineBasicMaterial)\b/,
  shader:/\b(?:ShaderMaterial|RawShaderMaterial|material)\s*\(|\bgl_FragColor\b/,
  mesh:/\b(?:Mesh|Batch|InstancedMesh|SkinnedMesh|mesh)\s*\(/,
  finish:/\b(?:hardware|carPaint|lit|litAt|daylight|finishHardware|brdf)\b/i,
  weather:/\b(?:wet|wetness|rain|snow|weather)\b/i,
  lod:/\b(?:lod|detail|level)\b/i
};
const files=readdirSync(src,{recursive:true}).filter(f=>/\.(?:[cm]?js|tsx?|glsl|wgsl)$/.test(f)).sort();
const source={};
for(const file of files){
  const lines=readFileSync(new URL(file,src),'utf8').split('\n'),hits={};
  for(const [name,re] of Object.entries(patterns)){
    const indices=[];
    lines.forEach((s,i)=>{if(re.test(s.replace(/\/\/.*/,'')))indices.push(i+1)});
    if(indices.length)hits[name]=indices;
  }
  source[file]=hits;
}
if(process.argv.includes('--json')){
  console.log(JSON.stringify({mapped,prepared,placedKinds,streetTriangles,placed:placements.length,summary,vilas,issues,inventory,source},null,2));
}else{
  console.log('Mapped / after Campus preparation',mapped,prepared);
  console.log(placements.length,'street placements. LOD order is near to far. Single values = static traversal.');
  console.table(Object.fromEntries(Object.entries(summary).map(([kind,{instances,levels}])=>[kind,{
    instances,drawn:levels.map(l=>l.drawn).join('/'),p95:levels.map(l=>l.p95).join('/'),
    max:levels.map(l=>l.max).join('/'),'near tile IDs':levels[0].tags.join(',')||'none'
  }])));
  console.log('Whole survey at uniform LOD (not a frame)',streetTriangles);
  console.log('East Campus Mall table anchors',vilas.map(o=>[o.x,o.z]));
  console.log(files.length,'source files inspected. Use --json for the line index.');
  for(const key of ['solid','basic'])console.log(key,files.filter(f=>source[f][key]).join(' '));
  console.log('Geometry issues',issues);
}
if(issues.length)process.exitCode=1;
