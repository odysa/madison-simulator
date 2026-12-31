// Run from the project root with node tests/armory-exterior.mjs.
// Evaluate the same indexed geometry the renderer receives, in metres
// relative to the inside floor and the established station on Langdon.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,closest,inPolygon} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {Landscape} from '../src/landscape.js';
import {building} from '../src/architecture.js';
import {subdivide} from '../src/partitions.js';
import {registerGlazing} from '../src/building-glazing.js';
import {SPLIT_STONE,GAUGED_BRICK} from '../src/building-masonry.js';
import {GLASS,IRON_SASH,OAK,DATE,DENTIL,STRAP,STAIR,ENAMEL,PAVING,BRONZE,CUT_STONE} from '../src/landmark-surfaces.js';
import {approach,floor,rise,inside,roomPoint,stair,east,entry,bays,back} from '../src/redgym-plan.js';

const load=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const h=load('height'),w=new Campus(JSON.parse(load('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const b=w.buildings.find(([id])=>id===37804098);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const plants=new Set([32,33,34,40,41,43]);
const signs=[-1,1],close=(a,b)=>Math.abs(a-b)<.0002;
function point(x,y,z){
  const p=roomPoint(x,z);
  return new T.Vector3(p.x,y+floor,p.z)
}
function local(p){
  const [x,z]=inside(p.x,p.z);
  return new T.Vector3(x,p.y-floor,z)
}
function equal(a,b,where){
  assert.equal(a.length,b.length,where);
  for(const [j,v] of a.entries())assert(close(v,b[j]),where+' value '+j+' = '+v+', expected '+b[j])
}
function assemble(lod){
  const batch=new Batch();
  building(batch,b,w,lod);
  const mesh=registerGlazing(batch.mesh(mat)),g=mesh.geometry;
  const {position,opening,tile,normal}=g.attributes;
  const points=Array.from({length:position.count},(_,j)=>new T.Vector3().fromBufferAttribute(position,j));
  const faces=g.index.array,triangles=faces.length/3;
  const bytes=faces.byteLength+Object.values(g.attributes).reduce((s,a)=>s+a.array.byteLength,0);
  const grouped=subdivide(mesh),parts=grouped.children.length||1;
  console.log({lod,triangles,points:points.length,bytes,parts});
  assert(triangles<=[37978,4980,1558][lod]);
  assert(bytes<=[3996416,478016,142788][lod]);
  assert(parts<=[4,1,1][lod]);
  assert(faces instanceof Uint16Array);
  for(const [key,attr] of Object.entries(g.attributes)){
    assert.equal(attr.count,points.length,key+' length');
    assert(attr.array.every(Number.isFinite),key+' attribute')
  }
  const u=new T.Vector3(),v=new T.Vector3(),n=new T.Vector3();
  for(let j=0;j<faces.length;j+=3){
    const a=points[faces[j]],b=points[faces[j+1]],c=points[faces[j+2]];
    u.subVectors(b,a).cross(v.subVectors(c,a));
    assert(u.lengthSq()>1e-16,'degenerate triangle '+j/3);
    n.fromBufferAttribute(normal,faces[j]);
    assert(u.dot(n)>-.5*u.length(),'inverted face '+j/3)
  }

  // At close range test through both sides of the pane. This catches
  // masonry intruding into a window where a round tower meets a flat
  // wall, without assuming that a distant viewpoint can see the pane.
  const panes=[];
  const ray=new T.Raycaster(),q=new T.Vector3();
  for(let j=0;j<points.length-3;j++){
    if(!opening.getW(j))continue;
    if(tile.getX(j)===IRON_SASH){
      const a=local(points[j]),b=local(points[j+1]),c=local(points[j+3]);
      panes.push({x:(a.x+b.x)*.5,z:(a.z+b.z)*.5,y:a.y,w:a.distanceTo(b),h:c.y-a.y});
      n.fromBufferAttribute(normal,j);
      if(!lod&&Math.abs(n.y)<.01){
        for(const s of [.231,.769]){
          q.lerpVectors(points[j],points[j+1],s);
          q.y+=(c.y-a.y)*(s<.5?.36:.81);
          ray.ray.origin.copy(q).addScaledVector(n,.422);
          ray.ray.direction.copy(n).negate();
          ray.far=.438;
          const first=ray.intersectObject(grouped,true).find(p=>tile.getX(p.face.a)<0);
          assert(first&&close(first.distance,.422),'covered pane '+j+' at '+a.toArray())
        }
      }
    }
    j+=3
  }
  function cast(a,b){
    const start=point(...a),dir=point(...b).sub(start);
    ray.set(start,dir.clone().normalize());
    ray.far=dir.length()+.2;
    for(const hit of ray.intersectObject(grouped,true)){
      const id=tile.getX(hit.face.a);
      if(plants.has(id))continue;
      return {id,p:local(hit.point)}
    }
    assert.fail('gap '+a+' toward '+b)
  }
  return {mesh,panes,cast,points,faces,tile}
}

function drill({panes,cast},lod){
  for(const side of signs){
    const x=side*(east+.563),sill=rise+2.915;
    const lights=panes.filter(p=>close(p.w,2.633)&&Math.sign(p.x)===side);
    const axes=[];
    for(let j=0;j<5;j++){
      if(side<0&&j===2)continue;
      for(const d of j===0||j===4?[0]:[-2.102,2.102])axes.push((bays[j]+bays[j+1])*.5+d)
    }
    assert.equal(lights.length,side<0?6:8);
    equal(lights.map(p=>p.z).sort((a,b)=>b-a),axes.sort((a,b)=>b-a),'drill hall axes');
    for(const p of lights){
      equal([p.y,p.h],[sill,3.225],'drill hall sill and spring');
      if(lod)continue;
      assert(close(p.x,x));
      // Probe the upper and lower leaves from the masonry reveal and
      // the fan from outside, above the west stair roof.
      for(const dy of [.506,2.611,3.883]){
        const hit=cast([x+side*(dy>3?1.431:.086),sill+dy,p.z+.354],[x,sill+dy,p.z+.354]);
        assert.equal(hit.id,IRON_SASH,'side blind at '+[x,p.z,dy]);
        assert(close(hit.p.x,x))
      }
    }
    if(lod!==2)assert.equal(panes.filter(p=>close(p.w,1.222)&&Math.sign(p.x)===side).length,22)
  }
  const north=panes.filter(p=>close(p.w,2.217)).sort((a,b)=>a.x-b.x);
  assert.equal(north.length,4);
  for(const [i,p] of north.entries()){
    equal([p.x,p.y,p.h],[(i-1.5)*4.269,rise+3.131,3.235],'north window');
    if(lod)continue;
    for(const dy of [.7,3.778]){
      const hit=cast([p.x+.346,p.y+dy,-62],[p.x+.346,p.y+dy,p.z]);
      assert.equal(hit.id,IRON_SASH);
      assert(close(hit.p.z,back-.617))
    }
  }
  assert.equal(panes.filter(p=>close(p.w,.838)&&p.z< -57).length,7);
  if(lod!==2)for(const s of signs){
    const joint=cast([s*9.94,3.46,-58.746],[s*10.138,3.46,-57.477]);
    assert(close(Math.abs(joint.p.x),10.036),'north masonry return')
  }
}

function headhouse({panes,cast,tile,points}){
  for(const [x,y,w,h,d]of [
    [7.112,5.057,2.138,1.564,.689],[2.824,6.504,2.132,1.576,.63],
    ...[-.082,-1.817,-3.552].map(u=>[u,8.134,.464,.966,.638])
  ]){
    const p=panes.find(p=>close(p.x,x)&&close(p.y,y));
    assert(p,'missing stair opening '+x);
    equal([p.z,p.w,p.h],[stair.south+d,w,h],'stair glass');
    const hit=cast([x+w*.203,y+h*.43,1.61],[x+w*.203,y+h*.43,p.z]);
    assert.equal(hit.id,IRON_SASH);
    assert(close(hit.p.z,p.z))
  }
  const d=stair.south-.676;
  const [u,v]=inside(approach.x,approach.z);
  assert(!w.collide(approach.x,approach.z,.4));
  // The dry landing runs from the recess out to the curved path.
  // It must clear the sampled ground all the way across both side doors.
  for(const x of [entry,entry-2.037,entry+2.037]){
    const s=cast([x,.401,-.24],[x,-.11,-.24]);
    const p=roomPoint(x,-.24);
    assert.equal(s.id,PAVING);
    assert(close(s.p.y,-.001));
    const h=s.p.y+floor-w.altitude(p.x,p.z);
    assert(h>0&&h<.13,'unusable threshold at '+x)
  }
  // Both doors along the west side meet sloping ground. Check all
  // three stations at each sill, including the high edge of the walk.
  for(const side of [-1,0,1]){
    for(const [x,z,id] of [[-15.167,-24.951+side*1.1,CUT_STONE],[-17.672+side*1.682,-27.62,PAVING]]){
      const s=cast([x,.445,z],[x,.011,z]);
      const p=roomPoint(x,z);
      assert.equal(s.id,id);
      assert(s.p.y+floor>w.altitude(p.x,p.z)+.018,'buried sill at '+[x,z])
    }
  }
  const gate=cast([u,1.71,v],[entry+.463,1.632,d+.076]);
  assert.equal(gate.id,OAK);
  assert(close(gate.p.z,d+.076));
  const transom=cast([entry+.324,3.871,1.2],[entry+.324,3.871,d]);
  assert.equal(transom.id,GLASS);
  assert(close(transom.p.z,d));
  // The masonry mouth, the oak door frame and the two smaller side
  // leaves are distinct. Probe the shoulders and the top of the recess.
  for(const s of signs){
    const x=entry+s*2.65;
    const stone=cast([x,1.224,.22],[x,1.224,d]);
    assert.equal(stone.id,SPLIT_STONE);
    assert(close(stone.p.z,d))
  }
  for(const [x,y,z] of [[entry+1.014,4.655,d],[entry+3.342,2.893,-.172]]){
    const hit=cast([x,y,.22],[x,y,d]);
    assert.equal(hit.id,GAUGED_BRICK);
    assert(close(hit.p.z,z))
  }
  // The two historic-register plaques are individual metal plates.
  // Probe clear of the inscription and the circular state seal.
  for(const [x,y] of [[.651,2.203],[1.423,2.115]]){
    const p=cast([x,y,.5],[x,y,-.189]);
    assert.equal(p.id,ENAMEL);
    assert(close(p.p.z,-.14))
  }
  for(const x of [-10.268,8.709]){
    const p=cast([x,1.682,.531],[x,1.682,-.189]);
    assert.equal(p.id,BRONZE,'rain leader at '+x)
  }
  function count(id,z){
    let total=0;
    for(let j=0;j<points.length;j++)if(tile.getX(j)===id&&local(points[j]).z>z)total++;
    return total/4
  }
  assert.equal(count(STRAP,-2.1),10);
  assert.equal(count(STRAP,-32),16);
  assert.equal(count(DATE,-.4),1);
  assert.equal(count(DENTIL,-.4),4)
}

function roof({cast,points},lod){
  const top=(x,z)=>cast([x,34,z],[x,10,z]).p.y;
  // The four south samples in the campus roof audit fell through the
  // old far mesh. All distances need the strip above the front doors.
  for(const X of [119.7911,124.3578,128.9244,133.4911]){
    const [x,z]=inside(X,103.6559);
    const h=12.372+.238*(z+2.99)/2.801;
    assert(close(top(x,z),h),'missing headhouse roof above x='+X)
  }
  for(const s of signs){
    equal([top(s*.816,-19.386),top(s*12.666,-19.386)],
      [27.9-.6616*.816,15.424+.6591*(15.259-12.666)],'roof slopes')
  }
  if(lod!==2){
    // Level shoulder, then the five visible coping steps. The centre
    // finial conceals the last step from directly overhead.
    for(const z of [-6.847,-58.099]){
      const samples=[6.74,5.619,4.655,3.691,2.727,1.763];
      equal(samples.map(x=>top(x,z)),[24.4985,25.121,25.749,26.377,27.005,27.633],'gable coping')
    }
  }
  const max=(x,z,r)=>{
    let peak=0;
    for(const p of points){
      const v=local(p);
      if((v.x-x)**2+(v.z-z)**2<=r*r)peak=Math.max(peak,v.y)
    }
    return peak
  };
  for(const s of signs){
    equal([max(16*s,-4.53,2.332),max(16*s,-56.83,2.332)],[20.167,20.088],'corner battlements');
    assert(close(max(-21.4,-34.56+s*6,2.784),14.086));
    assert(close(max(s*8.86,-6.599,1.75),26.985))
  }
  equal([max(0,-6.599,1.51),max(0,-58.251,1.51)],[30.656,30.773],'turret finials');
  if(lod)return;
  // The short link must cover the grass up to the mapped paved arc.
  for(let i=0;i<16;i++){
    const d=8.59+i*.172,x=-18.514-d,mid=-34.568-.2*(d-8.579);
    for(const offset of [-.81,0,.81]){
      const z=mid+offset,p=roomPoint(x,z),hit=cast([x,3,z],[x,0,z]);
      assert.equal(hit.id,PAVING,'gap between Alumni Park and stair');
      assert(hit.p.y+floor-w.altitude(p.x,p.z)>.008);
      if(offset===0){
        assert(!w.collide(p.x,p.z,.34));
        assert(Math.abs(hit.p.y+floor-w.floor(p.x,p.z))<.17)
      }
    }
  }
  // Nine equal risers on a changing slope. Check the centreline of
  // travel and the back of each tread where the survey rises fastest.
  let d=5.177;
  for(let j=0;j<9;j++){
    const run=j<6?.287:.558,x=-18.514-d-.5*run;
    const p=roomPoint(x,-34.568),y=w.floor(p.x,p.z)-floor;
    const t=cast([x,3,-34.568],[x,0,-34.568]);
    assert(!w.collide(p.x,p.z,.34));
    assert.equal(t.id,STAIR);
    assert(close(t.p.y,.424+(j+1)*.158));
    assert(Math.abs(t.p.y-y)<.17,'west stair rises above the walking plane');
    d+=run;
    for(let i=-35;i<=35;i++){
      const q=roomPoint(-18.514-d,-34.568+i*.1);
      assert(t.p.y>w.altitude(q.x,q.z)-floor+.009,'ground through stair '+j)
    }
  }
}

// Intersect structural and plant edges with the three eye planes on
// the rising ground. Allow for lateral motion and the near clip plane.
function clearance({points,tile,faces}){
  const height=points.map(p=>p.y-w.floor(p.x,p.z));
  const probe=new T.Vector3(),edge=new T.Vector3(),sample=new T.Vector3();
  for(const [eye,r]of [[1.71,.219],[1.62,.302],[1.02,.33]]){
    let count=0;
    const verify=(p,limit)=>{
      if(inPolygon(b[6],p.x,p.z))return;
      const d=closest(b[6][0],p.x,p.z,true).dist;
      assert(d<limit,'camera clearance at '+[p.x,p.z,eye]+' by '+d)
    };
    for(let j=0;j<faces.length;j+=3){
      const id=tile.getX(faces[j]),limit=id>=0?r-.044:r-.065;
      let first=true;
      for(let k=0;k<3;k++){
        const a=faces[j+k],i=faces[j+(k+1)%3];
        const h=height[a]-eye,g=height[i]-eye;
        if(h*g>0||h===g)continue;
        probe.lerpVectors(points[a],points[i],h/(h-g));
        count++;
        verify(probe,limit);
        // A broad spray can bridge a concave corner even when each
        // individual leaf tip stays tight to its own wall.
        if(!plants.has(id))continue;
        if(first){edge.copy(probe);first=false;continue}
        const divisions=Math.ceil(edge.distanceTo(probe)/.046);
        for(let i=1;i<divisions;i++)verify(sample.lerpVectors(edge,probe,i/divisions),limit)
      }
    }
    assert(count>300)
  }
  for(const [i,p]of points.entries()){
    if(!plants.has(tile.getX(i))||height[i]>1.21)continue;
    const road=w.roadway(p.x,p.z);
    if(!road||w.collide(p.x,p.z,.219))continue;
    assert(closest(road[4],p.x,p.z).dist>=road[1]*.5-.14,'shrub on path')
  }
}

// One real planted cell covers both the top of the west stair and
// the connecting path. Retain the flowers on both sides of the path,
// clear of all nine steps and the lower landing. Include the foundation
// shrubs in the building mesh as well as the independently streamed bed.
function westGarden({points,tile}){
  const key='1-0-6_4';
  class OneCell extends Map {
    has(k){return k!==key||super.has(k)}
  }
  const patch=Object.assign(Object.create(Landscape.prototype),{
    scene:new T.Scene(),cells:new OneCell(),w,grade:{update(){}},light:{plants:mat}
  });
  patch.update(101.5,70.55,1,true);
  const at=patch.cells.get(key);
  assert(at,'missing west staircase bed');
  const sides=[0,0];
  function check(x,z){
    const [u,v]=inside(x,z);
    const along=-18.514-u,out=v+34.568;
    if(along>3.68&&along<8.573)assert(Math.abs(out)>=3.558,'plant on west stair '+[x,z]);
    if(along>=8.573&&along<12.31){
      assert(Math.abs(out)>1.04,'plant on stair approach '+[x,z]);
      const centre=-.224*(along-8.579);
      assert(Math.abs(out-centre)>.957,'plant crossing the link '+[x,z]);
      if(Math.abs(out)<3.58)sides[+(out>0)]++
    }
  }
  for(const [i,p] of points.entries())if(plants.has(tile.getX(i)))check(p.x,p.z);
  at.traverse(m=>{
    if(!m.geometry)return;
    const p=m.geometry.attributes.position;
    for(let i=0;i<p.count;i++)check(p.getX(i),p.getZ(i))
  });
  assert(sides.every(n=>n>120),'empty planting bed beside stair '+sides)
}

for(let lod=0;lod<3;lod++){
  const data=assemble(lod);
  drill(data,lod);
  roof(data,lod);
  if(!lod){
    headhouse(data);
    clearance(data);
    westGarden(data)
  }
}
