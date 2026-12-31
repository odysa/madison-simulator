// Offline geometry checks, including assembly fit and joint continuity.
// Verify the rigging against the actual indexed deck, not its equation.
import assert from 'node:assert/strict';
import * as T from 'three';
import {Kayak} from '../src/kayak.js';

const craft=new Kayak({u:{}});
const vector=new T.Vector3(),point=new T.Vector3();
for(const obj of [craft.hull,craft.paddle]){
  const g=obj.geometry;
  assert(Object.values(g.attributes).every(a=>a.array.every(Number.isFinite)));
  assert(g.index.array.every(j=>j>=0&&j<g.attributes.position.count))
}
const {position:p,normal:n,tile:id}=craft.paddle.geometry.attributes;
for(const s of [-1,1]){
  const clearance=[Infinity,Infinity,Infinity,Infinity];
  let around=0;
  for(let i=0;i<p.count;i++){
    if(p.getX(i)*s<0)continue;
    if(id.getX(i)===9){
      const f=Math.round((s*p.getX(i)-.29)/.021+1.5);
      const r=Math.hypot(p.getY(i),p.getZ(i));
      if(f>=0&&f<=3)clearance[f]=Math.min(clearance[f],r-.0172);
      if(p.getY(i)<-.02)around++
    }
    // Spooned paddle: the upper and lower edges must point outward.
    if(id.getX(i)===18&&Math.abs(p.getY(i))>.065&&Math.abs(n.getY(i))>.62){
      assert.equal(Math.sign(n.getY(i)),Math.sign(p.getY(i)))
    }
  }
  assert(around>30);
  console.log('Grip gaps (mm)',clearance.map(g=>+(g*1000).toFixed(2)));
  assert(clearance.every(g=>g>-.0005&&g<.0005))
}
const deck=craft.hull.geometry,{position,tile}=deck.attributes;
const {along,across}=deck.userData.foredeck;
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0));
let total=0,below=0,min=1,max=0;
for(let i=0;i<position.count;i++){
  if(tile.getX(i)!==8||position.getZ(i)<-1.84||i%2)continue;
  ray.origin.fromBufferAttribute(position,i);ray.origin.y=1;
  for(let t=0;t<along*across*6;t+=3){
    a.fromBufferAttribute(position,deck.index.getX(t));
    b.fromBufferAttribute(position,deck.index.getX(t+1));
    c.fromBufferAttribute(position,deck.index.getX(t+2));
    if(ray.intersectTriangle(a,b,c,false,point)){
      total++;
      const clearance=position.getY(i)-point.y;
      if(clearance<-.0002)below++;
      min=Math.min(min,clearance);max=Math.max(max,clearance);
      break
    }
  }
}
console.log('Deck fittings',{total,below,min,max});
assert(total>1500&&below===0&&max<.04);

// Include the coaming and raised fittings. The high hand may cross
// the side of the boat, but neither forearm can cut through the hull.
let nearest=2,farthest=-1,delta=0,gap=1;
const surface=[];
for(let i=0;i<position.count;i++){
  if(position.getZ(i)>-1.02)surface.push(new T.Vector3().fromBufferAttribute(position,i))
}
const arm=new T.Vector3();
function clearance(a,b,t,r){
  arm.lerpVectors(a,b,t).applyQuaternion(craft.paddle.quaternion).add(craft.paddle.position);
  let d=2;
  for(const p of surface)d=Math.min(d,p.distanceToSquared(arm));
  gap=Math.min(gap,Math.sqrt(d)-r)
}
for(const turn of [-1,0,1])for(const power of [0,.3,.7,1]){
  const old=[new T.Vector3(),new T.Vector3()];
  for(let k=0;k<=240;k++){
    craft.updatePose(Math.PI*k/120,power,turn,k/60,false);
    const {arms,joints}=craft.paddler;
    for(let i=0;i<2;i++){
      const {wrist,elbow,shoulder,side}=arms[i];
      assert.equal(side,Math.sign(elbow.x));
      assert(Math.abs(elbow.distanceTo(wrist)-.273)<.00001);
      assert(Math.abs(elbow.distanceTo(shoulder)-.322)<.00001);
      const test=(z,id,v)=>{
        vector.set(0,0,z).applyMatrix4(joints[2*i+id]);
        assert(vector.distanceTo(v)<1.e-6)
      };
      test(0,0,wrist);test(.273,0,elbow);test(.273,1,elbow);test(.595,1,shoulder);
      if(k)delta=Math.max(delta,old[i].distanceTo(elbow));
      old[i].copy(elbow);
      vector.copy(elbow).applyQuaternion(craft.paddle.quaternion).add(craft.paddle.position);
      if(k%4===0){
        for(let j=0;j<=5;j++)clearance(wrist,elbow,j/5,.048+.005*j);
        for(let j=1;j<=3;j++)clearance(elbow,shoulder,j/4,.077)
      }
      nearest=Math.min(nearest,Math.abs(vector.x));
      farthest=Math.max(farthest,Math.abs(vector.x));
    }
  }
}
console.log('Arm reach and continuity (m)',{nearest,farthest,delta,gap});
assert(delta<.012&&nearest>.185&&farthest<.52&&gap>0);
