import {strict as assert} from 'node:assert';
import {Triangle,Vector3} from 'three';
import {roomModel} from '../src/redgym-room.js';
import {joinShell} from '../src/redgym-seams.js';
import {M} from '../src/redgym-kit.js';
import {floor,upper,half,stair,inside,roomPoint,spawn,exits,approach,redGymArea,redGymFloor} from '../src/redgym-plan.js';
import {cells} from '../src/redgym-print.js';

const m=roomModel(),stage=m.stage;
let triangles=0,bytes=0,hash=2166136261;
for(const b of m.pages){
  assert(b.indices===b.idx.length&&b.indices%3===0);
  for(const key of ['xyz','norm','tex'])assert(b[key].every(Number.isFinite),b.label+' '+key);
  assert(b.idx.every(i=>i>=0&&i<b.vertices));
  assert(b.light.every((v,i)=>v<m.size[i%2]),b.label+' invalid light map coordinates');
  const n=b.vertices;
  assert(b.idx instanceof (n<65536?Uint16Array:Uint32Array));
  assert.equal(b.finish.length,n*4);
  assert.equal(b.norm.length,n*3);
  assert.equal(b.tex.length,n*2);
  for(const key of ['xyz','norm','idx','tex','finish','light'])bytes+=b[key].byteLength;
  for(let i=0;i<n;i++){
    const j=3*i,k=2*i;
    const material=b.finish[4*i+3];
    const length=Math.hypot(b.norm[j],b.norm[j+1],b.norm[j+2]);
    assert(Math.abs(length-127)<1.5,b.label+' invalid normal at '+i);
    assert(material<=40);
    if([14,20,26,27].includes(material)){
      const u=b.tex[k]*2048,v=b.tex[k+1]*2048;
      assert(Object.values(cells).some(([x,y,w,h])=>u>=x&&u<=x+w&&v>=y&&v<=y+h),
        b.label+' print outside the sheet '+[u,v])
    }
    hash=Math.imul((hash^b.light[k])>>>0,16777619);
    hash=Math.imul((hash^b.light[k+1])>>>0,16777619)
  }
  triangles+=b.indices/3;
}
assert(triangles<125000&&bytes<10*1024*1024&&m.pages.length<=21);
assert.deepEqual(m.size,[2048,1579]);
assert.equal(hash>>>0,2305673772,'Rebake the Red Gym when the light chart layout changes');
assert(m.lamps.length>65&&m.lamps.every(l=>l.every(Number.isFinite)));

// Collinear seam repair happens after the light charts have been packed.
// Preserve each page's area and its integrals of U, V and both light-map
// coordinates, even where a triangle has contacts on two or three sides.
function coverage({idx,xyz,finish,light,tex}){
  const tri=new Triangle();
  const out=[0,0,0,0,0];
  for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2];
    tri.a.fromArray(xyz,a*3);tri.b.fromArray(xyz,b*3);tri.c.fromArray(xyz,c*3);
    const area=tri.getArea();
    for(let k=0;k<4;k++){
      assert(finish[4*a+k]===finish[4*b+k]&&finish[4*a+k]===finish[4*c+k],'Coat must be flat');
      const v=k>1?light:tex,j=k%2;
      out[k+1]+=area*(v[2*a+j]+v[2*b+j]+v[2*c+j])/3
    }
    out[0]+=area
  }
  return out
}
const before=m.pages.map(coverage);
joinShell(m.pages);
let refined=0;
for(const [i,p] of m.pages.entries()){
  const after=coverage(p);
  assert(after.every((x,j)=>Math.abs(x-before[i][j])<1e-6*(1+Math.abs(x))),p.label+' shifted at seam');
  for(let j=0;j<p.idx.length;j+=3){
    if(p.finish[p.idx[j]*4+3]!==M.brass)continue;
    const a=p.xyz[p.idx[j]*3],b=p.xyz[p.idx[j+1]*3],c=p.xyz[p.idx[j+2]*3];
    assert(Math.max(a,b,c)-Math.min(a,b,c)<=5,'Long threshold projects through wall');
  }
  refined+=p.idx.length/3
}
assert(refined>triangles&&refined-triangles<2200);
assert.equal(exits.length,1);
assert.equal(m.seats.length,36);
assert.equal(m.seats.filter(p=>p.room==='msc').length,16);
assert.equal(m.seats.filter(p=>p.room==='cafe').length,6);
// The seats used for conversations face the same table and are on
// the upper deck, including the lower coffee table in the reading bay.
for(const [i,j]of [[0,2],[5,7],[30,31],[12,14]]){
  const a=m.seats[i],b=m.seats[j];
  assert.equal(a.tableY,b.tableY);
  assert.equal(a.room,b.room);
  assert(a.tableY>upper&&a.tableY<upper+.8);
  if(a.room==='msc')assert(Math.abs(a.tableY-upper-.763)<1e-6,'Seated hand height');
  assert(Math.cos((a.yaw-b.yaw)*Math.PI/180)<-.935);
  for(const [u,v]of [[a,b],[b,a]]){
    const theta=u.yaw*Math.PI/180;
    const dx=v.x-u.x,dz=v.z-u.z;
    assert((dx*Math.sin(theta)-dz*Math.cos(theta))/Math.hypot(dx,dz)>.944)
  }
}
assert(!stage.blocked(exits[0].x,exits[0].z,.407,floor));
assert(!stage.blocked(spawn.x,spawn.z,.407,floor));
for(const p of [spawn,approach,...exits,...m.seats]){
  const [a,b]=inside(p.x,p.z),q=roomPoint(a,b);
  assert(Math.hypot(p.x-q.x,p.z-q.z)<1e-8);
  assert(p.yaw>=0&&p.yaw<360);
}
assert.equal(redGymArea(spawn.x,spawn.z,floor),'Entrance Hall');
assert.equal(redGymFloor(spawn.x,spawn.z),floor);

// Both the upstairs threshold and the downstairs arch must remain open
// and independent, even though their projections in plan overlap.
for(const [u,v]of [[-1.714,-4.561],[-1.714,-7.317],[-1.803,-10.217]]){
  const {x,z}=roomPoint(u,v);
  for(const y of [upper,floor]){
    assert(!stage.blocked(x,z,.38,y));
    assert.equal(redGymFloor(x,z,y),y)
  }
}
// A straight line between the two opposing flights must meet a guard.
for(let j=0;j<=stair.n;j++){
  const u=stair.start+stair.run*(j/stair.n);
  const {x,z}=roomPoint(u,stair.split);
  assert(stage.blocked(x,z,.19,floor)&&stage.blocked(x,z,.19,upper))
}
const turn=roomPoint(6.62,stair.split);
assert(!stage.blocked(turn.x,turn.z,.46,half));
assert.equal(redGymFloor(turn.x,turn.z,half),half);
assert.equal(redGymArea(turn.x,turn.z,half),'Main Stair');
// Closed suites remain outside both public walking maps.
for(const [u,v]of [[-6.1,-12.414],[8.414,-13.29],[6.84,-36.2],[.86,-47.199]]){
  const p=roomPoint(u,v);
  for(const level of [floor,upper])assert(stage.blocked(p.x,p.z,.06,level))
}
for(const [name,rect]of Object.entries(cells)){
  const [a,b,w,h]=rect;
  assert(a>=0&&b>=0&&a+w<=2048&&b+h<=2048&&w>24&&h>24,name);
  for(const [other,[x,y,s,t]]of Object.entries(cells)){
    if(name!==other)assert(a>=x+s||a+w<=x||b>=y+t||b+h<=y,name+' / '+other)
  }
}

// Direct test along both stair axes in both directions, with nonuniform
// frame times. No jump can exceed the continuous ramp's true slope.
const path=[[-5.712,-4.045],[-5.712,-5.59],[6.606,-5.59],[6.606,-2.393],
  [-1.714,-2.393],[-1.714,-9.7],[0,-14.53],[0,-19.46],[4.853,-19.46]];
function run(points,foot){
  let count=0;
  for(let j=1;j<points.length;j++){
    const [a,b]=points[j-1],[c,d]=points[j],len=Math.hypot(c-a,d-b);
    for(let t=0;t<len;){
      const l=Math.min(len-t,.026+.127*(1+Math.sin(31.17*count))*.5);
      if(!l)break;
      t=Math.min(len,t+l);
      const x=a+(c-a)*t/len,z=b+(d-b)*t/len,p=roomPoint(x,z);
      assert(!stage.blocked(p.x,p.z,.41,foot),'closed path at '+[x,z,foot]);
      const y=redGymFloor(p.x,p.z,foot);
      assert(Math.abs(y-foot)<=l*.565+1e-7,'rise at '+[x,z,foot,y]);
      foot=y;count++;
    }
  }
  return foot
}
assert.equal(run(path,floor),upper);
assert.equal(run([...path].reverse(),upper),floor);
assert.equal(redGymArea(...Object.values(roomPoint(8,-23)),upper),'MSC Lounge');

const point=new Vector3(),closest=new Vector3(),face=new Triangle();
function clearance(p,h,r){
  const [u,v]=inside(p.x,p.z);
  point.set(u,p.y-floor+h,v);
  for(const {xyz,idx,label} of m.pages){
    for(let j=0;j<idx.length;j+=3){
      const a=3*idx[j],b=3*idx[j+1],c=3*idx[j+2];
      if(Math.max(xyz[a],xyz[b],xyz[c])<u-r||Math.min(xyz[a],xyz[b],xyz[c])>u+r)continue;
      if(Math.max(xyz[a+2],xyz[b+2],xyz[c+2])<v-r||Math.min(xyz[a+2],xyz[b+2],xyz[c+2])>v+r)continue;
      face.a.fromArray(xyz,a);face.b.fromArray(xyz,b);face.c.fromArray(xyz,c);
      face.closestPointToPoint(point,closest);
      assert(point.distanceToSquared(closest)>r*r,label+' in seat '+m.seats.indexOf(p))
    }
  }
}
for(const p of m.seats){
  assert(stage.blocked(p.x,p.z,.19,upper));
  assert(p.y>upper+.421&&p.y<upper+.504);
  assert(p.tableY>p.y&&p.tableY<upper+.79);
  assert.equal(redGymFloor(p.x,p.z),upper);
  clearance(p,.558,.17);clearance(p,.759,.179);
  for(const q of m.seats)if(q!==p)assert(Math.hypot(p.x-q.x,p.z-q.z)>.555)
}

// Flood the collision model itself, tracking the outgoing deck with each
// sample. Count only continuously reachable floor area. Each chair needs
// at least one unobstructed route from the aisle, not across a tabletop.
function flood(s,r){
  const l=-14.52,n=-43.644,W=Math.ceil(29.21/s),H=Math.ceil(43.55/s),N=W*H;
  const at=(u,v,y)=>Math.round((u-l)/s)+W*Math.round((v-n)/s)+(y>=half?N:0);
  const todo=new Int32Array(2*N),seen=new Uint8Array(2*N);
  let k=0,end=1,lo=0,hi=0;
  todo[0]=at(...inside(spawn.x,spawn.z),floor);seen[todo[0]]=1;
  while(k<end){
    const q=todo[k++],h=q>=N?upper:floor;
    const u=l+s*(q%W),v=n+s*Math.floor((q%N)/W),p=roomPoint(u,v);
    const foot=redGymFloor(p.x,p.z,h);
    if(foot>=half)hi++;else lo++;
    for(const [du,dv]of [[s,0],[-s,0],[0,s],[0,-s]]){
      const a=u+du,b=v+dv,next=roomPoint(a,b);
      const y=redGymFloor(next.x,next.z,foot),id=at(a,b,y);
      if(seen[id]||stage.blocked(next.x,next.z,r,foot))continue;
      assert(Math.abs(y-foot)<s*.566,'unprotected drop at '+[a,b,y,foot]);
      seen[id]=1;todo[end++]=id
    }
  }
  const spots=[[-1.71,-15.18,floor],[-5.71,-2.73,floor],[6.69,-4.622,half],[-1.78,-6.56,upper],
    [-.513,-41.445,upper],[-12.76,-23.91,upper],[4.82,-19.42,upper],[5,-26.238,upper],[9.18,-23.148,upper]];
  for(const p of spots)assert.equal(seen[at(...p)],1,'disconnected '+p+' at '+r);
  const unreachable=[];
  if(r<=.34)for(const p of m.seats){
    const [x,z]=inside(p.x,p.z),a=p.yaw*Math.PI/180;
    let found=false;
    for(let j=-15;j<=15&&!found;j++){
      const t=a+j*.111;
      for(let k=.659;k<=1.32;k+=s){
        const q=at(x-k*Math.sin(t-.016),z+k*Math.cos(t-.016),upper);
        if(!seen[q])continue;
        let clear=true;
        for(let h=.443;h<=k+.071;h+=.075){
          if(stage.blocked(p.x-h*Math.sin(t),p.z+h*Math.cos(t),.097,upper)){clear=false;break}
        }
        if(clear){found=true;break}
      }
    }
    if(!found)unreachable.push(m.seats.indexOf(p))
  }
  assert.deepEqual(unreachable,[]);
  return [lo,hi].map(v=>Math.round(v*s*s))
}
const walk=flood(.101,.34),wide=flood(.119,.404);
assert(walk[0]>60&&walk[1]>176);
console.log('Armory', {triangles,refined,bytes,pages:m.pages.length,lights:m.lamps.length,seats:m.seats.length,charts:m.size,hash:hash>>>0,walk,wide});
