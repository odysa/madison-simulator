// Probe both the curb and the mapped path. Check the actual folded
// sprays and their live blades at resting height.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,inPolygon,closest} from '../src/geo.js';
import {identity,stand} from '../src/foliage.js';
import {updateCanopy} from '../src/near-canopy.js';
import {trunkFrame} from '../src/twig-habit.js';
import {release} from '../src/mesh.js';
import {districtPacket,drawDistrict,standGroups} from '../src/district-packets.js';

const read=k=>gunzipSync(readFileSync(new URL('../public/world/'+k+'.gz',import.meta.url)));
const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const light={plants:new T.ShaderMaterial(),solid:new T.ShaderMaterial(),u:{highQuality:{value:1}}};
// Tree x, z and a nearby walker's x, z.
const row=[
  [-1002.8,339.17,-1002.34,338.07],[-997.27,341.5,-996.81,340.4],
  [-991.55,343.91,-991.09,342.81],[-985.79,346.33,-985.33,345.23],
  [-980.27,348.66,-979.81,347.56],[-974.75,351.02,-974.29,349.92]
];
// The six little trees on Babcock share a bin. Preserve the three
// existing trees' batching within this 48 m stand.
const here=world.trees.filter(([x,z])=>Math.floor(x/48)===-21&&Math.floor(z/48)===7);
const small=row.map(([x,z])=>here.find(t=>t[0]===x&&t[1]===z));
const others=here.filter(t=>!small.includes(t));
assert.deepEqual([...standGroups(here,0)],[...standGroups(others,0),small]);
// A terrain-only preview has no street index to orient the low shoot.
const isolatedRow=stand(small,{altitude:()=>0},light,0);
assert.equal(isolatedRow.userData.detail.length,small.length);
release(isolatedRow);
const poses=[
  ...row,[-968.92,353.38,-968.46,352.28], // Babcock, last tree from survey
  [578.3,235.2,579.59,235.88], // Cookies, curb
  [737.5,250.3,737.5,251.69],  // State, inner sidewalk
  [727.7,238.4,728.75,235.27], // taller State tree
  [139.9,136.7,140.07,138.46], // Langdon
  [-83.6,717.7,-85.63,717.54], // North Park, bank below the sidewalk
  [-2311.1,-18.2,-2309.11,-20.62] // Observatory
];
const matrix=new T.Matrix4(),point=new T.Vector3();
const camera=new T.PerspectiveCamera(64,16/9,.065,11200);
for(const [tx,tz,x,z] of poses){
  const tree=world.trees.find(t=>t[0]===tx&&t[1]===tz);
  assert(tree&&!tree[3]);
  assert(!world.collide(x,z,.219),'Blocked test position at '+[x,z]);
  const grade=world.floor(x,z);
  camera.position.set(x,grade+1.71,z);
  camera.lookAt(tx,grade+1.71,tz);
  camera.updateMatrixWorld(true);
  let blades=0,projections=0;
  const check=(p,what)=>{
    if((p.x-x)**2+(p.z-z)**2>.68**2)return;
    assert(p.y>grade+2.03,what+' too low over walk at '+[x,z]+' by tree '+tree.id);
    if(what==='Blade')blades++;else projections++
  };
  for(const lod of [0,1]){
    const group=stand([tree],world,light,lod);
    const card=group.children[0].geometry.attributes.position;
    if(small.includes(tree)){
      // The folded leaves need depth even beside the trunk, with
      // space between adjacent crowns at six metre intervals.
      const tris=group.children.reduce((n,g)=>n+g.geometry.index.count/3,0);
      assert(card.count>=450&&tris<=850,'sapling detail at '+tree.id);
      let wide=0;
      for(let i=0;i<card.count;i++)
        wide=Math.max(wide,Math.hypot(card.getX(i)-tx,card.getZ(i)-tz));
      assert(wide>1.4&&wide<2.18,'sapling spread at '+tree.id)
    }
    projections=0;
    for(let i=0;i<card.count;i++)check(point.fromBufferAttribute(card,i),'Projection');
    assert(projections>0,'Missing projected leaves at LOD '+lod+' over '+[x,z]);
    if(!lod){
      updateCanopy(new Map([[0,{node:group,lod}]]),x,z,1,camera);
      for(const m of group.children)if(m.isInstancedMesh){
        const {position,tile}=m.geometry.attributes;
        for(let j=0;j<m.count;j++){
          m.getMatrixAt(j,matrix);
          if(matrix.elements[13]>grade+4.5)continue;
          for(let i=0;i<position.count;i++)if(tile.getX(i)>47.5)
            check(point.fromBufferAttribute(position,i).applyMatrix4(matrix),'Blade')
        }
      }
    }
    release(group)
  }
  assert(blades>0,'Missing foliage above '+[x,z]);
}

// On a wooded path or alongside just a road, leave the original growth
// intact. Reuse the same soil and specimen so only the setting changes.
const tree=world.trees.find(t=>t[0]===139.9&&t[1]===136.7);
const grade=world.altitude(tree[0],tree[1]);
const frame=w=>trunkFrame(tree,grade,identity(tree),w);
const road=frame(world);
assert(road.walk>grade,'Use the uphill sidewalk grade on Langdon');
// Preserve small ornamental trees and established high crowns.
for(const height of [3.3,9.2]){
  const specimen=Object.assign([tree[0],tree[1],height,0],{id:tree.id});
  assert.equal(trunkFrame(specimen,grade,identity(specimen),world).walk,null)
}
const streetTree=stand([tree],world,light,0);
for(const keep of [r=>r[0]===0,r=>r[0]!==0]){
  const isolated=Object.create(world);
  isolated.street={near:(...args)=>[...world.street.near(...args)].filter(keep)};
  const wild=frame(isolated);
  assert.equal(wild.walk,null);
  assert.deepEqual(road.path,wild.path,'Street pruning must not move the trunk');
  const untrained=stand([tree],isolated,light,0);
  const a=streetTree.children[0].geometry.attributes,b=untrained.children[0].geometry.attributes;
  assert.deepEqual(a.tile.array,b.tile.array,'Pruning changed the distribution of leaves');
  assert.notDeepEqual(a.position.array,b.position.array,'Expected low growth away from the street');
  release(untrained)
}
release(streetTree);

// One mature tree stands next to the west wall of Middleton Building.
// The long lower limb used to cross the brick and put leaves on the roof.
const west=world.trees.find(t=>t[0]===-695&&t[1]===251);
assert(west&&west[2]===16&&!west[3]);
const office=world.buildings.find(b=>b[0]===38855412);
const wall=Math.min(...office[6][0].filter((_,i)=>i%2===0));
for(const [quality,lod] of [[0,1],[0,0],[1,0]]){
  const job={kind:'t',items:[west],quality,lod},transfer=[];
  const packet=districtPacket(structuredClone(job),world,transfer);
  const node=drawDistrict(job,structuredClone(packet,{transfer}),world,light);
  // Include every registered twig, even out of view. Its whole fade
  // lies between the blade and hinge positions. Allow for wind at both.
  if(!lod)node.userData.detail[0].apply(Infinity,false,null,Infinity,Infinity);
  let east=-Infinity,left=Infinity,peak=-Infinity;
  for(const m of node.children){
    const {position,hinge}=m.geometry.attributes;
    for(let j=0;j<(m.isInstancedMesh?m.count:1);j++){
      if(m.isInstancedMesh)m.getMatrixAt(j,matrix);
      for(const a of hinge?[position,hinge]:[position])for(let i=0;i<a.count;i++){
        point.fromBufferAttribute(a,i);
        if(m.isInstancedMesh)point.applyMatrix4(matrix);
        east=Math.max(east,point.x);
        left=Math.min(left,point.x);
        peak=Math.max(peak,point.y)
      }
    }
  }
  assert(node.children.some(m=>m.material===light.solid));
  assert(node.children.some(m=>!m.isInstancedMesh&&m.material===light.plants));
  assert(node.children.some(m=>m.isInstancedMesh&&m.count)===!lod);
  assert(east<wall-.1&&east>wall-1.5,'Middleton west wall clearance '+(wall-east));
  assert(left<-705&&peak>29.8,'Keep the street-facing crown and measured height');
  release(node)
}
// Keep the same seed in a neighboring planting. There is no east wall
// here, so this crown must still have all of its eastward growth.
const nearby=Object.assign([-695,271,16,0],{id:west.id});
const free=stand([nearby],world,light,1);
const leaves=free.children[0].geometry;
leaves.computeBoundingBox();
assert(leaves.boundingBox.max.x>wall+4,'West wall adjustment escaped its site');
release(free);
console.log('Verified sidewalk headroom at',poses.length,'street trees and the Middleton west wall');

// The conifer at the southwest corner of the VA ramp used to project
// through the concrete. Include the wind allowance and the far billboard.
{
  const ramp=world.buildings.find(b=>b[0]===1229166571)[6];
  const tree=world.trees.find(([x,z])=>x===-2707&&z===330);
  assert(tree&&tree[2]===14.7&&tree[3]===1);
  const [x,z]=tree;
  assert(world.treesGrid.get(x,z).includes(tree));
  for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]])assert(world.onLawn(x+u,z+v));
  assert.equal(world.collide(x,z),'tree');
  assert.equal(world.collide(x,326),null);
  let minimum=Infinity,vertices=0;
  for(const lod of [0,1]){
    const job={kind:'t',items:[tree],quality:1,lod},transfer=[];
    const packet=districtPacket(structuredClone(job),world,transfer);
    const group=drawDistrict(job,structuredClone(packet,{transfer}),world,light);
    group.traverse(o=>{
      if(!o.isMesh)return;
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const X=p.getX(i),Z=p.getZ(i);
        assert(!inPolygon(ramp,X,Z));
        minimum=Math.min(minimum,closest(ramp[0],X,Z,true).dist);
        vertices++
      }
    });
    release(group)
  }
  const far=stand([tree],world,light,2),{position,normal,tile}=far.children[0].geometry.attributes;
  // Include both the projected crown offset and the maximum sway in treeline.
  const radius=normal.getX(0)+Math.hypot(normal.getZ(0),tile.getX(0))+Math.hypot(.029,.017);
  const margin=closest(ramp[0],position.getX(0),position.getZ(0),true).dist-radius;
  release(far);
  console.log({vertices,minimum,margin});
  assert(vertices>1000&&minimum>.7&&margin>.2)
}
