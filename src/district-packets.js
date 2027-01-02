// A moving rider repeatedly crosses 48 m forest and 128 m block boundaries.
// Generate their immutable buffers away from the animation loop. Only this
// module knows the serialized representation. No Three objects cross threads.
import * as T from 'three';
import {trimTree} from './tree-view.js';
import {Campus,Grid} from './geo.js';
import {porticoRings} from './portico-floor.js';
import {stand} from './foliage.js';
import {registerTree} from './near-canopy.js';
import {blockBatch} from './architecture.js';
import {facadeMesh,facadeDetail} from './landmark-surfaces.js';
import {blockNormals} from './block-kernel.js';
import {registerGlazing} from './building-glazing.js';
import {subdivide} from './partitions.js';
import {horizonGeometry,skylineHeights} from './horizon.js';
import {slopes} from './ripples.js';
import {gravel,convergence} from './shallows.js';

// Party walls need the roof heights and footprints on the adjacent lot.
// Rebuild the small facade index in the worker. No trees, street furniture,
// gardens, routing graph or solid collision grid cross the thread boundary.
export function districtSeed({bounds,cols,elevation,east,henryField,west,westField,street,piersGrid,swimPier,buildings,solid}){
  return {bounds,cols,elevation,east,henryField,west,westField,street,piersGrid,swimPier,buildings,solidStep:solid.step}
}
export function openDistrict(seed){
  for(const key of ['street','piersGrid'])Object.setPrototypeOf(seed[key],Grid.prototype);
  // Neighborhood scans choose between shops and houses from the contents
  // of each bin. Match the main thread's bin edges even without the props.
  const solid=seed.solid=new Grid(seed.solidStep);
  for(const b of seed.buildings){
    if(b.sharedFacade||b.groundRings?.length===0)continue;
    solid.extent({type:'building',rings:b.groundRings??porticoRings(b),b},b[6][0],.6)
  }
  return Object.setPrototypeOf(seed,Campus.prototype)
}

function packAttributes(geometry,transfer){
  const list=[];
  for(const [key,{array,itemSize,normalized}] of Object.entries(geometry.attributes)){
    transfer.push(array.buffer);
    list.push([key,array,itemSize,normalized])
  }
  return list
}
function attributes(list){
  const attrs={};
  for(const [key,array,size,normalize] of list)attrs[key]=new T.BufferAttribute(array,size,normalize);
  return attrs
}
function packIndices(g,transfer){
  const index=g.index.array,s=g.boundingSphere;
  transfer.push(index.buffer);
  return {index,center:s.center.toArray(),radius:s.radius,bounds:g.boundingBox&&
    [g.boundingBox.min.toArray(),g.boundingBox.max.toArray()]}
}
function geometry(attrs,{index,center,radius,bounds}){
  const g=new T.BufferGeometry();
  g.attributes={...attrs};
  g.setIndex(new T.BufferAttribute(index,1));
  g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(center),radius);
  if(bounds)g.boundingBox=new T.Box3(new T.Vector3().fromArray(bounds[0]),new T.Vector3().fromArray(bounds[1]));
  return g
}
// Distant buildings use only the heights. Do not structured-clone
// its much larger shoreline mask. Trees and their bins travel in one message
// so that matching a surveyed tree by object identity still works.
export function lakeSeed(world,compact){
  const {trees,treesGrid,shore}=world;
  return {trees,treesGrid,shore,compact,backdrop:skylineHeights(world)}
}
function waterMaps(compact){
  const wave=slopes();
  return {waves:wave.image.data,bed:gravel(compact).image.data,focus:convergence(wave).image.data}
}
export function lakePacket(world,seed,transfer,prepared){
  const {compact,trees,treesGrid,shore,backdrop}=seed;
  const {waves,bed,focus}=prepared??waterMaps(compact);
  transfer.push(waves.buffer,bed.buffer,focus.buffer);
  if(!backdrop)return {waves,bed,focus};
  const lake=Object.assign(Object.create(world),{
    trees,treesGrid:Object.setPrototypeOf(treesGrid,Grid.prototype),shore,backdrop
  });
  const mesh=horizonGeometry(lake);
  return {waves,bed,focus,attributes:packAttributes(mesh,transfer),indices:packIndices(mesh,transfer)}
}
export function unpackLake(packet){
  const {waves,bed,focus}=packet;
  return {waves,bed,focus,geometry:packet.indices&&geometry(attributes(packet.attributes),packet.indices)}
}
// Only for newly built, static city blocks, after glazing and subdivision.
// Each partition owns its indices but shares the same vertex attributes.
// Keep positions and UVs exact for bounds, shadow proxies and ray queries.
export function compactBlock(root,wasm){
  if(!root)return;
  const parts=root.isMesh?[root]:root.children;
  const {normal,tint,tile}=parts[0].geometry.attributes;
  const packed={};
  if(normal.array instanceof Float32Array){
    const src=normal.array;
    let dst=blockNormals(wasm,src);
    if(!dst){
      dst=new Int16Array(src.length);
      for(let i=0;i<src.length;i++)dst[i]=Math.round(Math.max(-1,Math.min(1,src[i]))*32767)
    }
    packed.normal=new T.BufferAttribute(dst,3,true)
  }
  // Some authored tints exceed one. Native half floats keep the extra
  // range and need no decoding in the ray worker or custom shaders.
  if(typeof Float16Array!=='undefined'&&tint.array instanceof Float32Array)
    packed.tint=new T.BufferAttribute(new Float16Array(tint.array),3);
  // Layer IDs include negatives and fractional flags. Narrow only when
  // every value round-trips, including on engines without Float16Array.
  if(tile.array instanceof Float32Array){
    const src=tile.array,dst=typeof Float16Array==='undefined'?new Int16Array(src):new Float16Array(src);
    let i=0;
    while(i<src.length&&src[i]===dst[i])i++;
    if(i===src.length)packed.tile=new T.BufferAttribute(dst,1)
  }
  for(const part of parts)Object.assign(part.geometry.attributes,packed)
}
function packBlock(items,w,lod,transfer,wasm,panels){
  const batch=blockBatch(items,w,lod,panels?wasm:null);
  if(!batch.idx.length)return null;
  const mesh=batch.mesh(dummy);
  if(lod<2)registerGlazing(mesh,lod===0,panels?wasm:null);
  const parts=lod===0?subdivide(mesh,26,wasm):mesh;
  compactBlock(parts,panels?wasm:null);
  const meshes=parts===mesh?[mesh]:parts.children;
  const list=packAttributes(meshes[0].geometry,transfer);
  const cells=meshes.map(o=>packIndices(o.geometry,transfer));
  return {list,cells,apertures:mesh.userData.apertures,...facadeDetail(batch,lod)}
}
function block(packet,w,light,lod){
  if(!packet)return null;
  const {cells,decorated,landmark}=packet;
  const attrs=attributes(packet.list);
  const g=geometry(attrs,cells[0]);
  g.userData.preparedGlazing=lod<2;
  // The render thread still chooses the shader based on device and LOD.
  const first=facadeMesh({
    idx:cells[0].index,decorated,landmark,
    mesh(material,shadow=true){
      const m=new T.Mesh(g,material);
      if(shadow)m.layers.enable(1);
      return m
    }
  },w,light,lod);
  first.userData.apertures=packet.apertures;
  if(cells.length===1)return first;
  const root=new T.Group();
  root.add(first);
  for(let i=1;i<cells.length;i++){
    const part=new T.Mesh(geometry(attrs,cells[i]),first.material);
    part.userData={...first.userData};part.layers.mask=first.layers.mask;
    root.add(part)
  }
  return root
}

// Preserve the exact grouping of the synchronous path or the culling bounds
// and draw order would change. A large stand is split into 16 m bins.
export function standGroups(items,lod){
  if(lod||items.length<=2)return null;
  const chunks=new Grid(16);
  // An aligned row of small trees can share a single bin within
  // this stand. Geometry and culling bounds use the real positions.
  for(const t of items){
    const [x,z]=t.standAnchor??t;
    chunks.insert(t,x,z)
  }
  return chunks.cells.values()
}
export function groupStands(groups){
  const root=new T.Group(),detail=root.userData.detail=[];
  for(const g of groups){
    root.add(g);
    if(g.userData.detail)detail.push(...g.userData.detail)
  }
  return root
}
const dummy=new T.MeshBasicMaterial(),leaves=new T.MeshBasicMaterial();
function packTrees(items,w,lod,quality,transfer,wasm){
  const l={solid:dummy,plants:leaves,u:{highQuality:{value:quality}}};
  const trees=[];
  function collect(t,species,tips){
    if(!tips.length)return;
    let n=0;
    for(const tip of tips)n+=tip.root?8:21;
    // A compact homogeneous buffer avoids thousands of structured clones.
    // Preserve the doubles here for exact comparisons at range boundaries.
    const data=new Float64Array(n);
    let i=0;
    for(const tip of tips){
      data[i++]=tip.variant;data[i++]=tip.root?tip.offset:-1;
      data.set(tip.shade,i);i+=3;
      if(tip.root){data.set(tip.root,i);i+=3}
      else {data.set(tip.m.elements,i);i+=16}
    }
    transfer.push(data.buffer);
    trees.push({pos:[t[0],t[1]],species,data})
  }
  const node=stand(items,w,l,lod,collect,wasm);
  const meshes=node.children.map(({geometry:g,material:m})=>({
    plant:m===l.plants,attr:packAttributes(g,transfer),data:packIndices(g,transfer)
  }));
  return {trees,meshes}
}
function unpackStand(packet,l,lod){
  const node=new T.Group();
  for(const {plant,attr,data} of packet.meshes){
    const geo=geometry(attributes(attr),data);
    const mesh=new T.Mesh(geo,plant?l.plants:l.solid);
    mesh.layers.enable(1);
    if(plant){
      if(lod===0)node.userData.folds=geo.attributes.position;
      mesh.userData.depth=l.plantDepth
    }
    node.add(trimTree(mesh))
  }
  for(const {pos,species,data} of packet.trees){
    const tips=[];
    for(let i=0;i<data.length;){
      const variant=data[i++],offset=data[i++],shade=[data[i++],data[i++],data[i++]];
      if(offset===-1){
        tips.push({variant,shade,m:new T.Matrix4().fromArray(data,i)});i+=16
      }else{
        tips.push({variant,shade,offset,root:[data[i],data[i+1],data[i+2]]});i+=3
      }
    }
    registerTree(node,pos,species,tips,l)
  }
  return node
}
export function districtPacket({kind,lod,items,quality},w,transfer,wasm,panels=true,refresh){
  if(kind==='b')return packBlock(items,w,lod,transfer,wasm,panels);
  const groups=standGroups(items,lod);
  const sections=[];
  for(const list of groups||[items]){
    // One close cell can contain multiple 16 m sections. An allocation
    // in any previous section can invalidate the worker's survey view.
    if(sections.length)refresh?.();
    sections.push(packTrees(list,w,lod,quality,transfer,wasm))
  }
  return {sections,grouped:!!groups}
}
export function drawDistrict(job,packet,w,light){
  if(job.kind==='b')return block(packet,w,light,job.lod);
  const groups=packet.sections.map(p=>unpackStand(p,light,job.lod));
  return packet.grouped?groupStands(groups):groups[0]
}
