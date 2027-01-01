// node tests/hslc.mjs
// Health Sciences Learning Center (UW 397, 750 Highland Ave):
// geometry, 2024 USGS 3DEP roofs, recessed ground entrances, named sandstone wall,
// curved skywalk bend abutment (#317), stepped east facade, through-paths & budgets.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {DistantShadow} from '../src/distant-shadow.js';
import {Drone} from '../src/drone.js';
import {axis,middle,crown,underside,half,start} from '../src/highland-link.js';
import {BRONZE,CUT_STONE,ENAMEL,GLASS,IRON_SASH,LETTERS,MILK_GLASS,PAINTED_SASH} from '../src/landmark-surfaces.js';
import {
  hslcId,lowRoof,northRoof,mainRoof,pentRoof,
  bendSouth,bendNorth,bendCrown,bendUnderside
} from '../src/hslc-site.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const height=load('height');
const w=new Campus(JSON.parse(load('campus')),new Int16Array(height.buffer,height.byteOffset,height.length/2));
const env={altitude:(x,z)=>w.altitude(x,z),floor:(x,z)=>w.floor(x,z),street:w.street};
const b=w.buildings.find(b=>b[0]===hslcId);
assert(b,'HSLC building present');

const data=JSON.parse(readFileSync(new URL('../scripts/campus-buildings.json',import.meta.url)));
const probes=data.buildings.find(row=>row[1]===hslcId).at(-1);
assert.equal(probes.length,91*3,'expected 91 USGS probes');

const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const ray=new T.Raycaster();
const flight=new Drone(w);

const shadowMap=new DistantShadow({buildingsGrid:{near:()=>[b]},treesGrid:{near:()=>[]}},{});
shadowMap.rebuild(b.x,b.z,new T.Vector3(1,1,1),null);
const shadow=shadowMap.scene.children[0];
assert(shadow.geometry.index.count/3<360,'HSLC distant shadow budget');

function hit(mesh,x,y,z,dx,dy,dz){
  ray.ray.origin.set(x,y,z);
  ray.ray.direction.set(dx,dy,dz).normalize();
  const h=ray.intersectObject(mesh,false)[0];
  assert(h,'HSLC missing surface '+[x,y,z,dx,dy,dz]);
  return {tile:mesh.geometry.attributes.tile.getX(h.face.a),depth:h.distance,...h.point}
}
const top=(mesh,x,z)=>hit(mesh,x,60,z,0,-1,0).y;

// 1. Curved window band joins the Highland Avenue skywalk (#317) west cut plane flush.
for(const [south,v] of [[true,half],[false,-half]]){
  const u=start(v);
  const [ex,ez]=axis(u,middle(u)+v);
  const [bx,bz]=south?bendSouth(1):bendNorth(1);
  assert(Math.hypot(ex-bx,ez-bz)<.001,'skywalk plan abutment mismatch');
  assert(Math.abs(bendCrown(south,1)-crown(u))<.001,'skywalk crown abutment mismatch');
  assert(Math.abs(bendUnderside(south,1)-underside(u))<.001,'skywalk underside abutment mismatch')
}

const triBudgets=[3500,420,300];
const counts=[];
for(let lod=0;lod<3;lod++){
  const batch=new Batch();
  building(batch,b,env,lod);
  const tris=batch.idx.length/3;
  counts.push(tris);
  assert(tris>0&&tris<=triBudgets[lod],'HSLC LOD '+lod+' tris '+tris+' > '+triBudgets[lod]);
  assert.equal(batch.pos.length,batch.tile.length*3);
  assert.equal(batch.uv.length,batch.tile.length*2);
  for(const k of ['pos','ns','uv','tile'])assert(batch[k].every(Number.isFinite),'non-finite '+k);
  for(let i=0;i<batch.ns.length;i+=3)
    assert(batch.ns[i]**2+batch.ns[i+1]**2+batch.ns[i+2]**2>.95,'unit normal');

  const mesh=batch.mesh(mat);
  // 2. All 91 USGS 3DEP roof elevation probes across every LOD.
  let errSum=0;
  for(let i=0;i<probes.length;i+=3){
    const [x,z,h]=probes.slice(i,i+3);
    const y=top(mesh,x,z);
    const e=Math.abs((y-b[3])-h);
    assert(e<.55,'HSLC roof probe '+[lod,x,z,h,y-b[3],e]);
    assert(flight.lowest(x,z)>y+2.39,'drone roof clearance '+[lod,x,z]);
    errSum+=e
  }
  assert(errSum/91<.12,'HSLC mean roof error '+[lod,errSum/91]);

  // 3. Stepped roof plateaus & distant shadow silhouette match across all 5 levels.
  for(const [x,z,lo,hi] of [
    [-2421,-88,lowRoof-.1,lowRoof+.15],          // NE low named-wall roof (behind skywalk bend)
    [-2421,-72,14.2,14.45],                      // curved skywalk bend roof
    [-2466,-85,northRoof-.1,northRoof+.15],      // curved north library wing
    [-2412,-36,mainRoof-.1,mainRoof+.15],        // main 4-story south/east wing
    [-2466,-50,pentRoof-.1,pentRoof+.15]         // central mechanical penthouse
  ]){
    for(const m of [mesh,shadow]){
      const y=top(m,x,z);
      assert(y>=lo&&y<=hi,'stepped plateau '+[lod,x,z,y,lo,hi])
    }
  }

  if(!lod){
    // 4. Recessed east ground entrance (edge 23): vestibule doors recessed ~1.25 m,
    // canopy overhead with night soffit lights, dark glazed atrium curtain wall above.
    const doorY=w.altitude(-2433.86,-60.73)+1.2;
    const doorHit=hit(mesh,-2432.0,doorY,-60.73,-1,0,0);
    assert(doorHit.x<-2434.8&&doorHit.x>-2435.4,'east entrance recessed depth '+doorHit.x);
    assert([GLASS,ENAMEL].includes(doorHit.tile),'east entrance door surface '+doorHit.tile);
    const canopyHit=hit(mesh,-2433.0,7.0,-60.73,0,1,0);
    assert(canopyHit.y>8.35&&canopyHit.y<8.6,'east entrance canopy soffit '+canopyHit.y);
    assert([ENAMEL,MILK_GLASS].includes(canopyHit.tile));
    const atriumHit=hit(mesh,-2431.0,16.5,-60.73,-1,0,0);
    assert.equal(atriumHit.tile,IRON_SASH,'east glazed atrium above entrance');

    // 5. Named sandstone wall on the north/north-east side (edges 16 & 17) + lettering & crest.
    const curveWall=hit(mesh,-2408,-0+6.0,-71.5,-0.53,0,-0.85);
    assert.equal(curveWall.tile,CUT_STONE,'curved sandstone wall below skywalk bend');
    const neWall=hit(mesh,-2404.0,6.0,-90.0,-1,0,0);
    assert.equal(neWall.tile,CUT_STONE,'north-east named sandstone wall');
    assert(batch.tile.includes(LETTERS),'named wall raised lettering');
    assert(batch.tile.includes(BRONZE),'north-east UW crest');
    // Verify lettering quads sit near both edge 17 (curved wall) and edge 16 (NE Highland wall).
    let eastCourtLetters=0,neLetters=0,northEntryLetters=0;
    for(let k=0;k<batch.tile.length;k++){
      if(batch.tile[k]!==LETTERS)continue;
      const x=batch.pos[k*3],z=batch.pos[k*3+2];
      if(x>-2416&&x<-2407&&z>-78&&z<-72)eastCourtLetters++;
      if(x>-2411&&x<-2407&&z>-97&&z<-85)neLetters++;
      if(x>-2453&&x<-2448&&z>-102&&z<-99)northEntryLetters++
    }
    assert(eastCourtLetters>=100,'missing HEALTH SCIENCES LEARNING CENTER on curved wall');
    assert(neLetters>=100,'missing SCHOOL OF MEDICINE lettering on NE wall');
    assert(northEntryLetters>=80,'missing north entrance lettering');

    // 6. Curved window band into the skywalk: glazed sash + silver enamel fascia & cap along the bend.
    for(const t of [.19,.44,.69]){
      const [sx,sz]=bendSouth(t);
      const [ax,az]=bendSouth(Math.max(0,t-.05)),[bx,bz]=bendSouth(Math.min(1,t+.05));
      const len=Math.hypot(bx-ax,bz-az);
      const nx=-(bz-az)/len,nz=(bx-ax)/len;
      const midY=bendCrown(true,t)-1.85;
      const pane=hit(mesh,sx+nx*2,midY,sz+nz*2,-nx,0,-nz);
      assert.equal(pane.tile,PAINTED_SASH,'curved skywalk glazing at t='+t);
      const fascia=hit(mesh,sx+nx*2,bendCrown(true,t)-3.6,sz+nz*2,-nx,0,-nz);
      assert.equal(fascia.tile,ENAMEL,'curved skywalk fascia at t='+t)
    }

    // 7. East facade (edge 27): solid limestone mass + south vertical slot + wrapped north ribbons.
    const slotHit=hit(mesh,-2394.0,15.0,-24.7,-1,0,0);
    assert.equal(slotHit.tile,PAINTED_SASH,'east wall vertical south glass slot');
    const solidHit=hit(mesh,-2394.0,15.0,-32.5,-1,0,0);
    assert.equal(solidHit.tile,CUT_STONE,'east wall solid limestone center');
    const northRibbon=hit(mesh,-2394.0,17.2,-42.0,-1,0,0);
    assert.equal(northRibbon.tile,PAINTED_SASH,'east wall wrapped north ribbon window');
  }
  mesh.geometry.dispose()
}
shadow.geometry.dispose();

// 8. Both entrance directions and all surrounding through-paths stay open, paved and smooth.
function walkBoth(label,checkLawn,...points){
  for(const seq of [points,[...points].reverse()]){
    for(let j=1;j<seq.length;j++){
      const [x,z]=seq[j-1],[X,Z]=seq[j],n=Math.ceil(Math.hypot(X-x,Z-z)*8);
      let last=w.floor(x,z);
      for(let k=0;k<=n;k++){
        const u=x+(X-x)*k/n,v=z+(Z-z)*k/n,y=w.floor(u,v);
        assert(!w.collide(u,v,.43),label+' blocked '+[u,v]);
        if(checkLawn)assert(!w.onLawn(u,v),label+' lawn '+[u,v]);
        assert(Math.abs(y-last)<.075,label+' vertical jump '+[u,v,y,last]);
        last=y
      }
    }
  }
}

// East recessed entrance approached from North (under skywalk) and from South (Highland Ave sidewalk).
walkBoth('East entry from north',true,[-2394.2,-83.1],[-2389.3,-73.2],[-2419.6,-61.2],[-2433.9,-60.7],[-2434.4,-60.7]);
walkBoth('East entry from south',true,[-2374.8,-18.4],[-2375.9,-31.1],[-2377.6,-38.1],[-2379.5,-45.5],
  [-2381.8,-52.9],[-2385.2,-62.9],[-2389.3,-73.2],[-2419.6,-61.2],[-2433.9,-60.7],[-2434.4,-60.7]);
// SE secondary walk entrance.
walkBoth('SE secondary entry',true,[-2381.8,-52.9],[-2399.3,-53.0],[-2399.4,-48.6],[-2400.2,-50.6]);
// North drop-off entrance from turnaround.
walkBoth('North drop-off entry',true,[-2450.4,-111.5],[-2450.4,-101.2]);
// Retained through-paths: Highland Ave west sidewalk, skywalk crosswalk, and south sidewalk.
walkBoth('Highland west walk',true,[-2401.9,-96.4],[-2397.8,-89.5],[-2395.8,-86.1],[-2394.2,-83.1],
  [-2389.3,-73.2],[-2385.2,-62.9],[-2381.8,-52.9],[-2379.5,-45.5],[-2377.6,-38.1],[-2375.9,-31.1],[-2374.8,-18.4]);
walkBoth('Skywalk crosswalk',false,[-2369.3,-81.6],[-2374.8,-78.9],[-2383.4,-75.5],[-2389.3,-73.2]);
walkBoth('South sidewalk',true,[-2374.8,-18.4],[-2392.3,-18.6],[-2439.9,-19.7],[-2507.1,-21.1],[-2522.6,-21.1]);

// Back of recessed east & north vestibules remain solid building walls.
assert.equal(w.collide(-2435.4,-60.73,.2),'building','east vestibule back wall');
assert.equal(w.collide(-2450.4,-99.9,.2),'building','north vestibule back wall');

console.log({hslcTris:counts,shadowTris:shadow.geometry.index.count/3,probes:91});
