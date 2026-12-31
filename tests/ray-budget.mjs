import {strict as assert} from 'node:assert';
import {Mesh,PerspectiveCamera,ShaderMaterial,Vector4} from 'three';
import {Optics} from '../src/optics.js';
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
// Sustained ~35 FPS (28 ms) under heavy glass reflections steps down and
// holds off the settled 1.92x target expansion until headroom recovers.
move(52,.028);
assert.equal(budget.level,1);
for(let i=0;i<12;i++)budget.update(c,0,true,true,false);
assert(budget.cameraStill);
assert.equal(budget.reflection(1,false,false,false),initial*.68);
move(52,.016);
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
// Moving again should change the draw rectangle, not recreate color and
// depth storage on every stop. Check the same target that Optics binds.
const reflector=new Mesh(undefined,new ShaderMaterial());
reflector.material.userData.raySurface='enamel';
const uniforms={rayHeader:{value:new Vector4(1)},rayViewport:{value:new Vector4()},rayReflection:{value:null}};
const renderer={getClearAlpha(){return 1},setClearAlpha(){},setRenderTarget(){},render(){}};
const optics=new Optics(renderer,null,false,false,{u:uniforms});
const {reflections,rayBudget}=optics;
function draw(moving,still=-1){
  if(moving)c.position.x+=.12;
  rayBudget.update(c,.016,true,false,false);
  reflections.render(reflector,c,optics.q,still);
  const t=reflections.target,{width,height}=optics.image;
  const k=Math.min(1,Math.sqrt(rayBudget.reflection(optics.q,false,false,still>=0)/(width*height)));
  const w=Math.round(width*k),h=Math.round(height*k);
  assert.deepEqual(t.viewport.toArray(),[0,0,w,h]);
  assert.deepEqual(t.scissor,t.viewport);
  assert.equal(t.scissorTest,w<t.width||h<t.height);
  assert.deepEqual(uniforms.rayViewport.value.toArray(),[w/width,h/height,w,h]);
  assert.equal(uniforms.rayReflection.value,t.texture);
  return t
}
optics.targets(1708,960,2);
const target=draw(true);
let released=0;
target.addEventListener('dispose',()=>released++);
for(let i=0;i<4;i++){
  for(let j=0;j<11;j++)assert.equal(draw(false),target);
  assert(!target.scissorTest);
  assert.equal(draw(true),target);
  assert(target.scissorTest);
}
assert.equal(released,1); // First expansion only.
for(let i=0;i<4;i++)assert(!draw(false,i).scissorTest);
assert(!draw(true).scissorTest); // Drop the capture allocation.
assert.equal(released,3);
for(let j=0;j<11;j++)draw(false);
optics.targets(800,600,1);
assert(!draw(true).scissorTest);
uniforms.rayHeader.value.x=0;
reflections.render(reflector,c,1,-1);
assert.equal(reflections.target,null);
assert.equal(uniforms.rayReflection.value,null);
assert.equal(uniforms.rayViewport.value.x,0);

console.log('Automatic ray budget, very slow frames, settling, recovery, manual and photo modes pass.');
