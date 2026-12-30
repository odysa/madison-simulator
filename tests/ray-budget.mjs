import {strict as assert} from 'node:assert';
import {PerspectiveCamera} from 'three';
import {RayBudget} from '../src/ray-budget.js';
import {RayLight} from '../src/ray-light.js';

const c=new PerspectiveCamera(64,1,.065,11200),budget=new RayBudget();
const move=(n,dt,automatic=true,software=false)=>{
  for(let i=0;i<n;i++){c.position.x+=.12;budget.update(c,dt,true,automatic,software)}
};
const initial=budget.reflection(1,false,false,false);
move(51,.062);
assert.equal(budget.level,2);assert(!budget.cameraStill);
move(1,.062);
assert.equal(budget.level,1);
move(104,.082);
assert.equal(budget.level,0);
assert(budget.reflection(1,false,false,false)<initial);
move(104,.016);
assert.equal(budget.level,2);
// Three frames a second is load. One long frame now and then is not.
move(52,.3);
assert.equal(budget.level,1);
move(52,.48);
assert.equal(budget.level,0);
move(104,.016);
for(let i=0;i<8;i++){move(1,.48);move(51,.016);assert.equal(budget.level,2)}
for(let i=0;i<12;i++)budget.update(c,0,true,true,false);
assert(budget.cameraStill);
assert.equal(budget.reflection(1,false,false,false),initial*1.92);
assert.equal(budget.reflection(1,false,true,false),62600*1.92);
c.rotation.y+=.041;
budget.update(c,.044,true,true,false);
assert(!budget.cameraStill);
assert.equal(budget.reflection(2,false,false,false),391000);
assert.equal(budget.diffuse(2,false,false,false),78000);

// A photo preview can stop after eight settling frames, before cameraStill.
// Check the actual uniforms on the move, throughout settling and at capture.
const u={afternoon:{value:0}},light={u:{rayHeader:{value:{x:2}},rayAtlas:{value:{userData:{}}}}};
const rays=new RayLight({u,light,rayBudget:budget,layer:{},image:{width:1708,height:960},
  renderer:{setRenderTarget(){},render(){}}},()=>({}),'');
for(let i=0;i<=8;i++){
  if(i)budget.update(c,0,true,false,false);
  rays.render(c,2,-1);
  assert.equal(u.raySamples.value,2)
}
rays.render(c,2,0);
assert.equal(u.raySamples.value,4);
rays.release();
move(200,.143,false);
assert.equal(budget.level,2);
move(200,.106,true,true);
assert.equal(budget.level,2);
for(const k of ['reflection','diffuse'])for(const compact of [true,false])for(const sw of [true,false]){
  for(const q of [0,1,2]){
    const hi=budget[k](q,compact,sw,true);
    assert(hi>budget[k](q,compact,sw,false)&&hi<=1430000)
  }
}
console.log('Automatic ray budget, very slow frames, settling, recovery, manual and photo modes pass.');
