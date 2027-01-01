import assert from 'node:assert/strict';
import {Vector4} from 'three';
import {writeTraffic} from '../src/native-traffic.js';
import {MotorcyclePass} from '../src/native-motorcycle.js';

const uniform=(...args)=>({value:new Vector4(...args)});
const data=new Float32Array(64);
const car={ride:uniform(2,1,.75,.5),shape:uniform(.331,1,1,0)};
const bus={ride:uniform(3,0,.9,1),shape:uniform(.48,1,1,1),coach:uniform(2,17,0,1),bend:uniform(.4,.2,.1,.3)};
writeTraffic(data,32,bus);
assert.equal(data[41],17);
writeTraffic(data,32,car);
assert.deepEqual(Array.from(data.slice(32,36)),[2,1,.75,.5]);
assert.equal(data[36],Math.fround(.331));
assert(data.slice(40,48).every(x=>x===0));

const events=[],pass={setPipeline(){},setBindGroup(){},draw(){events.push('sky')},end(){}};
const rear=Object.create(MotorcyclePass.prototype);
rear.renderer={p:{sky:{},lake:{draw(){events.push('water')}}},
  cameraData:new Float32Array(160),view:()=>0,page:()=>({}),
  encoder:{beginRenderPass(){return pass}},
  draw(pass,list){events.push(...list.map(x=>x.count))}};
const geometry={attributes:{position:{count:9}},drawRange:{start:0,count:Infinity}};
const material={visible:true};
rear.drawRear({children:[{geometry,material},{geometry:{...geometry,index:{count:6}},material}]},{},
  {width:160,height:100});
assert.deepEqual(events,[9,6,'water','sky']);
console.log('Native traffic poses, rear geometry and lake passed.');
