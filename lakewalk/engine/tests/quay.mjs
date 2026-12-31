// Inspect the same batch used outdoors and from the Rathskeller windows.
// A short arc needs many corners. Its tessellation must not introduce seams
// into the straight steps, or change their height relative to the player.
import assert from 'node:assert/strict';
import * as T from 'three';
import {shorePaving} from '../src/quay.js';
import {center,stageRadius,arc,waterline,seats,stepRun,deckLevel,flights,
  topOfStairs,waterfrontHeight} from '../src/waterfront.js';

const group=new T.Group();
const surface=(x,z)=>waterfrontHeight(x,z,0);
shorePaving(group,{altitude:surface,circle(){}},{solid:new T.ShaderMaterial(),u:{}});
const mesh=group.getObjectByName('Granite seating steps and level promenades');
assert(mesh&&mesh.layers.isEnabled(1));
const {position:p,uv,tile}=mesh.geometry.attributes;
const left=center-stageRadius,right=center+stageRadius,edge=1e-5;
const eq=(a,b,e=edge)=>assert(Math.abs(a-b)<e,`${a} expected ${b}±${e}`);
const levels=new Map(),curve=[];
function addLine(y,x,X){
  if(!levels.has(y))levels.set(y,[]);
  levels.get(y).push([x,X])
}
let pieces=0;
for(let i=0;i<p.count;i+=4){
  const x=p.getX(i),X=p.getX(i+1),z=p.getZ(i),Z=p.getZ(i+1),y=p.getY(i);
  if(x<left-edge||X>right+edge||x>=X)continue;
  const kind=tile.getX(i);
  if(kind===2||kind===5){
    assert(X-x>1.5&&X-x<2.5,'Stone tread width '+(X-x));
    for(let j=1;j<=3;j++)eq(y,p.getY(i+j));
    eq(uv.getX(i),0);eq(uv.getX(i+1),1);
    addLine(y,x,X);
    if(kind===2){
      const step=seats.findIndex(h=>Math.abs(h-y)<edge);
      assert(step>=0);
      eq(z,waterline(x)+.011+step*stepRun);
      eq(Z,waterline(X)+.011+step*stepRun);
      eq(p.getZ(i+2),waterline(X)+(step+1)*stepRun);
      eq(p.getZ(i+3),waterline(x)+(step+1)*stepRun)
    }
  }
  if(kind===4&&Math.abs(y-deckLevel)<edge){
    // At the steep ends, rounding the x coordinate to Float32 moves
    // the analytic z by up to a fraction of a millimetre.
    eq(z,arc(x),.0003);eq(Z,arc(X),.0003);
    eq(p.getY(i+2),topOfStairs-.011);
    if(uv.getX(i)===0)pieces++;
    curve.push([x,X,uv.getX(i),uv.getX(i+1)])
  }
}
const stoneCount=Math.round(stageRadius);
assert.equal(levels.size,seats.length+flights.reduce((a,f)=>a+f.n,0));
for(const spans of levels.values()){
  assert.equal(spans.length,stoneCount);
  let last=left;
  for(const [a,b] of spans){eq(a,last);last=b}
  eq(last,right)
}
assert.equal(pieces,stoneCount);
assert(curve.length>=36&&curve.length<=48);
let prior=left,u=1;
for(const [a,b,uvA,uvB] of curve){
  eq(a,prior);eq(uvA,u===1?0:u);prior=b;u=uvB;
}
eq(prior,right);eq(u,1);

// Shoot through the actual triangles along both sides of each joint and
// across the lower and upper landings, away from their 11 mm bevels.
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
let probes=0;
for(let i=0;i<stoneCount;i++)for(const fraction of [.001,.25,.5,.75,.999]){
  const x=left+(i+fraction)*2*stageRadius/stoneCount;
  const points=seats.map((h,k)=>[waterline(x)+(k+.55)*stepRun,h]);
  points.push([waterline(x)+3*stepRun+.055,deckLevel],[arc(x)-.07,deckLevel],
    [arc(x)+.07,topOfStairs],[flights[0].z-.03,topOfStairs]);
  for(const [z,y] of points){
    ray.ray.origin.set(x,10,z);
    const hit=ray.intersectObject(mesh,false);
    assert(hit.length,'Gap at '+[x,z]);
    eq(hit[0].point.y,y);eq(surface(x,z),y);
    probes++
  }
}
console.log({probes,landings:levels.size,blocks:pieces,stage:curve.length,triangles:mesh.geometry.index.count/3});
