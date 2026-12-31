// Node-only audit of the seated and standing conversations. Each pair has
// a common beat, independent blinks, and separate speaker/listener poses.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {People} from '../src/people.js';
import {Terrace} from '../src/terrace.js';

const w=new Campus(JSON.parse(gunzipSync(readFileSync('public/world/campus.gz'))),
  new Int16Array(gunzipSync(readFileSync('public/world/height.gz')).buffer));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),sun:new T.Vector3(.68,.60,.46),u:{}};
new Terrace(scene,w,light);
const people=new People(scene,w,light);
const camera=new T.PerspectiveCamera(65,1.4,.06,1000);
const groups=new Map();
for(const student of people.terrace.agents){
  const id=student.tableX||0;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(student)
}

function handPoints(actor){
  const {position,joint}=actor.mesh.geometry.attributes;
  const points={l:[],r:[]};
  for(let i=0;i<joint.count;i++){
    if(position.getY(i)<.28)continue;
    const key=joint.getX(i);
    if(key===7||key===12)points[key===7?'l':'r'].push(new T.Vector3().fromBufferAttribute(position,i))
  }
  return points
}

const samples=[],m=new T.Matrix4(),v=new T.Vector3();
for(const [table,agents] of groups){
  const {x,z}=agents[0];
  people.lastX=x;people.lastZ=z;people.routes=[{agents}];
  camera.position.set(x,w.floor(x,z)+1.61,z+2.2);
  const stats=agents.map(a=>({style:a.style,speaking:0,raised:0,nods:0,blinks:0,
    below:0,cup:0,cuff:0,stretch:0,maxHandSpeed:0}));
  const hands=[],wrists=[],coffee=agents.find(a=>a.coffee);
  for(let i=0;i<540;i++){
    people.update(camera,i/30,1/30,2);
    const cup=people.active.get(coffee);
    const center=new T.Vector3().applyMatrix4(cup.matrices.pedal).applyMatrix4(cup.mesh.matrix);
    let talkers=0;
    for(let j=0;j<agents.length;j++){
      const actor=people.active.get(agents[j]),state=stats[j],u=actor.u;
      assert.ok(actor.mesh.visible&&actor.detail===2);
      const voice=u.focus.value.z,gesture=actor.manner.gesture;
      if(voice>0){state.speaking++;talkers++}
      if(gesture>.21)state.raised++;
      if(actor.manner.nod>.049)state.nods++;
      if(u.expression.value.x>.67)state.blinks++;
      const wrist=new T.Vector3(0,.279,0).applyMatrix4(actor.matrices.rfore);
      if(wrists[j])state.maxHandSpeed=Math.max(state.maxHandSpeed,wrists[j].distanceTo(wrist)*30);
      wrists[j]=wrist;
      if(!actor.seated)continue;
      if(!hands[j])hands[j]=handPoints(actor);
      const ground=actor.mesh.position.y;
      for(const side of ['l','r']){
        const fore=actor.matrices[side+'fore'];
        state.stretch=Math.max(state.stretch,Math.abs(new T.Vector3().setFromMatrixColumn(fore,1).length()-1));
        m.multiplyMatrices(actor.mesh.matrix,fore);
        let min=1;
        for(const p of hands[j][side]){
          v.copy(p).applyMatrix4(m);
          const d=Math.hypot(v.x-actor.tableX,v.z-actor.tableZ);
          if(d<.519)min=Math.min(min,v.y-ground-.763);
          if(Math.abs(v.y-center.y)<.057){
            state.cup=Math.min(state.cup,Math.hypot(v.x-center.x,v.z-center.z)-.04)
          }
        }
        if(actor.coffee&&side==='l')state.cuff=Math.max(state.cuff,Math.abs(min));
        state.below=Math.min(state.below,min)
      }
    }
    assert.ok(talkers<=1)
  }
  for(const state of stats){
    assert.ok(state.blinks>0&&state.blinks<40);
    assert.ok(state.below>-.002&&state.cuff<.004&&state.cup>-.003);
    assert.ok(state.stretch<.003&&state.maxHandSpeed<1.34);
    for(const field of ['speaking','raised','nods']){
      assert.equal(state[field]>0,agents.length===2)
    }
  }
  samples.push(...stats)
}
console.table(samples.map(o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,+v.toFixed(4)]))));
