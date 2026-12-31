// Seat, skin and wrist clearances use the live character assets and
// controllers. Rendering and WebGL are unnecessary for these tests.
import assert from 'node:assert/strict';
import * as T from 'three';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {People} from '../src/people.js';
import {IndoorPeople} from '../src/indoor-people.js';
import {indoorMeeting} from '../src/indoor-sites.js';
import {freeChairs} from '../src/indoor-chair.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {parts,position} from './visitor-skin.mjs';
import {tables} from './college-access.mjs';
import {collegeModel} from '../src/college-model.js';
import {contacts} from '../src/college-contact.js';
import {floor,pose,staff} from '../src/college-plan.js';
import {mat} from '../src/college-frame.js';

const {stage,seats,cups,pages}=collegeModel();
const room={id:2,floor,tables,staff,seats,blocked:stage.blocked.bind(stage),
  scene:new T.Scene(),attendants:[0,13]};
const archive=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(archive.buffer.slice(archive.byteOffset,archive.byteOffset+archive.byteLength));
const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors};
const world={walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0};
const people=new People(new T.Scene(),world,light);
const patrons=new IndoorPeople(room,people);
const view=new T.PerspectiveCamera(62,1.73,.05,330);
const worktops={uniforms:{}},renderer={info:{render:{frame:0}}};
contacts(worktops,visitors,seats,staff,cups);
function checkDrinks(){
  const bare={uniforms:{}};
  contacts(bare,undefined,seats,staff,cups);
  const m=new T.MeshBasicMaterial({side:T.DoubleSide});
  const tops=pages.map(p=>{
    const g=new T.BufferGeometry();
    g.userData.finish=p.finish;
    g.setAttribute('position',new T.BufferAttribute(p.xyz,3));
    g.setIndex(new T.BufferAttribute(p.idx,1));
    return new T.Mesh(g,m)
  });
  const cast=new T.Raycaster();
  cast.far=.044;
  assert.equal(cups.length,27);
  for(const [x,y,z] of cups){
    // Each vessel needs a work surface directly below its base.
    cast.set(new T.Vector3(x,y+.03,z),new T.Vector3(0,-1,0));
    const [hit]=cast.intersectObjects(tops,false);
    assert(hit&&Math.abs(y-hit.point.y)<.007);
    const finish=hit.object.geometry.userData.finish[hit.face.a*4+3];
    assert([mat.speckle,mat.laminate,mat.desk].includes(finish));

    const p=pose(x,z);
    view.position.set(p.x,floor+1.65,p.z);
    renderer.info.render.frame++;
    bare.onBeforeRender(renderer,room.scene,view);
    const {cupCount,cupBase}=bare.uniforms;
    assert(cupCount.value>=1&&cupCount.value<=4);
    assert(cupBase.value.every(Number.isFinite));
    let visible=false;
    for(let i=0;i<cupCount.value*4;i+=4){
      const a=cupBase.value;
      if(Math.abs(x-a[i])+Math.abs(z-a[i+2])<.001)visible=a[i+3]===1
    }
    assert(visible)
  }
  tops.forEach(v=>v.geometry.dispose());
  m.dispose();
  view.position.set(0,0,0)
}
checkDrinks();
function samples(){
  renderer.info.render.frame++;
  room.scene.updateMatrixWorld(true);
  worktops.onBeforeRender(renderer,room.scene,view);
  const {handBase,handAxis,handCount}=worktops.uniforms;
  assert(handCount.value<=8);
  assert(handBase.value.every(Number.isFinite)&&handAxis.value.every(Number.isFinite));
  for(let t=0;t<handCount.value*4;t+=4){
    const y=handBase.value[t+1];
    assert(y>.735&&y<1.044);
    assert(handBase.value[t+3]>0&&handBase.value[t+3]<=1);
    assert(Math.abs(Math.hypot(handAxis.value[t],handAxis.value[t+1])-1)<.001)
  }
  return handCount.value
}
assert.equal(samples(),0);
let clock=0,total=0,peak=0;
assert.equal(patrons.cast.length,16);
const values=[];
for(const entry of patrons.cast){
  assert(room.blocked(entry.x,entry.z,.187));
  const counter=!!entry.agent.counter;
  const n=counter?192:48;
  let gap=Infinity,best=-Infinity,tests=0;
  for(const d of (counter?[6.4,2.6]:[2.32])){
    view.position.set(entry.x+d*entry.dx,floor+1.65,entry.z+d*entry.dz);
    view.lookAt(entry.body.center);
    let tips;
    for(let i=0;i<n;i++){
      clock+=.047;
      patrons.tick(clock,.047,view,d<4?2:0);
      assert(samples()>0);
      const a=entry.actor;
      assert(a?.mesh.visible&&a.visitor.shader.defines.INDOOR_VISITOR===1);
      assert(a.visitor.pose.every(m=>m.elements.every(Number.isFinite)));
      const cast=patrons.cast.filter(e=>e.actor?.mesh.visible);
      assert.equal(patrons.shadows.count,cast.length*3);
      peak=Math.max(peak,cast.reduce((sum,e)=>sum+e.actor.mesh.geometry.index.count/3,0));
      total+=cast.length;
      // The second hand can rise to wave. The first stays on the worktop.
      tips??=[13,14].map(j=>parts(a,j));
      const edge=counter?.4:.314;
      for(let side=0;side<2;side++){
        if(counter&&side===1&&a.offer>.004)continue;
        let dy=Infinity;
        for(const id of tips[side]){
          const p=position(a,id);
          if(p.z*a.scale>edge)dy=Math.min(dy,p.y*a.scale-a.tableHeight)
        }
        if(!counter&&dy===Infinity)continue;
        gap=Math.min(gap,dy);best=Math.max(best,dy);
        tests++
      }
    }
  }
  values.push({source:entry.actor.source.id,counter,tests,low:+(gap*1000).toFixed(2),high:+(best*1000).toFixed(2)})
}
const attendants=values.splice(-2);
assert(attendants.every(v=>v.counter&&v.tests>=380));
assert(attendants.every(v=>v.low>=-2.5&&v.high<=2.5));
assert(values.every(v=>!v.counter&&v.tests>=48&&v.low>=-2.5&&v.low<2.5));
console.log('Counter hand clearance in mm',attendants);
const missing=[];
for(const a of freeChairs(room)){
  const p={...a,mode:'walk',interior:room.id};
  if(!indoorMeeting(room,p))missing.push(seats.indexOf(a))
}
assert.equal(missing.length,0);
assert(peak>0&&peak<89000&&total>1400);
console.log({peak,total,tables:values.length,rendezvous:freeChairs(room).length});
patrons.dispose();
assert.equal(samples(),0);
assert.equal(room.scene.children.length,0);
