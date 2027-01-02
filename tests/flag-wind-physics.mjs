// Run with: node tests/flag-wind-physics.mjs
// Verifies unified wind-driven cloth wave physics across all campus flags,
// pennants, banners, and bunting on both WebGL 2 and WebGPU shader paths.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {capitolDetail} from '../src/capitol-detail.js';
import {renderProps} from '../src/street.js';
import {WinterLake} from '../src/winter-lake.js';
import {objVert,Light} from '../src/light.js';
import {surfaceWGSL} from '../src/native-surface.js';
import {sceneWGSL} from '../src/native-shader.js';
import {
  US_FLAG_TILE,LAMP_BANNER_TILE,CLOTH_FLAG_TILE,CLOTH_HANGING_TILE,
  CAMPUS_FLAGS,evaluateFlagCloth
} from '../src/flag-cloth.js';

const load=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const rawHeight=load('height');
const heights=new Int16Array(rawHeight.buffer,rawHeight.byteOffset,rawHeight.byteLength/2);
const world=new Campus(JSON.parse(load('campus')),heights);
const hilldaleWorld=new Campus(JSON.parse(load('campus')),heights,new Uint8Array(load('backdrop')),JSON.parse(load('hilldale')));

const dist3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

function verifyBatchCloth(batch,tilePredicate,label,{minVerts=40,allowDroopAtHoist=false}={}){
  const verts=[];
  for(let i=0;i<batch.tile.length;i++){
    if(tilePredicate(batch.tile[i]))verts.push(i);
  }
  assert(verts.length>=minVerts,`${label}: expected >=${minVerts} cloth vertices, got ${verts.length}`);
  let hoistCount=0,flyCount=0,maxHoistDisp=0,maxFlyDisp=0,maxFlyDelta=0,maxNormalDelta=0;
  const wind=[0.875,0.485,1.0];
  for(const i of verts){
    const p=[batch.pos[i*3],batch.pos[i*3+1],batch.pos[i*3+2]];
    const n=[batch.ns[i*3],batch.ns[i*3+1],batch.ns[i*3+2]];
    const uv=[batch.uv[i*2],batch.uv[i*2+1]];
    const tile=batch.tile[i];
    const r0=evaluateFlagCloth(p,n,tile,uv,0,wind);
    const r1=evaluateFlagCloth(p,n,tile,uv,1.2,wind);
    assert(r0.p.every(Number.isFinite)&&r1.p.every(Number.isFinite),`${label}: finite position`);
    assert(Math.abs(Math.hypot(...r1.n)-1)<1e-5,`${label}: unit perturbed normal`);
    if(uv[0]<=1e-4){
      hoistCount++;
      const d0=dist3(p,r0.p),d1=dist3(p,r1.p);
      maxHoistDisp=Math.max(maxHoistDisp,d0,d1);
    }
    if(Math.abs(tile-LAMP_BANNER_TILE)<.2){
      // Lamp banner peaks near center (u=0.5, v=0.5)
      if(uv[0]>.3&&uv[0]<.7&&uv[1]>.3&&uv[1]<.7){
        flyCount++;
        maxFlyDisp=Math.max(maxFlyDisp,dist3(p,r0.p),dist3(p,r1.p));
        maxFlyDelta=Math.max(maxFlyDelta,dist3(r0.p,r1.p));
        maxNormalDelta=Math.max(maxNormalDelta,dist3(r0.n,r1.n));
      }
    }else if(uv[0]>=1-1e-4){
      flyCount++;
      maxFlyDisp=Math.max(maxFlyDisp,dist3(p,r0.p),dist3(p,r1.p));
      maxFlyDelta=Math.max(maxFlyDelta,dist3(r0.p,r1.p));
      maxNormalDelta=Math.max(maxNormalDelta,dist3(r0.n,r1.n));
    }
  }
  assert(hoistCount>0,`${label}: missing hoist vertices (u=0)`);
  assert(flyCount>0,`${label}: missing fly vertices`);
  if(!allowDroopAtHoist)assert.equal(maxHoistDisp,0,`${label}: hoist must remain strictly pinned (got ${maxHoistDisp})`);
  assert(maxFlyDisp>0.015,`${label}: fly displacement too small (${maxFlyDisp})`);
  assert(maxFlyDelta>0.015,`${label}: fly motion between t=0 and t=1.2s too small (${maxFlyDelta})`);
  assert(maxNormalDelta>0.015,`${label}: dynamic normal change too small (${maxNormalDelta})`);
  return {verts:verts.length,hoistCount,flyCount,maxFlyDisp:+maxFlyDisp.toFixed(4),maxFlyDelta:+maxFlyDelta.toFixed(4)};
}

test('cloth physics pins hoist edge, moves fly edge over time, perturbs normals, and respects reduced motion',()=>{
  const wind=[0.875,0.485,1.0];
  const calm=[0,0,0];
  for(const tile of [US_FLAG_TILE,CLOTH_FLAG_TILE,CLOTH_HANGING_TILE]){
    for(const t of [0,0.6,1.2,3.7]){
      const pinned=evaluateFlagCloth([10,25,-5],[0,0,1],tile,[0,0.5],t,wind);
      assert.deepEqual(pinned.p,[10,25,-5],`tile ${tile} must have zero displacement at u=0, t=${t}`);
    }
    const f0=evaluateFlagCloth([13,25,-5],[0,0,1],tile,[1,0.5],0,wind);
    const f1=evaluateFlagCloth([13,25,-5],[0,0,1],tile,[1,0.5],1.2,wind);
    assert(dist3(f0.p,f1.p)>0.05,`tile ${tile} fly edge moves smoothly over time`);
    assert(dist3(f0.n,f1.n)>0.05,`tile ${tile} analytical normal tilts with wave folds`);
    const r0=evaluateFlagCloth([13,25,-5],[0,0,1],tile,[1,0.5],0,calm);
    const r1=evaluateFlagCloth([13,25,-5],[0,0,1],tile,[1,0.5],1.2,calm);
    assert.deepEqual(r0.p,r1.p,`tile ${tile} respects reduced-motion (wind.z=0)`);
  }
  // Double-clamped lamp banner: strictly pinned along all 4 clamped borders.
  for(const uv of [[0,.5],[1,.5],[.5,0],[.5,1]]){
    const res=evaluateFlagCloth([1,3,0],[0,0,1],LAMP_BANNER_TILE,uv,1.2,wind);
    assert(dist3([1,3,0],res.p)<1e-12,`lamp banner pinned at uv=${uv}`);
  }
  const b0=evaluateFlagCloth([1,3,0],[0,0,1],LAMP_BANNER_TILE,[.5,.5],.35,wind);
  const b1=evaluateFlagCloth([1,3,0],[0,0,1],LAMP_BANNER_TILE,[.5,.5],1.05,wind);
  assert(dist3(b0.p,b1.p)>0.04,'lamp banner center billows cleanly in breeze');
});

test('Bascom Hall rooftop US flag is subdivided and wind-animated',()=>{
  const bascom=world.buildings.find(b=>b[0]===-17672451);
  assert(bascom,'Bascom Hall missing');
  const m=new Batch();
  building(m,bascom,world,0);
  verifyBatchCloth(m,t=>t===US_FLAG_TILE,'Bascom Hall US flag',{minVerts:150});
});

test('Wisconsin State Capitol US flag and Wisconsin State flag are both subdivided and wind-animated',()=>{
  const m=new Batch();
  capitolDetail(m,0,world);
  verifyBatchCloth(m,t=>t===US_FLAG_TILE,'Capitol US flag',{minVerts:150});
  verifyBatchCloth(m,t=>t===CLOTH_FLAG_TILE,'Capitol Wisconsin State flag',{minVerts:150});
});

test('Campus street flagpoles (8 OSM poles) and street-lamp banners are subdivided and wind-animated',()=>{
  const poles=world.props.filter(p=>p[0]==='flagpole');
  assert.equal(poles.length,8,'expected 8 OSM flagpoles in campus.gz');
  const items=poles.map(([,x,z],i)=>({kind:'flagpole',x,y:world.altitude(x,z),z,a:0.506,seed:i+1,side:0}));
  items.push({kind:'street_lamp',x:12,y:world.altitude(12,114),z:114,a:0,seed:99,side:1});
  const mesh=renderProps(items,new T.MeshBasicMaterial(),0,world,false,null);
  assert(mesh,'renderProps returned null');
  const g=mesh.geometry;
  const batch={
    pos:g.attributes.position.array,
    ns:g.attributes.normal.array,
    uv:g.attributes.uv.array,
    tile:g.attributes.tile.array,
  };
  verifyBatchCloth(batch,t=>t===US_FLAG_TILE,'Campus street flagpoles (8)',{minVerts:8*150});
  verifyBatchCloth(batch,t=>t===LAMP_BANNER_TILE,'Campus street-lamp banners',{minVerts:80});
  mesh.geometry.dispose();
});

test('Memorial Union angled entrance pennants and upper Terrace sunburst banners are wind-animated',()=>{
  const union=world.buildings.find(b=>b[0]===-19355831);
  assert(union,'Memorial Union missing');
  const m=new Batch();
  building(m,union,world,0);
  verifyBatchCloth(m,t=>t===CLOTH_HANGING_TILE,'Memorial Union pennants & Terrace banners',{minVerts:500});
});

test('Kohl Center 12 plaza banners are wind-animated',()=>{
  const kohl=world.buildings.find(b=>b[1]==='Kohl Center'||b[0]===37723772||b[0]===-19355832)||
    world.buildings.find(b=>{const r=b[6]?.[0];return r&&Math.hypot(r[0]-265,r[1]-840)<180});
  assert(kohl,'Kohl Center missing');
  const m=new Batch();
  building(m,kohl,world,0);
  verifyBatchCloth(m,t=>t===CLOTH_HANGING_TILE,'Kohl Center plaza banners',{minVerts:400});
});

test('Hilldale McDonald\'s flagpole US flag is subdivided and wind-animated',()=>{
  const mcd=hilldaleWorld.buildings.find(b=>{
    const r=b[6]?.[0];
    return r&&Math.hypot(r[0]+4469,r[1]-151)<45
  });
  assert(mcd,'Hilldale McDonald\'s building missing');
  const m=new Batch();
  building(m,mcd,hilldaleWorld,0);
  verifyBatchCloth(m,t=>t===US_FLAG_TILE,'Hilldale McDonald\'s US flag',{minVerts:130});
});

test('Winter Carnival overhead bunting flags are subdivided and wind-animated',()=>{
  const scene=new T.Scene();
  const solid=new T.MeshBasicMaterial();
  const wl=new WinterLake(scene,world,{solid,u:{}});
  const carnival=wl.group.children.find(c=>c.name==='Winter Carnival plaza');
  assert(carnival,'Winter Carnival plaza mesh missing');
  const g=carnival.geometry;
  const batch={
    pos:g.attributes.position.array,
    ns:g.attributes.normal.array,
    uv:g.attributes.uv.array,
    tile:g.attributes.tile.array,
  };
  verifyBatchCloth(batch,t=>t===CLOTH_HANGING_TILE,'Winter Carnival bunting',{minVerts:600});
  wl.dispose();
});

test('WebGL 2 and WebGPU shaders expose unified cloth physics across all flag surface kinds',()=>{
  assert(CAMPUS_FLAGS.length>=10,'flag registry complete');
  // WebGL 2 objVert (inherited by light.solid, facadeMaterial, distantFacade, life-enamel)
  assert(objVert.includes('uniform vec3 plantWind;'),'WebGL 2 objVert declares plantWind');
  assert(objVert.includes('flagClothDeform('),'WebGL 2 objVert invokes flagClothDeform');
  // WebGPU native-surface.js & native-shader.js
  assert(surfaceWGSL.includes('fn flagClothPoint('),'WebGPU surfaceWGSL defines flagClothPoint');
  assert(sceneWGSL.includes('(kind==0.||kind==12.||kind==28.)')&&sceneWGSL.includes('flagClothPoint('),
    'WebGPU sceneVertex applies flagClothPoint to solid (0), landmarks/buildings (12), and street furnishings (28)');
  assert(surfaceWGSL.includes('id==21||id== -62'),'WebGPU fragment shader supports both US flag (21) and cloth flag (-62)');
  assert(typeof Light==='function','Light exported cleanly');
});
