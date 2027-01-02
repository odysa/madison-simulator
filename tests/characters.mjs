// Every character needs a portrait, and clothes must stay closed at the cuffs
// and joints.
import {strict as assert} from 'node:assert';
import {readdirSync,readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {CHARACTERS,defaultCharacter,isCharacter} from '../src/characters.js';
import {Bicycle} from '../src/bicycle.js';
import {parseHeroGLB,heroKeyForCharacter} from '../src/hero-avatars.js';
import {position as skinned} from './visitor-skin.mjs';
import {limbGeometry} from '../src/character-limbs.js';
import {SailingBoat} from '../src/sailing-boat.js';
import {decodeVisitors} from '../src/visitor-library.js';

assert(!isCharacter('nobody')&&!isCharacter(undefined));
assert.equal(new Set([0,1,2,3].map(defaultCharacter)).size,4,'four friends start out different');
const portraits=readdirSync('public/art/characters').map(f=>f.replace('.webp','')).sort();
assert.deepEqual(portraits,CHARACTERS.map(c=>c.id).sort(),'one portrait each');
console.log(`${CHARACTERS.length} characters have a portrait`);

const packed=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength));

// Count the edges that belong to one triangle only, near a point.
function openEdges({index,attributes:{position}},centre,radius){
  const p=new T.Vector3(),edges=new Map();
  const key=k=>[0,1,2].map(j=>Math.round(position.getComponent(k,j)*1e5)).join();
  for(let i=0;i<index.count;i+=3)for(let j=0;j<3;j++){
    const a=index.getX(i+j),b=index.getX(i+(j+1)%3),back=key(b)+'|'+key(a);
    if(!edges.delete(back))edges.set(key(a)+'|'+key(b),a)
  }
  return [...edges.values()].filter(a=>p.fromBufferAttribute(position,a).distanceTo(centre)<radius).length
}
for(const {id} of CHARACTERS){
  const asset=visitors.get(id),full=asset.geometry.index.count;
  assert(asset,`${id} has a model`);
  for(const part of ['arms','legs']){
    const geometry=limbGeometry(asset,part),{index,attributes}=geometry;
    assert(index.count>300&&index.count<full,`${id} ${part}`);
    assert(index.array.every(i=>i<attributes.position.count));
    for(const a of Object.values(attributes))assert(a.array.every(Number.isFinite),`${id} ${part}`);
    assert.equal(limbGeometry(asset,part),geometry,'cut once')
  }
  for(const side of ['L','R'])
    assert.equal(openEdges(limbGeometry(asset,'arms'),new T.Vector3(...asset.joints[side+' UpperArm']),.07),0,`${id} has a hole at the ${side} shoulder`)
}
console.log('Own sleeves and trousers: every character, closed at the shoulders');

// Cockpits use the compact GLBs when available. Check the actual posed
// sleeves, including minor joint influences that can pull them above the bars.
{
  const models=new Map(visitors);
  for(const {id} of CHARACTERS)if(heroKeyForCharacter(id)){
    const path=new URL(`../public/art/hero-avatars/${id}-low.glb`,import.meta.url);
    models.set(id,parseHeroGLB(readFileSync(path)))
  }
  // The gloves of every cockpit end 4 cm up the arm. A sleeve that starts
  // further up leaves a hand without an arm.
  for(const {id} of CHARACTERS){
    const asset=models.get(id),{position}=limbGeometry(asset,'arms').attributes,p=new T.Vector3();
    for(const [side,sign] of [['R',-1],['L',1]]){
      const [wrist,elbow]=['Hand','Forearm'].map(k=>new T.Vector3(...asset.joints[side+' '+k])),fore=elbow.sub(wrist).normalize();
      let start=Infinity;
      for(let i=0;i<position.count;i++)if(p.fromBufferAttribute(position,i).x*sign>0)start=Math.min(start,p.sub(wrist).dot(fore));
      assert(start<.04,`${id}: the ${side} sleeve starts ${(1000*start).toFixed(0)} mm from the wrist`)
    }
  }
  const bike=new Bicycle({u:{},visitors:models});
  for(const {id} of CHARACTERS){
    bike.wear(id);
    const {position}=bike.arms.mesh.geometry.attributes;
    assert(position.count>0,id+' has sleeves');
    for(const steer of [-.19,0,.19]){
      bike.reach(steer,steer===0?0:1);
      for(let i=0;i<position.count;i++)
        assert(skinned(bike.arms,i).y<0,id+' sleeve crosses eye level')
    }
  }
  // Portrait phone framing keeps uniform 1:1 proportions and keeps shoulder
  // caps off-screen even when looking down.
  const cam=new T.PerspectiveCamera(64,390/844,.04,1000);
  const noop={autoClear:true,clearDepth(){},render(){}};
  bike.wear('f09');
  for(const pitch of [-3,-18]){
    bike.lastYaw=null;bike.raising=1;
    bike.render(noop,cam,{speed:0,turn:0,bob:0,distance:0,keys:new Set(),state:{mode:'bike',yaw:0,pitch}},.5,false,false);
    assert.equal(bike.bars.scale.x,bike.bars.scale.y,'uniform bicycle cockpit scale in portrait');
    assert.equal(bike.bars.scale.y,bike.bars.scale.z,'uniform bicycle cockpit scale in portrait');
    bike.cam.updateMatrixWorld(true);bike.bars.updateMatrixWorld(true);
    const {position}=bike.arms.mesh.geometry.attributes,{joints}=models.get('f09');
    const q=new T.Vector3();
    for(let i=0;i<position.count;i++){
      q.fromBufferAttribute(position,i);
      const [top,bend]=['UpperArm','Forearm'].map(k=>new T.Vector3(...joints[(q.x<0?'R ':'L ')+k]));
      if(q.sub(bend).dot(top.sub(bend).normalize())<=.23)continue;
      const p=skinned(bike.arms,i).clone().applyMatrix4(bike.bars.matrixWorld).project(bike.cam);
      assert(Math.abs(p.x)>=1||Math.abs(p.y)>=1,`f09 shoulder visible in portrait at pitch ${pitch}`)
    }
  }
}

// A sailor who flies the drone lets go of the boat, then takes it back.
{
  const light={u:{},visitors,world:{depth:()=>3,floor:()=>-3}};
  const boat=new SailingBoat(new T.Scene(),light,{visitor:'m16'});
  const sync=options=>boat.sync({x:0,z:0,yaw:30,speed:0},{boom:.4,crew:.5,heel:.1,load:.3,rudder:0,board:.5},0,{air:{speed:3,trueAngle:1,angle:1},...options});
  const hands=()=>[13,14].map(j=>boat.crew.visitor.pose[j].clone().multiply(boat.crew.visitor.bind[j].clone().invert()))
    .map(m=>new T.Vector3().setFromMatrixPosition(m));
  sync();assert(!boat.crew.controller);
  sync({piloting:{drone:{x:30,y:20,z:-10},time:1}});
  const {controller}=boat.crew;
  assert(controller.visible);
  for(const hand of hands())assert(hand.distanceTo(controller.position)<.17,'both hands reach the controller');
  sync();assert(!controller.visible);
  assert(hands().some(hand=>hand.distanceTo(controller.position)>.2),'a hand is back on the boat');
  boat.dispose()
}
console.log('A sailor holds the drone controller while flying');
