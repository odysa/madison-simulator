// The sampling ray moves within a pixel. A static point at a known depth
// must still project back to exactly the same unjittered camera position.
import {strict as assert} from 'node:assert';
import * as T from 'three';
import {Temporal} from '../src/temporal.js';
for(const [w,h,fov] of [[1900,1080,64],[432,934,76],[2048,1189,8.05]]){
  const c=new T.PerspectiveCamera(fov,w/h,.065,11200);
  c.position.set(-697,2.7,-100.7);c.rotation.set(-.14,-.375,.001,'YXZ');
  c.updateMatrixWorld(true);
  const u={},taa=new Temporal(u);
  taa.resize(w,h,true);
  const selected=new T.Vector3(-692,3.5,-119);
  const error=(a,b)=>Math.hypot(w*(a.x-b.x),h*(a.y-b.y))*.5;
  let last,largest=0;
  const offsets=[];
  for(let i=0;i<82;i++){
    if(i>16){
      c.position.x+=.108;
      c.rotation.y+=.00167;
      c.updateMatrixWorld(true)
    }
    const sample=selected.clone().project(c);
    const inv=c.projectionMatrixInverse.clone();
    taa.start(c,w,h);
    const hit=selected.clone().project(c);
    if(i>0&&i<=8)offsets.push([(hit.x-sample.x)*w*.5,(hit.y-sample.y)*h*.5]);
    if(last){
      const projected=sample.clone().applyMatrix4(u.reprojection.value);
      largest=Math.max(largest,error(last,projected));
      assert(largest<1e-6)
    }
    taa.finish(c);
    assert(inv.equals(c.projectionMatrixInverse));
    last=sample
  }
  for(let j=0;j<2;j++){
    const list=offsets.map(p=>p[j]);
    assert(Math.abs(list.reduce((a,b)=>a+b))<1e-8);
    assert.equal(new Set(list.map(x=>x.toFixed(5))).size,8);
    assert(list.every(v=>Math.abs(v)<.5))
  }
  taa.resize(w,h,false);assert(!taa.buffers);
  console.log(w,h,'Max drift (px)',largest)
}
