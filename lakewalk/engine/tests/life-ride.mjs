import assert from 'node:assert/strict';
import * as T from 'three';
import {Bicycle} from '../src/bicycle.js';

let calls=0;
const bike=new Bicycle({u:{}});
const renderer={autoClear:true,clearDepth(){},render(){calls++}};
const camera=new T.PerspectiveCamera(),player={state:{yaw:0,mode:'bike'},keys:new Set(),distance:3,bob:1,turn:0};
const {position,tile}=bike.bars.geometry.attributes;
const point=new T.Vector3();
for(const aspect of [.35,.38,.46,.5,.62,.75,.95,1,1.2,1.33,1.45,1.67,1.8,2.2]){
  camera.aspect=aspect;
  for(const turn of [-1,0,1])for(const bob of [0,1]){
    player.turn=turn;player.bob=bob;
    const before=calls;
    bike.render(renderer,camera,player,.9,false,false);
    assert.equal(calls,before+1);
    assert.ok(renderer.autoClear);
    bike.bars.updateMatrixWorld(true);bike.cam.updateMatrixWorld(true);
    for(let i=0;i<position.count;i++){
      const leather=tile.getX(i)===5;
      const base=position.getY(i)<-.68&&tile.getX(i)===3;
      if(!leather&&!base)continue;
      point.fromBufferAttribute(position,i).applyMatrix4(bike.bars.matrixWorld).project(bike.cam);
      if(leather)assert.ok(Math.abs(point.x)<.98&&point.y<-.31&&point.y>-.75,'grip outside view at aspect '+aspect);
      if(base)assert.ok(point.y< -1,'stem ends in frame at aspect '+aspect)
    }
  }
}
// Final cross-sections of the sleeves and top tube must leave the frame
// even on a narrow phone looking steeply down during hard steering.
let grips=0;
const u=bike.bars.material.uniforms;
for(const aspect of [.35,.49,.72,1,1.45,1.78,2.2]){
  camera.aspect=aspect;
  for(const turn of [-1,0,1])for(const speed of [3.14,6.52,9.74])for(const pitch of [-76,-3,78]){
    Object.assign(player,{speed,turn,bob:1});
    Object.assign(player.state,{x:0,z:0,foot:0,pitch});
    bike.lastYaw=null;
    bike.render(renderer,camera,player,.5,false,false);
    bike.bars.updateMatrixWorld(true);bike.cam.updateMatrixWorld(true);
    assert.ok(u.rolling.value>0&&u.rolling.value<Math.PI*2);
    for(let i=0;i<position.count;i++){
      const grip=tile.getX(i)===5;
      const end=(tile.getX(i)===10||tile.getX(i)===14)&&position.getY(i)<-1.12;
      if(!grip&&!end)continue;
      point.fromBufferAttribute(position,i).applyMatrix4(bike.bars.matrixWorld).project(bike.cam);
      if(end)assert.ok(point.z>1||point.z< -1||point.y< -1||Math.abs(point.x)>1,'open sleeve or frame end');
      if(grip&&pitch===-3){
        assert.ok(Math.abs(point.x)<.98&&point.y<-.28&&point.y>-.86,'grip at speed '+speed);
        grips++
      }
      if(grip&&pitch===78)assert.ok(point.y< -1,'bars block sky');
    }
  }
}
assert.ok(grips>0);
player.state.yaw=359;player.turn=0;player.speed=7;
bike.lastYaw=null;
bike.render(renderer,camera,player,1/60,false,false);
player.state.yaw=.5;
bike.render(renderer,camera,player,1/60,false,false);
assert.ok(bike.turn>0&&bike.turn<.21,'heading wrap causes steering jump');
player.state.yaw=0;player.state.pitch=-3;
player.world={floor:(x,z)=>-z*.09};
for(let i=0;i<20;i++)bike.render(renderer,camera,player,1/60,false,false);
assert.ok(bike.grade>.08&&bike.cam.rotation.x<0,'rider does not follow an incline');
player.world={floor:()=>-.6};
for(let i=0;i<28;i++)bike.render(renderer,camera,player,1/60,false,false);
assert.ok(bike.grade<.005,'frame tilted by drop beside road');
player.speed=2;bike.render(renderer,camera,player,.1,false,false);
assert.ok(u.braking.value>.35,'automatic braking under deceleration');

const before=calls;
bike.render(renderer,camera,player,.1,true,false);
assert.equal(calls,before);
player.keys.add('Space');
bike.render(renderer,camera,player,.1,false,true);
assert.equal(bike.bars.material.uniforms.braking.value,1);
assert.ok(!bike.bars.rotation.y&&!bike.bars.rotation.z);
player.state.mode='walk';
bike.render(renderer,camera,player,.1,false,true);
assert.equal(calls,before+1);
console.log('Handlebars, portrait and landscape framing, braking, reduced motion and photo mode passed.');
