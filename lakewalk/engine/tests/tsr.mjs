import assert from 'node:assert/strict';
import * as T from 'three';
import {primaryScale} from '../src/temporal.js';
import {Optics} from '../src/optics.js';

assert.equal(primaryScale(''),.8);
assert.equal(primaryScale('?scale=.75'),.75);
assert.equal(primaryScale('?scale=1'),1);
for(const value of ['0','NaN','1.5','-1',''])assert.equal(primaryScale('?scale='+value),.8);

const o=new Optics(null,null,false,false,{u:{}});
const size=target=>[target.width,target.height];
for(const q of [1,2]){
  o.targets(1179,2556,q);
  assert.deepEqual(size(o.image),[943,2045]);
  assert.equal(o.samples,0);
  for(const target of o.temporal.buffers)assert.deepEqual(size(target),[1179,2556]);
  assert.deepEqual(o.u.displayPixel.value.toArray(),[1/1179,1/2556]);
  assert.deepEqual(o.u.pixel.value.toArray(),[1/943,1/2045]);
}
const cam=new T.PerspectiveCamera(70,1179/2556,.065,1800);
const p=cam.projectionMatrix.clone();
const offsets=new Set();
for(let i=0;i<=8;i++){
  o.temporal.start(cam,...size(o.image));
  const j=o.u.jitter.value;
  if(i)offsets.add(j.toArray().join(','));
  assert.equal(cam.projectionMatrix.elements[8],2*j.x);
  assert.equal(cam.projectionMatrix.elements[9],2*j.y);
  o.temporal.finish(cam);
  assert.ok(cam.projectionMatrix.equals(p))
}
assert.equal(offsets.size,8);
assert.ok(o.u.historyMix.value>.8);
cam.position.x+=10;
o.temporal.start(cam,...size(o.image));
assert.equal(o.u.historyMix.value,0);
o.temporal.finish(cam);
// These two adjacent display widths round to the same primary width.
o.targets(1177,2556,2);
const old=o.temporal.buffers[0];
o.targets(1178,2556,2);
assert.notEqual(old,o.temporal.buffers[0]);
assert.deepEqual(size(o.temporal.buffers[0]),[1178,2556]);
assert.equal(o.temporal.frames,0);
o.targets(1178,2556,2,true);
assert.deepEqual(size(o.image),[1178,2556]);
o.primaryScale=1;
o.targets(1178,2556,2);
assert.deepEqual(size(o.image),[1178,2556]);
o.primaryScale=.75;
o.targets(1178,2556,0);
assert.deepEqual(size(o.image),[1178,2556]);
assert.equal(o.temporal.buffers,null);
console.log('TSR grid, history, jitter and reset checks passed');

if(process.env.URL){
  const {launch}=await import('./screen.mjs');
  const {browser,page,errors}=await launch(361,542,true);
  try{
    await page.waitForFunction(()=>window.tour,null,{timeout:60000});
    const facts=await page.evaluate(()=>{
      const {game:g,settings}=tour;
      settings.quality='2';g.place({x:66,z:208,yaw:179,pitch:35});
      const o=g.optics,gl=g.renderer.getContext();
      const observe=()=>[o.image.width,o.image.height,o.temporal.buffers[0].width,
        o.temporal.buffers[0].height,o.u.historyMix.value,gl.getError()];
      const first=observe();
      for(let i=0;i<4;i++)g.render(.016);
      const live=observe();
      const rgba=new Uint8Array(4);
      gl.readPixels(180,271,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
      g.render(.016,{photo:true});
      const photo=observe();
      g.render(.016);
      const back=observe();
      return {first,live,photo,back,rgba:Array.from(rgba)}
    });
    console.log(facts);
    const scale=primaryScale(new URL(process.env.URL).search);
    const grid=[Math.round(361*scale),Math.round(542*scale),361,542];
    assert.deepEqual(facts.first,[...grid,0,0]);
    assert.deepEqual(facts.live,[...grid,.8,0]);
    assert.ok(facts.rgba.slice(0,3).some(v=>v>0));
    assert.deepEqual(facts.photo.slice(0,4),[361,542,361,542]);
    assert.equal(facts.photo[5],0);
    if(scale<1)assert.deepEqual(facts.back,[...grid,0,0]);
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
}
