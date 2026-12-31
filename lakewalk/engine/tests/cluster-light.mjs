import assert from 'node:assert/strict';
import * as T from 'three';
import {ClusterLight,slice} from '../src/cluster-light.js';
import {registerGlazing} from '../src/building-glazing.js';
import {Batch} from '../src/mesh.js';

const units=new Batch();
for(let i=0;i<50;i++){
  const x=i*2;
  units.quad([x,1,0],[x+1,1,0],[x+1,3,0],[x,3,0],0,-1);
}
const mesh=registerGlazing(units.mesh(new T.MeshBasicMaterial()),true);
const windows=mesh.userData.apertures;
assert(windows.length>5&&windows.length<40);
for(const w of windows)assert(w.seed>=.58&&w.nz===1&&w.h===2);
const cam=new T.PerspectiveCamera(60,1,.05,500);
cam.position.set(0,2,0);cam.updateMatrixWorld();
const c=new ClusterLight();
const pane={...windows[0],x:0,y:2,z:-20,floor:0};
const group=[pane,{...pane,z:40},{...pane,x:-60},{...pane,y:14}];
const g={light:{u:{twilight:{value:1}}},stream:{apertures:new Map([['t',group]])},q:2};
const draw=(side=800)=>c.update(g,cam,side,side);
draw();
assert.equal(c.count,1);
const sample=d=>c.counts[(slice(d)*12+6)*16+8];
assert.equal(sample(20),1);assert.equal(sample(1),0);assert.equal(sample(50),0);
assert.equal(c.counts[(slice(20)*12+6)*16],0);
draw(40);assert.equal(c.count,0);
draw(75);assert(c.values[3]>0&&c.values[3]<1);
draw();assert.equal(c.values[3],1);
group.push(...Array(50).fill(pane));
draw();assert(c.overflow>0&&c.max===48&&sample(20)===48);
g.light.u.twilight.value=0;
draw();assert.equal(c.uniforms.clusterCount.value,0);
console.log('Apertures, coverage, depth slices, culling, overflow and dusk passed');

// A crowded night street. Project samples throughout each emitter's
// sphere, including the boundaries between frustum slices and TAA phases.
let tested=0,rejected=0,candidates=0;
for(let i=0;i<90;i++){
  const z=4+i*.56;
  cam.projectionMatrix.elements[8]=.002*Math.sin(i);
  cam.projectionMatrix.elements[9]=-.003*Math.cos(i);
  const spot={...pane,x:Math.sin(i*3.17)*z*.47,y:1.1+Math.sin(i)*2.1,z:-z};
  g.light.u.twilight.value=1;group.splice(0,group.length,spot);draw(1800);
  if(!c.count)continue;
  candidates+=c.candidates;rejected+=c.rejected;
  for(let j=0;j<512;j++){
    const a=j*2.39996323,b=j/256-1,r=5.99999*Math.sqrt(1-b*b);
    const point=new T.Vector3(spot.x+r*Math.cos(a),spot.y+r*Math.sin(a),spot.z+5.99999*b);
    const k=slice(-point.z);
    point.project(cam);
    if(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))>=1)continue;
    const x=Math.floor((point.x+1)*8),y=Math.floor((point.y+1)*6);
    assert(c.counts[(k*12+y)*16+x]>0,'sphere sample rejected');
    tested++
  }
}
assert(tested>10000&&rejected>0);
console.log({tested,rejected,candidates});

// Native compute owns assignment. Preserve the sorted emitter records,
// without uploading CPU lists or adding the same light in both passes.
group.splice(0,group.length,...Array.from({length:65},(_,i)=>({...pane,z:-15-i*.02})));
c.update(g,cam,1024,768);
const emitters=c.values.slice(),version=c.uniforms.bins.value.version;
assert.equal(c.count,65);
c.values.fill(0,0,65*12);
c.update(g,cam,1024,768,true);
assert.equal(c.count,65);
assert.deepEqual(c.values,emitters);
assert.equal(c.candidates,0);
assert.equal(c.uniforms.clusterCount.value,0);
assert.equal(c.uniforms.bins.value.version,version);
