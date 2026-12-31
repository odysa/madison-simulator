// Headless geometry and braking checks, independent of a WebGL driver.
import assert from 'node:assert/strict';
import * as T from 'three';
import {Bicycle} from '../src/bicycle.js';
const bike=new Bicycle({u:{}}),mesh=bike.bars;
const {attributes,index}=mesh.geometry;
const {position,normal,tile,lever}=attributes;
const swatch=mesh.material.uniforms.swatch.value;
assert.equal(mesh.material.side,T.FrontSide);
assert.equal(bike.scene.children.length,1);
assert.ok(index.count/3<20000,'cockpit triangle budget');
assert.ok(swatch.image.data.byteLength<=65536&&swatch.generateMipmaps);
const P=i=>new T.Vector3().fromBufferAttribute(position,i);
const N=i=>new T.Vector3().fromBufferAttribute(normal,i);
const ids=Array.from({length:position.count},(_,i)=>i);
for(const {array} of Object.values(attributes))assert.ok(array.every(Number.isFinite));
for(const i of ids)assert.ok(Math.abs(N(i).length()-1)<.0001);

// Every visible triangle must face out, including the mirrored glove.
// The two caps of each brake lever contain degenerate pole triangles.
let backfaces=0;
for(let i=0;i<index.count;i+=3){
  const [a,b,c]=[0,1,2].map(j=>index.getX(i+j));
  const n=P(b).sub(P(a)).cross(P(c).sub(P(a)));
  if(n.lengthSq()<1e-24)continue;
  if(n.dot(N(a).add(N(b)).add(N(c)))<0)backfaces++
}
assert.equal(backfaces,0);

function squeezed(i,pull){
  const p=P(i),side=lever.getX(i);
  if(!side)return p;
  const slide=tile.getX(i)===9?T.MathUtils.smoothstep(-p.z,.707,.785):1;
  const amount=pull*slide;
  const xz=new T.Vector2(p.x,p.z).rotateAround(new T.Vector2(.24*side,-.802),.191*side*amount);
  p.y-=amount*.011*T.MathUtils.smoothstep(Math.abs(p.x),.24,.38);
  return p.set(xz.x,p.y,xz.y)
}
const near=(first,other)=>{
  let gap=Infinity;
  for(const a of first)for(const b of other)gap=Math.min(gap,a.distanceToSquared(b));
  return Math.sqrt(gap)*1000
};
let indexGap=0,clearance=100;
for(const side of [-1,1]){
  const hand=ids.filter(i=>side*position.getX(i)>0);
  const fingers=hand.filter(i=>tile.getX(i)===9&&!lever.getX(i));
  const pad=hand.filter(i=>tile.getX(i)===9&&lever.getX(i));
  const brake=hand.filter(i=>tile.getX(i)===7&&lever.getX(i));
  const grip=hand.filter(i=>tile.getX(i)===5).map(P);
  assert.ok(near(fingers.map(P),grip)<4,'fingers floating above leather');
  for(let step=0;step<=12;step++){
    const lever=brake.map(i=>squeezed(i,step/12));
    const tip=pad.map(i=>squeezed(i,step/12));
    indexGap=Math.max(indexGap,near(lever,tip));
    clearance=Math.min(clearance,near(lever,fingers.map(P)))
  }
}
assert.ok(indexGap<2.7,'index lost contact with the lever');
assert.ok(clearance>1,'lever crossed the remaining fingers');

// Check visibility of the gloved hands at rest and under a moving turn.
const camera=new T.PerspectiveCamera();
let count=0;
const renderer={autoClear:true,clearDepth(){},render(){count++}};
const player={state:{mode:'bike',yaw:94,pitch:-3},keys:new Set(),distance:1.5};
const samples=ids.filter(i=>[9,15,16,17].includes(tile.getX(i)));
for(const [w,h] of [[320,912],[360,800],[393,852],[540,720],[800,800],[1280,720],[2200,850]]){
  camera.aspect=w/h;
  for(const turn of [-1,0,1])for(const speed of [0,3.13,7.64,9.74]){
    Object.assign(player,{speed,turn,bob:Math.min(1,speed)});
    bike.lastYaw=null;
    const before=count;
    bike.render(renderer,camera,player,.842,false,false);
    assert.equal(count,before+1);assert.ok(renderer.autoClear);
    bike.cam.updateMatrixWorld(true);mesh.updateMatrixWorld(true);
    for(const i of samples){
      const v=P(i).applyMatrix4(mesh.matrixWorld).project(bike.cam);
      assert.ok(Math.abs(v.x)<1&&v.y<-.12&&v.y> -1,'hand outside the frame at '+w+'×'+h)
    }
  }
}
// Sweep the transition into portrait. Looking down while steering should
// never reveal a cut end of the sleeve or frame inside the viewport.
const ends=ids.filter(i=>[10,14].includes(tile.getX(i))&&position.getY(i)<-1.12);
const transform=new T.Matrix4(),v=new T.Vector3();
for(let i=0;i<=60;i++){
  camera.aspect=.34+i*.013;
  for(const turn of [-1,0,1])for(const speed of [0,3,6.52,9.74])for(const pitch of [-3,-76]){
    Object.assign(player,{speed,turn,bob:Math.min(1,speed),distance:1.19+Math.sin(i)});
    player.state.pitch=pitch;
    bike.lastYaw=null;
    bike.render(renderer,camera,player,.63,false,false);
    bike.cam.updateMatrixWorld(true);
    mesh.updateMatrixWorld(true);
    transform.multiplyMatrices(bike.cam.projectionMatrix,bike.cam.matrixWorldInverse).multiply(mesh.matrixWorld);
    for(const j of pitch < -4?ends:samples){
      v.fromBufferAttribute(position,j).applyMatrix4(transform);
      const inFrame=Math.abs(v.z)<1&&Math.abs(v.x)<1&&Math.abs(v.y)<1;
      assert.equal(inFrame,pitch===-3)
    }
  }
}
console.log({triangles:index.count/3,vertices:position.count,backfaces,indexGap,clearance,poses:count});
