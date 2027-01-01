// node tests/college-stairs.mjs
// The two stairs of College Library without a browser. Walk and run up and
// down both, try every edge and the gate to floor 3, send a friend along,
// open the doors of the first floor, and look for gaps and hidden walls.
import assert from 'node:assert/strict';
import {Triangle,Vector3} from 'three';
import {Player} from '../src/player.js';
import {FriendMotion} from '../src/room-motion.js';
import {pose as decode,sample,validSample} from '../src/room-wire.js';
import {openDoors} from '../src/college-stair-doors.js';
import {collegeModel} from '../src/college-model.js';
import {upperModel} from '../src/college-upper.js';
import {storeys} from '../src/college-visit.js';
import {upper,storey} from '../src/college-upper-plan.js';
import {floor,local,pose,spawn,exits,counters} from '../src/college-plan.js';
import {Stairwells,stairs,east,stairAt,rise,riser,going,runs,stairways,line,leaf,doorHeight} from '../src/college-stairs-plan.js';
import {findSite,validateInterior,clearWalk,indoorMeeting,gap} from '../src/indoor-sites.js';
import {grounded,together,stepHeight} from '../src/indoor-level.js';
import {IndoorMap} from '../src/indoor-map.js';
import {sightlines} from './see-through.mjs';

function surface(xyz,idx){
  let sum=0;
  for(let i=0;i<idx.length;i+=3){
    const [a,b,c]=[0,1,2].map(j=>new Vector3().fromArray(xyz,idx[i+j]*3));
    sum+=b.sub(a).cross(c.sub(a)).length()*.5
  }
  return sum
}
const first=collegeModel(),second=upperModel(),wells=new Stairwells();
const area=()=>first.pages.reduce((n,p)=>n+surface(p.xyz,p.idx),0);
const before=area(),shutStage=collegeModel().stage,doors=openDoors(first);
const room=validateInterior({...findSite('college'),...storeys(first,second,wells),spawn,exits,counters});
const s={mode:'walk',interior:room.id},p=new Player({},s,{step(){}},()=>{});
const near=(a,b,e=1e-6,text)=>assert(Math.abs(a-b)<e,text||`${a} is not ${b}`);
const at=(w,a,v)=>pose(east(w,a),v);

// From the hall, round the well and out into the corridor above.
const path=w=>[[w.down,21.9],[w.down,24.5],[8.39,24.6],[8.39,31.4],[.95,31.4],[.95,25.2],[w.up,24.6],[w.up,21.4]].map(q=>at(w,...q));
function walk(points,end,run,frame){
  const motion=new FriendMotion();
  let time=0,seq=0,last=-1e3,metres=0,low=Infinity,high=-Infinity;
  for(const q of points.slice(1)){
    p.stop();s.yaw=(Math.atan2(q.x-s.x,s.z-q.z)*180/Math.PI+360)%360;
    p.keys.add('KeyW');if(run)p.keys.add('ShiftLeft');
    for(let k=0;k<1500&&gap(s,q)>.048;k++){
      const dt=Math.min(frame(k),Math.max(.003,gap(s,q)/(run?3.45:1.95))),foot=s.foot,m=p.tick(dt);
      assert(m>0&&Math.abs(s.foot-foot)<m*.6+1e-5,'A jump on the stairs '+[m,foot-floor,s.foot-floor,...local(s.x,s.z)]);
      assert(!room.blocked(s.x,s.z,.224,s.foot));
      near(room.floorAt(s.x,s.z,s.foot),s.foot);near(p.eye,s.foot+1.65,.16);
      metres+=m;time+=dt*1000;low=Math.min(low,s.foot);high=Math.max(high,s.foot);
      if(time-last<86)continue;
      const packet=sample(++seq,s,p,room.id,0,false,true);
      assert(validSample(packet));motion.receive(packet,time,true);
      // A friend walks on the steps too, not through them.
      for(const later of [0,40,90,150]){
        const t=motion.read(time+later,room);
        assert(grounded(room,t)&&!room.blocked(t.x,t.z,.18,t.y),'Friend at '+local(t.x,t.z))
      }
      last=time
    }
    assert(gap(s,q)<=.048,'Stuck at '+local(s.x,s.z))
  }
  near(s.foot,end);near(low,floor,.001);near(high,upper,.001);
  return metres
}
function climb(){
  let metres=0;
  for(const w of stairs){
    const up=path(w);
    near(runs(w).reduce((n,r)=>n+r.count,0),28);
    for(const [run,frame] of [[false,()=>1/60],[true,k=>[.016,.05,.033][k%3]]]){
      assert(p.enter(room,{...up[0],y:floor}));
      assert.equal(room.areaAt(s.x,s.z,s.foot),'College Library');
      metres+=walk(up,upper,run,frame);
      assert.equal(room.areaAt(s.x,s.z,s.foot),'Second floor');
      metres+=walk([...up].reverse(),floor,run,frame)
    }
    // The middle of every tread is as high as the tread.
    for(const r of runs(w))for(let i=0;i<r.count;i++){
      const t=r.from+r.way*(i+.5)*going,[a,v]=r.along==='a'?[t,r.way>0?24.6:31.4]:[r.way>0?8.4:.9,t];
      near(rise(w,east(w,a),v,r.base>14),(r.base+i+1)*riser)
    }
    assert.equal(room.areaAt(...Object.values(at(w,8.4,28)).slice(0,2),floor+1.5),w.name)
  }
  return Math.round(metres)
}

// Walk every way from every free spot. Nobody drops off an edge, passes the
// gate or ends up inside a wall.
function edges(){
  let spots=0,tops=0;
  for(const w of stairs){
    const seen=new Map(),q=[[w.down,24.5,0]],step=.14,key=(a,v,y)=>[Math.round(a/step),Math.round(v/step),Math.round(y*4)].join();
    seen.set(key(...q[0]),1);
    for(let i=0;i<q.length;i++){
      const [a,v,y]=q[i];
      for(const [b,z] of [[a+step,v],[a-step,v],[a,v+step],[a,v-step]]){
        const at=pose(east(w,b),z),foot=stepHeight(room,at.x,at.z,.224,floor+y);
        if(foot===null||z<22.6)continue;
        const k=key(b,z,foot-floor);
        if(seen.has(k))continue;
        seen.set(k,1);q.push([b,z,foot-floor])
      }
    }
    spots+=q.length;
    assert(q.every(([,,y])=>y>=0&&y<=storey+1e-6));
    tops+=q.filter(([,,y])=>y>storey-.01).length;
    // Floor 3 begins behind the gate. The space under the steps is walled up.
    assert(!q.some(([a,v,y])=>y>4&&v<25.64&&a>w.start),'Past the gate');
    assert(!q.some(([a,v,y])=>!y&&(v>30.36||a>7.3||v>27.3&&a<1.89)),'Under the steps');
    assert(q.some(([a,v,y])=>!y&&a>3&&v>26)&&q.some(([a,v,y])=>y>3.2&&y<3.3))
  }
  assert(spots>7000&&tops>300,spots+' '+tops);
  return spots
}

// Until the second floor has arrived, a shut door stops a visitor, but not
// the walk of a friend who already has it.
function shut(){
  const [w]=stairs;
  wells.open=false;
  assert(p.enter(room,{...at(w,w.down,21.5),y:floor}));
  s.yaw=pose(0,0,180).yaw;p.keys.add('KeyW');
  for(let i=0;i<90;i++)p.tick(.033);
  assert(local(s.x,s.z)[1]<22.75,'Through a shut door');
  const q=at(w,w.down,22.94);
  assert(room.blocked(q.x,q.z,.224,floor)&&!room.blocked(q.x,q.z,.19,floor));
  wells.open=true;
  for(let i=0;i<40;i++)p.tick(.033);
  assert(local(s.x,s.z)[1]>23.5);p.stop()
}

function friends(){
  let met=0;
  for(const w of stairs)for(const [a,v,y] of [[w.down,24.4,0],[8.4,28.2],[8.4,31.3],[4.5,31.4],[.95,28.4,3.7],[w.up,24.4,storey],[w.up,21.4,storey]]){
    const q=at(w,a,v),foot=y===undefined?floor+rise(w,east(w,a),v,false):room.floorAt(q.x,q.z,floor+y);
    assert(p.enter(room,{...q,y:foot})&&Math.abs(s.foot-foot)<1e-9,[w.letter,a,v,foot-floor,s.foot-floor].join());
    const peer=decode(sample(1,s,p,room.id,0,false,true)),next=indoorMeeting(room,peer);
    assert(grounded(room,peer)&&next,'Nowhere to meet at '+[a,v]);
    assert(Math.abs(next.y-foot)<.9&&clearWalk(room,next,{...q,y:foot},.2)&&p.enter(room,next));
    assert(together(room,peer,{...next}));met++
  }
  return met
}

// Nothing touches a walking visitor between knee and head.
function clearance(){
  const tri=new Triangle(),q=new Vector3(),c=new Vector3();
  let tests=0;
  for(const w of stairs){
    const page=second.pages.find(p=>p.zone==='stairs-'+w.letter&&!p.glass),{xyz,idx}=page,people=[];
    for(const y of [0,storey])for(let v=22.95;v<32.4;v+=.33)for(let a=.1;a<9.4;a+=.33){
      const u=east(w,a),at=pose(u,v),h=rise(w,u,v,y>0);
      if(y?h<3.2:h>3.2)continue;
      if(!room.blocked(at.x,at.z,.224,floor+h))for(const k of [.52,1.05,1.58])people.push([u,h-storey+k,v])
    }
    for(let i=0;i<idx.length;i+=3){
      const [a,b,c3]=[0,1,2].map(j=>3*idx[i+j]);
      tri.a.fromArray(xyz,a);tri.b.fromArray(xyz,b);tri.c.fromArray(xyz,c3);
      const lo=[0,1,2].map(j=>Math.min(xyz[a+j],xyz[b+j],xyz[c3+j])-.2),hi=[0,1,2].map(j=>Math.max(xyz[a+j],xyz[b+j],xyz[c3+j])+.2);
      for(const o of people){
        if(o.some((x,j)=>x<lo[j]||x>hi[j]))continue;
        tests++;q.fromArray(o);tri.closestPointToPoint(q,c);
        assert(q.distanceTo(c)>.19,w.name+' touches a visitor at '+o.map(n=>n.toFixed(2)))
      }
    }
    assert(people.length>300)
  }
  return tests
}

// The finished pages of the first floor are cut open at two doors and
// nowhere else. What was there is kept, as a plate and two leaves each.
function opened(){
  assert.equal(openDoors(first),doors);
  const look=sightlines(first.pages),ray=[1e-9,1e-9,1];
  const kept=doors.flat().reduce((n,g)=>n+surface(g.xyz,Uint32Array.from({length:g.xyz.length/3},(_,i)=>i)),0);
  let free=0;
  for(const w of stairs){
    const x=east(w,w.down);
    for(let a=-1.3;a<=1.3;a+=.1)for(let y=.1;y<2.7;y+=.1){
      const open=Math.abs(a)<leaf-.02&&y<doorHeight-.02,shut=Math.abs(a)>leaf+.02||y>doorHeight+.02,far=look([x+a,y,21.6],ray);
      if(open)assert(far>1.6,'Still shut at '+[w.letter,a,y]);
      if(shut)assert(far<1.5,'Open wall at '+[w.letter,a,y]);
      free+=open
    }
    const q=pose(x,line);
    assert(shutStage.blocked(q.x,q.z,.05)&&!first.stage.blocked(q.x,q.z,.3))
  }
  // Each opening takes its own size out of the wall, and the doors keep theirs.
  const gone=before-area()-kept;
  assert(gone>2*2*leaf*doorHeight*.98&&gone<6*2*leaf*doorHeight,'Wall removed: '+gone);
  return free
}

// Both floors and the stairs as one model with the doors open. No line of
// sight leaves the building, except through a window.
function closed(){
  const lower=first.pages.map(p=>({...p,xyz:p.xyz.map((n,i)=>i%3===1?n-storey:n)}));
  const look=sightlines([...lower,...second.pages]);
  let seed=7,rays=0;
  const random=()=>(seed=seed*16807%2147483647)/2147483647,found=[];
  for(const w of stairs)for(const y of [0,storey])for(let v=21.4;v<32.3;v+=.45)for(let a=.1;a<9.4;a+=.45){
    const u=east(w,a),q=pose(u,v),foot=stairAt(u,v)?floor+rise(w,u,v,y>0):floor+y;
    if(room.blocked(q.x,q.z,.25,foot)||foot<floor+.01&&(v>30.36||v>27.3&&a<1.89))continue;
    for(let i=0;i<150;i++){
      const t=random()*Math.PI*2,h=random()*2-1,r=Math.sqrt(1-h*h),eye=[u,foot-upper+(i%2?1.65:1.2),v],d=[r*Math.sin(t),h,r*Math.cos(t)];
      rays++;
      if(look(eye,d)===Infinity&&found.length<20)found.push([w.letter,...eye,...d].map(n=>n.toFixed?.(2)??n).join())
    }
  }
  assert(rays>50000);
  assert.deepEqual(found,[],'One can look out of the building here');
  return rays
}

// The small map shows both stairs on either floor.
function map(){
  const lines=[];
  let path=[];
  const pen=new Proxy({},{get:(o,k)=>o[k]??(k==='beginPath'?()=>{path=[]}:k==='lineTo'||k==='moveTo'?(x,y)=>{path.push([x,y])}:
    k==='stroke'?()=>{if(path.length>=6)lines.push(path)}:()=>{}),set:(o,k,v)=>(o[k]=v,true)});
  globalThis.devicePixelRatio=1;
  globalThis.document={createElement:()=>({getContext:()=>pen})};
  const plan=new IndoorMap(room),canvas={clientWidth:132,getContext:()=>pen},at=pose(0,24);
  for(const y of [floor,upper]){
    lines.length=0;plan.draw(canvas,{x:at.x,z:at.z,yaw:0,foot:y},[]);
    assert.equal(new Set(lines.map(l=>l[0].join())).size,2,'Stairs on the map');
    const ends=lines.map(l=>l[5]),start=lines.map(l=>l[0]),k=canvas.width/39;
    const [a,b]=[stairways[0][0],stairways[0].at(-1)].map(p=>[(p.x-at.x)*k+canvas.width/2,(p.z-at.z)*k+canvas.width/2]);
    const [from,to]=y===floor?[a,b]:[b,a];
    near(start[0][0],from[0]);near(start[0][1],from[1]);near(ends[0][0],to[0]);near(ends[0][1],to[1])
  }
  delete globalThis.document;delete globalThis.devicePixelRatio
}

const metres=climb();
map();
console.log('College Library, stairs',{metres,spots:edges(),met:friends(),tests:clearance(),opening:opened(),sightlines:closed()});
shut();
