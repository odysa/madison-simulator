// node tests/motorcycle.mjs, or BIKE=<id> node tests/motorcycle.mjs for one of them.
// Each motorcycle from outside and its rider: the sizes in its numbers, cheap far
// away, and every contact where it belongs, measured on the meshes the game draws.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {position,parts} from './visitor-skin.mjs';
import {decodeVisitors} from '../src/visitor-library.js';
import {People,animateStudent} from '../src/people.js';
import {CHARACTERS} from '../src/characters.js';
import {Motorcycles} from '../src/motorcycle.js';
import {Helmet,seatRider,helmet,shield} from '../src/motorcycle-rider.js';
import {MotorcyclePilot} from '../src/motorcycle-pilot.js';
import {WRIST} from '../src/drone-controller.js';
import {joints,Shape,solid,shell,block,net,dial,chain} from '../src/motorcycle-shape.js';
import {vec,unit,plus,cross} from '../src/mesh.js';
import {chosen,each} from './motorcycles.mjs';

const V=T.Vector3,near=(a,b,by,what)=>assert(Math.abs(a-b)<=by,`${what}: ${a}, not ${b}`);
const body=gunzipSync(readFileSync(new URL('../public/world/visitors.gz',import.meta.url)));
const visitors=decodeVisitors(body.buffer.slice(body.byteOffset,body.byteOffset+body.byteLength));
const light={solid:new T.ShaderMaterial(),u:{},sun:new V(.654,.602,.458),visitors};

// The decor has plain letters of our own, no logo and no lettering of a maker. A
// name stands in one place only: the name of each motorcycle in its numbers.
const makers=/kawasaki|ninja|\bkrt\b|honda|gold\s*wing|ducati|panigale|\bbmw\b|\bs\s*1000|harley|davidson|fat\s*boy|racing\s*team/i;
for(const file of readdirSync(new URL('../src/',import.meta.url)))if(/^motorcycle/.test(file)){
  const text=readFileSync(new URL('../src/'+file,import.meta.url),'utf8'),names=[...text.matchAll(/\bname:'[^']*'/g)];
  assert(names.length<2,file+' gives two names');assert.doesNotMatch(text.replace(names[0]?.[0]??'',''),makers,'a maker in '+file)
}
// A plate cut from a sheet is closed: all its faces look out, the edge too.
for(const side of [1,-1]){
  const m=new Shape();solid(m,[[0,0],[.1,0],[.1,.1],[0,.1]],.2*side,.3*side,0xffffff,1);
  const middle=new V(.25*side,.05,.05),[a,b,c]=[new V(),new V(),new V()];let volume=0;
  for(let i=0;i<m.idx.length;i+=3){
    [a,b,c].forEach((p,k)=>p.fromArray(m.pos,3*m.idx[i+k]).sub(middle));
    const out=a.dot(b.cross(c));assert(out>-1e-12,'a face of the plate looks inward');volume+=out/6
  }
  near(volume,.001,1e-6,'the plate')
}
// A round part keeps its shape about any direction, also straight across the machine, where most
// axles and bolts lie: every corner at its radius and height, and closed but for the bottom.
for(const axis of [[1,0,0],[-1,0,0],[0,1,0],[0,0,-1],[.9,.1,0],[.6,-.5,.62]]){
  const m=new Shape(),at=[.1,.4,-.2],rows=[[.03,0],[.03,.01],[.02,.014],[0,.014]],up=unit(axis);dial(m,at,axis,rows,12,0xffffff,1);
  let bottom=0;
  for(let i=0;i<m.idx.length;i+=3){
    const [a,b,c]=[0,1,2].map(k=>vec(at,m.pos.slice(3*m.idx[i+k],3*m.idx[i+k]+3)));bottom+=cross(vec(a,b),vec(a,c)).reduce((s,v,k)=>s+v*up[k],0)/2;
    for(const p of [a,b,c]){const h=p.reduce((s,v,k)=>s+v*up[k],0),r=Math.hypot(...p.map((v,k)=>v-h*up[k]));assert(rows.some(([q,g])=>Math.abs(q-r)<1e-9&&Math.abs(g-h)<1e-9),`a corner out of round about ${axis}`)}
  }
  // Seen from above, twelve triangles of a full disk.
  assert.equal(m.idx.length/3,60,'faces are missing about '+axis);near(bottom,6*.03**2*Math.sin(Math.PI/6),1e-9,'the round part about '+axis)
}
// Every part of a chain knows its place on it in metres, or its links would be stretched: a
// straight run at any slope, and the arc round a sprocket.
{
  const even=(m,along,what)=>{
    const at=i=>m.pos.slice(3*i,3*i+3),u=i=>m.uv[2*i],v=i=>m.uv[2*i+1],all=m.tile.map((_,i)=>i);
    for(let i=0;i<m.idx.length;i+=3)for(const [a,b] of [[0,1],[1,2],[2,0]].map(e=>e.map(k=>m.idx[i+k])))near(Math.abs(u(a)-u(b)),along(at(a),at(b)),.0012,'length of '+what);
    near(Math.min(...all.map(v)),-.5,.001,what+' from edge');near(Math.max(...all.map(v)),.5,.001,what+' to edge')
  };
  for(const tilt of [-.3,0,.12]){
    const m=new Shape();block(m,[.09,.4,-.2],[.010,.012,.6],tilt,0xffffff,chain);
    even(m,(a,b)=>Math.abs((b[2]-a[2])*Math.cos(tilt)-(b[1]-a[1])*Math.sin(tilt)),'a straight chain at '+tilt)
  }
  const m=new Shape(),y=.312,z=-.7;
  shell(m,...net(Array.from({length:15},(_,i)=>[.1075,.1195].map(q=>[.0957,y+q*Math.sin(1.49+3.62*i/14),z+q*Math.cos(1.49+3.62*i/14)]))),0xffffff,chain,{about:[-1,y,z]});
  even(m,(a,b)=>{const [p,q]=[a,b].map(o=>Math.atan2(o[1]-y,z-o[2]));return Math.abs(p-q)*.1135},'a chain on its sprocket')
}
// shell() is written for speed. Here is the same in plain words: a corner takes the
// normals of the faces round it that meet at less than the crease, by their size,
// and faces that end up with almost the same normal share it.
{
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],plain=(points,faces,crease,about)=>{
    const area=f=>f.reduce((n,a,i)=>plus(n,cross(points[a],points[f[(i+1)%f.length]])),[0,0,0]);
    const all=faces.map(f=>dot(area(f),vec(about,points[f[0]]))<0?[...f].reverse():f),sizes=all.map(area),pos=[],ns=[],idx=[],made=new Map();
    all.forEach((f,k)=>{
      if(Math.hypot(...sizes[k])<1e-10)return;
      const ids=f.map(i=>{
        const n=unit(all.reduce((s,g,j)=>g.includes(i)&&dot(unit(sizes[j]),unit(sizes[k]))>Math.cos(crease)?plus(s,sizes[j]):s,[0,0,0])),key=i+':'+n.map(v=>Math.round(v*60)+0);
        if(!made.has(key)){made.set(key,pos.length/3);pos.push(...points[i]);ns.push(...n)}
        return made.get(key)
      });
      for(let i=2;i<ids.length;i++)idx.push(ids[0],ids[i-1],ids[i])
    });
    return {pos,ns,idx}
  };
  for(const crease of [.2,.62,1.4]){
    // A dented bowl with a fold in it and a face without any size.
    const points=[],faces=[[5,5,6,6]],m=new Shape();
    for(let i=0;i<9;i++)for(let j=0;j<12;j++){
      points.push([.3*Math.cos(j*.5236)*Math.sin(.2+i*.3),.3*Math.cos(.2+i*.3)+(j>5?.02:0),(.3+.02*Math.sin(7*i+3*j))*Math.sin(j*.5236)*Math.sin(.2+i*.3)]);
      if(i){const k=i*12+j,l=i*12+(j+1)%12;faces.push((i+j)%3?[k,l,l-12,k-12]:[k-12,l-12,l,k])}
    }
    shell(m,points,faces,0x808080,3,{crease,about:[0,-.05,0]});
    const {pos,ns,idx}=plain(points,faces,crease,[0,-.05,0]);
    assert.deepEqual(m.idx,idx,'other triangles at a crease of '+crease);assert.equal(m.pos.length,pos.length);assert.equal(m.tile.length*3,m.col.length);
    for(let i=0;i<pos.length;i++){near(m.pos[i],pos[i],1e-9,'a corner');near(m.ns[i],ns[i],1e-9,'a normal')}
  }
}

await each(async(bike,model)=>{
const {size,wheels,grips,gripRadius,pegs,pegRadius,eye}=bike,{machine,glazing}=model;
// ---- Meshes
const triangles={};
for(const [name,make] of Object.entries({machine,...(glazing&&{glazing}),...(bike===chosen[0]&&{helmet,shield})}))for(const level of [0,1,2]){
  const g=make(level),{position:p,normal:n,tint,tile,joint}=g.attributes,ix=g.index;
  (triangles[name]??=[])[level]=ix.count/3;
  assert(tint.array instanceof Uint8Array&&tile.array instanceof Uint8Array&&joint.array instanceof Uint8Array);
  const a=new V(),b=new V(),c=new V(),m=new V();
  for(let i=0;i<p.count;i++){
    assert(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)));
    near(m.fromBufferAttribute(n,i).length(),1,.002,name+' normal')
  }
  let back=0;
  for(let i=0;i<ix.count;i+=3){
    const [q,r,s]=[0,1,2].map(k=>ix.getX(i+k));
    a.fromBufferAttribute(p,q);b.fromBufferAttribute(p,r).sub(a);c.fromBufferAttribute(p,s).sub(a);b.cross(c);
    m.fromBufferAttribute(n,q).add(c.fromBufferAttribute(n,r)).add(c.fromBufferAttribute(n,s));
    if(b.lengthSq()>1e-14&&b.dot(m)<0)back++
  }
  assert.equal(back,0,name+' has faces that look inward at level '+level)
}
[2500,5400,17500].forEach((most,level)=>{const n=triangles.machine[level]+(triangles.glazing?.[level]??0);assert(n<most,`${n} triangles at level ${level}`)});
if(triangles.helmet)assert(triangles.helmet[2]+triangles.shield[2]<700);

// ---- Size, with the wheels on the road
const shop=new Motorcycles(light,bike,model),own=shop.create();
own.detail(2);assert.equal(own.glass.visible,!!glazing);
// Lowest and outermost points after the same moves as in the vertex shader.
function extent(only,level=2){
  own.detail(level);own.root.updateMatrixWorld(true);
  const box=new T.Box3(),q=new V();
  for(const mesh of glazing?[own.solid,own.glass]:[own.solid]){
    const {position:p,joint}=mesh.geometry.attributes;
    for(let i=0;i<p.count;i++){
      const j=joint.getX(i);
      if(only!==undefined&&j!==only)continue;
      box.expandByPoint(q.fromBufferAttribute(p,i).applyMatrix4(own.moves[j]).applyMatrix4(mesh.matrixWorld))
    }
  }
  return box
}
const all=extent();
near(all.max.z-all.min.z,size.length,.012,'length');
near(all.max.y,size.height,.005,'height');
near(all.max.x-all.min.x,size.width,.012,'width over everything, mirrors too');near(all.max.x+all.min.x,0,.012,'as wide on both sides');
near(wheels.front.z-wheels.rear.z,size.wheelbase,.001,'wheelbase');
for(const level of [0,1,2])for(const j of [joints.front,joints.rear])near(extent(j,level).min.y,0,level?.005:.012,'tire on the road');

// ---- Moving parts
const at=(p,j)=>new V(...p).applyMatrix4(own.moves[j]);
for(const [name,j] of [['front',joints.front],['rear',joints.rear]]){
  const hub=wheels[name],foot=[0,0,hub.z];
  own.pose(hub.r*2*Math.PI);
  assert(at(foot,j).distanceTo(new V(...foot))<1e-6,'one turn per circumference');
  own.pose(.001);
  near(at(foot,j).z-hub.z,-.001,1e-5,name+' tire rolls without slipping')
}
own.pose();

// ---- The rider, as every character a friend can be
const people=new People(new T.Scene(),{walls:[],street:{near:()=>[]},collide:()=>false,floor:()=>0},light);
const flat={floor:()=>0};
function ride({id,style},options){
  const agent={style,character:id,seed:style*101,scale:1,idle:true,ride:false,recumbent:false,paddling:true,seated:false,coffee:false,speed:1,lane:0};
  const actor=people.outfit(agent,2);actor.manner.paired=false;
  const path={line:[{x:0,z:0,s:0},{x:0,z:0,s:10000}],length:10000};
  animateStudent(actor,{x:0,z:0,y:0,d:3,dx:0,dz:1,travel:30,grade:0,fade:1,ride:false,agent,steer:0,path},flat,1);
  seatRider(actor,bike,{...options,time:1});
  const grasp=actor.visitor.shader.uniforms.grasp.value;grasp.x=grasp.y=.962;
  actor.visitor.update(actor,0);
  return actor
}
const span=(p,a,b)=>{const d=b.clone().sub(a);return p.distanceTo(d.multiplyScalar(T.MathUtils.clamp(p.clone().sub(a).dot(d)/d.lengthSq(),0,1)).add(a))};
const low=machine(1),hull=[];
for(let i=0;i<low.index.count;i+=3){
  const ids=[0,1,2].map(k=>low.index.getX(i+k));
  if(!low.attributes.joint.getX(ids[0]))hull.push(ids.map(k=>new V().fromBufferAttribute(low.attributes.position,k)))
}
// Half the width of the bodywork at a height and place along the bike.
function breadth(y,z){
  const ray=new T.Ray(new V(2,y,z),new V(-1,0,0)),hit=new V();let x=0;
  for(const t of hull)if(ray.intersectTriangle(...t,false,hit))x=Math.max(x,hit.x);
  return x
}

const report={};
for(const character of CHARACTERS){
  const actor=ride(character),{matrices:m,source}=actor,name=source.id;
  for(const bone of ['larm','lfore','rarm','rfore','lthigh','lshin','rthigh','rshin'])
    near(new V().setFromMatrixColumn(m[bone],1).length(),1,.002,name+' stretches '+bone);
  for(const [hand,s] of [[13,-1],[14,1]]){
    const [a,b]=grips.map(([x,y,z])=>new V(s*x,y,z));
    const gaps=parts(actor,hand).map(i=>span(position(actor,i).clone(),a,b)-gripRadius).sort((p,q)=>p-q);
    const touch=gaps.filter(d=>Math.abs(d)<.006).length/gaps.length;
    assert(touch>.2,name+' lets go of a grip');
    assert(gaps[gaps.length>>1]<.011,name+' holds a grip loosely')
  }
  let sole=1;
  for(const [foot,s] of [[5,-1],[10,1]]){
    const [a,b]=pegs.map(([x,y,z])=>new V(s*x,y,z));
    const gap=Math.min(...parts(actor,foot).map(i=>span(position(actor,i).clone(),a,b)-pegRadius));
    near(gap,0,.012,name+' foot on its peg');sole=Math.min(sole,gap);
    const knee=new V().setFromMatrixPosition(m[(s<0?'l':'r')+'shin']);
    assert(Math.abs(knee.x)>breadth(knee.y,knee.z)+.03,name+' knee is inside the bodywork')
  }
  for(const i of parts(actor,4,5,9,10)){
    const p=position(actor,i);
    assert(Math.abs(p.x)>breadth(p.y,p.z)-.012,name+' leg cuts into the bodywork')
  }
  const {REye,LEye,Head}=source.joints,eyes=new V();
  for(const e of [REye,LEye])eyes.add(new V(e[0]-Head[0],e[1]-Head[1],e[2]-Head[2]).applyMatrix4(m.head)).multiplyScalar(e===LEye?.5:1);
  near(eyes.y,eye.y,.022,name+' eye height is the camera height');
  near(eyes.z,eye.z,.05,name+' eyes are where the camera is');
  report[source.id]={eyes:+eyes.y.toFixed(3),peg:+(sole*1000).toFixed(1)}
}
// At a stop the left foot reaches the road.
const waiting=ride(CHARACTERS[2],{resting:1});
near(Math.min(...parts(waiting,10).map(i=>position(waiting,i).y)),0,.012,'left foot on the road');

// ---- Helmet: every head fits inside, whatever the hair or hat
const hat=new Helmet(own,bike);
assert(hat.shell.parent===own.root&&hat.shield.material.transparent&&!hat.shell.material.transparent);
assert(own.uniforms.dye.value.equals(new T.Color(bike.helmet.color)));
if(bike===chosen[0]){
  const {index,attributes}=hat.shell.geometry,middle=new V(0,.08,.015),ray=new T.Ray(middle),hit=new V();
  const shell=Array.from({length:index.count/3},(_,i)=>[0,1,2].map(k=>new V().fromBufferAttribute(attributes.position,index.getX(3*i+k))));
  for(const character of CHARACTERS){
    const actor=ride(character),{geometry,joints:bones}=actor.source,before=geometry.attributes.position.array.slice();
    assert(!actor.visitor.shader.defines.RACER);hat.wear(actor);
    assert(actor.visitor.shader.defines.RACER&&!ride(character).visitor.shader.defines.RACER,'only the rider wears the jacket');
    assert.deepEqual(actor.visitor.shader.uniforms.jacket.value.map(c=>c.toArray()),[bike.jacket.cloth,bike.jacket.band,bike.jacket.line]);
    assert(own.moves[joints.head].equals(actor.matrices.head));
    const back=actor.matrices.head.clone().invert();
    for(const i of parts(actor,2)){
      const p=position(actor,i).clone().applyMatrix4(back).sub(middle),r=p.length();
      ray.direction.copy(p).divideScalar(r);
      for(const t of shell)if(ray.intersectTriangle(...t,false,hit))assert(r<hit.distanceTo(middle)-.002,`${character.id} pokes out of the helmet by ${1000*(r-hit.distanceTo(middle))} mm`)
    }
    // Only hair and hats give way. The face and everything below stay the same.
    const worn=actor.mesh.geometry.attributes.position,eyes=new V(...bones.REye);let moved=0;
    for(let i=0;i<worn.count;i++){
      const same=[0,1,2].every(k=>worn.array[3*i+k]===before[3*i+k]);if(same)continue;
      moved++;assert(geometry.attributes.jointIds.getX(i)===2&&new V().fromArray(before,3*i).distanceTo(eyes)>.05,character.id+' face moved')
    }
    assert(moved<worn.count*.2);
    assert.deepEqual(geometry.attributes.position.array,before,'the shared figure was changed');
    // Far away the same points are used, and a second rider shares them.
    const again=ride(character);hat.wear(again);assert.equal(again.mesh.geometry,actor.mesh.geometry);
    again.mesh.geometry=actor.source.distant;hat.wear(again);hat.wear(again);
    assert(again.mesh.geometry.attributes.position===worn&&again.mesh.geometry.index===actor.source.distant.index)
  }
}

// ---- Visitors on their motorcycle, seen from their own drone
{
  const scene=new T.Scene(),drone={flying:false,x:13.2,y:2.6,z:-10.5},state={x:12,z:-7,foot:0,yaw:30,mode:'walk',bike:bike.id},world={floor:()=>0};
  const game={scene,light,life:{people},world,state,drone,player:{eye:eye.y,distance:0},character:CHARACTERS[2].id};
  const pilot=new MotorcyclePilot(game),look=(n=1,q=1)=>{let top;while(n--)top=pilot.update({position:new V(drone.x,drone.y,drone.z)},1,.05,q);return top};
  look();state.mode='moto';look();state.mode='walk';drone.flying=true;look();
  assert.equal(scene.children.length,0,'nothing is built before it is seen');
  // It comes a moment later, once its shapes are here.
  state.mode='moto';assert.equal(look(),null);while(!pilot.machine)await new Promise(setImmediate);
  const top=look(90).clone(),{actor,machine:own,controller,shadow}=pilot,{matrices:m,mesh}=actor,everything=[mesh,own.root,controller.mesh,shadow.mesh];
  assert(everything.every(o=>o.visible)&&own.level===2);
  own.root.updateMatrixWorld(true);
  const place=p=>p.clone().applyMatrix4(own.root.matrixWorld);
  assert(place(new V(0,0,1)).distanceTo(new V(12.5,0,-7-Math.cos(Math.PI/6)))<1e-6,'faces where its rider was going');
  for(const side of [-1,1]){
    const wrist=new V(0,.279,0).applyMatrix4(m[(side<0?'l':'r')+'fore']).applyMatrix4(mesh.matrix),[out,up,back]=WRIST;
    near(wrist.distanceTo(new V(side*out,up,back).applyQuaternion(controller.mesh.quaternion).add(controller.mesh.position)),0,.004,'a hand on the controller')
  }
  near(Math.min(...parts(actor,10).map(i=>position(actor,i).y)),0,.012,'the left foot on the road');
  assert(new V(0,1,0).transformDirection(m.body).y>.99,'sits up straight');
  const skull=m.head.clone().premultiply(mesh.matrix),gaze=new V(0,0,1).transformDirection(skull),target=new V(drone.x,drone.y,drone.z).sub(new V().setFromMatrixPosition(skull)).normalize();
  assert(gaze.angleTo(target)<.06&&own.moves[joints.head].equals(m.head),'looks at the drone');
  const {position:shell}=pilot.helmet.shell.geometry.attributes,q=new V();let highest=0;
  for(let i=0;i<shell.count;i++)highest=Math.max(highest,q.fromBufferAttribute(shell,i).applyMatrix4(skull).y);
  assert(top.y>highest&&top.y<highest+.04&&Math.hypot(top.x-skull.elements[12],top.z-skull.elements[14])<.12,'a chat bubble starts above the helmet');
  // The boxes of the shadow match the silhouette, for both suns and all round.
  const solid=[];
  // A point on every 20 square centimetres of a surface.
  function spread({index,attributes:{position:{count}}},at){
    const q=Array.from({length:count},(_,i)=>at(i));let area=0;
    for(let i=0;i<index.count;i+=3){
      const [a,b,c]=[0,1,2].map(k=>q[index.getX(i+k)]),u=b.clone().sub(a),v=c.clone().sub(a);
      for(area+=new V().crossVectors(u,v).length()/2;area>.002;area-=.002){
        let s=solid.length*.754877%1,t=solid.length*.56984%1;if(s+t>1){s=1-s;t=1-t}
        solid.push(a.clone().addScaledVector(u,s).addScaledVector(v,t))
      }
    }
  }
  spread(mesh.geometry,i=>position(actor,i).clone());
  const {position:p,joint}=own.solid.geometry.attributes;
  spread(own.solid.geometry,i=>new V().fromBufferAttribute(p,i).applyMatrix4(own.moves[joint.getX(i)]));
  const mix=T.MathUtils.lerp,steps=Array.from({length:21},(_,i)=>i/20),hit=[],waste=[];
  for(const sun of [[.654,.602,.458],[-.864,.276,.421]])for(let turn=0;turn<360;turn+=45){
    light.sun.set(...sun).normalize();state.yaw=turn;look();own.root.updateMatrixWorld(true);
    const {ray,local}=shadow,where=sun+' '+turn,far=place(new V(.2,1.5,-.3)),fall=far.addScaledVector(light.sun,-far.y/light.sun.y);
    assert(place(new V(.2+1.5*ray.x,0,-.3+1.5*ray.y)).distanceTo(fall)<1e-6,'falls away from the sun '+where);
    const flat=solid.map(q=>[q.x+q.y*ray.x,q.z+q.y*ray.y]);
    const dark=([x,z],by)=>bike.shadow.some(([a,b,c,d,e,f,w,l])=>steps.some(t=>Math.abs(x-mix(a+b*ray.x,d+e*ray.x,t))<w+by&&Math.abs(z-mix(c+b*ray.y,f+e*ray.y,t))<l+by))||
      Object.values(wheels).some(h=>steps.some(t=>Math.abs(x-2*h.y*t*ray.x)<h.w+by&&Math.abs(z-h.z-2*h.y*t*ray.y)<2*h.y*Math.sqrt(t-t*t)+by));
    // All but the mirrors, the bars and the tip of the tail.
    const share=flat.filter(q=>dark(q,.05)).length/flat.length;hit.push(share);
    let full=0,empty=0;
    for(let x=-6;x<6;x+=.1)for(let z=-6;z<6;z+=.1)if(dark([x,z],0)){full++;if(!flat.some(q=>Math.hypot(q[0]-x,q[1]-z)<.04+.025*ray.length()))empty++}
    waste.push(empty/full);
    const side=[],along=[];for(let k=0;k<local.count;k++){side.push(local.getX(k));along.push(local.getY(k))}
    assert(flat.every(([x,z])=>x>Math.min(...side)+.05&&x<Math.max(...side)-.05&&z>Math.min(...along)+.05&&z<Math.max(...along)-.05),'the shadow is cut off '+where);
    const k=17;q.fromBufferAttribute(shadow.position,k);
    assert(place(new V(local.getX(k),.021,local.getY(k))).distanceTo(q)<1e-5,'the shadow lies beside the motorcycle '+where)
  }
  const mean=list=>list.reduce((a,b)=>a+b)/list.length;
  assert(mean(hit)>.983&&Math.min(...hit)>.965,'the shadow misses parts '+mean(hit));
  assert(mean(waste)<.01&&Math.max(...waste)<.03,'the shadow is too wide '+mean(waste));
  // On a hill both tires stay on the road.
  world.floor=(x,z)=>.09*(x-12)-.05*(z+7);state.yaw=60;look();own.root.updateMatrixWorld(true);
  for(const {y,z} of Object.values(wheels)){const c=place(new V(0,y,z));near(c.y-world.floor(c.x,c.z),y,.006,'a tire on the hill')}
  // Out of sight on landing, on another ride, too close and far away. Nothing is built twice.
  const gone=()=>{assert.equal(look(),null);assert(everything.every(o=>!o.visible))},back=()=>{assert(look());assert(everything.every(o=>o.visible))};
  drone.flying=false;gone();drone.flying=true;back();state.mode='bike';gone();state.mode='moto';back();
  const {y}=drone;drone.y=400;gone();drone.y=y;back();drone.x=12;drone.z=-7;drone.y=eye.y+.1;gone();
  drone.y=40;back();assert(own.level===0&&actor.detail===0);drone.y=9;look(1,0);assert(own.level===1);assert.equal(pilot.machine,own);
  let dropped=0;actor.shader.addEventListener('dispose',()=>dropped++);
  game.character=CHARACTERS[7].id;look();
  assert(dropped===1&&!mesh.parent&&pilot.actor.source.id===CHARACTERS[7].id&&pilot.actor.mesh.visible&&pilot.machine===own,'another character sits down')
}
// ---- The same rider under way, seen from outside
{
  const scene=new T.Scene(),state={x:12,z:-7,foot:0,yaw:30,mode:'moto',bike:bike.id},ride={lean:0,bars:0,tuck:0,stop:null,values:{brake:0}};
  const player={eye:eye.y,distance:0,forward:0,turn:0,ride},drone={flying:false},thirdPerson={active:false},settings={reduce:false};
  const game={scene,light,life:{people},world:{floor:()=>0},state,drone,player,thirdPerson,settings,character:CHARACTERS[2].id},pilot=new MotorcyclePilot(game);
  const look=(n=1,dt=.05)=>{let top;while(n--)top=pilot.update({position:new V(12-3*.5,1.4,-7+3*.866)},1,dt,1);return top};
  assert.equal(look(),null);assert(!pilot.wanted,'nothing to see from the seat');
  thirdPerson.active=true;assert.equal(look(),null);while(!pilot.machine)await new Promise(setImmediate);
  const top=look(80),{actor,machine:own,shadow}=pilot,{matrices:m,mesh}=actor;assert(top&&own.root.visible&&!pilot.controller.mesh.visible,'a controller while riding');
  const grips_=(why,most)=>{
    own.root.updateMatrixWorld(true);
    for(const [hand,s] of [[13,-1],[14,1]]){
      const [a,b]=grips.map(([x,y,z])=>new V(s*x,y,z).applyMatrix4(own.moves[joints.steer]));
      const gaps=parts(actor,hand).map(i=>span(position(actor,i).clone(),a,b)-gripRadius).sort((p,q)=>p-q);
      assert(gaps[0]<.006&&gaps[gaps.length>>1]<most,`${why}: a hand is ${gaps[gaps.length>>1]} m from its grip`)
    }
  };
  const soles=()=>Math.min(...parts(actor,10).map(i=>position(actor,i).y)),lamp=()=>own.uniforms.stop.value;
  // Where the lowest points of a wheel are in the world.
  const tire=name=>{
    const {position:p,joint}=own.solid.geometry.attributes,q=new V(),low=new V(0,9,0);own.root.updateMatrixWorld(true);
    for(let i=0;i<p.count;i++)if(joint.getX(i)===joints[name]){q.fromBufferAttribute(p,i).applyMatrix4(own.moves[joints[name]]).applyMatrix4(own.root.matrixWorld);if(q.y<low.y)low.copy(q)}
    return low
  };
  // At a stop: the left foot on the road, the bars to either lock, both hands on them.
  near(soles(),0,.012,'the left foot at a stop');grips_('at a stop',.012);
  for(const side of [1,-1]){
    ride.bars=side*size.lock;look();grips_('at the lock',.02);
    const ahead=new V(0,0,1).transformDirection(own.moves[joints.steer]);assert(ahead.x*side>.3,'the bars turn the wrong way');
    const hub=new V(0,wheels.front.y,wheels.front.z);near(hub.clone().applyMatrix4(own.moves[joints.front]).distanceTo(hub.clone().applyMatrix4(own.moves[joints.steer])),0,1e-6,'the wheel leaves the fork');
    near(tire('front').y,0,.03,'the front tire at the lock')
  }
  ride.bars=0;
  // Under way: both feet up, the wheels turn, the brake light only when it brakes.
  player.forward=12;const spun=own.moves[joints.rear].clone();look(60);
  assert(soles()>.1,'a foot stays on the road');assert(!own.moves[joints.rear].equals(spun)&&lamp()<.01);grips_('under way',.012);
  ride.stop=5;ride.values.brake=.6;look(10);assert(lamp()>.9);ride.stop=null;ride.values.brake=0;player.forward=9;look();look(30);assert(lamp()<.01);
  // It leans to the side of the bend and its tires stay on the road. The head stays more upright.
  for(const lean of [40,-40,bike.lean[1]]){
    ride.lean=lean;look(30);own.root.updateMatrixWorld(true);
    const up=new V(0,1,0).transformDirection(own.root.matrixWorld),right=new V(Math.cos(Math.PI/6),0,Math.sin(Math.PI/6));
    near(T.MathUtils.radToDeg(Math.asin(up.dot(right))),lean,.01,'lean');
    for(const name of ['front','rear'])near(tire(name).y,0,.03,`the ${name} tire at ${lean} degrees`);
    const head=new V(0,1,0).transformDirection(m.head).applyQuaternion(mesh.quaternion);
    assert(T.MathUtils.radToDeg(Math.abs(Math.asin(head.dot(right))))<Math.abs(lean)*.65,'the head leans along');grips_('leaning',.012);
    // Its shadow lies where the sun throws it from there.
    const {ray}=shadow,[x,y,z]=[0,1.2,-.3],[a,b]=[x+y*ray.x,z+y*ray.y],w=new V(x,y,z).applyMatrix4(own.root.matrixWorld);
    w.addScaledVector(light.sun,-w.y/light.sun.y);
    assert(w.distanceTo(own.root.position.clone().setY(0).addScaledVector(right,-a).addScaledVector(new V(.5,0,-Math.cos(Math.PI/6)),b))<.13,'the shadow falls beside it')
  }
  ride.lean=0;
  // Open throttle: down behind the screen, hands and feet where they were.
  const head=()=>new V().setFromMatrixPosition(m.head);player.forward=15;look(60);const high=head();
  ride.tuck=1;player.forward=40;look(90);const low=head();grips_('behind the screen',.012);
  assert(low.y<=high.y+.001&&low.z>=high.z-.001,'sits up against the wind');
  {
    const {position:p}=pilot.helmet.shell.geometry.attributes,q=new V();
    for(let i=0;i<p.count;i++){q.fromBufferAttribute(p,i).applyMatrix4(m.head);assert(Math.abs(q.x)>breadth(q.y,q.z)-.004||q.y>size.height,`the helmet is in the tank at ${q.toArray().map(v=>v.toFixed(2))}`)}
  }
  assert.deepEqual([...low.toArray(),...m.lfore.elements].filter(v=>!Number.isFinite(v)),[]);
  thirdPerson.active=false;assert.equal(look(),null);assert(!mesh.visible&&!own.root.visible&&!shadow.mesh.visible,'stays in the picture from the seat');
  // Back from the seat, the first picture shows them as they ride by now.
  Object.assign(player,{forward:0});ride.tuck=0;look(3);thirdPerson.active=true;look();near(soles(),0,.012,'the left foot after a while in the seat');
  thirdPerson.active=false;look();player.forward=25;look(3);thirdPerson.active=true;look();assert(soles()>.1,'the foot drags along the road');near(pilot.dive,0,1e-6,'a push out of nothing');
  // Reduced motion keeps the machine upright.
  ride.lean=30;settings.reduce=true;look(20);own.root.updateMatrixWorld(true);near(new V(0,1,0).transformDirection(own.root.matrixWorld).y,1,1e-6,'leans with reduced motion')
}
// Two of them share geometry. Each has its own pose.
const other=shop.create();other.detail(2);own.detail(2);
assert.equal(other.solid.geometry,own.solid.geometry);assert.notEqual(other.solid.material,own.solid.material);
let freed=0;for(const m of own.finish)m.addEventListener('dispose',()=>freed++);
new T.Scene().add(own.root);own.dispose();assert.equal(freed,2);assert.equal(own.root.parent,null);
for(const mesh of [own.solid,hat.shell])mesh.geometry.addEventListener('dispose',()=>freed++);
shop.dispose();assert.equal(freed,4);
console.log(bike.id+':',JSON.stringify({triangles,rider:report}))
});
