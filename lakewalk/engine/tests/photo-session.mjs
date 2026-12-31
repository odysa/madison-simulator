import {strict as assert} from 'node:assert';
import {PhotoSession} from '../src/photo-session.js';
Object.assign(globalThis,{innerWidth:1108,innerHeight:660,devicePixelRatio:1});
for(const software of [false,true]){
  const scene=new PhotoSession(),state={x:20,z:30,yaw:140,pitch:-6};
  let t=0,eye=2;
  const tick=(dt=16,force=false)=>scene.next(t+=dt,state,eye,force,software);
  const check=(step,force=false)=>{
    step();
    assert.deepEqual(tick(16,force),{photo:true,moveLens:true});
    assert.equal(tick(61),null);
    assert.deepEqual(tick(31),{photo:true,settle:true});
    if(!software)for(let k=0;k<7;k++)assert.deepEqual(tick(),{photo:true,settle:false});
    assert.equal(tick(),null);
    assert.equal(tick(7700),null);
  };
  check(()=>{});
  check(()=>{state.x+=.001});
  check(()=>{state.z+=.014});
  check(()=>{state.yaw+=4});
  check(()=>{state.pitch+=.35});
  check(()=>{eye+=.09});
  check(()=>{globalThis.innerWidth+=82});
  check(()=>{globalThis.innerHeight+=9});
  check(()=>{globalThis.devicePixelRatio+=.25});
  check(()=>{},true);
  check(()=>scene.reset());
}
console.log('Paused camera responds to aim, input, lens, grade, window and density changes.')
