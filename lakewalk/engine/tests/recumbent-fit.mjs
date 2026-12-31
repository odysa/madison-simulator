// Geometry, contact and visibility checks independent of a graphics driver.
import assert from 'node:assert/strict';
import * as T from 'three';
import {Recumbent} from '../src/recumbent.js';
import {cleatMount} from '../src/recumbent-shoes.js';

const V=(x,y,z)=>new T.Vector3(x,y,z);
const normal=(mesh,i)=>V().fromBufferAttribute(mesh.geometry.attributes.normal,i);
const near=(a,b)=>Math.abs(a-b)<.00001;
const degrees=T.MathUtils.radToDeg;
const rider=new Recumbent({u:{}});
const angleRange=[],kneeRange=[];
let meshes=0,triangles=0,bytes=0,closest=Infinity,clearance=Infinity,chainGap=Infinity;

function checkFaces(mesh){
  const {index,attributes:{tile}}=mesh.geometry;
  const a=V(),b=V(),c=V(),out=V(),n=V();
  const {position,normal}=mesh.geometry.attributes;
  for(let j=0;j<index.count;j+=3){
    const i=index.getX(j),k=index.getX(j+1),l=index.getX(j+2);
    assert(tile.getX(i)===tile.getX(k)&&tile.getX(k)===tile.getX(l),'mixed materials across a face');
    a.fromBufferAttribute(position,i);
    b.fromBufferAttribute(position,k).sub(a);
    c.fromBufferAttribute(position,l).sub(a);
    out.fromBufferAttribute(normal,i);
    out.add(n.fromBufferAttribute(normal,k)).add(n.fromBufferAttribute(normal,l));
    assert(b.cross(c).dot(out)>0,'inverted or collapsed face')
  }
}
rider.root.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const {attributes,index}=mesh.geometry;
  assert.equal(mesh.material,rider.mat);
  for(const attribute of Object.values(attributes)){
    assert(attribute.array.every(Number.isFinite));
    bytes+=attribute.array.byteLength
  }
  for(let j=0;j<attributes.normal.count;j++)assert(near(normal(mesh,j).lengthSq(),1));
  bytes+=index.array.byteLength;meshes++;triangles+=index.count/3;
  checkFaces(mesh)
});
assert.equal(meshes,9);
assert(triangles<20000&&bytes<800000);
assert.equal(rider.mat.side,T.FrontSide);

// Both chain spans are straight between the tangent point on the
// chainring and the ferrule. Recover each centerline from its mesh.
const frame=rider.frame.geometry.attributes,rails=[];
for(let i=0;i<frame.tile.count;i++){
  if(frame.tile.getX(i)===25)rails.push(V().fromBufferAttribute(frame.position,i))
}
const count=rails.length/4-1;
assert(count>=5);
const spans=[0,1].map(side=>{
  const center=j=>{
    const v=V();
    for(let i=0;i<count;i++)v.add(rails[(side*(count+1)+i)*2+j]);
    return v.divideScalar(count)
  };
  return new T.Line3(center(0),center(1))
});
const {bikeFrame,joints,bracket,crankTip,chainStart,chainTail}=rider.mat.uniforms;
assert.equal(bikeFrame.value,rider.root.matrix);
assert.equal(crankTip.value,rider.pedals[0].position);
assert(spans[1].start.distanceTo(chainStart.value)<1e-6);
assert(new T.Line3(chainStart.value,chainTail.value).closestPointToPoint(spans[1].end,true,V())
  .distanceTo(spans[1].end)<1e-6,'chain and shade diverged');
for(const {start,end} of spans){
  const radial=start.clone().sub(bracket.value);radial.x=0;
  assert(near(radial.length(),.117),'chain missed the cog');
  assert(near(end.clone().sub(start).dot(radial),0),'chain is not tangent')
}

const crank=new T.Line3(),footPoint=V(),onArm=V();
const stepCount=96;
for(let i=0;i<stepCount;i++){
  const angle=i*2*Math.PI/stepCount;
  rider.updatePose(angle,.12,3*angle);
  for(const [k,leg] of rider.legs.entries()){
    const {hip,knee,ankle,mesh,foot,s,data}=leg;
    const pedal=rider.pedals[k],shoe=foot.geometry.attributes;
    assert.equal(joints.value[k*3],hip);
    assert.equal(joints.value[k*3+1],knee);
    assert.equal(joints.value[k*3+2],ankle);
    const spindle=V(.148*s,-.152*s,0).applyQuaternion(rider.crank.quaternion).add(rider.crank.position);
    assert(pedal.position.distanceTo(spindle)<1e-7,'pedal drifted off axle');
    assert(foot.quaternion.angleTo(pedal.quaternion)<1e-6);
    assert(near(hip.distanceTo(knee),.49)&&near(knee.distanceTo(ankle),.46),'stretched leg');
    const shin=knee.clone().sub(ankle);
    const toe=V(0,1,0).applyQuaternion(foot.quaternion);
    angleRange.push(degrees(shin.angleTo(toe)));
    kneeRange.push(degrees(hip.clone().sub(knee).angleTo(shin.negate())));

    // A physical point on the bottom of the cleat should touch the top
    // surface of the deck. Check both meshes and their actual transforms.
    const sole=V(-s*cleatMount.inset,cleatMount.ball,0);
    const deck=V();
    let bottom=Infinity,top=-Infinity;
    for(let j=0;j<shoe.position.count;j++)bottom=Math.min(bottom,shoe.position.getZ(j));
    const pa=pedal.geometry.attributes;
    for(let j=0;j<pa.position.count;j++){
      if(pa.tile.getX(j)===6)top=Math.max(top,pa.position.getZ(j))
    }
    sole.z=bottom;deck.z=top;
    sole.applyQuaternion(foot.quaternion).add(foot.position);
    deck.applyQuaternion(pedal.quaternion).add(pedal.position);
    assert(sole.distanceTo(deck)<1e-6,'lost contact with pedal');

    // Track clearance against the actual tapered arm throughout the
    // stroke, particularly the inside of the forefoot on the downstroke.
    crank.start.copy(rider.crank.position);crank.start.x=.083*s;
    crank.end.copy(spindle);crank.end.x=crank.start.x;
    for(let j=0;j<shoe.position.count;j++){
      footPoint.fromBufferAttribute(shoe.position,j).applyQuaternion(foot.quaternion).add(foot.position);
      if(s>0)for(const span of spans){
        span.closestPointToPoint(footPoint,true,onArm);
        chainGap=Math.min(chainGap,footPoint.distanceTo(onArm)-.004)
      }
      const t=crank.closestPointToPointParameter(footPoint,true);
      const radius=.014-.0042*t;
      closest=Math.min(closest,crank.at(t,onArm).distanceTo(footPoint)-radius)
    }

    // A consistent set of inward normals would still pass checkFaces().
    // Check the radial sense explicitly across the whole moving surface.
    const stride=mesh.geometry.attributes.position.count/data.rings.length;
    const N=V(),P=V(),C=V(),inv=foot.quaternion.clone().invert();
    const attr=mesh.geometry.attributes;
    for(let row=0;row<data.rings.length;row++){
      C.set(0,0,0);
      for(let j=0;j<stride-1;j++)C.add(P.fromBufferAttribute(attr.position,row*stride+j));
      C.divideScalar(stride-1);
      for(let j=0;j<stride;j++){
        const v=row*stride+j;
        P.fromBufferAttribute(attr.position,v);
        assert(mesh.geometry.boundingSphere.containsPoint(P));
        N.fromBufferAttribute(attr.normal,v);
        assert(near(N.lengthSq(),1));
        if(row===data.rings.length-1){
          footPoint.copy(P).sub(ankle).applyQuaternion(inv);
          clearance=Math.min(clearance,-.022-footPoint.z)
        }
        assert(N.dot(P.sub(C))>0,'leg normals point into the limb')
      }
    }
    if(i%4===0)checkFaces(mesh)
  }
}
assert(chainGap>.02,'shoe clipped a chain run');
assert(closest>.002,'shoe clipped the crank arm');
assert(clearance>.004,'sock stopped short of the shoe lining');
assert(Math.min(...kneeRange)>72&&Math.max(...kneeRange)<158);
assert(Math.min(...angleRange)>80&&Math.max(...angleRange)<102);

// At rest the limbs should keep their buffers. The wheel can still steer.
const stream=rider.legs[0].mesh.geometry.attributes.position;
const version=stream.version;
rider.updatePose(rider.crank.rotation.x,-.1,1);
assert.equal(stream.version,version);
assert.equal(rider.wheelPivot.rotation.y,-.1);

const renderer={autoClear:true,clearDepth(){},render(scene,camera){
  camera.updateMatrixWorld(true);scene.updateMatrixWorld(true)
}};
const camera=new T.PerspectiveCamera(),clip=new T.Matrix4(),v=V();
const visible=p=>Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1;
let views=0;
for(const aspect of [.321,.39,.444,.50,.59,.635,.72,.87,1,1.36,16/9,2.5]){
  camera.aspect=aspect;
  for(const pitch of [-3,-76])for(const speed of [0,26.82])for(const turn of [-1,1]){
    for(let j=0;j<16;j++){
      const player={speed,turn,bob:Math.min(1,speed),state:{mode:'recumbent',yaw:199,pitch}};
      rider.lastYaw=null;rider.raising=1;rider.phase=j*Math.PI/8;
      rider.render(renderer,camera,player,0,false,false);
      assert(renderer.autoClear);
      views++;
      for(const {mesh,foot,data} of rider.legs){
        clip.multiplyMatrices(rider.cam.projectionMatrix,rider.cam.matrixWorldInverse).multiply(mesh.matrixWorld);
        const attr=mesh.geometry.attributes.position;
        for(let i=0;i<attr.count/data.rings.length;i++){
          assert(!visible(v.fromBufferAttribute(attr,i).applyMatrix4(clip)),'visible seat end in portrait')
        }
        if(pitch===-3){
          clip.multiplyMatrices(rider.cam.projectionMatrix,rider.cam.matrixWorldInverse).multiply(foot.matrixWorld);
          assert(visible(v.set(0,.10,0).applyMatrix4(clip)),'instep outside frame');
          assert(visible(v.set(0,.20,-.02).applyMatrix4(clip)),'toes outside frame')
        }
      }
    }
  }
}
const range=a=>[Math.min(...a),Math.max(...a)].map(x=>+x.toFixed(2));
console.log({meshes,triangles,bytes,views,stepCount,ankles:range(angleRange),knees:range(kneeRange),
  shoeToChainMM:+(1000*chainGap).toFixed(2),crankGapMM:+(1000*closest).toFixed(2),sockOverlapMM:+(1000*clearance).toFixed(2)});
