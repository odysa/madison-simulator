// Exercise the actual visit and its resources without a GPU. Node only
// substitutes WebP dimensions for the browser's decoded image elements.
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {createCollege} from '../src/college-visit.js';
import {local,pose,angle,floor} from '../src/college-plan.js';
import {upper,storey as rise} from '../src/college-upper-plan.js';
import {stairs,east,line,leaf,stairAt} from '../src/college-stairs-plan.js';
import {mat} from '../src/college-frame.js';
import {swim} from '../src/waterfront.js';
import {campus} from './college-access.mjs';
import {shots} from './college-bake.mjs';
import {shots as upstairs,steps} from './college-upper-bake.mjs';

const world=campus(),scene=new T.Scene();
const borrowed=new T.Texture(),slot={value:borrowed};
let stale=false;
borrowed.addEventListener('dispose',()=>{stale=true});
const light={u:{skyDome:slot,palette:slot,sun:{value:new T.Vector3(.654203,.601815,.458079)}},
  crowns:{uniforms:{crowns:slot,modelInfo:{value:Array.from({length:16},()=>new T.Vector3())}}}};
const loader=T.TextureLoader.prototype,load=loader.loadAsync;
const bundle=globalThis.MENDOTA_FILES;
const primary='inside/hcw-prints.webp',key='data:image/webp,test';
let interrupted='',invalid='',loaded=0,released=0;
loader.loadAsync=async url=>{
  const path=url===key?'./'+primary:url;
  assert.match(path,/^\.\/inside\/hcw-(?:(?:2f-)?(?:sun|light|probes)|matter|volumes|prints)\.webp$/);
  if(interrupted&&path.includes(interrupted))throw Error('Interrupted transfer');
  const data=readFileSync(new URL('../public/'+path,import.meta.url));
  assert.equal(data.toString('ascii',8,12),'WEBP');
  const type=data.toString('ascii',12,16);
  const width=type==='VP8X'?1+data.readUIntLE(24,3):type==='VP8L'?1+(data.readUInt32LE(21)&16383):data.readUInt16LE(26)&16383;
  const height=type==='VP8X'?1+data.readUIntLE(27,3):type==='VP8L'?1+((data.readUInt32LE(21)>>>14)&16383):data.readUInt16LE(28)&16383;
  const t=new T.Texture({width:invalid&&path.includes(invalid)?31:width,height});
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

// The first ride brings three sheets and the second floor's own meshes.
async function secondFloor(room,root,compact){
  const [hall,outside,board,doors]=root.children,near=room.elevators[0];
  assert.equal(root.children.length,4);
  assert.equal(loaded,released+6,'The second floor loads with the first');
  // A dropped or outdated picture leaves everything as it was, twice.
  for(const fault of [()=>{interrupted='2f-sun'},()=>{invalid='2f-light'}]){
    const [had,gone]=[loaded,released];
    fault();
    const error=await room.prepare(upper).catch(e=>e);
    interrupted=invalid='';
    assert.equal(error.notice,'Could not load the second floor. Try again.');
    assert.equal(loaded-had,released-gone);
    assert.equal(root.children.length,4);
    assert(!room.visibleAt(near.x,near.z,upper))
  }
  assert.equal(room.prepare(floor),undefined);
  const before=loaded,trips=[room.prepare(upper),room.prepare(upper)];
  await Promise.all(trips);
  assert.equal(loaded,before+3,'Two riders share one download');
  assert.equal(room.prepare(upper),undefined);
  const storey=root.children[4],windows=outside.getObjectByName('College Library · upper windows');
  assert.equal(storey.name,'College Library · second floor');
  assert.equal(storey.position.y,upper);
  root.updateMatrixWorld(true);

  // Only the floor one stands on is drawn, with its own friends.
  const lens=new T.PerspectiveCamera(64,1.7,.055,730),ray=new T.Raycaster();
  let panes=0,heavy=0,pages=0;
  const stand=(p,y)=>{
    lens.position.set(p.x,y+1.65,p.z);
    lens.rotation.set(p.pitch*Math.PI/180,-p.yaw*Math.PI/180,0,'YXZ');
    room.tick(2,.02,lens)
  };
  // Both renderers know this material. A converted sheet would be too dark.
  for(const o of [board,doors.getObjectByName('Stairs sign')])assert(o.material.isMeshBasicMaterial&&o.material.map.colorSpace===T.NoColorSpace);
  // The board can be read from across room 1193, so it must not pop up.
  stand(pose(-20.5,12.5,171),floor);assert(board.visible);
  for(let i=0;i<2;i++){
    stand(near,floor);
    assert(hall.visible&&board.visible&&!storey.visible&&!windows.visible);
    assert(room.visibleAt(near.x,near.z,floor)&&!room.visibleAt(near.x,near.z,upper));
    stand(near,upper);
    assert(!hall.visible&&!board.visible&&storey.visible&&windows.visible);
    assert(!room.visibleAt(near.x,near.z,floor)&&room.visibleAt(near.x,near.z,upper))
  }
  for(const [id,x,z,yaw,pitch=0] of upstairs){
    const p=pose(x,z,yaw,pitch);
    assert(!room.blocked(p.x,p.z,.224,upper),'Test camera is in furniture at '+id);
    stand(p,upper);
    const drawn=storey.children.filter(o=>o.visible);
    pages+=drawn.length;heavy=Math.max(heavy,drawn.reduce((n,o)=>n+o.geometry.index.count/3,0));
    for(const [u,v] of [[0,0],[.79,.59],[-.77,-.51],[-.83,.37],[.56,-.17],[-.31,.84]]){
      ray.setFromCamera({x:u,y:v},lens);
      let closed=false;
      for(const hit of ray.intersectObjects(storey.children,false)){
        const {coat}=hit.object.geometry.attributes,code=coat.array[hit.face.a*4+3];
        assert(hit.object.visible,hit.object.name+' culled at '+id);
        if([mat.inner,mat.blind,mat.letter,mat.reeded,mat.mesh,mat.kite].includes(code))continue;
        if(code===mat.pane){assert(outside.visible,'Missing exterior at '+id);panes++}
        closed=true;break
      }
      assert(closed,'Open room at '+id)
    }
  }
  inStairs(room,hall,storey,outside,doors,lens,ray);
  console.log({upstairs:upstairs.length,meanPages:+(pages/upstairs.length).toFixed(2),of:storey.children.length,heavy,panes});
  // Forty pages in three rooms and two stairs, a third of them in sight.
  assert(panes>3&&pages/upstairs.length<13&&heavy<110000);
  // Its light follows the same clock and the same time of day.
  const solid=storey.children.find(o=>!o.userData.glass&&o.renderOrder===0).material;
  assert.equal(solid.uniforms.late.value,hall.children[0].material.uniforms.late.value);
  assert.equal(solid.uniforms.seconds.value,2);
  assert.equal(solid.uniforms.specimens.value,hall.children[0].material.uniforms.specimens.value,'Surfaces are shared');
  assert.notEqual(solid.uniforms.illumination.value,hall.children[0].material.uniforms.illumination.value);
  if(compact)assert.equal(solid.uniforms.strips.value,null);
  // Without a camera the whole floor is drawn, and only that floor.
  stand(near,upper);room.tick(3,.02);
  assert(!hall.visible&&!board.visible&&storey.visible&&outside.visible&&storey.children.every(o=>o.visible));
  stand(near,floor);room.tick(3,.02);
  assert(hall.visible&&board.visible&&!storey.visible&&hall.children.every(o=>o.visible))
}

// On the stairs both floors are in reach, each through its own door. No
// page that a line of sight meets may be missing, and little else is drawn.
function inStairs(room,hall,storey,outside,doors,lens,ray){
  const put=(x,y,z,yaw,pitch=0)=>{
    const p=pose(x,z,yaw,pitch);
    lens.position.set(p.x,y,p.z);lens.rotation.set(p.pitch*Math.PI/180,-p.yaw*Math.PI/180,0,'YXZ');
    for(let i=0;i<9;i++)room.tick(2,.1,lens)
  };
  const views=steps.map(([id,x,z,yaw,pitch,y])=>[id,x,upper+y+1.65,z,yaw,pitch]);
  for(const s of stairs){
    const d=east(s,s.down),u=east(s,s.up);
    views.push(['hall door',d,floor+1.65,21.3,180,2],['inside',d,floor+1.65,24.9,0,0],['glance',d+1.3*s.dir,floor+1.65,24.6,-20*s.dir,0],
      ['corridor door',u,upper+1.65,21.2,180,-6],['landing',u,upper+1.65,24.7,0,0],['oblique',u+s.dir,upper+1.65,24.4,-25*s.dir,0],['rail',east(s,1.4),upper+1.65,25.2,180-45*s.dir,-38])
  }
  let both=0,most=0;
  for(const [id,x,y,z,yaw,pitch] of views){
    put(x,y,z,yaw,pitch);
    const drawn=[...hall.visible?hall.children:[],...storey.visible?storey.children:[],...doors.visible?doors.children:[]];
    most=Math.max(most,drawn.filter(o=>o.visible).length);
    if(hall.visible&&storey.children.some(o=>o.visible&&o.userData.zone==='center'))both++;
    for(let i=0;i<60;i++){
      ray.setFromCamera({x:(i%10)/5-.9,y:Math.floor(i/10)/3-.83},lens);
      let closed=false;
      for(const hit of ray.intersectObjects([...hall.children,...storey.children,...doors.children],true)){
        const {coat}=hit.object.geometry.attributes,code=coat?.array[hit.face.a*4+3];
        // Shut away on the first floor: the plate behind each door.
        if(hit.object.name==='Plate')continue;
        if(code===mat.pane){assert(outside.visible,'Missing exterior at '+id);closed=true;break}
        let o=hit.object,shown=true;
        while(o&&o!==storey.parent){shown&&=o.visible;o=o.parent}
        assert(shown,hit.object.name+' culled at '+id+' '+[x,y-upper,z]);
        if([mat.inner,mat.letter,mat.mesh].includes(code))continue;
        closed=true;break
      }
      assert(closed,'Open stairs at '+id)
    }
  }
  assert(most<34,'Pages drawn on the stairs: '+most);
  // Its people too: one in the hall before the door, one on the steps, one above.
  const [s]=stairs,d=pose(east(s,s.down),21.6),u=pose(east(s,s.up),21.6),t=pose(east(s,8.4),28);
  put(east(s,s.down),floor+1.65,24.9,0);
  assert(room.visibleAt(d.x,d.z,floor)&&!room.visibleAt(u.x,u.z,upper));
  put(east(s,s.up),upper+1.65,24.9,0);
  assert(!room.visibleAt(d.x,d.z,floor)&&room.visibleAt(u.x,u.z,upper));
  put(east(s,1),floor+1.65,24.9,110);assert(room.visibleAt(t.x,t.z,floor+2));
  // The doors shut again when nobody is near, and nothing behind is drawn.
  put(0,floor+1.65,20,0);
  assert(doors.children.filter(o=>o.name==='Plate').every(o=>o.visible)&&doors.children.every(o=>o.name!=='Leaf'||Math.abs(o.rotation.y)<1e-9));
  assert(!storey.visible&&hall.visible);
  console.log({stairs:views.length,most,both})
}

async function trial(compact){
  const then=performance.now();
  light.afternoon=compact;
  const oldPiers=JSON.stringify(world.piers),oldTrees=JSON.stringify(world.trees);
  const room=await createCollege({scene,world,compact,light});
  const ms=Math.round(performance.now()-then);
  assert.equal(scene.children.length,1);
  assert.equal(room.exits.length,1);
  assert.deepEqual(room.staff.map(t=>t.room),['open-book','checkout','media-lab']);
  assert.deepEqual(room.counters.map(t=>t.id),['open-book']);
  assert.equal(room.counters[0].id,'open-book');
  assert.equal(room.seats.length,526);
  assert.deepEqual(room.elevators.map(t=>t.label),['Elevator to floor 2','Elevator to floor 1']);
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
  // The board beside the elevator, the stair doors with one plate and two
  // leaves each, one sign that all four leaves share, and a number above
  // either door.
  assert(geometry.size<52&&materials.size<=11&&triangles<326000&&bytes<33554432);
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
  // Unique owned textures include the loaded sheets, shadow map, shore
  // profile, the elevator board, the sign on the stair doors, the numbers above
  // both and, for larger displays, the ceiling reflections. The second floor adds three sheets, its letters and its
  // own reflections.
  const textures=new Set(),collect=()=>root.traverse(o=>{
    if(!o.geometry)return;
    geometry.add(o.geometry);materials.add(o.material);
    for(const v of Object.values(o.material.uniforms??{map:{value:o.material.map}}))
      if(v?.value?.isTexture&&v.value!==borrowed)textures.add(v.value)
  });
  collect();
  assert.equal(textures.size,compact?12:13);
  await secondFloor(room,root,compact);
  collect();
  assert.equal(textures.size,compact?16:18);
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

// The door closes behind someone while the second floor is on its way.
async function hurry(){
  const room=await createCollege({scene,world,light}),ride=room.prepare(upper).catch(e=>e);
  room.dispose();
  assert.match((await ride).message,/closed during the ride/);
  assert.equal(scene.children.length,0);
  assert.equal(released,loaded)
}

// Whoever walks up to the stairs finds the door shut until all of the second
// floor is there. A failed download is tried again while one waits.
async function byStairs(){
  const room=await createCollege({scene,world,light,still:()=>false}),root=scene.children[0],doors=root.children[3];
  const lens=new T.PerspectiveCamera(64,1.7,.055,730),[s]=stairs,settle=()=>new Promise(r=>setTimeout(r,40));
  const at=v=>{const p=pose(east(s,s.down),v);lens.position.set(p.x,floor+1.65,p.z);return p};
  const leaves=doors.children.filter(o=>o.name==='Leaf'),turned=()=>leaves.filter(o=>Math.abs(o.rotation.y)>1.4).length;
  const tick=(n,dt=.1)=>{for(let i=0;i<n;i++)room.tick(1,dt,lens)};
  const had=loaded,door=pose(east(s,s.down),line);
  at(12);tick(20);await settle();assert.equal(loaded,had,'Loaded too early');
  interrupted='2f-sun';
  const q=at(19.5);tick(4);await settle();tick(5);
  assert(!turned()&&room.blocked(door.x,door.z,.224,floor),'Open to an empty floor');
  assert.match(room.areaAt(q.x,at(21.9).z,floor),/Trying again/);
  interrupted='';at(21);tick(60);await settle();
  assert.equal(root.children.length,5);assert(!room.blocked(door.x,door.z,.224,floor));
  tick(3);assert(!turned());tick(9);assert.equal(turned(),2,'Only the door one stands at');
  assert.equal(room.areaAt(q.x,q.z,floor),'College Library');
  // It stays open for somebody on the stairs, and shuts behind a visitor.
  lens.position.y=upper+1.65;at(24);lens.position.y=upper+1.65;tick(20);assert.equal(turned(),2);
  at(10);tick(20);assert.equal(turned(),0);
  room.dispose();
  assert.equal(released,loaded);
  // With Reduce motion the door is open at once.
  const calm=await createCollege({scene,world,light,still:()=>true}),wings=scene.children[0].children[3].children.filter(o=>o.name==='Leaf');
  await calm.prepare(floor+1,{...pose(east(s,8.4),28)});
  at(21);calm.tick(1,.016,lens);
  assert.equal(wings.filter(o=>Math.abs(o.rotation.y)>1.4).length,2);
  calm.dispose();assert.equal(scene.children.length,0)
}

try{
  await trial(false);
  // The same six sheets may be supplied via the portable bundle.
  globalThis.MENDOTA_FILES={[primary]:key};
  await trial(true);
  await hurry();
  await byStairs();
  interrupted='probes';
  await assert.rejects(createCollege({scene,world,light}),/Interrupted transfer/);
  interrupted='';
  invalid='light';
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
