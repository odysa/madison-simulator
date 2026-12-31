import assert from 'node:assert/strict';
import * as T from 'three';
import {drawCascades,shadowUniforms,splits} from '../src/cascades.js';
import {conditions,updateAtmosphere} from '../src/atmosphere.js';
import {atmosphereUniforms} from '../src/atmosphere.js';

assert.deepEqual(splits().map(v=>+v.toFixed(2)),[13.05,30.13,85.55,500]);
const draws=[],target=new T.WebGLRenderTarget(1024,1024);
const renderer={autoClear:true,getRenderTarget(){return null},setRenderTarget(){},clear(){},
  render(){assert(target.scissorTest);draws.push(target.scissor.toArray())}};
const u={...shadowUniforms(),...atmosphereUniforms(),sunVP:{value:new T.Matrix4()},
  haze:{value:0},highQuality:{value:1}};
const light={renderer,target,u,shadowCamera:new T.OrthographicCamera(),sun:new T.Vector3(1,1,0).normalize(),
  distant:{scene:new T.Scene(),rebuild(){}}};
const scene=new T.Scene(),pos=new T.Vector3();
drawCascades(light,scene,pos,false);
assert.deepEqual(draws,[[0,0,512,512],[512,0,512,512],[0,512,512,512],[512,512,512,512]]);
assert(renderer.autoClear&&!target.scissorTest);
drawCascades(light,scene,pos,false);
assert.equal(draws.length,4);
pos.x=.6;
drawCascades(light,scene,pos,false);
assert.equal(draws.length,4,'still inside the guarded projection');
pos.z=1.99;
drawCascades(light,scene,pos,false);
assert.equal(draws.length,5,'refresh only the first exhausted projection');
pos.z=0;
assert.equal(conditions('cycle','clear',400).night,1);
assert.equal(conditions('cycle','clear',1000).night,0);
assert.equal(conditions('cycle','variable',90).cloud,1);
const lamps=Array.from({length:12},(_,x)=>({kind:'street_lamp',x,y:0,z:0,a:0}));
const game={camera:{position:pos},settings:{clock:'night'},time:12,light,
  life:{street:{tiles:{near:()=>lamps}}}};
updateAtmosphere(game);
assert.equal(u.lampCount.value,8);
assert.equal(u.pathLights.value[0].x,1);
game.settings.clock='fixed';
updateAtmosphere(game);
assert.equal(u.lampCount.value,0);
console.log('Outdoor shadows, time, mist and lamp selection passed');

// Check a complete solar day, including dragging across midnight.
for(let m=0;m<1440;m++){
  const {night,dusk,hour}=conditions('manual','clear',0,m/60);
  assert(Math.abs(hour-m/60)<1e-6);
  assert(night>=0&&night<=1&&dusk>=0&&dusk<=1)
}
assert.equal(conditions('cycle','clear',0,0,-17).hour,23);
assert.equal(conditions('cycle','clear',50,0,-17).hour,0);
assert.equal(conditions('fixed','clear',0,0,0,true).hour,16);
assert.equal(conditions('manual','clear',0,18).dusk>.95,true);
game.settings.clock='manual';
for(const [hour,sign] of [[6,1],[18,-1]]){
  game.settings.hour=hour;updateAtmosphere(game);
  assert(Math.abs(u.celestialDir.value.x-sign)<1e-6);
  assert(Math.abs(u.celestialDir.value.y)<1e-6)
}

// Walk across repeated snap boundaries. Account for movement in all
// three dimensions. Validate every held projection against the full sphere.
light.last=null;
const old=new Array(4);let forced=0,actual=0;
for(let j=0;j<800;j++){
  pos.set(.05*j,.15*Math.cos(.2*j),.15*Math.sin(.1*j));
  drawCascades(light,scene,pos,false);
  actual+=light.shadowDraws;
  for(let i=0;i<4;i++){
    const step=[1,2,6,32][i];
    const key=pos.toArray().map(v=>Math.round(v/step)).join();
    if(key!==old[i])forced++;
    old[i]=key;
    const m=u.cascadeVP.value[i],q=pos.clone().applyMatrix4(m);
    const radius=Math.ceil(splits()[i]*1.012+step);
    assert(Math.max(Math.abs(q.x),Math.abs(q.y))+splits()[i]/radius+4/512<1)
  }
}
assert(actual<forced);
light.sun.set(.4,.32,.56).normalize();
drawCascades(light,scene,pos,false);
assert.equal(light.shadowDraws,4);
console.log('40 m, cached vs prior shadow redraws',actual,forced);
