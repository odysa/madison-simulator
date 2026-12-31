// CPU-only. Run with node tests/visitor-attention.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {PerspectiveCamera,Scene,ShaderMaterial,Vector2,Vector3,Vector4} from 'three';
import {People} from '../src/people.js';
import {manner,attend} from '../src/life-attention.js';
import {decodeVisitors} from '../src/visitor-library.js';

const data=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const cast=decodeVisitors(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
const {ceil,floor,min,max,abs,sin,cos}=Math;

// Project the actual lid and cornea triangles at rest and during a glance.
// Count visible cornea area in mm². A weight sum alone cannot catch a
// hole at the outer corner, especially when seen from the side.
function aperture({geometry,joints},closure,yaw=0,pitch=0,glance=0){
  const {region,position:p,mimic:m}=geometry.attributes;
  const tris=geometry.index.array,[,ey,ez]=joints.REye;
  const a=cos(yaw),b=sin(yaw),c=cos(pitch),s=sin(pitch);
  const width=268,height=98,samples=width*height;
  const area=new Uint8Array(samples),depth=new Float32Array(samples).fill(-Infinity);
  const point=new Array(p.count);
  for(let i=0;i<p.count;i++){
    if(region.getX(i)!==1)continue;
    let x=p.getX(i),face=p.getY(i)-ey;
    let y=face,z=p.getZ(i)-ez;
    // Some distant triangles span an entire cheek. Include those when
    // testing occlusion at the outer corner of a closing eye.
    if(abs(y)>.133||z<-.096)continue;
    const globe=m.getZ(i)>.99&&m.getW(i)>.99;
    if(globe){
      if(glance){
        const sign=Math.sign(x),cx=sign*abs(joints.REye[0]);
        const ax=glance*.319*.737-sign*.0165,ay=-glance*.119*.827+.023;
        const axis=new Vector3(-ay,ax,.00001).normalize();
        const turn=new Vector3(x-cx,y,z).applyAxisAngle(axis,Math.hypot(ax,ay));
        x=turn.x+cx;y=turn.y;z=turn.z
      }
      z-=.000169+closure*.00117
    }
    else if(y>=-.022){
      y+=closure*(-.0145*m.getX(i)+.0052*m.getY(i));
      z+=closure*.00161*m.getX(i)
    }
    const r=b*x+a*z;
    point[i]={x:width*.5+2000*(a*x-b*z),y:height*.5-2000*(c*y-s*r),
      z:1000*(s*y+c*r),eye:globe?(x<0?1:2):0}
  }
  for(let k=0;k<tris.length;k+=3){
    const A=point[tris[k]],B=point[tris[k+1]],C=point[tris[k+2]];
    if(!A||!B||!C)continue;
    const x0=max(ceil(min(A.x,B.x,C.x)),0),x1=min(floor(max(A.x,B.x,C.x)),width-1);
    const y0=max(ceil(min(A.y,B.y,C.y)),0),y1=min(floor(max(A.y,B.y,C.y)),height-1);
    const bx=B.x-A.x,by=B.y-A.y,cx=C.x-A.x,cy=C.y-A.y;
    const det=bx*cy-by*cx;
    if(abs(det)<1e-6)continue;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const u=x-A.x,v=y-A.y;
      const l=(u*cy-v*cx)/det,r=(v*bx-u*by)/det;
      if(l<0||r<0||l+r>1.)continue;
      const z=(1-l-r)*A.z+l*B.z+r*C.z,j=x+width*y;
      if(z>depth[j]){depth[j]=z;area[j]=A.eye}
    }
  }
  const counts=[0,0,0];
  for(const side of area)counts[side]+=.25;
  return counts.slice(1)
}

let eyes=0,widest=0,narrowest=Infinity,leak=0;
let minimum=1,maximum=1,leakFar=0;
for(const asset of cast.values()){
  const open=aperture(asset,.137),half=aperture(asset,.55);
  const shut=aperture(asset,1),profile=aperture(asset,1,.713,.173);
  const left=aperture(asset,1,-.791,-.296,-1),right=aperture(asset,1,.791,.311,1);
  for(let j=0;j<2;j++){
    assert(open[j]>87&&open[j]<171,asset.id+' relaxed eye');
    assert(half[j]>8&&half[j]<open[j]*.58,asset.id+' lowering lid');
    narrowest=min(narrowest,open[j]);
    widest=max(widest,open[j]);leak=max(leak,shut[j],profile[j],left[j],right[j]);
    eyes++
  }
  // A long photo lens can activate facial animation while the distant
  // mesh stays loaded. Track the visible area throughout a blink.
  const far={geometry:asset.distant,joints:asset.joints};
  const rest=aperture(asset,0),neutral=aperture(far,0);
  const relaxed=aperture(far,.137),lowered=aperture(far,.55);
  for(let j=0;j<2;j++){
    assert(relaxed[j]>87&&relaxed[j]<171,asset.id+' distant eye');
    assert(lowered[j]>8&&lowered[j]<relaxed[j]*.58,asset.id+' distant blink');
    minimum=min(minimum,neutral[j]/rest[j],relaxed[j]/open[j]);
    maximum=max(maximum,neutral[j]/rest[j],relaxed[j]/open[j])
  }
  for(const pose of [[],[.713,.173],[-.791,-.296,-1],[.791,.311,1]]){
    leakFar=max(leakFar,...aperture(far,1,...pose))
  }
  const {position:p,region,mimic:m}=asset.geometry.attributes;
  const muscles=[0,0,0,0],corners=[0,0];
  for(let i=0;i<p.count;i++){
    if(region.getX(i)!==1||p.getY(i)>asset.joints.REye[1]-.022)continue;
    for(let j=0;j<4;j++)muscles[j]+=m.getComponent(i,j);
    const side=p.getX(i)<0?0:1;
    corners[side]=max(corners[side],m.getX(i))
  }
  assert(muscles.every(w=>w>5)&&corners.every(w=>w>.43),
    asset.id+' lip, jaw or cheek weights missing. Rebuild the library.')
}
assert.equal(eyes,26);
assert(leak<1&&leakFar<1,'An iris remains visible through the eyelid');
assert(minimum>.8&&maximum<1.21,'Eye aperture changed under simplification');

function person(style,extras={}){
  const actor={style,seed:327331+style*307,...extras};
  const uniform=value=>({value});
  actor.u={expression:uniform(new Vector2()),focus:uniform(new Vector4()),motion:uniform(new Vector4())};
  actor.manner=manner(actor);
  return actor
}
function sample(actor,time,slide=0){
  attend(actor,{path:{lakeside:true},dx:.997,agent:{slide}},time);
  const {expression,focus,motion}=actor.u;
  const r=[...expression.value.toArray(),...focus.value.toArray(),...motion.value.toArray()];
  assert(r.every(Number.isFinite));
  assert(r[0]>=0&&r[0]<=1&&r[1]>=0&&r[1]<.81);
  assert(abs(r[2])<.363&&abs(r[3])<.152&&r[4]>=0&&r[4]<=1);
  return r
}
let blinks=0;
for(let style=0;style<24;style++){
  const a=person(style,{ride:style%3===0});
  const start=sample(a,0);
  let count=0,last=start;
  for(let j=1;j<=1800;j++){
    const r=sample(a,j/60);
    if(last[0]<.85&&r[0]>=.85)count++;
    assert(abs(r[2]-last[2])<.097,'Eye jumped');
    assert.equal(r[4],0,'An unpaired walker spoke');
    last=r
  }
  assert(count>=4&&count<14);
  blinks+=count;
  assert.deepEqual(sample(a,0),start,'Replaying a pose changed the expression');
  assert(sample(a,3,1)[2]>sample(a,3,-1)[2],'Looked away from the pass')
}
const pair=[person(4,{idle:true,coffee:true}),person(9,{idle:true})];
const speaking=[0,0],listening=[0,0];
for(let j=0;j<2700;j++){
  const [l,r]=pair.map(person=>sample(person,j/60));
  assert(l[4]*r[4]===0,'Both speakers took a turn');
  for(let k=0;k<2;k++){
    if([l,r][k][4]>.31)speaking[k]++;
    if(pair[k].manner.listening>.7)listening[k]++
  }
}
assert(min(...speaking,...listening)>175);
// Exercise the real standing pair as well as the expression channels.
const world={walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0};
const light={solid:new ShaderMaterial(),u:{},sun:new Vector3(.654,.602,.458),visitors:cast};
const people=new People(new Scene(),world,light),camera=new PerspectiveCamera(63,1.7,.073,500);
const agents=people.terrace.agents.filter(a=>!a.seated);
assert.equal(agents.length,2);
const midX=(agents[0].x+agents[1].x)/2,midZ=(agents[0].z+agents[1].z)/2;
people.routes=[{agents}];
people.lastX=midX;people.lastZ=midZ-3.;
camera.position.set(midX,1.6,midZ-3.);
camera.lookAt(midX,1.3,midZ);camera.updateMatrixWorld(true);
let jointMm=0,maxGrip=0,minGrip=1,cups=0;
for(let i=0;i<480;i++){
  people.update(camera,i/40,1/40,2);
  for(const guest of agents){
    const a=people.active.get(guest),v=a.visitor;
    const grip=v.shader.uniforms.grasp.value;
    assert(a.mesh.visible&&a.close);
    maxGrip=max(maxGrip,grip.y);minGrip=min(minGrip,grip.y);
    if(a.coffee){
      assert.equal(grip.x,.968);
      const center=new Vector3().setFromMatrixPosition(a.matrices.pedal);
      assert(v.cup.distanceTo(center)<1e-6,'Cup slipped away from the grip');
      cups++
    }
    for(let h=0;h<2;h++){
      const j=7+h*5;
      const wrist=new Vector3(...v.asset.joints[h?'L Hand':'R Hand']);
      const a=wrist.clone().applyMatrix4(v.pose[j]),b=wrist.applyMatrix4(v.pose[13+h]);
      jointMm=max(jointMm,1000*a.distanceTo(b))
    }
  }
}
assert(jointMm<.1&&cups===480);
assert(minGrip>.05&&maxGrip<.42&&maxGrip-minGrip>.11,'Grip should relax as a hand opens');
people.geometryLimit=0;people.routes=[];people.update(camera,40,1/40,2);
assert.equal(people.active.size,0);
console.log({eyes,narrowest,widest,leak,leakFar,minimum,maximum,blinks,speaking,listening,cups,jointMm})
