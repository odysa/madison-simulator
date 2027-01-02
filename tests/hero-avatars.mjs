import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {
  parseHeroGLB,
  heroKeyForCharacter,
  heroPalette,
  selectHeroAsset,
  HERO_LOD_ENTER,
  HERO_LOD_EXIT
} from '../src/hero-avatars.js';
import {CHARACTERS} from '../src/characters.js';
import {Visitor} from '../src/life-visitor.js';
import {People} from '../src/people.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {Company} from '../src/room-avatars.js';
import {writeVisitor,visitorWGSL} from '../src/native-visitors.js';
import {textureWidth} from '../src/ray-bvh.js';
import {MovingField,motionRows,refitPeople} from '../src/ray-people.js';
import {motionRefitter} from '../src/motion-kernel.js';
import {pavement} from '../src/walk-bridge.js';
import {cloth as badmintonCloth} from '../src/badminton-figure.js';
import {sourceManifest} from '../scripts/package.mjs';

const PAIRED={m06:'m06',m17:'m17',m20:'m20',f04:'f04',f05:'f05',f09:'f09',m07:'m07',m09:'m09',f14:'hero-f',m04:'m04',m16:'hero-m',f07:'f07',m11:'m11'};
const HERO_FILES=Object.values(PAIRED);
const heroes=new Map();

for(const id of HERO_FILES){
  const raw=readFileSync(new URL(`../public/art/hero-avatars/${id}.glb`,import.meta.url));
  const parsed=parseHeroGLB(raw);
  assert.equal(parsed.id,id);
  assert.equal(parsed.hero,true);
  assert.equal(parsed.opacity,true);
  assert(parsed.albedoSlice.bytes.byteLength>100000,'albedo WebP missing');
  assert(parsed.surfaceSlice.bytes.byteLength>50000,'surface WebP missing');
  assert.equal(Buffer.from(parsed.albedoSlice.bytes.subarray(8,12)).toString('ascii'),'WEBP');
  assert.equal(Buffer.from(parsed.surfaceSlice.bytes.subarray(8,12)).toString('ascii'),'WEBP');

  const {joints,geometry}=parsed;
  assert(joints['R Thigh'][0]<0&&joints['L Thigh'][0]>0,'handedness');
  assert(joints.Head[1]>1.35&&joints.Head[1]<1.85,'head height');
  for(const side of ['L','R'])for(const bone of ['Thigh','Calf','Foot','Toe0','UpperArm','Forearm','Hand','Finger1','Finger2','Finger4']){
    assert(joints[`${side} ${bone}`]?.every(Number.isFinite),`missing joint ${side} ${bone}`);
  }

  const {position:p,normal:n,uv,region,jointIds:j,weights:w,mimic:m}=geometry.attributes;
  assert(p.count>10000&&p.count<65535,'hero vertex budget');
  assert(geometry.index.count/3>22000,'hero triangle fidelity');
  assert(geometry.index.array.every(idx=>idx<p.count),'valid index range');

  const regions=new Set();
  const usedJoints=new Set();
  let minY=Infinity,maxY=-Infinity,faceVerts=0,hairVerts=0,clothSheenVerts=0,shoeVerts=0,skinVerts=0;
  for(let i=0;i<p.count;i++){
    const sum=w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i);
    assert(Math.abs(sum-1)<1e-3,`skin weights must sum to 1 (got ${sum})`);
    for(let k=0;k<4;k++)if(w.getComponent(i,k)>0)usedJoints.add(j.getComponent(i,k));
    const nLen=Math.hypot(n.getX(i),n.getY(i),n.getZ(i));
    assert(Math.abs(nLen-1)<.02,`normal length ${nLen}`);
    const y=p.getY(i);
    minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    const r=region.getX(i);
    regions.add(r);
    if(r===1)faceVerts++;
    if(r===2)hairVerts++;
    if(r===0&&m.getY(i)>.4)clothSheenVerts++;
    if(r===0&&m.getZ(i)>.9)shoeVerts++;
    if(r===0&&m.getW(i)>.3&&m.getW(i)<.5)skinVerts++;
  }
  assert.equal(usedJoints.size,15,'all 15 rig channels used');
  assert.equal(regions.size,3,'body, head, and hair regions present');
  assert(Math.abs(minY)<.005,`feet grounded at y=0 (got ${minY})`);
  assert(maxY>1.58&&maxY<1.95,`realistic student height (${maxY})`);
  assert(faceVerts>=400,`face vertices (${faceVerts})`);
  // Single-shell capped profiles cover most of the scalp with cloth headwear.
  assert(hairVerts>=((id==='m17'||id==='m06')?100:400),`hair vertices (${hairVerts})`);
  assert(clothSheenVerts>2000,`cloth sheen vertices (${clothSheenVerts})`);
  assert(shoeVerts>500,`footwear vertices (${shoeVerts})`);
  assert(skinVerts>400,`exposed hand/neck skin vertices (${skinVerts})`);

  // Verify Visitor rig & material creation + writeVisitor hero flag (2) + per-character tint uniforms
  const charId=Object.keys(PAIRED).find(key=>PAIRED[key]===id);
  const mockActor={
    style:CHARACTERS.find(ch=>ch.id===charId).style,
    character:charId,
    scale:1,
    idle:true,
    u:{
      alpha:{value:1},
      expression:{value:new T.Vector2(0,.2)},
      focus:{value:new T.Vector4(0,0,0,0)},
      motion:{value:new T.Vector4(0,0,0,0)}
    }
  };
  const visitor=new Visitor({...parsed,map:new T.Texture(),detail:new T.Texture()},mockActor);
  assert.equal(visitor.shader.defines.HERO_VISITOR,1,'HERO_VISITOR shader define set');
  const pal=heroPalette(charId);
  assert.deepEqual(visitor.shader.uniforms.heroUpper.value.toArray().map(v=>+v.toFixed(3)),pal.upper.map(v=>+v.toFixed(3)));
  assert.deepEqual(visitor.shader.uniforms.heroHair.value.toArray().map(v=>+v.toFixed(3)),pal.hair.map(v=>+v.toFixed(3)));
  assert.deepEqual(visitor.shader.uniforms.heroSkin.value.toArray().map(v=>+v.toFixed(3)),pal.skin.map(v=>+v.toFixed(3)));
  const fakeRenderer={bones:0,skin:new Float32Array(1024)};
  const data=new Float32Array(64);
  assert.equal(writeVisitor(fakeRenderer,data,0,visitor.shader),true);
  assert.equal(data[26],2,'writeVisitor marks hero mode=2 in extra.z');
  assert(Math.abs(fakeRenderer.skin[0]-pal.upper[0])<1e-5,'writeVisitor encodes heroUpper in slot 0');
  assert(Math.abs(fakeRenderer.skin[28]-pal.skin[0])<1e-5,'writeVisitor encodes heroSkin in slot+1[3]');
  visitor.shader.dispose();
  heroes.set(id,{...parsed,map:new T.Texture(),detail:new T.Texture()});
  console.log(`OK ${id}: ${p.count} verts, ${geometry.index.count/3} tris, ${(raw.byteLength/1024).toFixed(0)} KB, height=${maxY.toFixed(3)}m`);
}

// (a) Verify offline packaging: .glb MIME registration in standalone.mjs and public manifest inclusion in package.mjs
const standaloneSrc=readFileSync(new URL('../scripts/standalone.mjs',import.meta.url),'utf8');
assert(standaloneSrc.includes("'.glb':'model/gltf-binary'"),'standalone.mjs must register .glb MIME type');
const manifest=sourceManifest();
for(const id of HERO_FILES)assert(manifest.includes(`public/art/hero-avatars/${id}.glb`),`${id} close model must work offline`);
const crowdModels=new Map();
for(const [character,nearKey] of Object.entries(PAIRED)){
  const path=`public/art/hero-avatars/${character}-low.glb`;
  assert(manifest.includes(path),`${character} crowd model must work offline`);
  const low=parseHeroGLB(readFileSync(new URL('../'+path,import.meta.url)));
  assert.deepEqual(low.joints,heroes.get(nearKey).joints,`${character} uses the same bind points in both levels`);
  assert(low.triangles>1500&&low.triangles<=2700,`${character} crowd triangle budget`);
  assert(low.byteLength<200*1024,`${character} crowd download budget`);
  assert(low.rayIndices instanceof Uint16Array&&low.rayIndices.length%3===0);
  assert(low.rayIndices.length>=1500*3&&low.rayIndices.length<=2000*3);
  assert(low.rayIndices.every(i=>i<low.geometry.attributes.position.count));
  crowdModels.set(character,{...low,id:character,low:true,map:new T.Texture(),detail:new T.Texture()});
}

// The short sleeve and torso meet in one continuous mesh. A raised arm
// should never pull the shirt at the lower ribs into a triangular flap.
for(const model of [heroes.get('hero-m'),crowdModels.get('m16')]){
  const {position,weights,jointIds}=model.geometry.attributes;
  let samples=0,face=0,sleeves=0;
  for(let i=0;i<position.count;i++){
    const x=Math.abs(position.getX(i)),y=position.getY(i),z=position.getZ(i);
    if(x<.08&&y>1.62&&y<1.78&&z>.04)face++;
    if(x>.14&&y>1.23&&y<1.50&&z>0)sleeves++;
    if(x<.09||x>.15||y<1.13||y>1.33)continue;
    samples++;
    for(let k=0;k<4;k++){
      if([6,7,11,12].includes(jointIds.getComponent(i,k))){
        assert(weights.getComponent(i,k)<(y<=1.26?.01:.23),'m16 upper arm pulls the shirt below the sleeve')
      }
    }
  }
  assert(samples>10,'sample both sides of the shirt');
  assert(face>=200&&sleeves>=260,'retain face and sleeve detail on m16')
}

// (b) Verify distinct per-character hero tint palettes across all CHARACTERS
const seenProfiles=new Set();
for(const ch of CHARACTERS){
  const pal=heroPalette(ch.id);
  const sig=[heroKeyForCharacter(ch.id),...pal.upper,...pal.lower,...pal.hair,...pal.skin].map(v=>typeof v==='number'?v.toFixed(2):v).join(',');
  assert(!seenProfiles.has(sig),`duplicate hero palette for ${ch.id}`);
  seenProfiles.add(sig);
}
assert.equal(seenProfiles.size,CHARACTERS.length,'every character in CHARACTERS has a distinct hero palette');

// (c) Verify Two-Tier LOD routing & hysteresis around 18 m
const lightBase={heroVisitors:heroes};

for(const ch of CHARACTERS)assert.equal(heroKeyForCharacter(ch.id),PAIRED[ch.id]??null,ch.id+' promotion key');
assert.equal(selectHeroAsset(lightBase,'m04',5)?.id,'m04');
assert.equal(selectHeroAsset(lightBase,'f14',HERO_LOD_ENTER-.5,false)?.id,'hero-f');
assert.equal(selectHeroAsset(lightBase,'m16',HERO_LOD_ENTER-.5,false)?.id,'hero-m');
assert.equal(selectHeroAsset(lightBase,'f14',18.0,false),null,'does not promote inside hysteresis band');
assert.equal(selectHeroAsset(lightBase,'f14',18.0,true)?.id,'hero-f','holds hero inside hysteresis band');
assert.equal(selectHeroAsset(lightBase,'f14',HERO_LOD_EXIT+.5,true),null,'demotes to Rocketbox beyond 18.6 m');
assert.equal(selectHeroAsset({},'f14',2.0,false),null,'graceful fallback when hero tier unloaded');
{
  // Profiles without their own pair never borrow another person's body or trigger its download.
  const requested=[];
  const spy=Object.assign(new Map(heroes),{request:key=>requested.push(key)});
  for(const ch of [{id:'unknown'},...CHARACTERS.filter(ch=>!PAIRED[ch.id])]){
    assert.equal(selectHeroAsset({heroVisitors:spy},ch.id,2,false),null,ch.id+' stays on its own assets');
    assert.equal(selectHeroAsset({heroVisitors:spy},ch.id,2,true),null,ch.id+' held state');
  }
  assert.deepEqual(requested,[],'unpaired profiles request no detailed model');
}

// Test the actual packed visitors and both tiers of the new models.
{
  const bytes=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
  const visitors=decodeVisitors(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  for(const [id,asset] of crowdModels)visitors.set(id,asset);
  const scene=new T.Scene();
  const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.6,.6,.5),visitors,heroVisitors:heroes};
  const world={floor:()=>0,walls:[],street:{near:()=>[]},collide:()=>false};
  const game={scene,light,world,settings:{reduce:false},life:{people:new People(scene,world,light)}};
  const company=new Company(game,18);
  const draw=(character,i,mode,d,q)=>company.draw(
    {id:'p'+i,name:'Peer '+i,seat:i,character},
    {mode,x:i*1.2,z:10,y:0,yaw:180,forward:0,side:0,interior:0,character},
    Infinity,2,.016,d,q);
  const updated=[...crowdModels.keys()];
  // The moving ray field uses the same skinned, crowd-sized proxy at both
  // distances. Exercise the candidate filter as well as the two refitters.
  assert(await pavement().ready);
  const kernel=motionRefitter();
  const start=3*textureWidth,height=3+motionRows(5);
  const atlas=()=>new T.DataTexture(new Float32Array(textureWidth*height*4).fill(7),
    textureWidth,height,T.RGBAFormat,T.FloatType);
  for(const d of [20,10]){
    company.begin();
    for(let i=0;i<5;i++)draw(updated[i%updated.length],i,'walk',d,2);
    company.end();
    const active=new Map([...company.records].map(([key,r])=>[key,r.actor]));
    const actors=[...active.values()];
    assert(actors.every(a=>!!a.hero===(d===10)));
    const cpu=atlas(),wasm=atlas(),range=new T.Vector2();
    const js=refitPeople(cpu,range,start,actors,5,[],null,null);
    assert.equal(js.people,5);
    assert(js.rows<=motionRows(5)&&js.faces<=10000);
    let calls=0;
    const rust=refitPeople(wasm,range,start,actors,5,[],null,(...args)=>{
      calls++;
      assert.equal(kernel(...args),true);
      return true
    });
    assert.equal(calls,5);
    assert.deepEqual(rust,js);
    assert(Buffer.from(cpu.image.data.buffer).equals(Buffer.from(wasm.image.data.buffer)));
    const moving=new MovingField();
    const u={rayHeader:{value:new T.Vector2(1,1)},rayMoving:{value:range},rayAtlas:{value:cpu}};
    moving.update({light:{u},life:{people:{active}},camera:new T.PerspectiveCamera()},start,5);
    assert.equal(moving.stats.people,5);
    assert.equal(moving.stats.faces,js.faces);
  }
  for(const [q,cap] of [[2,12],[0,6]]){
    company.begin();
    for(let i=0;i<18;i++)draw(updated[i%updated.length],i,'walk',10,q);
    company.end();
    const actors=[...company.records.values()].map(record=>record.actor);
    assert.equal(actors.filter(actor=>actor.hero).length,cap);
    for(const [i,actor] of actors.entries()){
      const character=updated[i%updated.length];
      const model=i<cap?heroes.get(heroKeyForCharacter(character)):crowdModels.get(character);
      assert.equal(actor.mesh.geometry,model.geometry);
    }
  }
  for(const mode of ['bike','recumbent']){
    // Ride eligible and ineligible profiles of the same style together.
    const riders=[['m16',true],['m04',false],['m11',true],['m06',false],['f09',true],['f04',false],['m07',true],['m20',true],['m17',false]];
    for(const [distance,near] of [[20,false],[18,false],[10,true],[18,true],[20,false]]){
      company.begin();
      for(const [i,[id]] of riders.entries())draw(id,i,mode,distance,1);
      company.end();
      for(const [i,[id,helmet]] of riders.entries()){
        const {actor}=company.records.get('p'+i);
        assert.equal(actor.hero,near&&!!PAIRED[id],id);
        assert.equal(!!actor.visitor.helmet,helmet,id);
        const joints=actor.props.geometry.getAttribute('joint');
        const headVertices=joints.array.filter(joint=>joint===2).length;
        assert.equal(headVertices>0,helmet,id+' accessory geometry');
      }
    }
  }
  // All 13 identities keep the same person at 20 -> 10 -> 20 m. The
  // first twelve switch to close detail and the thirteenth keeps its own compact mesh.
  const people=CHARACTERS.map(ch=>ch.id);
  for(const distance of [20,10,20]){
    company.begin();
    for(const [i,id] of people.entries())draw(id,100+i,'walk',distance,2);
    company.end();
    for(const [i,id] of people.entries()){
      const {actor}=company.records.get('p'+(100+i));
      const near=distance<HERO_LOD_ENTER&&i<12;
      assert.equal(actor.hero,near,`${id} at ${distance} m`);
      if(near)assert.equal(actor.mesh.geometry,heroes.get(PAIRED[id]).geometry,`${id} close mesh`);
      else assert.equal(actor.mesh.geometry,crowdModels.get(id).geometry,`${id} uses its own crowd mesh`);
    }
  }
  // A slow detail download must not change the mesh during a wave.
  const mixed=new T.Matrix4();
  for(const [i,id] of updated.entries()){
    const key=PAIRED[id],hero=heroes.get(key),crowd=crowdModels.get(id);
    const peer={id:'gesture-'+id,name:id,seat:i,character:id};
    const pose={mode:'walk',x:0,z:0,y:0,yaw:180,forward:0,side:0,interior:0,character:id};
    const gesture=(since,time)=>{
      company.begin();
      company.draw(peer,pose,since,time,.016,3,2);
      company.end();
      return company.records.get(peer.id).actor;
    };
    heroes.delete(key);
    assert.equal(gesture(.12,2).source,crowd);
    heroes.set(key,hero);
    assert.equal(gesture(.84,2.72).source,crowd,'detail arrived mid-wave');
    assert.equal(gesture(Infinity,4).source,hero,'detail appears after the wave');
    for(const [asset,library] of [[hero,heroes],[crowd,new Map()]]){
      light.heroVisitors=library;
      // Waving must never pinch the shoulder or elbow on detailed or compact rigs.
      for(let elapsed=.04;elapsed<1.84;elapsed+=.06){
        const waver=gesture(elapsed,5+elapsed);
        assert.equal(waver.source,asset);
        const skin=waver.visitor.pose;
        for(let j=0;j<16;j++)mixed.elements[j]=.5*(skin[1].elements[j]+skin[11].elements[j]);
        assert(mixed.determinant()>.5,`${id} shoulder collapses during wave`);
        for(let j=0;j<16;j++)mixed.elements[j]=.5*(skin[11].elements[j]+skin[12].elements[j]);
        assert(mixed.determinant()>.45,`${id} elbow twists during wave`);
      }
      for(const kind of ['groove','twist','step']){
        peer.dance={kind,started:0};
        const raised=[0,0];
        for(let elapsed=40;elapsed<4800;elapsed+=40){
          peer.dance.started=performance.now()-elapsed;
          const dancer=gesture(Infinity,5+elapsed/1000);
          assert.equal(dancer.source,asset);
          const skin=dancer.visitor.pose;
          const wrists=[];
          for(const upper of [6,11]){
            for(let j=0;j<16;j++)mixed.elements[j]=.5*(skin[1].elements[j]+skin[upper].elements[j]);
            assert(mixed.determinant()>.26,`${id} sleeve collapses during ${kind}`);
            // At the top of Hands Up, an elbow pointing at the camera
            // turns the short sleeve inside out. Measure in torso space
            // so a turn of the dancer or the camera cannot conceal it.
            if(kind==='groove'){
              const arm=dancer.matrices[upper===6?'larm':'rarm'];
              const index=upper===6?0:1;
              const socket=new T.Vector3(...asset.joints[index?'L UpperArm':'R UpperArm']).applyMatrix4(skin[1]);
              const delta=new T.Vector3().setFromMatrixPosition(arm).sub(socket);
              assert(delta.length()<.039,'shoulder separates from torso');
              raised[index]=Math.max(raised[index],delta.y);
              const axis=new T.Vector3(0,1,0).transformDirection(arm)
                .transformDirection(dancer.matrices.body.clone().invert());
              if(axis.y>.25)assert(Math.abs(axis.x)>.57,'elbow rolled inside the sleeve');
            }
            // A deeply folded elbow can pinch even with a stable shoulder.
            for(let j=0;j<16;j++)mixed.elements[j]=.5*(skin[upper].elements[j]+skin[upper+1].elements[j]);
            assert(mixed.determinant()>.5,`${id} forearm twists during ${kind} at ${elapsed} ms`);
            // Check the actual rig's hand pivot on both sides of the cuff.
            const pivot=new T.Vector3(...asset.joints[upper===6?'R Hand':'L Hand']);
            const wrist=pivot.clone().applyMatrix4(skin[upper+1]);
            assert(wrist.distanceTo(pivot.applyMatrix4(skin[upper===6?13:14]))<1e-5,'detached hand');
            const torso=wrist.clone().applyMatrix4(dancer.matrices.body.clone().invert());
            assert(Math.hypot(torso.x,torso.z)>.17,`${id} wrist in torso during ${kind}`);
            wrists.push(wrist);
          }
          assert(wrists[0].distanceTo(wrists[1])>.24,'hands crossing');
        }
        if(kind==='groove')assert(raised.every(y=>y>.025),'both shoulders lift with the arms')
      }
      delete peer.dance;
      gesture(Infinity,10);
    }
    light.heroVisitors=heroes;
  }
  company.dispose();
}

// (e) Verify Cinema WGSL shader exports all 4 shading lobes + hero palette tinting
for(const token of ['visitorCinemaShade','visitorCharlieD','visitorGGX','sssTerm','lobeTRT','heroUpper','heroSkin']){
  assert(visitorWGSL.includes(token),`Missing WGSL cinema token: ${token}`);
}

// (f) Verify Badminton cloth shader flips v on hero texture lookups (matching
// flipY=false GLB uploads), preserves unflipped v for legacy non-hero figures,
// and keeps screen-space UV derivatives on unflipped vMapUv for normal mapping.
{
  const compileBadmintonCloth=asset=>{
    const mat=badmintonCloth(asset,false);
    const shader={
      uniforms:{},
      vertexShader:'#include <common>\n#include <begin_vertex>',
      fragmentShader:'#include <common>\n#include <map_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>'
    };
    mat.onBeforeCompile(shader);
    mat.dispose();
    return shader.fragmentShader;
  };
  const heroFrag=compileBadmintonCloth({id:'m11',hero:true,map:new T.Texture(),detail:new T.Texture()});
  assert(heroFrag.includes('vec2 sheetUV=vec2(vMapUv.x,1.-vMapUv.y);'),'hero badminton cloth must flip v on sheetUV');
  assert(heroFrag.includes('texture2D(map,sheetUV)'),'hero badminton cloth must sample albedo map with sheetUV');
  assert(heroFrag.includes('texture2D(surfaceMap,sheetUV)'),'hero badminton cloth must sample surfaceMap with sheetUV');
  assert(heroFrag.includes('vec2 s0=dFdx(vMapUv),s1=dFdy(vMapUv);'),'hero badminton cloth must keep unflipped vMapUv for normal derivatives');

  const legacyFrag=compileBadmintonCloth({id:'m11',hero:false,map:new T.Texture(),detail:new T.Texture()});
  assert(legacyFrag.includes('vec2 sheetUV=vMapUv;'),'legacy badminton cloth must keep unflipped vMapUv');
  assert(!legacyFrag.includes('1.-vMapUv.y'),'legacy badminton cloth must not flip v');
  assert(legacyFrag.includes('texture2D(map,sheetUV)'),'legacy badminton cloth must sample albedo map with sheetUV');
  assert(legacyFrag.includes('texture2D(surfaceMap,sheetUV)'),'legacy badminton cloth must sample surfaceMap with sheetUV');
  assert(legacyFrag.includes('vec2 s0=dFdx(vMapUv),s1=dFdy(vMapUv);'),'legacy badminton cloth must keep unflipped vMapUv for normal derivatives');
}
console.log('All hero avatar geometry, rig, offline packaging, crowd budget, rider helmets, palette diversity, LOD hysteresis, Badminton cloth UV, and Cinema shader checks passed.');
