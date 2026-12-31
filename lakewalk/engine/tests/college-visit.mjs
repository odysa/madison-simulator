// Exercise the actual visit and its resources without a GPU. Node only
// substitutes WebP dimensions for the browser's decoded image elements.
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {createCollege} from '../src/college-visit.js';
import {local,pose,angle,floor} from '../src/college-plan.js';
import {mat} from '../src/college-frame.js';
import {swim} from '../src/waterfront.js';
import {campus} from './college-access.mjs';
import {shots} from './college-bake.mjs';

const world=campus(),scene=new T.Scene();
const borrowed=new T.Texture(),slot={value:borrowed};
let stale=false;
borrowed.addEventListener('dispose',()=>{stale=true});
const light={u:{skyDome:slot,palette:slot,sun:{value:new T.Vector3(.654203,.601815,.458079)}},
  crowns:{uniforms:{crowns:slot,modelInfo:{value:Array.from({length:16},()=>new T.Vector3())}}}};
const loader=T.TextureLoader.prototype,load=loader.loadAsync;
const bundle=globalThis.MENDOTA_FILES;
const primary='inside/hcw-prints.webp',key='data:image/webp,test';
let interrupted=false,invalid=false,loaded=0,released=0;
loader.loadAsync=async url=>{
  const path=url===key?'./'+primary:url;
  assert.match(path,/^\.\/inside\/hcw-(?:matter|sun|light|probes|volumes|prints)\.webp$/);
  if(interrupted&&path.includes('probes'))throw Error('Interrupted transfer');
  const data=readFileSync(new URL('../public/'+path,import.meta.url));
  assert.equal(data.toString('ascii',8,12),'WEBP');
  const type=data.toString('ascii',12,16);
  const width=type==='VP8X'?1+data.readUIntLE(24,3):type==='VP8L'?1+(data.readUInt32LE(21)&16383):data.readUInt16LE(26)&16383;
  const height=type==='VP8X'?1+data.readUIntLE(27,3):type==='VP8L'?1+((data.readUInt32LE(21)>>>14)&16383):data.readUInt16LE(28)&16383;
  const t=new T.Texture({width:invalid&&path.includes('light')?31:width,height});
  t.addEventListener('dispose',()=>released++);
  loaded++;
  return t
};

function culling(visit,hall,outside){
  const lens=new T.PerspectiveCamera(64,1.7,.055,730),ray=new T.Raycaster();
  let hidden=0,panes=0,pages=0,culled=0;
  const points=[...shots,...[
    ['approach',.33,25.724,180],['cup',33.89,8.61,298],['westExit',-17.13,18.683,89],
    ['daylight',0,1.228,1],['bay',-36.8,48.35,260],['centerHall',20.681,18.312,268],
    ['vestibule',.6,30.996,171],['dark',-35.5,22.94,179],
    ['return',13,19.16,0],['wall',-21.52,9.33,90],['floor',24.45,9.145,270,-72],
    ['end',-36.8,48.35,88],['menu',33.688,45.519,180],['hall',-13.5,19.13,0]
  ]];
  for(const [id,x,z,yaw,pitch=0] of points){
    const p=pose(x,z,yaw,pitch);
    assert(!visit.blocked(p.x,p.z,.224),'Test camera is in furniture at '+id);
    lens.position.set(p.x,floor+1.65,p.z);
    lens.rotation.set(p.pitch*Math.PI/180,-p.yaw*Math.PI/180,0,'YXZ');
    visit.tick(.835,.025,lens);
    assert(visit.visibleAt(p.x,p.z));
    culled+=visit.staff.filter(t=>!visit.visibleAt(t.x,t.z)).length;
    hidden+=+!outside.visible;
    pages+=hall.children.filter(o=>o.visible).length;
    // Unlike rendering, the raycaster visits hidden meshes as well.
    // Ignore interior glass when following a line to an exterior pane.
    for(const [u,v] of [[0,0],[.79,.59],[-.77,-.51],[-.83,.37],[.56,-.17]]){
      ray.setFromCamera({x:u,y:v},lens);
      let closed=false;
      for(const hit of ray.intersectObjects(hall.children,false)){
        const mesh=hit.object;
        const code=mesh.geometry.attributes.coat.array[hit.face.a*4+3];
        assert(mesh.visible,mesh.name+' culled at '+id);
        if(code===mat.inner)continue;
        if(code===mat.pane){
          assert(outside.visible,'Missing exterior at '+id);
          panes++
        }
        closed=true;
        break
      }
      assert(closed,'Open room at '+id)
    }
  }
  assert(culled>4&&hidden>=6&&panes>=8,JSON.stringify({culled,hidden,panes}));
  assert(pages/points.length<19);
  console.log({frames:points.length,meanPages:+(pages/points.length).toFixed(2),panes,hidden,culled})
}

async function trial(compact){
  const then=performance.now();
  light.afternoon=compact;
  const oldPiers=JSON.stringify(world.piers),oldTrees=JSON.stringify(world.trees);
  const room=await createCollege({scene,world,compact,light});
  const ms=Math.round(performance.now()-then);
  assert.equal(scene.children.length,1);
  assert.equal(room.exits.length,1);
  assert.deepEqual(room.staff.map(t=>t.room),['open-book','checkout']);
  assert.deepEqual(room.counters.map(t=>t.id),['open-book']);
  assert.equal(room.counters[0].id,'open-book');
  assert.equal(room.seats.length,184);
  const root=scene.children[0];
  root.updateMatrixWorld(true);
  const [hall,outside]=root.children;
  assert.equal(hall.rotation.y,-angle);
  const {x,z}=room.spawn,[u,v]=local(x,z);
  assert(hall.localToWorld(new T.Vector3(u,0,v)).distanceTo(new T.Vector3(x,floor,z))<.000001);
  const geometry=new Set(),materials=new Set();
  let triangles=0,bytes=0;
  root.traverse(mesh=>{
    if(!mesh.geometry)return;
    const g=mesh.geometry;
    geometry.add(g);materials.add(mesh.material);
    triangles+=g.index.count/3;
    bytes+=g.index.array.byteLength;
    for(const a of Object.values(g.attributes)){
      if(!a.array.every(Number.isFinite))assert.fail('Bad vertex in '+mesh.name);
      bytes+=a.array.byteLength
    }
  });
  assert(geometry.size<44&&materials.size<=7&&triangles<324000&&bytes<33554432);
  assert(outside.getObjectByName('College Library · October foliage'));
  const courtyard=outside.getObjectByName('College Library · court');
  // The gallery overhang ends at the door side of the courtyard.
  // Check its upper edge, parapet and the clear sky beyond against
  // the local bands of the 2017 Dane County elevation survey.
  const down=new T.Vector3(0,-1,0),ray=new T.Raycaster();
  function roof(x,z){
    const spot=pose(x,z);
    ray.set(new T.Vector3(spot.x,floor+36,spot.z),down);
    return (ray.intersectObject(courtyard,false)[0]?.point.y??floor)-floor
  }
  assert(Math.abs(roof(.845,34.92)-16.62)<.1);
  assert(Math.abs(roof(1.265,36.911)-8.7)<.1);
  assert(Math.abs(roof(-1.863,38.127)-9.66)<.12);
  for(let z=50;z<=61;z++)for(let x=-8;x<=10;x++)assert(roof(x,z)<1.37);
  for(let j=0;j<13;j++){
    const d=3.873*(j+.5)/13,h=2.161*(j+1)/13;
    assert(Math.abs(roof(-8.034,45.752-d)-h)<.012);
    assert(Math.abs(roof(-5.666,41.879+d)-h-2.161)<.012)
  }
  for(const x of [-8.71,-7.27,-5.19]){
    assert(Math.abs(roof(x,46.536)-4.322)<.002);
    assert(Math.abs(roof(x,47.269)-5.362)<.002)
  }
  assert(Math.abs(roof(-8.038,45.752)-5.362)<.002);
  assert(roof(-5.667,45.752)<4.36);
  // The indoor view changes on the very next tick after the dock setting,
  // including when it changes while reading at a lakeside table.
  const sceneMesh=outside.getObjectByName('College Library · landscape');
  const berth=swim.point(2,39.8),land=sceneMesh.geometry;
  ray.set(new T.Vector3(berth[0],floor,berth[1]),down);
  const platform=()=>ray.intersectObject(sceneMesh,false)
    .some(hit=>Math.abs(hit.point.y-swim.level)<.001);
  const fall={...land.drawRange};
  assert(fall.start>0&&!platform());
  world.setPiers(true);
  room.tick(3,.016);
  assert(land===sceneMesh.geometry&&land.drawRange.start===0&&platform());
  assert(land.drawRange.count>fall.count&&land.drawRange.count<land.index.count);
  world.setPiers(false);
  room.tick(3.1,.016);
  assert.deepEqual(land.drawRange,fall);
  assert(!platform());
  const points=courtyard.geometry.attributes.position;
  for(let i=0;i<points.count;i++)if(points.getY(i)>floor&&points.getY(i)<floor+2){
    assert(room.blocked(points.getX(i),points.getZ(i),.211),'Courtyard inside the room')
  }
  const uniforms=hall.children[0].material.uniforms;
  assert.equal(uniforms.late.value,+compact);
  assert.equal(uniforms.illumination.value.generateMipmaps,false);
  assert.equal(uniforms.sunlight.value.minFilter,T.LinearFilter);
  assert.equal(uniforms.prints.value.flipY,false);
  if(compact){
    assert.equal(uniforms.strips.value,null);
    assert(!outside.getObjectByName('College Library · reflections'))
  }else{
    assert(outside.getObjectByName('College Library · reflections'));
    const data=uniforms.strips.value.image.data;
    assert(data.filter(t=>t>40).length>11901);
    culling(room,hall,outside)
  }

  light.afternoon=!compact;
  room.tick(7.18,0);
  assert.equal(uniforms.seconds.value,7.18);
  assert.equal(uniforms.late.value,+!compact);
  assert(hall.children.every(o=>o.visible)&&outside.visible);
  assert(room.staff.every(t=>room.visibleAt(t.x,t.z)));
  // Unique owned textures include the loaded sheets, shadow map,
  // shore profile and, for larger displays, the ceiling reflections.
  const textures=new Set();
  for(const shader of materials)for(const v of Object.values(shader.uniforms))
    if(v?.value?.isTexture&&v.value!==borrowed)textures.add(v.value);
  assert.equal(textures.size,compact?8:9);
  const owned=[...materials,...geometry,...textures];
  let freed=0;
  for(const obj of owned)obj.addEventListener('dispose',()=>freed++);
  room.dispose();room.dispose();
  assert(!room.visibleAt(x,z));
  assert.equal(freed,owned.length);
  assert.equal(released,loaded);
  assert.equal(scene.children.length,0);
  assert.equal(JSON.stringify(world.piers),oldPiers);
  assert.equal(JSON.stringify(world.trees),oldTrees);
  assert(!stale);
  console.log({compact,ms,triangles,meshes:geometry.size,shaders:materials.size,bytes})
}

try{
  await trial(false);
  // The same six sheets may be supplied via the portable bundle.
  globalThis.MENDOTA_FILES={[primary]:key};
  await trial(true);
  interrupted=true;
  await assert.rejects(createCollege({scene,world,light}),/Interrupted transfer/);
  interrupted=false;
  invalid=true;
  await assert.rejects(createCollege({scene,world,light}),/sheet has changed/);
  assert.equal(scene.children.length,0);
  assert.equal(loaded,released);
  assert(!stale);
  console.log('Checked release after interruption, bad asset dimensions and repeated visits.')
}finally{
  loader.loadAsync=load;
  if(bundle)globalThis.MENDOTA_FILES=bundle;
  else delete globalThis.MENDOTA_FILES
}
