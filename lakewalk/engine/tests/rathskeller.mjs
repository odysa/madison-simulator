import assert from 'node:assert/strict';
import {Triangle,Vector3,Ray} from 'three';
import {roomModel} from '../src/rathskeller-room.js';
import {staff,counters,exits,spawn,inside,roomPoint,angle,post,row,origin,floor} from '../src/rathskeller-plan.js';
import {paintings} from '../src/rathskeller-print.js';

const model=roomModel(),walk=model.stage;
const targets=[spawn,...exits,...counters],near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<=e,a+' ≠ '+b);
assert.equal(model.fires.length,2);
assert.equal(model.pages.filter(p=>p.label==='windows').length,1);
assert.equal(model.pages.find(p=>p.label==='windows').idx.length,34*6);
assert.equal(exits.length,4);
assert.deepEqual(counters.map(o=>o.id),['rathskeller','stiftskeller','lakeview-lounge']);
assert(Number.isFinite(origin.x+origin.z+angle)&&Math.abs(angle)<.02);
assert.equal(floor,4.26);
for(const p of targets){
  const [u,v]=inside(p.x,p.z),q=roomPoint(u,v);
  near(q.x,p.x);near(q.z,p.z);
  assert(!walk.blocked(p.x,p.z,.4),'obstruction at '+JSON.stringify(p));
  assert(p.yaw>=0&&p.yaw<360&&Math.abs(p.pitch)<17,'unusable arrival orientation')
}

for(let i=0;i<staff.length;i++){
  const p=staff[i],t=counters[i];
  assert.equal(t.id,p.room);
  assert(walk.blocked(p.x,p.z,.08));
  assert.equal(p.y,floor);
  const angle=Math.atan2(t.x-p.x,p.z-t.z),facing=Math.cos(p.yaw*Math.PI/180-angle);
  assert(facing>.901,'cashier angle')
}
for(const p of model.seats){
  assert(staff.some(t=>t.room===p.room));
  assert(walk.blocked(p.x,p.z,.08));
  assert(p.y>floor+.46&&p.y<floor+.49);
  assert(p.tableY-p.y>.271&&p.tableY-p.y<.301);
  assert(p.yaw>=0&&p.yaw<360);
  for(const t of model.seats){
    if(t!==p)assert(Math.hypot(t.x-p.x,t.z-p.z)>.49,'overlapping seats')
  }
}

// Cabinets, low hanging menu boards and table settings can overlap
// staff and visitors even when their nominal destinations are valid.
// Check the actual meshes at shoulder and head height.
const tri=new Triangle(),spot=new Vector3(),closest=new Vector3();
function clearance(p,height,radius){
  const [x,z]=inside(p.x,p.z);
  spot.set(x,p.y-floor+height,z);
  for(const {idx,xyz,label} of model.pages){
    for(let j=0;j<idx.length;j+=3){
      const a=3*idx[j],b=3*idx[j+1],c=3*idx[j+2];
      if(Math.max(xyz[a],xyz[b],xyz[c])<x-radius||Math.min(xyz[a],xyz[b],xyz[c])>x+radius)continue;
      if(Math.max(xyz[a+2],xyz[b+2],xyz[c+2])<z-radius||Math.min(xyz[a+2],xyz[b+2],xyz[c+2])>z+radius)continue;
      tri.a.fromArray(xyz,a);tri.b.fromArray(xyz,b);tri.c.fromArray(xyz,c);
      tri.closestPointToPoint(spot,closest);
      assert(spot.distanceToSquared(closest)>radius*radius,label+' cuts into '+p.room+' at '+[x,z])
    }
  }
}
for(const p of staff)for(const h of [1.07,1.32,1.58,1.73])clearance(p,h,.225);
for(const p of model.seats)clearance(p,.532,.173);

// Trace each headline and menu column from the order point. The two
// offset brass pendants above the kitchen used to hide the left label.
function readBoard(index,name,columns){
  const p=counters[index], [x,z]=inside(p.x,p.z);
  const [u,v,,h]=paintings[name];
  const {idx,xyz,tex}=model.pages.find(q=>q.label===
    ['Rathskeller service','Stiftskeller service','Lakeview service'][index]);
  let k=-1;
  for(let i=0;i<tex.length;i+=2)if(tex[i]===u+2&&tex[i+1]===v+h-2){k=3*i/2;break}
  assert(k>=0,'missing menu '+name);
  const a=new Vector3().fromArray(xyz,k);
  const right=new Vector3().fromArray(xyz,k+3).sub(a);
  const up=new Vector3().fromArray(xyz,k+9).sub(a);
  const eye=new Vector3(x,1.65,z),touch=new Vector3();
  for(let i=0;i<columns;i++){
    const target=a.clone().addScaledVector(right,(i+.5)/columns)
      .addScaledVector(up,name==='der'?.5:name==='menu'?.88:.72);
    const limit=target.distanceTo(eye);
    const ray=new Ray(eye,target.sub(eye).normalize());
    let first=Infinity;
    for(let j=0;j<idx.length;j+=3){
      tri.a.fromArray(xyz,3*idx[j]);
      tri.b.fromArray(xyz,3*idx[j+1]);
      tri.c.fromArray(xyz,3*idx[j+2]);
      if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,touch))first=Math.min(first,touch.distanceTo(eye))
    }
    assert(Math.abs(first-limit)<.001,name+' headline blocked in column '+(i+1))
  }
}
readBoard(0,'menu',4);
readBoard(0,'der',1);
readBoard(1,'taps',4);
readBoard(2,'lake',3);

function occupied(x,z,r=.34){
  const p=roomPoint(x,z);
  return walk.blocked(p.x,p.z,r)
}
// Include the full half-metre broad phase at rotated corners. A
// missed spatial bin could otherwise let a walker cut through a chair.
for(const b of walk.fixed){
  for(const r of [.001,.064,.34,.50,.61])for(const i of [-1,1])for(const j of [-1,1]){
    const pad=.706*(b.r+r);
    const dx=i*(b.u+pad),dz=j*(b.v+pad);
    assert(occupied(b.x+dx*b.c-dz*b.s,b.z+dx*b.s+dz*b.c,r))
  }
}
for(const x of [-post,post])for(const z of row.slice(1,3))assert(occupied(x,z,0),'stone pier');
for(const [x,z] of [
  [0,-1],[6.35,-9],[1.919,5.119],[-1.959,5.071],[6.43,14.8],[-6.43,14.8],
  [8.637,-.931],[23.695,-4.12],[32.152,-17.672],[19.52,-4.843],[39.211,-16.721],
  [9.71,-.707],[-8.911,-.763],[27.13,-25.5],[18,-25.5],[14.25,-19],[0,-10],[-9.21,-6.351],[9.56,-6.313],[-30,-1],[4,104]
])assert(occupied(x,z),'missing physical contact at '+x+','+z);
for(const [x,z] of [[0,7.31],[0,17],[-8.67,7.39],[8.67,7.33],[12.6,-1.7],[14.31,-3.42],[1,4.1]]){
  assert(!occupied(x,z),'blocked through aisle at '+x+','+z)
}
for(const p of [[NaN,1],[1,Infinity],[3,2,-2]])assert(walk.blocked(...p));

// Slice the actual triangles above and below table height. A collision
// box on a wall alone cannot catch a misplaced return, a loose chair
// or a post projecting beyond the registered obstacle.
function checkSection(y,r){
  let cuts=0;
  for(const {label,idx,xyz} of model.pages){
    for(let j=0;j<idx.length;j+=3){
      let x,z;
      for(let k=0;k<3;k++){
        const a=3*idx[j+k],b=3*idx[j+(k+1)%3],h=xyz[a+1],H=xyz[b+1];
        if((h<y)===(H<y))continue;
        const t=(y-h)/(H-h);
        const u=xyz[a]+(xyz[b]-xyz[a])*t,v=xyz[a+2]+(xyz[b+2]-xyz[a+2])*t;
        if(x===undefined){x=u;z=v;continue}
        const n=Math.max(1,Math.ceil(Math.hypot(x-u,z-v)/.17));
        for(let i=0;i<=n;i++){
          if(!occupied(x+(u-x)*i/n,z+(v-z)*i/n,r))assert.fail('Unblocked '+label+' at '+[u,y,v]);
          cuts++
        }
        break
      }
    }
  }
  assert(cuts>3000)
}
for(const height of [.621,1.65])checkSection(height,.20);

// Flood from exactly the same point a visitor enters at. Walkable cells
// form one route through both returns, the pool annex, the hall, the
// servery, the Terrace vestibule and both arms of Lakeview Lounge.
function traverse(radius){
  const h=.114,w=665,d=411;
  const index=(x,z)=>Math.round((z+26)/h)*w+Math.round((x+18)/h);
  const visited=new Uint8Array(w*d),queue=new Int32Array(visited.length);
  const add=n=>{
    if(visited[n])return;
    visited[n]=1;
    if(!occupied((n%w)*h-18,Math.floor(n/w)*h-26,radius)){
      visited[n]=2;
      queue[tail++]=n
    }
  };
  let tail=0;
  add(index(...inside(spawn.x,spawn.z)));
  for(let i=0;i<tail;i++){
    const n=queue[i];
    assert(n%w>0&&n%w<w-1&&n>=w&&n<queue.length-w,'player escaped scene');
    add(n-1);add(n+1);add(n-w);add(n+w)
  }
  const points=[...targets.map(p=>inside(p.x,p.z)),[0,16.516],[0,-6.125],[-12.344,10.68],[51.375,-22.013]];
  for(const [x,z] of points)assert.equal(visited[index(x,z)],2,'Route to '+[x,z]+' with radius '+radius);
  return Math.round(tail*h*h)
}
const area=traverse(.34),wide=traverse(.40);
assert(wide>293&&area>wide);
let hash=2166136261,triangles=0,bytes=0;
for(const b of model.pages){
  const n=b.xyz.length/3;
  triangles+=b.idx.length/3;
  for(const k of ['xyz','idx','tex','light','norm','finish'])bytes+=b[k].byteLength;
  assert(b.idx instanceof (n<65536?Uint16Array:Uint32Array));
  assert.equal(b.finish.length,n*4);
  assert.equal(b.norm.length,n*3);
  assert.equal(b.light.length,n*2);
  assert.equal(b.tex.length,n*2);
  assert(b.idx.every(i=>i<n));
  assert(b.xyz.every(Number.isFinite)&&b.tex.every(Number.isFinite),b.label);
  for(let i=0;i<n;i++){
    const j=i*3;
    near(Math.hypot(b.norm[j],b.norm[j+1],b.norm[j+2]),127,1.51);
    assert(b.finish[4*i+3]<40);
    assert(b.light[i*2]<model.size[0]&&b.light[i*2+1]<model.size[1]);
    hash=Math.imul((hash^b.light[i*2])>>>0,16777619);
    hash=Math.imul((hash^b.light[i*2+1])>>>0,16777619)
  }
}
// A change in chart packing requires a fresh light bake.
assert.deepEqual(model.size,[2048,1437]);
assert.equal(hash>>>0,328035644,'light coordinates drifted');
assert(triangles<164000&&model.pages.length<19&&bytes<12*1024*1024,'indoor draw budget');
for(const [i,[x,y,w,h]] of Object.entries(paintings)){
  assert(x>=0&&x+w<=2048&&y>=0&&y+h<=2048&&w>1&&h>1);
  for(const [j,[u,v,r,s]] of Object.entries(paintings)){
    if(i===j)continue;
    assert(x+w<=u||y+h<=v||x>=u+r||y>=v+s,i+' overlaps '+j)
  }
}
console.log({area,wide,triangles,bytes,charts:model.size,hash:hash>>>0,fixtures:model.lamps.length})
