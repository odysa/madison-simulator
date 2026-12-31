import assert from 'node:assert/strict';
import * as T from 'three';
import {MobileBudget} from '../src/mobile-budget.js';
import {Temporal} from '../src/temporal.js';
import {ranges,fadeStarts} from '../src/cascades.js';

const budget=new MobileBudget();
function run(n,ms){
  let last;
  while(n-->0)last=budget.sample(ms/1000);
  return last
}
assert.equal(run(90,16.67),.8);
assert.equal(run(1,91),.8);
assert.equal(run(90,16.67),.8);
assert.equal(run(40,35),.7);
assert.equal(run(30,35),.7);
assert.equal(run(200,35),.56);
assert.equal(run(180,16.67),.56);
assert.equal(run(600,16.67),.62);

const u={},t=new Temporal(u),cam=new T.PerspectiveCamera(73,1,.065,1800);
t.resize(450,450,true);
function sample(photo=-1){
  cam.updateMatrixWorld(true);
  const old=cam.projectionMatrix.clone();
  t.start(cam,360,360,photo);
  const a=u.jitter.value.length();
  t.finish(cam);
  assert(old.equals(cam.projectionMatrix));
  return a
}
for(let i=0;i<40;i++){
  const a=sample();
  if(i>=16)assert.equal(a,0);
  if(i>0&&i<9)assert(a>0)
}
cam.rotateY(.001);assert(sample()>0);
for(let i=0;i<20;i++)sample();
cam.position.x+=.005;assert(sample()>0);
for(let i=0;i<4;i++)assert(sample(i)>0);
const buffers=t.buffers;
t.resize(450,450,true);
assert.equal(buffers,t.buffers);
assert.equal(t.frames,0);
assert.equal(u.photoTap.value,0);
for(let i=0;i<4;i++){
  assert(fadeStarts[i]>(ranges[i-1]||0));
  assert(ranges[i]-fadeStarts[i]>=3);
}
console.log('Stationary, motion, capture, cascade overlap and adaptive grid passed');
