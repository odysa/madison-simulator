// Food, finger contact and serving poses without a renderer. Run from
// the project root with node tests/snack-fit.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {PRODUCTS} from '../src/dining.js';
import {snackFor} from '../src/snack-menu.js';
import {SnackRig} from '../src/snack-rig.js';
import {contactRadius} from '../src/snack-hand.js';
import {serving} from '../src/snack-model.js';
import {contactTable} from '../src/snack-contact.js';
import {Surface,Part} from '../src/snack-geometry.js';

const archive=readFileSync(new URL('../public/art/snack/contact.gz',import.meta.url));
const table=contactTable(gunzipSync(archive));
assert.throws(()=>contactTable(new Uint8Array(2)),/header/);
const V=T.Vector3,out=new V(),projected=new V(),edge=new V(),probe=new V(),point=new V();
const view=new T.PerspectiveCamera(),rig=new SnackRig();
const player={state:{pitch:0},speed:.92,distance:.17};
const close=(a,b,tol=1e-5)=>assert(Math.abs(a-b)<=tol,a+' vs '+b);
const seen=new Set(),poses=new Set(),ids=new Set(Object.values(Surface));
for(const i of [9,10,11,15,16,17])ids.add(i);
const tally={Eat:0,Drink:0,goods:0};
let triangles=0,bytes=0,steps=0,contact=0,held=0,peakOverlap=0;
let bites=0,mouthGap=0,vessels=0;

function checkGeometry(order){
  let count=0,memory=0;
  for(const geo of [order.opaque,order.clear])if(geo){
    const {index,attributes}=geo;
    const {position,normal,tile}=attributes;
    for(const attr of Object.values(attributes)){
      assert.equal(attr.count,position.count);
      assert(attr.array.every(Number.isFinite));
      memory+=attr.array.byteLength
    }
    assert(index.array.every(i=>i<position.count));
    memory+=index.array.byteLength;
    count+=index.count/3;
    const palette=new Set(tile.array);
    for(const code of palette){
      assert(ids.has(code%64),order.info.key+' unknown coating '+code);
      const gate=Math.floor(code/512),part=Math.floor(code/64)%8;
      assert(gate<=12&&part<=6);
      assert(Number.isInteger(code))
    }
    for(let j=0;j<position.count;j++)close(point.fromBufferAttribute(normal,j).lengthSq(),1,.002);
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
      assert(tile.getX(a)===tile.getX(b)&&tile.getX(a)===tile.getX(c));
      point.fromBufferAttribute(position,a);
      edge.fromBufferAttribute(position,b).sub(point);
      probe.fromBufferAttribute(position,c).sub(point);
      assert(edge.cross(probe).lengthSq()>1e-28,order.info.key+' collapsed face');
      out.fromBufferAttribute(normal,a);
      out.add(probe.fromBufferAttribute(normal,b)).add(probe.fromBufferAttribute(normal,c));
      assert(edge.dot(out)>=-.25*edge.length()*out.length(),order.info.key+' inverted fold')
    }
  }
  assert.equal(count,order.counters.faces);
  assert(count<=25000&&memory<=930000,'held portion budget for '+order.info.key);
  triangles=Math.max(triangles,count);bytes=Math.max(bytes,memory)
}

function pads(order,side,spec){
  const {tile,position}=order.opaque.attributes;
  const part=side<0?Part.left:Part.right;
  const start=tile.array.indexOf(part*64+9);
  if(!spec){assert.equal(start,-1);return}
  assert(start>=0);
  const {out,back,support}=spec.hand;
  if(support)return;
  // In the unrotated paddle frame the inside of each pad hugs a cylinder
  // or a truncated cone. A little compression in the knit is intentional.
  for(let k=0;k<4;k++){
    let gap=Infinity;
    for(let j=start+k*117;j<start+(k+1)*117;j++){
      assert.equal(tile.getX(j),part*64+9);
      const u=(position.getX(j)*side-.29)*1000;
      const v=position.getY(j)*1000+out,w=position.getZ(j)*1000+back;
      const grip=contactRadius(spec.hand,u,v,w);
      gap=Math.min(gap,Math.hypot(v,w)-grip)
    }
    assert(gap>=-.86&&gap<=1.39,order.info.key+' grip '+gap);
    peakOverlap=Math.max(peakOverlap,-gap);contact++
  }
}
// The contact used to end a bite has to be on the *remaining* food.
// Sample the same compression profile as the vertex shader. A wide
// wrapper or empty fork must not stand in for edible geometry.
function biteContact({opaque,info,spec}){
  if(spec.side||spec.lip)return;
  const {tile,position}=opaque.attributes,{index}=opaque;
  const face=new T.Triangle(),closest=new V(),mouth=new V(),finish=new T.Matrix4();
  const sq=x=>x*x;
  for(let remaining=info.portions;remaining>=1;remaining--){
    rig.select(info,spec,remaining);
    rig.taste(false,false);rig.age=rig.duration*.481;
    rig.pose(view,player,{});
    assert.equal(rig.portions,remaining);
    mouth.copy(rig.bite).applyMatrix4(finish.copy(rig.poses[0]).invert());
    const {x,y,z,w}=rig.cut;
    const vertex=(v,i)=>{
      v.fromBufferAttribute(position,i);
      if(w===1)return;
      const a=y>.5?v.x:z*v.x-x*v.z;
      const rim=w+(y>.5?6:14)*sq(a)+.00156*Math.sin(533*a)+.00081*Math.cos(841*a+1.21);
      const d=.969*Math.max(0,x*v.x+y*v.y+z*v.z-rim);
      v.x-=x*d;v.y-=y*d;v.z-=z*d
    };
    let d=Infinity;
    for(let j=0;j<index.count;j+=3){
      const a=index.getX(j),n=tile.getX(a),gate=Math.floor(n/512);
      if(n%64<=6||Math.floor(n/64)%8!==Part.dish||
        (gate<=6?gate>remaining:gate-6!==remaining))continue;
      vertex(face.a,a);vertex(face.b,index.getX(j+1));vertex(face.c,index.getX(j+2));
      face.closestPointToPoint(mouth,closest);
      d=Math.min(d,closest.distanceToSquared(mouth))
    }
    const mm=1000*Math.sqrt(d);
    assert(mm<4.7,info.key+' bite too far from cut edge at '+remaining+' portions, '+mm+' mm');
    mouthGap=Math.max(mm,mouthGap);bites++
  }
}
function solids({opaque,spec}){
  if(!spec.draft)return;
  let draft=0;
  const {tile,position}=opaque.attributes;
  for(let i=0;i<tile.count;i++){
    if(Math.floor(tile.getX(i)/64)%8!==Part.float)continue;
    const p=point.fromBufferAttribute(position,i);
    assert(1000*Math.hypot(p.x,p.z)<spec.liquid[2]);
    draft=Math.max(draft,spec.liquid[1]-1000*p.y)
  }
  assert(draft>0&&draft<=spec.draft);
  vessels++
}
function shoulders(order){
  const out=[],{tile,position}=order.opaque.attributes;
  for(let j=0;j<position.count;j++){
    if(tile.getX(j)%64!==10||position.getZ(j)<.59)continue;
    const p=new V().fromBufferAttribute(position,j),right=p.x>0;
    p.x+=right?-.29:.29;
    out.push({p,joint:right?3:1,part:right?1:2})
  }
  assert(out.length>0);
  return out
}
function exercise(order){
  const {info,spec}=order;
  const ends=shoulders(order);
  const key=info.key;
  for(const [aspect,pitch,seated] of [[.408,-46,true],[.657,37,false],[1,0,true],[1.838,12,false],[2.543,-12,false]]){
    view.aspect=aspect;
    view.rotation.set(T.MathUtils.degToRad(pitch),.344,0,'YXZ');
    view.updateMatrixWorld(true);
    player.state.pitch=pitch;
    for(const last of [false,true]){
      if(info.portions===1&&!last)continue;
      rig.select(info,spec,last?1:info.portions);
      rig.pose(view,player,{seated});
      const posed=rig.poses[0].clone();
      rig.tick(1/120,false);rig.pose(view,player,{seated});
      assert(Math.abs(rig.poses[0].elements[13]-posed.elements[13])<.002,'jump on first frame');
      assert(rig.taste(false,false));assert(!rig.taste(false,false));
      assert.equal(rig.final,last);
      const n=48,step=rig.duration/(n+.02);
      let loaded=true,refresh=false,bite=false;
      const old=rig.anchor.clone();
      for(let frame=0;frame<=n;frame++){
        if(frame)assert(rig.tick(step,false));
        rig.pose(view,player,{seated:seated?{}:false});
        steps++;
        for(const m of [...rig.poses,...rig.arms.joints]){
          assert(m.elements.every(Number.isFinite));
          close(m.determinant(),1)
        }
        assert(rig.anchor.distanceTo(old)<.157,key+' discontinuous hand travel');
        old.copy(rig.anchor);
        if(!loaded&&rig.loaded)refresh=true;
        loaded=rig.loaded;
        if(rig.lift===1){
          bite=true;
          close(rig.bite.x,.009);close(rig.bite.y,-.105);
          close(rig.bite.z,spec.lip?-.087:spec.pose==='slice'?-.121:-.129)
        }
        if(spec.lip){
          const [floor,y,r]=spec.liquid;
          const depth=(y-floor)*(1-rig.level);
          const {x,y:slope,z}=rig.floating;
          const support=y-floor+1000*z-(spec.draft||0)-Math.hypot(x,slope)*r;
          assert(support>-.001,key+' garnish through glass foot');
          assert(depth>0&&depth-rig.tilt.length()*r>.01,key+' inside-out liquid');
          assert(floor+depth+rig.tilt.length()*r+(spec.foam||0)<spec.lip[0],key+' spilling')
        }
        for(const {p,joint,part} of ends){
          projected.copy(p).applyMatrix4(rig.arms.joints[joint]).applyMatrix4(rig.poses[part]);
          if(projected.z>=-rig.camera.near)continue;
          projected.project(rig.camera);
          assert(Math.max(Math.abs(projected.x),Math.abs(projected.y))>1,
            key+' exposed shoulder at '+aspect+', frame '+frame)
        }
      }
      assert(bite);
      assert.equal(refresh,!!spec.side&&!last);
      if(last){
        projected.copy(rig.bite).project(rig.camera);
        assert(projected.y<-.991,key+' vanishes in frame at '+aspect)
      }
      assert.equal(rig.tick(step,false),!last);
      if(!last)assert.equal(rig.remaining,info.portions-1)
    }
  }
}

for(const [key,{item}] of PRODUCTS){
  const info=snackFor(item);
  assert.equal(info,snackFor(key));
  if(item.type==='goods'){assert.equal(info,null);tally.goods++;continue}
  assert(info&&Object.isFrozen(info),key);
  assert.equal(info.key,key);
  assert.equal(info.action,item.type==='food'?'Eat':'Drink');
  assert(Number.isInteger(info.portions)&&info.portions>0&&info.portions<=6);
  tally[info.action]++;
  const signature=[info.kind,info.flavor,info.portions].join('/');
  if(seen.has(signature))continue;
  seen.add(signature);
  const order=serving(info),{spec}=order;
  assert(table(order),key+' needs a fresh contact bake');
  const field=order.opaque.attributes.enclosure;
  assert(field.array.some(x=>x>96)&&field.array.some(x=>x===0));
  assert(field.array.every(x=>x%17===0)&&field.normalized);
  checkGeometry(order);pads(order,1,spec);pads(order,-1,spec.side);
  biteContact(order);solids(order);
  const shape=[spec.pose,spec.side?.kind,info.kind,spec.small,spec.variant,
    info.flavor==='soup',info.flavor==='momo'].join('/');
  if(!poses.has(shape)){poses.add(shape);exercise(order)}
  held++;
  order.dispose()
}
assert.equal(snackFor({key:'canes/box',type:'goods'}),null);
for(const key of [null,'','unknown','toString','__proto__',{}])assert.equal(snackFor(key),null);
assert(held>=60&&tally.goods>=3&&contact>200&&steps>4800&&bites>60&&vessels>=5);
console.log(JSON.stringify({...tally,held,poses:poses.size,steps,contact,peakOverlap,bites,mouthGap,vessels,triangles,bytes}));
