// The CPU version of the real skinned skipper, moving rig and helm view.
// No DOM, render context, screenshots or substitute skeletons are needed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {decodeVisitors} from '../src/visitor-library.js';
import {Player} from '../src/player.js';
import {SailingBoat} from '../src/sailing-boat.js';
import {boomLength,boomRise,pinY,pinZ} from '../src/sailing-forms.js';
import {SailingWake} from '../src/sailing-wake.js';
import {PaddleWake} from '../src/paddle-wake.js';
import {idealSheet} from '../src/sailing-rules.js';
import {boardAngle,pivotY,pivotZ} from '../src/sailing-board.js';
import {bottom} from '../src/sailing-hull.js';
import {clamp} from '../src/geo.js';

const buf=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
const light={u:{},visitors,sun:new T.Vector3(.654203,.601815,.458079).normalize()};
const scene=new T.Scene(),world={collideWater:()=>null,floor:()=>0};
const state={x:0,z:0,yaw:11.1,mode:'sail',pitch:-9};
const player=new Player(world,state,null,()=>{}),s=player.sail;
const boat=new SailingBoat(scene,light);
const remote=new SailingBoat(scene,light,{remote:true});
const other=new SailingBoat(scene,light,{remote:true,visitor:'m04',number:73});
assert.deepEqual(boat.paint.u.sailNo.value.toArray(),[2,7]);
assert.deepEqual(other.paint.u.sailNo.value.toArray(),[7,3]);
const q=(...a)=>new T.Vector3(...a),xAxis=q(1,0,0),v=q(),b=q(),c=q(),w=q();
const f=n=>+n.toFixed(4);
assert(player.relocate(state));
const snapshot=s.pose();
function counts(boat,helm=false,distance=0){
  const {x,z,yaw,speed}=state;
  boat.sync({x,z,yaw,speed},snapshot,19,{helm,distance});
  let faces=0,draws=0,nonHumanBytes=0;
  for(const {geometry:g} of boat.root.children){
    const {position,normal,region}=g.attributes;
    const {array:idx}=g.index;
    const end=Math.min(idx.length,g.drawRange.count);
    if(!g.boundingSphere)g.computeBoundingSphere();
    for(let j=0;j<end;j++){
      const i=idx[j];
      v.fromBufferAttribute(position,i);
      assert(g.boundingSphere.distanceToPoint(v)<1e-5);
      if(normal)assert(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<.012)
    }
    if(!region)nonHumanBytes+=Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,idx.byteLength);
    faces+=end/3;draws++
  }
  return {faces,draws,nonHumanBytes}
}
const helm=counts(boat,true),body=boat.crew.mesh.geometry;
const chase=counts(boat,false),full=boat.crew.mesh.geometry;
const far=counts(remote,false,50);
assert(helm.faces<28500&&chase.faces<33000&&helm.draws<=10&&far.faces<11000);
assert(helm.nonHumanBytes<1.25e6&&far.nonHumanBytes<480000);
assert.equal(body.attributes.position,full.attributes.position);
assert(body.drawRange.count<full.index.count);
assert.equal(full.drawRange.count,Infinity);
assert(boat.hull.geometry!==remote.hull.geometry);
assert.equal(remote.hull.geometry,other.hull.geometry);
assert.equal(remote.kit,boat.kit);
assert.equal(boat.wash,undefined);
assert.equal(remote.wash.geometry,other.wash.geometry);
assert.notEqual(remote.wash.material,other.wash.material);
assert(remote.wash.visible&&far.draws===10);
other.sync({x:25,z:42,yaw:93,speed:3.41},snapshot,21,{distance:81});
assert(!other.wash.visible);
other.sync({x:25,z:42,yaw:93,speed:3.41},snapshot,21,{distance:13});
assert(other.wash.visible&&other.wash.material.uniforms.wash.value.y>.7);
assert.equal(boat.seal.material.colorWrite,false);
assert(boat.seal.renderOrder>0&&boat.seal.renderOrder<45);

// Plate and handle turn together around the actual pivot bolts.
const plate=boat.board.geometry.attributes.position;
let last=0;
for(let j=0;j<=100;j++){
  let lo=0,hi=0;
  const angle=boardAngle(j/100);
  for(let i=0;i<plate.count;i++){
    v.fromBufferAttribute(plate,i).applyAxisAngle(xAxis,angle);
    lo=Math.min(lo,v.y+pivotY);hi=Math.max(hi,v.y+pivotY);
    if(v.z+pivotZ>.59)assert(v.y+pivotY<.052)
  }
  assert(lo<last&&hi>.395&&hi<.61);
  if(!j)assert(lo<-.18&&lo>-.21);
  if(j===100)assert(lo<-.98&&lo>-1.02);
  last=lo
}

// Exercise both mesh densities and verify every moving attachment.
let minArea=10,maxArea=0,shadows=0,longest=0;
const detector=new SailingWake(),U=new T.Vector4(),V=new T.Vector4();
const uniforms={sailShadeU:{value:U},sailShadeV:{value:V}};
for(const vessel of [boat,remote]){
  const {fabric,lines}=vessel;
  for(let j=0;j<64;j++){
    if(j%2)light.sun.set(-.864,.2756,.421).normalize();
    else light.sun.set(.654203,.601815,.458079).normalize();
    const t=j*.169,a=Math.sin(t*1.71);
    const pose={boom:a*1.421,crew:-Math.tanh(1.19*a),rudder:Math.cos(j*.616),load:.5+.5*Math.sin(j*.52),heel:.26*a};
    vessel.sync(state,pose,t);
    if(j%12===0){
      const normals=fabric.geometry.attributes.normal.array,actual=normals.slice();
      fabric.geometry.computeVertexNormals();
      for(let k=0;k<normals.length;k++)assert(Math.abs(actual[k]-normals[k])<1e-6)
    }
    detector.shadow(uniforms,vessel);
    if(U.w>.002){
      const {across:n,up:m}=fabric;
      for(const [k,X,Y] of [[0,0,0],[n,1,0],[(n+1)*m,0,1]]){
        v.fromBufferAttribute(fabric.position,k).applyMatrix4(vessel.root.matrixWorld);
        v.addScaledVector(light.sun,-v.y/light.sun.y);
        longest=Math.max(longest,Math.hypot(v.x,v.z));
        assert(Math.abs(U.x*v.x+U.y*v.z+U.z-X)<.0001);
        assert(Math.abs(V.x*v.x+V.y*v.z+V.z-Y)<.0001)
      }
      shadows++
    }
    for(const g of [fabric.geometry,lines.geometry]){
      let sum=0;
      const {position:p}=g.attributes,idx=g.index.array;
      const end=Math.min(idx.length,g.drawRange.count);
      for(let i=0;i<end;i+=3){
        v.fromBufferAttribute(p,idx[i]);
        b.fromBufferAttribute(p,idx[i+1]).sub(v);
        c.fromBufferAttribute(p,idx[i+2]).sub(v);
        const area=b.cross(c).length()*.5;
        assert(area>1e-11&&area<.41);
        sum+=area
      }
      if(g===fabric.geometry){minArea=Math.min(minArea,sum);maxArea=Math.max(maxArea,sum)}
    }
    for(const line of fabric.ribbons){
      if(line.anchor)v.fromArray(line.anchor);
      else v.fromBufferAttribute(fabric.position,line.attachment);
      b.fromBufferAttribute(fabric.position,line.base);
      c.fromBufferAttribute(fabric.position,line.base+1);
      assert(v.distanceTo(b.lerp(c,.5))<1e-5)
    }
  }
}
assert(minArea>6.55&&maxArea<7.26&&shadows>100);
assert(longest>18&&longest<21);

// Borrow the same four world-space marks as the kayak. Photo mode
// stops simulation time without losing the trail. A jump or reduced
// motion clears it, and switching to a kayak keeps its very first stroke.
const wake=new PaddleWake(),marks=detector.track;
const waterState={x:17,z:-85,yaw:29,speed:3.32};
for(let j=0;j<170;j++){
  waterState.x+=.044;waterState.z-=.053;
  waterState.yaw+=.394;
  detector.update(wake,waterState,12+j*.022,false,boat)
}
assert.equal(wake.u.bladeWaves.value,marks);
assert.equal(wake.u.boatState.value.x,1);
assert(wake.u.boatState.value.y>2.6);
assert(marks.every((point,i)=>point.w>0&&(!i||point.z<marks[i-1].z)));
const frozen=marks.map(m=>m.toArray());
detector.update(wake,waterState,12+169*.022,false,boat);
assert.deepEqual(marks.map(m=>m.toArray()),frozen);
waterState.x+=110;
detector.update(wake,waterState,15.83,false,boat);
assert(marks.every(point=>point.w===0));
detector.update(wake,waterState,16.4,true,boat);
assert(marks.every(point=>point.w===0));
wake.u.boatState.value.set(1,.63);
detector.reset(wake);
assert.equal(wake.u.boatState.value.y,.63);
assert.equal(wake.u.bladeWaves.value,wake.marks);
assert.equal(wake.u.sailShadeU.value.w,0);

// Both colors must remain on their respective faces of the moving
// sail. An eased sheet lifts the windward yarn. With the sheet drawn
// in the same yarn should stream back, clear of the leeward one.
let yarns=0;
const fabric=boat.fabric,cloth=fabric.position,stride=fabric.across+1;
const crossing=q(),root=q(),normal=q(),mid=q(),tip=q();
const read=(a,j)=>a.fromBufferAttribute(cloth,j);
for(const offset of [0,.27,-.24])for(let k=0;k<190;k++){
  const angle=1.23*Math.sin(.0371*k)*.5+(k<95?1.3:-1.3),tack=Math.sign(angle);
  const trim=clamp(idealSheet(angle)+offset,.087,1.462);
  const pose={boom:-tack*trim,heel:-tack*.2,crew:tack*.84,load:offset===0?.963:.29};
  fabric.update(pose,{angle,trueAngle:angle*1.17,tack,speed:5},.071*k);
  for(const {side,anchor,attachment:i,base,steps} of fabric.ribbons){
    if(!side||anchor)continue;
    read(root,i);
    read(crossing,i+1).sub(read(v,i-1));
    read(normal,i+stride).sub(read(v,i-stride)).cross(crossing).normalize();
    for(let j=1;j<=steps;j++){
      const index=base+2*j;
      read(mid,index).lerp(read(tip,index+1),.5).sub(root);
      assert(mid.dot(normal)*side>.001);
      yarns++
    }
    if(side===tack&&offset>0)assert(mid.y>0);
    if(side===tack&&offset===0)assert(Math.abs(mid.y)<.035)
  }
}

// Seated, hanging out and crossing the boat. Check grip coordinates after
// skinning and lengths on every available body, including distant meshes.
let maxHand=0,maxArm=0,maxThigh=0,frames=0,minGap=1,footGap=0;
const controls=boat.controls,numbers=new Set();
assert.equal(boat.paint.u.onTiller.value,controls.handle);
assert.equal(boat.paint.u.onSheet.value,controls.collection);
for(const id of visitors.keys()){
  boat.setVisitor(id);
  const {x:ten,y:unit}=boat.paint.u.sailNo.value;
  assert(ten>=1&&ten<=9&&unit>=0&&unit<=9);
  numbers.add(ten*10+unit);
  assert.equal(boat.paint.u.shoes.value,boat.crew.shoes);
  const {asset,bind,pose}=boat.crew.visitor;
  const joint=(name,i)=>q(...asset.joints[name]).applyMatrix4(pose[i]);
  for(let k=-24;k<=24;k++){
    const crew=k/24,live={boom:-.41*crew,heel:-.24*crew,crew,rudder:Math.sin(.58*k),load:.91};
    controls.place(live);boat.crew.update(live,controls,k*.079,false);
    for(const p of pose)assert(p.elements.every(Number.isFinite)&&Math.abs(p.determinant())>.12);
    for(let i=0;i<2;i++){
      const prefix=i?'L ':'R ',sign=i?1:-1,j=3+5*i;
      const hip=joint(prefix+'Thigh',j),knee=joint(prefix+'Calf',j+1);
      const shoulder=joint(prefix+'UpperArm',j+3),elbow=joint(prefix+'Forearm',j+4);
      if(Math.abs(crew)>.73){
        const goal=sign*crew>0?controls.grip:controls.sheet;
        v.set(-sign*.031,.069,.003).applyMatrix4(bind[13+i].clone().invert()).applyMatrix4(pose[13+i]);
        maxHand=Math.max(maxHand,v.distanceTo(goal))
      }
      if(Math.abs(k)===19||Math.abs(k)===24){
        const {position,jointIds}=asset.geometry.attributes;
        let sole=Infinity;
        for(let n=0;n<position.count;n++){
          if(jointIds.getX(n)!==j+2||position.getY(n)>.052)continue;
          v.fromBufferAttribute(position,n).applyMatrix4(pose[j+2]);
          sole=Math.min(sole,v.y-bottom(v.z)+.003)
        }
        footGap=Math.max(footGap,Math.abs(sole))
      }
      maxArm=Math.max(maxArm,shoulder.distanceTo(elbow));
      maxThigh=Math.max(maxThigh,hip.distanceTo(knee))
    }
  }
}
assert.equal(numbers.size,visitors.size);
assert(visitors.size>=13&&footGap<.005&&maxHand<1e-6&&maxArm<.377&&maxThigh<.465);

// Full circles with the sheet trimmed, eased and held tight. The head
// should duck below the spar and stay behind the mainsheet block.
const pin=q(0,pinY,pinZ),farEnd=q(),head=q(),end=q(),along=q();
function clearance(from,a,b,r){
  along.subVectors(b,a);
  const t=clamp(v.subVectors(from,a).dot(along)/along.lengthSq());
  minGap=Math.min(minGap,from.distanceTo(w.copy(a).addScaledVector(along,t))-r)
}
for(const id of ['f09','m06'])for(const key of ['KeyA','KeyD']){
  boat.setVisitor(id);
  const {pose,asset}=boat.crew.visitor;
  for(const sheet of [null,.0873,1.46]){
    player.relocate({x:0,z:0,yaw:11,pitch:-8});
    s.go();player.tick(5);
    if(sheet)s.setTrim(sheet);
    if(key==='KeyD')player.keys.add('ShiftLeft');
    player.keys.add(key);
    for(let k=0;k<874;k++){
      player.tick(.0125);frames++;
      controls.place(s);boat.crew.update(s,controls,s.time,false);
      head.fromArray(asset.joints.Head).applyMatrix4(pose[2]);head.y+=.072;
      farEnd.set(boomLength*Math.sin(s.boom),pinY+boomLength*boomRise,pinZ+boomLength*Math.cos(s.boom));
      end.copy(pin).lerp(farEnd,1.354/boomLength);end.y-=.106;
      clearance(head,pin,farEnd,.152);
      clearance(head,b.set(0,.449,.219),end,.108)
    }
  }
}
assert(minGap>.026,'boom clearance '+minGap);

// Hold the full rig above the controls on narrow and wide screens.
// Check a full orbit on trimmed reaches, loose runs and photographs.
const camera=new T.PerspectiveCamera(60,.46,.05,6800),vp=new T.Matrix4(),worldToClip=new T.Matrix4();
let views=0,margin=1,skyClear=1,waterClear=1;
for(let yaw=0;yaw<359;yaw+=35){
  s.time=12;
  player.relocate({x:0,z:0,yaw,pitch:-8});
  if(!s.chase)s.camera();
  s.go();player.tick(7.43);
  for(const eased of [false,true]){
    if(eased){s.setTrim(1.42);player.tick(2.14)}
    boat.sync(state,s,s.time,{air:s.air});
    boat.root.updateMatrixWorld(true);
    for(const [a,cut,right=0,roof=0] of [[390/844,.284],[320/568,.421],[.865,.281],[.39,0],
      [1280/760,.102,.207],[1101/760,.104,.257,.15],[568/320,.207,.401],
      [466/548,.41],[872/621,.112,.28,.21],[1.032,.133,.33]]){
      camera.aspect=a;s.inset=s.strip=cut;s.right=right;s.top=roof;
      for(let angle=-180;angle<180;angle+=30){
        s.look=angle;state.pitch=-6;
        player.camera(camera,false);
        vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        views++;
        for(const obj of [boat.hull,boat.boom,boat.rudder,boat.root.getObjectByName('Mainsail and telltales')]){
          worldToClip.multiplyMatrices(vp,obj.matrixWorld);
          const pos=obj.geometry.attributes.position;
          for(let i=0;i<pos.count;i+=obj===boat.hull?29:4){
            v.fromBufferAttribute(pos,i);
            if(obj===boat.rudder&&v.y<0)continue;
            v.applyMatrix4(worldToClip);
            margin=Math.min(margin,1-Math.abs(v.x));
            skyClear=Math.min(skyClear,1-v.y-2*Math.min(roof,.146));
            waterClear=Math.min(waterClear,1+v.y-2*cut);
          }
        }
      }
    }
  }
}
s.inset=s.strip=s.right=s.top=0;
assert(margin>.02&&skyClear>.02&&waterClear>.02);

let commonDisposals=0,ownedDisposals=0,washDisposals=0;
remote.wash.geometry.addEventListener('dispose',()=>washDisposals++);
other.wash.material.addEventListener('dispose',()=>washDisposals++);
remote.wash.material.addEventListener('dispose',()=>washDisposals++);
remote.hull.geometry.addEventListener('dispose',()=>commonDisposals++);
boat.kit.swatch.addEventListener('dispose',()=>commonDisposals++);
boat.kit.seal.geometry.addEventListener('dispose',()=>commonDisposals++);
for(const owned of [boat.paint.shell,boat.paint.cloth,boat.fabric.geometry,boat.lines.geometry,boat.crew.vest.geometry])
  owned.addEventListener('dispose',()=>ownedDisposals++);
other.sync({x:NaN,z:0,yaw:3},snapshot,0);
assert(!other.root.visible);
other.sync({x:1,z:0,yaw:33,forward:2},null,0);
assert(other.root.visible&&other.root.position.y<.042);
boat.dispose();boat.dispose();other.dispose();
assert.equal(ownedDisposals,5);assert.equal(commonDisposals,0);
assert.equal(washDisposals,1);
remote.dispose();
assert.equal(scene.children.length,0);
assert.equal(commonDisposals,3);assert.equal(washDisposals,3);
console.log({helm,chase,far,minArea:f(minArea),maxArea:f(maxArea),
  views,yarns,margin:f(Math.min(margin,skyClear,waterClear)),visitors:visitors.size,frames,shadows,longest:f(longest),maxHand:f(maxHand),footGap:f(footGap),maxArm:f(maxArm),maxThigh:f(maxThigh),minGap:f(minGap)});
