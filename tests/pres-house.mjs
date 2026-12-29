// Verifies Pres House Apartments (338130757) and Pres House Chapel (360719077)
// geometry, LOD scaling, 2017 LiDAR roof accuracy, signage, entrance, and sidewalks.
// Run with node tests/pres-house.mjs. No browser or network required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {LETTERS,GLASS,ENAMEL,CUT_STONE,IRON_SASH,OAK,LEADED} from '../src/landmark-surfaces.js';
import {facade} from '../src/landmark-corridor-kit.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const heights=load('height');
const world=new Campus(JSON.parse(load('campus')),new Int16Array(heights.buffer,heights.byteOffset,heights.length/2));
const survey=JSON.parse(readFileSync(new URL('../scripts/campus-buildings.json',import.meta.url),'utf8'));

function probeHeights(batch,points,base){
  const {pos,idx}=batch;
  const maxY=new Float64Array(points.length/3).fill(-Infinity);
  for(let j=0;j<idx.length;j+=3){
    const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3;
    const x=pos[a],z=pos[a+2],y=pos[a+1];
    const u=pos[b]-x,v=pos[b+2]-z,U=pos[c]-x,V=pos[c+2]-z;
    const det=u*V-U*v;
    if(Math.abs(det)<.02)continue;
    const x0=x+Math.min(0,u,U),x1=x+Math.max(0,u,U);
    const z0=z+Math.min(0,v,V),z1=z+Math.max(0,v,V);
    for(let k=0;k<points.length;k+=3){
      const X=points[k],Z=points[k+1];
      if(X<x0||X>x1||Z<z0||Z>z1)continue;
      const p=((X-x)*V-(Z-z)*U)/det,q=((Z-z)*u-(X-x)*v)/det;
      if(p<-1e-7||q<-1e-7||p+q>1.0000001)continue;
      const h=y+p*(pos[b+1]-y)+q*(pos[c+1]-y)-base;
      if(h>maxY[k/3])maxY[k/3]=h;
    }
  }
  return maxY;
}

const specs=[
  {id:338130757,label:'Pres House Apartments',peak:[24.6,26.2],budgets:[8000,2800,800]},
  {id:360719077,label:'Pres House',peak:[24.8,26.6],budgets:[5000,2000,700]},
];

const summary={};
for(const {id,label,peak,budgets} of specs){
  const b=world.buildings.find(o=>o[0]===id);
  assert(b,'Missing '+label);
  const tris=[];
  for(let lod=0;lod<3;lod++){
    const m=new Batch();
    m.doors=[];
    building(m,b,world,lod);
    const n=m.tile.length,tag=label+' LOD '+lod;
    assert(n>0&&m.idx.length>0,tag+' empty');
    assert.equal(m.pos.length,n*3,tag+' pos');
    assert.equal(m.ns.length,n*3,tag+' ns');
    assert.equal(m.col.length,n*3,tag+' col');
    assert.equal(m.uv.length,n*2,tag+' uv');
    assert.equal(m.idx.length%3,0,tag+' idx');
    assert(m.idx.every(k=>Number.isInteger(k)&&k>=0&&k<n),tag+' idx range');
    for(const arr of [m.pos,m.ns,m.col,m.uv,m.tile])assert(arr.every(Number.isFinite),tag+' finite');
    for(let i=0;i<m.ns.length;i+=3){
      const l2=m.ns[i]**2+m.ns[i+1]**2+m.ns[i+2]**2;
      assert(l2>.95&&l2<1.05,tag+' normal length');
    }
    const t=m.idx.length/3;
    assert(t<=budgets[lod],tag+' triangles '+t+' > '+budgets[lod]);
    tris.push(t);
    if(lod===0){
      let maxH=-Infinity;
      for(let i=1;i<m.pos.length;i+=3)maxH=Math.max(maxH,m.pos[i]-b[3]);
      assert(maxH>=peak[0]&&maxH<=peak[1],tag+' peak '+maxH.toFixed(2));
      summary[id]={tris,peak:+maxH.toFixed(2)};
    }
    if(id===338130757){
      if(lod<2)assert(m.tile.includes(LETTERS),tag+' missing PRES HOUSE lettering');
      const d=m.doors.filter(o=>o.name==='Pres House Apartments');
      assert.equal(d.length,1,tag+' needs one main entrance');
      assert(Math.hypot(d[0].x-89.7,d[0].z-298.6)<.8,tag+' entrance position '+d[0].x+','+d[0].z);
      assert(d[0].facing[0]<-.95,tag+' entrance should face West');
      if(lod===0){
        const sx=d[0].x+d[0].facing[0]*1.6,sz=d[0].z+d[0].facing[1]*1.6;
        assert.equal(world.collide(sx,sz,.32),null,tag+' entrance approach blocked');
      }
      if(lod===0){
        const row=survey.buildings.find(r=>r[1]===id);
        const pts=row[8],got=probeHeights(m,pts,b[3]);
        let before=0,after=0;
        for(let i=0;i<got.length;i++){
          const target=pts[i*3+2];
          assert(Number.isFinite(got[i]),'Uncovered LiDAR probe '+i);
          before+=Math.abs(b[4]-target);
          after+=Math.abs(got[i]-target);
        }
        before/=got.length;after/=got.length;
        assert(after<before&&after<.85,'Roof MAE '+after.toFixed(2)+' vs '+before.toFixed(2));
        summary[id].maeBefore=+before.toFixed(2);
        summary[id].maeAfter=+after.toFixed(2);
      }
    }
  }
  assert(tris[0]>tris[1]&&tris[1]>tris[2]&&tris[2]>0,label+' LOD ordering '+tris);
  summary[id].tris=tris;
}

// Verify adjacent pedestrian paths remain completely unobstructed.
for(let z=265;z<=310;z+=1.5){
  assert.equal(world.collide(88.3,z,.26),null,'East Campus Mall blocked at z='+z);
}
for(let x=89;x<=142;x+=1.5){
  assert.equal(world.collide(x,281.5,.26),null,'North alley blocked at x='+x);
  assert.equal(world.collide(x,312,.26),null,'South walk blocked at x='+x);
}

// FrontSide raycast assertions verify outward-facing normals and non-occluded recessed openings at LOD 0.
const frontMat=new T.MeshBasicMaterial({side:T.FrontSide});
const ray=new T.Raycaster();
function frontHit(mesh,origin,dir){
  ray.set(new T.Vector3(...origin),new T.Vector3(...dir).normalize());
  ray.far=20;
  const hit=ray.intersectObject(mesh,false)[0];
  assert(hit,'No FrontSide hit from '+origin+' dir '+dir);
  return {
    tile:mesh.geometry.attributes.tile.getX(hit.face.a),
    normal:hit.face.normal,
    point:hit.point,
  };
}
const aptB=world.buildings.find(o=>o[0]===338130757);
const aptBatch=new Batch();
building(aptBatch,aptB,world,0);
const aptMesh=aptBatch.mesh(frontMat);
const ab=aptB[3];

const chapB=world.buildings.find(o=>o[0]===360719077);
const chapBatch=new Batch();
building(chapBatch,chapB,world,0);
const chapMesh=chapBatch.mesh(frontMat);
const cb=chapB[3];

const checks=[
  ['Apt West right entrance',aptMesh,[84,ab+1.5,299.0],[1,0,0],h=>assert(h.tile===GLASS||h.tile===ENAMEL,'got tile '+h.tile)],
  ['Apt West center storefront',aptMesh,[84,ab+1.8,294.25],[1,0,0],h=>assert.equal(h.tile,IRON_SASH)],
  ['Apt West Fl 2 curved balcony top',aptMesh,[89.0,ab+5.5,294.25],[0,-1,0],h=>{assert.equal(h.tile,CUT_STONE);assert(h.normal.y>.9,'ny='+h.normal.y)}],
  ['Apt West Fl 2 curved balcony soffit',aptMesh,[89.0,ab+3.8,294.25],[0,1,0],h=>{assert.equal(h.tile,CUT_STONE);assert(h.normal.y<-.9,'ny='+h.normal.y)}],
  ['Apt West 2-story gable lunette',aptMesh,[84,ab+21.8,294.65],[1,0,0],h=>assert.equal(h.tile,IRON_SASH)],
  ['Apt South-West storefront',aptMesh,[92.45,ab+2.0,312.0],[0,0,-1],h=>assert.equal(h.tile,IRON_SASH)],
  ['Apt South-East recessed door',aptMesh,[138.0,ab+1.0,312.0],[0,0,-1],h=>assert(h.tile===GLASS||h.tile===ENAMEL,'got tile '+h.tile)],
  ['Apt South bay Fl 2 balcony top',aptMesh,[108.2,ab+5.5,307.45],[0,-1,0],h=>{assert.equal(h.tile,CUT_STONE);assert(h.normal.y>.9,'ny='+h.normal.y)}],
  ['Chapel West center oak door',chapMesh,[85.0,cb+1.5,272.85],[1,0,0],h=>assert(h.tile===OAK||h.tile===ENAMEL,'got tile '+h.tile)],
  ['Chapel West monumental nave window',chapMesh,[85.0,cb+6.5,273.2],[1,0,0],h=>assert.equal(h.tile,LEADED)],
];
for(const [name,mesh,origin,dir,verify] of checks){
  const h=frontHit(mesh,origin,dir);
  try{verify(h)}catch(err){throw new Error(name+': '+err.message)}
}
aptMesh.geometry.dispose();
chapMesh.geometry.dispose();

// Cross-LOD FrontSide visibility & zero-miss checks matching PR #265 review rays.
function castFace(mesh,b,faceIdx,u,yRel){
  const tmp=new Batch();
  facade(tmp,b,world,faceIdx);
  const p0=tmp.point(u,yRel,4),p1=tmp.point(u,yRel,-3);
  ray.set(new T.Vector3(...p0),new T.Vector3(p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]).normalize());
  ray.far=7;
  const hit=ray.intersectObject(mesh,false)[0];
  if(!hit)return null;
  return {tile:mesh.geometry.attributes.tile.getX(hit.face.a),z:4-hit.distance};
}

let crossLodRays=0;
for(let lod=0;lod<3;lod++){
  const am=new Batch();building(am,aptB,world,lod);const aMesh=am.mesh(frontMat);
  const aptExpect=[
    [9.58,1.50,h=>assert(lod<2?h.tile===ENAMEL:h.tile===IRON_SASH||h.tile===ENAMEL,'got '+h.tile)],
    [5.22,1.32,h=>assert.equal(h.tile,IRON_SASH)],
    [7.07,3.96,h=>assert(lod<2?h.tile===IRON_SASH:h.tile===CUT_STONE||h.tile===IRON_SASH,'got '+h.tile)],
    [11.4,3.94,h=>assert(lod<2?h.tile===IRON_SASH:h.tile===CUT_STONE||h.tile===IRON_SASH,'got '+h.tile)],
    [11.4,1.50,h=>assert(lod===0?h.tile===0||h.tile===GLASS||h.tile===ENAMEL:h.tile===IRON_SASH,'got '+h.tile)],
    [11.0,1.50,h=>assert(lod===0?h.tile===GLASS:h.tile===IRON_SASH,'got '+h.tile)],
    [11.4,2.45,h=>assert(lod===0?h.tile===ENAMEL||h.tile===IRON_SASH:h.tile===IRON_SASH,'got '+h.tile)],
  ];
  if(lod<2)aptExpect.push([11.4,2.88,h=>assert(h.tile===LETTERS||h.tile===ENAMEL,'got '+h.tile)]);
  for(const [u,y,check] of aptExpect){
    const h=castFace(aMesh,aptB,0,u,y);
    assert(h,`Apt LOD ${lod} face 0 (${u},${y}) missed`);
    try{check(h)}catch(err){throw new Error(`Apt LOD ${lod} face 0 (${u},${y}): ${err.message}`)}
    crossLodRays++;
  }
  // Dense zero-miss sweep on Apt West ground arcade, SE alcove, and South bay tower upper floors.
  for(const [fIdx,u0,u1,y0,y1] of [
    [0,0.08,14.02,0.1,4.5],
    [10,11.6,13.9,0.1,3.1],
    [12,0.08,5.02,13.6,22.5],
    [16,0.08,4.92,13.6,22.5],
  ]){
    const tmp=new Batch();const f=facade(tmp,aptB,world,fIdx);
    for(let u=u0;u<=u1;u+=0.2){
      const g=f.level(u);
      for(let y=Math.max(g+0.05,y0);y<=y1;y+=0.2){
        assert(castFace(aMesh,aptB,fIdx,u,y),`Apt LOD ${lod} face ${fIdx} (${u.toFixed(2)},${y.toFixed(2)}) missed`);
      }
    }
  }
  aMesh.geometry.dispose();

  const cm=new Batch();building(cm,chapB,world,lod);const cMesh=cm.mesh(frontMat);
  const fLen=fIdx=>{const t=new Batch();return facade(t,chapB,world,fIdx).len};
  const chapExpect=[
    [13,4.45,8.24,LEADED,'west nave pointed head'],
    [13,4.54,1.50,OAK,'west oak door'],
    [13,4.15,2.75,OAK,'west oak door pointed head center'],
    [13,4.35,2.75,OAK,'west oak door pointed head right'],
    [13,1.38,1.50,LEADED,'west left arcade glass'],
    [13,1.38,2.70,LEADED,'west left arcade pointed head'],
    [13,6.92,1.50,LEADED,'west right arcade glass'],
    [13,6.92,2.70,LEADED,'west right arcade pointed head'],
    [4,fLen(4)/2,8.6,LEADED,'north gable big lancet head'],
    [4,fLen(4)/2,2.0,LEADED,'north gable low lancet head'],
    [3,fLen(3)*0.82,7.2,LEADED,'west wing lancet head'],
    [7,fLen(7)/2,8.0,LEADED,'east apse lancet head'],
  ];
  for(let k=0;k<5;k++){
    chapExpect.push([10,fLen(10)*(k+.5)/5,8.0,LEADED,`south nave lancet ${k} head`]);
    chapExpect.push([5,fLen(5)*(k+.5)/5,7.8,LEADED,`east wing lancet ${k} head`]);
  }
  for(const [fIdx,u,y,want,label] of chapExpect){
    const h=castFace(cMesh,chapB,fIdx,u,y);
    assert(h,`Chapel LOD ${lod} ${label} missed`);
    assert.equal(h.tile,want,`Chapel LOD ${lod} ${label}: got tile ${h.tile}, want ${want}`);
    crossLodRays++;
  }
  // Dense zero-miss sweep across all chapel facade bays (0..NAVE_EAVE).
  const nChapFaces=chapB[6][0].length/2;
  for(let fIdx=0;fIdx<nChapFaces;fIdx++){
    const tmp=new Batch();const f=facade(tmp,chapB,world,fIdx);
    for(let u=0.08;u<f.len-0.08;u+=0.25){
      const g=f.level(u);
      for(let y=Math.max(g+0.05,0.1);y<=10.3;y+=0.25){
        assert(castFace(cMesh,chapB,fIdx,u,y),`Chapel LOD ${lod} face ${fIdx} (${u.toFixed(2)},${y.toFixed(2)}) missed`);
      }
    }
  }
  cMesh.geometry.dispose();
}
frontMat.dispose();
console.log('Pres House verified:',summary,'frontSideRays:',checks.length,'crossLodRays:',crossLodRays);
