// Node-only checks of the assembled city geometry, carried out on the
// same BufferGeometry used for rendering, without a browser or project build.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus,closest} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {streetSpec} from '../src/street-specs.js';
import {subdivide} from '../src/partitions.js';
import {registerGlazing} from '../src/building-glazing.js';
import {ARMORY,GAUGED_BRICK,TOWER_BOND,BASCOM_STONE,UNION_STONE,SEAM_ROOF,TILE_ROOF,SPLIT_STONE,CIVIC_STONE} from '../src/building-masonry.js';
import {GLASS,IRON_SASH,PAINTED_SASH} from '../src/landmark-surfaces.js';

const load=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),ray=new T.Raycaster();
const budgets=[
  [-17672451,[35800,5120,1240],[BASCOM_STONE,SEAM_ROOF]],
  [-19355831,[55000,5600,740],[UNION_STONE,TILE_ROOF]],
  [37804098,[38200,5600,1700],[ARMORY,TOWER_BOND,SPLIT_STONE,GAUGED_BRICK]],
  [101606146,[9550,2750,1300],[CIVIC_STONE,IRON_SASH]],
  [37965574,[4000,1020,810],[CIVIC_STONE,PAINTED_SASH]],
  [-18858953,[2520,790,289],[IRON_SASH]],
  [295708135,[4000,400,240],[]]
];

for(const [id,budget,expected] of budgets){
  const b=w.buildings.find(x=>x[0]===id&&x[4]>5),ring=b[6][0];
  const costs=[],windows=[];
  for(let lod=0;lod<3;lod++){
    const batch=new Batch();
    building(batch,b,w,lod);
    const total=batch.idx.length/3;
    costs.push(total);
    assert(total<=budget[lod],b[1]+' geometry budget LOD '+lod+' = '+total);
    if(!lod)for(const code of expected)assert(batch.tile.includes(code),'missing '+id+' material '+code);
    const mesh=registerGlazing(batch.mesh(mat));
    const {position,tile,uv,normal,opening}=mesh.geometry.attributes;
    if(opening){
      assert.equal(opening.count,tile.count);
      assert.equal(opening.array.byteLength,4*tile.count);
      const seeds=new Set();
      let panels=0;
      for(let i=0;i<opening.count;i++){
        if(!opening.getW(i))continue;
        assert([GLASS,IRON_SASH,PAINTED_SASH,-26].includes(tile.getX(i)));
        for(let j=1;j<4;j++){
          assert.equal(opening.getZ(i),opening.getZ(i+j),'seed discontinuity');
          assert.equal(opening.getW(i),opening.getW(i+j),'height discontinuity')
        }
        assert.equal(opening.getX(i),0);
        assert.equal(opening.getX(i+1),1);
        assert.equal(opening.getY(i+1),0);
        assert.equal(opening.getY(i+2),1);
        seeds.add(opening.getZ(i));panels++;i+=3
      }
      if(panels>=20)assert(seeds.size>=10,'repeated shade heights');
      windows.push(panels)
    }else windows.push(0);
    const cast=(o,dir,max=6)=>{
      ray.set(new T.Vector3(...o),new T.Vector3(...dir).normalize());
      ray.far=max;
      const hit=ray.intersectObject(mesh,false)[0];
      if(!hit)return null;
      return {depth:hit.distance,tile:tile.getX(hit.face.a),y:hit.point.y}
    };
    const street=(index,f,y)=>{
      const i=index*2,j=(i+ring.length-2)%ring.length;
      const dx=ring[j]-ring[i],dz=ring[j+1]-ring[i+1],len=Math.hypot(dx,dz);
      const x=ring[i]+dx*f,z=ring[i+1]+dz*f;
      return cast([x-dz/len*.917,b[3]+y,z+dx/len*.917],[dz,0,-dx],3)
    };
    if(id===37804098&&!lod){
      // All 23 projecting corbel courses must stand proud of the stepped
      // south gable. A misplaced centerline can bury these inside the wall.
      let previous=2.14;
      for(let j=0;j<23;j++){
        const y=22.675+(j+.5)*2.146/23;
        const projection=cast([127.018,y,101],[0,0,-1],3);
        assert(projection&&projection.depth<previous-.036,'missing corbel step '+j);
        previous=projection.depth
      }
      const portal=cast([121.23,4.45,107],[0,0,-1],5);
      assert(portal&&portal.depth>2.92&&portal.depth<3.37,'Red Gym portal occluded')
    }
    if(id===101606146){
      const door=street(5,.421,2.234);
      // West glass and push plate now sit immediately behind the stone portal.
      assert(door&&door.depth>.75&&door.depth<.81,'library entrance');
      for(const i of [1,3,5,7,9,14]){
        for(let f=.026;f<1;f+=.0347){
          for(const y of [1.4,3.45,5.472,6.91,11.18,15.066,18.732]){
            const hit=street(i,f,y);
            // The middle return has an inset glazing plane at x=123.427.
            const reveal=i===5&&hit?.tile===PAINTED_SASH;
            assert(hit&&hit.depth<(reveal?1.55:1.41),'library front gap '+[lod,i,f,y])
          }
        }
      }
      for(const [x,z,y] of [[130,181,23.36],[141,182,26.95],[150,180,34.91],[193,197,40.65],[174,193,44.89]]){
        const roof=cast([x,61,z],[0,-1,0],51);
        assert(roof&&Math.abs(roof.y-y)<.2,'library roof plateau '+[x,z,y])
      }
    }
    if(id===37965574){
      for(const i of [0,2,5,16,18]){
        for(let f=.019;f<1;f+=.0317){
          for(const y of [1.4,2.5,3.8,5.04,7.73,11.88,14.25]){
            if(i===2&&f<.451&&y>5.21)continue;
            const hit=street(i,f,y);
            assert(hit&&hit.depth<2.72,'Pyle Center front gap '+[lod,i,f,y])
          }
        }
      }
      for(const [x,z,y] of [[150,103,7.97],[164,84,17.28],[174,93,21.04],[193,78,22.25]]){
        const roof=cast([x,34,z],[0,-1,0],38);
        assert(roof&&Math.abs(roof.y-y)<.19,'Pyle roof plateau '+[x,z,y])
      }
    }
    if(id===295708135&&!lod){
      // Recessed window quads use only the aperture subrectangle, carried
      // by the original wall UV. They must lie behind the collision ring.
      let count=0;
      for(let i=0;i<tile.count-3;i++){
        if(tile.getX(i)<100)continue;
        const span=uv.getX(i+1)-uv.getX(i);
        if(span<.4||span>.997)continue;
        assert.equal(tile.getX(i)%1,.25,'missing physical recess tag');
        const cx=(position.getX(i)+position.getX(i+2))*.5;
        const cz=(position.getZ(i)+position.getZ(i+2))*.5;
        const cy=(position.getY(i)+position.getY(i+2))*.5;
        const depth=closest(ring,cx,cz,true).dist;
        assert(depth>.15&&depth<.24,'opening depth '+depth);
        const n=[normal.getX(i),0,normal.getZ(i)];
        const hit=cast([cx+n[0]*.627,cy,cz+n[2]*.627],n.map(v=>-v),1.1);
        assert(hit&&Math.abs(hit.depth-.627)<.008,'blocked opening');
        count++;i+=3
      }
      assert(count>50,'missing punched windows')
    }
    mesh.geometry.dispose()
  }
  console.log(b[1],{triangles:costs,registeredWindows:windows})
}
// Preserve the budget for the civic buildings. Track street facades
// separately so an ornate apartment block cannot hide a regression in
// another part of the block. Bound submissions as well as triangle counts.
for(const z0 of [0,128]){
  const batch=new Batch();
  let street=0,houses=0;
  for(const b of w.buildings){
    if(b.x<128||b.x>=256||b.z<z0||b.z>=z0+128)continue;
    const previous=batch.idx.length,shopCount=batch.street?.length||0;
    building(batch,b,w,0);
    if((batch.street?.length||0)>shopCount){
      const cost=(batch.idx.length-previous)/3;
      if(streetSpec(b,w)?.eave)houses+=cost;
      else street+=cost
    }
  }
  const triangles=batch.idx.length/3;
  assert(street>3000&&street<(z0?12500:3700),'State and Langdon street geometry '+street);
  // The three wood-frame houses at the north end were formerly part
  // of the generic buildings. Keep the original shop and civic limits
  // and an explicit bound on the combined cost of residential details.
  assert(houses<=(z0?0:2800),'Residential details '+houses);
  const civic=triangles-street-houses;
  assert(civic>4500&&civic<(z0?12450:8500),'Langdon block '+z0+', '+triangles+' tris');
  assert(civic+houses<(z0?12450:9300),'Combined Langdon facade budget '+(civic+houses));
  const split=subdivide(batch.mesh(mat),26);
  assert(split.isGroup&&split.children.length<=(z0?9:5),'Excess partitions '+split.children.length);
  assert.equal(split.children.reduce((s,c)=>s+c.geometry.index.count,0),batch.idx.length);
  assert(split.children.every(m=>m.geometry.attributes.position===split.children[0].geometry.attributes.position));
  console.log('Langdon block',z0,triangles)
}
mat.dispose()
