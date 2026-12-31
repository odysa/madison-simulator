import assert from 'node:assert/strict';
import * as T from 'three';
import {updateParticles,drawWithoutParticles,particleState} from '../src/particles.js';
import {updateWind,windUniforms} from '../src/wind.js';

for(const compact of [false,true]){
  const game={
    scene:new T.Scene(),camera:new T.PerspectiveCamera(64,16/9,.065,11200),
    canvas:{height:720},settings:{weather:'clear'},state:{mode:'walk',x:0,z:0,yaw:0,foot:0,speed:0},
    world:{onLawn:()=>true},player:{},light:{u:{...windUniforms(),twilight:{value:.7}}},
    compact,time:12
  };
  const frame=(dt=.05)=>{game.time+=dt;updateWind(game);updateParticles(game,dt)};
  frame();assert.equal(game.scene.children.length,0);
  game.settings.weather='snow';frame();
  const points=game.scene.children[0],g=points.geometry;
  const n=compact?360:960;
  const count=()=>points.visible?g.drawRange.count:0;
  assert.equal(count(),n);
  assert.equal(points.material.uniforms.night.value,.7);
  const pos=g.getAttribute('position'),style=g.getAttribute('styleData');
  const prev=pos.getX(0);
  frame();assert.notEqual(prev,pos.getX(0));
  game.camera.position.set(-540,21,1102);
  frame();
  for(let i=0;i<n;i++){
    assert(Math.abs(pos.getX(i)+540)<=12);
    assert(Math.abs(pos.getY(i)-21)<=7);
    assert(Math.abs(pos.getZ(i)-1102)<=12)
  }
  game.camera.position.set(0,1.7,0);
  game.settings.weather='clear';game.state.speed=5;
  frame(.1);assert(count()>0);assert.equal(style.getX(0),2);
  game.world.onLawn=()=>false;game.state.mode='bike';
  frame(.1);assert.equal(style.getX(0),1);
  for(const mode of ['kayak','sail']){
    game.state.mode=mode;game.settings.weather='snow';
    for(let i=0;i<30;i++){
      frame();assert(count()>n&&count()<=n+64);assert.equal(style.getX(n),3)
    }
  }
  game.settings.reduce=true;frame();assert.equal(count(),0);
  game.settings.reduce=false;game.settings.weather='clear';game.state.speed=0;
  frame();assert.equal(count(),0);
  assert.equal(game.scene.children.length,1);

  game.state.mode='walk';
  game.climate={rain:.25,snow:.5};
  frame();
  const rain=game.scene.getObjectByName('Rain streaks'),u=rain.material.uniforms;
  const drops=rain.geometry.getAttribute('drop'),lightCount=rain.geometry.instanceCount;
  assert(rain.visible&&lightCount>0&&lightCount<drops.count);
  assert.equal(u.night,game.light.u.twilight);
  assert.equal(particleState(game).points,points);
  assert.throws(()=>drawWithoutParticles(game,()=>{
    assert(!rain.visible&&!points.visible);
    throw Error('simulated draw failure')
  }),/simulated draw failure/);
  assert(rain.visible&&points.visible);
  assert.equal(count(),n);
  const opacity=()=>Array.from({length:n},(_,i)=>style.getZ(i)).filter(x=>x>0).length;
  const half=opacity();
  assert(half>n*.4&&half<n*.7);
  game.climate.snow=.95;frame();assert(opacity()>half);
  game.climate={rain:1,snow:0};
  let samples=0;
  game.world.floor=()=>{samples++;return .2};
  game.wind={x:-5,z:2};
  const previous=u.travel.value.clone();
  updateParticles(game,.05);
  assert(u.travel.value.x<previous.x&&u.travel.value.y<previous.y&&u.travel.value.z>previous.z);
  assert.equal(rain.geometry.instanceCount,compact?1200:2880);
  assert(samples>0&&samples<=5&&count()>0&&count()<=64);
  assert.equal(style.getX(0),4);assert(pos.getY(0)>.2);
  for(let i=0;i<250;i++)frame();
  assert(Math.abs(u.travel.value.y)<11&&Math.abs(u.travel.value.x)<16);
  assert.equal(rain.geometry.getAttribute('drop'),drops);
  assert.equal(drops.version,0);
  game.interior=true;frame();assert(!rain.visible&&!points.visible);
  game.interior=false;game.settings.reduce=true;frame();assert(!rain.visible&&!points.visible);
  game.settings.reduce=false;frame();assert(rain.visible);
  game.climate.rain=0;frame();assert(!rain.visible&&!points.visible);
  assert.equal(game.scene.children.length,2)
}
console.log('Snow drift, rain streaks, mixed weather, spray, pooling and reduced motion passed.');
