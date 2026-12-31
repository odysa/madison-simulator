// CPU-only. A held stick must survive a first-person mode change, but a
// stopped or hidden stick must never send a stale input to the next mode.
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {Player,enablePad} from '../src/player.js';
import {sample,validSample,MODES} from '../src/room-wire.js';

class Stick extends EventTarget{
  firstElementChild={style:{}};
  setPointerCapture(id){this.capture=id}
  getBoundingClientRect(){
    return this.hidden?{x:0,y:0,width:0,height:0}:{x:18,y:710,width:104,height:104}
  }
  send(type,id=7,x=75,y=694){
    this.dispatchEvent(Object.assign(new Event(type),{pointerId:id,clientX:x,clientY:y}))
  }
}
const world={floor:()=>.86,collide:()=>null,collideWater:()=>null,findWater:(x,z)=>({x,z})};
const stick=new Stick(),s={},p=new Player(world,s,{step(){}},()=>{});
const camera=new PerspectiveCamera(77,.452,.065,11200);
let frames=0;
enablePad(stick,p,()=>{});
function tick(held){
  assert(p.pad.every(Number.isFinite));
  assert.equal(p.pad[1]>.2,held);
  assert.equal(p.stickBoost,held);
  assert.equal(!!stick.firstElementChild.style.transform,held);
  p.tick(1/60);
  p.camera(camera,false);
  assert(camera.matrixWorld.elements.every(Number.isFinite));
  assert(Number.isFinite(p.forward+p.side+p.tilt+p.bob));
  assert(validSample(sample(++frames,s,p,0,0,false,false)))
}
for(const mode of MODES){
  s.mode=mode;
  p.relocate({x:45,z:-132,yaw:93,pitch:-6});
  for(const reason of ['pointercancel','lostpointercapture','pointerup','hidden','stopped']){
    stick.send('pointerdown');tick(true);
    stick.send('pointercancel',18);
    stick.send('pointermove');tick(true);
    if(reason==='hidden'||reason==='stopped'){
      if(reason==='stopped')p.stop();
      stick.hidden=true;stick.send('pointermove');
      stick.hidden=false;
    }else stick.send(reason);
    // A held pointer cannot re-engage after cancellation or a HUD swap.
    stick.send('pointermove');tick(false);
    stick.send('pointerup');tick(false)
  }
  stick.send('pointerdown');tick(true);
  p.stop();
  // First tick of a ride, before the finger is released.
  s.mode='bike';stick.send('pointermove');tick(false);
  stick.send('pointerup');
  stick.send('pointerdown');tick(true);
  s.mode='recumbent';stick.send('pointermove');tick(true);
  stick.send('lostpointercapture');tick(false)
}
console.log({modes:MODES.length,frames,finite:true});
