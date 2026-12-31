// Metric checks on the public floor, from the campus entrance to the
// far rows. All tests can run with Node and the project's own art files.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {Triangle,Vector3} from 'three';
import {Campus} from '../src/geo.js';
import {Player} from '../src/player.js';
import {indoorMeeting,validateInterior,clearWalk,approach,entrance,stepOut,gap} from '../src/indoor-sites.js';
import {freeChairs,occupiedChair,selectChair,sitDown,standUp} from '../src/indoor-chair.js';
import {collegeModel} from '../src/college-model.js';
import {pose,local,exits,spawn,counters,floor,angle,bounds,staff,areaAt,approach as outside} from '../src/college-plan.js';

export const tables=[
  [22,23,6,10],[32,33,14,17],[44,45,12,3],[97,98,17,12],
  [106,107,14,6],[136,137,3,10],[173,174,12,17]
];
export function campus(){
  const data=f=>gunzipSync(readFileSync(new URL('../public/world/'+f+'.gz',import.meta.url)));
  const h=data('height');
  return new Campus(JSON.parse(data('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2),data('backdrop'))
}
function seating(room,state,index){
  const chairs=freeChairs(room);
  const s={interior:room.id,mode:'walk'},p=new Player({},s,{step(){}},()=>{});
  assert.equal(chairs.length,170);
  for(const a of chairs){
    let q;
    for(let yaw=0;yaw<360&&!q;yaw+=12)for(const d of [.84,.63,1.15]){
      const t=yaw*Math.PI/180;
      const x=a.x-d*Math.sin(t),z=a.z+d*Math.cos(t);
      if(state[index(...local(x,z))]!==2||room.blocked(x,z,.265))continue;
      if(selectChair(room,{x,z,yaw})===a){q={x,z,yaw};break}
    }
    assert(q,'No route to seat '+room.seats.indexOf(a));
    assert(p.enter(room,q));
    assert(selectChair(room,q,[a])!==a);
    assert(sitDown(p,a)&&!sitDown(p,a));
    assert.equal(occupiedChair(room,s),a);
    assert(indoorMeeting(room,s));
    assert.equal(p.eye,a.y+.766);
    assert(standUp(p)&&gap(s,q)===0&&!room.blocked(s.x,s.z,.224))
  }
}

// Follow a shortest-path tree using the actual walking controller.
// Smooth a straight segment only when the route still clears the walls.
function walk(room,parent,goal,point){
  const s={mode:'walk'},p=new Player({},s,{step(){}},()=>{});
  assert(p.enter(room,room.spawn));
  const path=[];
  for(let i=goal;parent[i]!==i;i=parent[i])path.push(point(i));
  path.reverse();
  let distance=0;
  for(let i=0;i<path.length;){
    let j=i;
    while(j+1<path.length&&clearWalk(room,s,path[j+1],.3))j++;
    const q=path[j];
    p.stop();
    s.yaw=Math.atan2(q.x-s.x,s.z-q.z)*180/Math.PI;
    p.keys.add('KeyW');
    if(j%2)p.keys.add('ShiftLeft');
    for(let k=0;k<1600&&gap(s,q)>.037;k++){
      distance+=p.tick(1/48);
      assert.equal(s.foot,room.floor);
      assert.equal(p.eye,room.floor+1.65);
      assert(!room.blocked(s.x,s.z,.224))
    }
    assert(gap(s,q)<=.037,'Stuck on path to '+JSON.stringify(q));
    i=j+1
  }
  return distance
}

function paths(room,world){
  const building=world.buildings.find(b=>b.includes(37749300));
  assert(building,'Helen C. White Hall footprint');
  const foot=world.floor(outside.x,outside.z);
  assert(Math.abs(foot-floor)<.03&& !world.collide(outside.x,outside.z,.45));
  const entry=entrance({...outside,foot,mode:'walk'},[room]);
  assert.equal(entry?.site,room);
  const p=approach(room,entry.i);
  assert(gap(spawn,p)<.003&&clearWalk(room,exits[0],p,.37));
  assert(gap(stepOut(room,entry.i),outside)<.001);
  assert(clearWalk(room,counters[0],pose(25.5,9.145),.44));
  assert.equal(areaAt(counters[0].x,counters[0].z),'Open Book Café');
  const targets=[
    [1,19],[-11.22,19],[-21.3,19],[-22.993,14.26],[-26.328,4.364], // 1193
    [-35.5,22.94],[-36.8,48.35],[-36.2,60.09],                      // 1191
    [0,1.228],[11.927,3.149],[12.7,18.883],[20.97,18.134],          // tutoring and gallery
    [23.09,18.52],[24.5,11.233],[27.08,1.314],[27.9,24.229],       // counter and seating
    [37.9,30.233],[28.18,43.111],[35.182,45.414],[0,30.913],        // 1250A and vestibule
    ...[...exits,...counters].map(p=>local(p.x,p.z))
  ];
  for(const p of [spawn,...exits,...counters]){
    const q=indoorMeeting(room,{...p,interior:room.id,mode:'walk'});
    assert(q&&clearWalk(room,p,q,.084),'Friend joining at '+JSON.stringify(p))
  }
  const step=.088,w=1039,h=748;
  const index=(x,z)=>Math.round((z+1)/step)*w+Math.round((x+48)/step);
  const queue=new Int32Array(w*h),state=new Uint8Array(w*h);
  const point=i=>pose(i%w*step-48,Math.floor(i/w)*step-1);
  const parent=new Int32Array(w*h);
  const areas=[];let distance=0;
  for(const r of [.224,.265,.34,.4]){
    let end=0;
    state.fill(0);
    function add(i,from=i){
      if(state[i])return;
      const {x,z}=point(i);
      if(room.blocked(x,z,r))state[i]=1;
      else{state[i]=2;queue[end++]=i;parent[i]=from}
    }
    add(index(...local(spawn.x,spawn.z)));
    for(let t=0;t<end;t++){
      const i=queue[t];
      add(i-1,i);add(i+1,i);add(i-w,i);add(i+w,i)
    }
    assert.deepEqual(targets.filter(point=>state[index(...point)]!==2),[],'Unreachable stops at r='+r);
    if(r===.265)seating(room,state,index);
    if(r===.34)for(const t of targets)distance+=walk(room,parent,index(...t),point);
    areas.push(Math.round(end*step*step))
  }
  console.log('Reachable square metres at 22.4, 26.5, 34 and 40 cm radii',areas);
  console.log('Metres walked',Math.round(distance));
  // Bare ground, private or reserved spaces and the sloping glass wall.
  for(const p of [[0,-.3],[-11,4],[-14,-2],[13,16],[20.4,48.1],[42,33],[-49,52],[0,34]]){
    const {x,z}=pose(...p);
    assert(room.blocked(x,z,.003),'Private space '+p)
  }
  assert(room.blocked(NaN,spawn.z)&&room.blocked(spawn.x,spawn.z,-1))
}

// Check horizontal slices of the actual mesh at seven player heights.
// Furniture and structural details must always be protected by barriers.
function checkSolids(model){
  const heights=[.081,.318,.552,.743,1.12,1.68,1.91];
  let count=0;
  for(const {label,idx,xyz} of model.pages)for(let j=0;j<idx.length;j+=3){
    const i0=3*idx[j]+1,i1=3*idx[j+1]+1,i2=3*idx[j+2]+1;
    const a=Math.min(xyz[i0],xyz[i1],xyz[i2]),b=Math.max(xyz[i0],xyz[i1],xyz[i2]);
    for(const y of heights){
      if(y<=a||y>b)continue;
      let x0,z0;
      for(let k=0;k<3;k++){
        const i=3*idx[j+k],u=3*idx[j+(k+1)%3];
        const m=xyz[i+1],n=xyz[u+1];
        if((m<y)===(n<y))continue;
        const t=(y-m)/(n-m),X=xyz[i]+(xyz[u]-xyz[i])*t,Z=xyz[i+2]+(xyz[u+2]-xyz[i+2])*t;
        if(x0===undefined){x0=X;z0=Z;continue}
        const size=Math.max(1,Math.ceil(Math.hypot(X-x0,Z-z0)/.15));
        for(let k=0;k<=size;k++){
          const p=pose(x0+(X-x0)*k/size,z0+(Z-z0)*k/size);
          if(!model.stage.blocked(p.x,p.z,.193))assert.fail(label+' pierces aisle at '+[p.x,y,p.z]);
          count++
        }
      }
    }
  }
  console.log('Protected wall and furniture contacts',count)
}

function guests(model){
  assert.equal(model.seats.length,184);
  assert.deepEqual(model.guestPairs,tables.map(([a,b])=>[a,b]));
  const tri=new Triangle(),index=new Map(),q=new Vector3();
  const people=model.seats.concat(staff);
  for(const [i,t] of people.entries()){
    assert(t.y>=floor&&t.tableY>t.y+.26&&t.tableY<floor+1.16);
    assert(model.stage.blocked(t.x,t.z,.005),'Missing seat or counter '+i);
    for(let j=0;j<i;j++)assert(gap(t,people[j])>.532);
    const [x,z]=local(t.x,t.z),a=t.yaw*Math.PI/180-angle;
    const attendant=i>=model.seats.length;
    // Compare head, pelvis, knee and shoulder volumes against surfaces.
    const points=attendant?[[.61,0,.229],[1.124,0,.254],[1.64,0,.231]]:
      [[.971,0,.173],[1.27,.023,.161],[.306,.478,.128]];
    for(const [y,forward,r] of points){
      const point=new Vector3(x+forward*Math.sin(a),y,z-forward*Math.cos(a));
      const key=Math.floor(point.x)+128*Math.floor(point.z);
      const probes=index.get(key)||[];
      probes.push({point,r,i});
      index.set(key,probes)
    }
  }
  for(const {idx,xyz,label} of model.pages)for(let j=0;j<idx.length;j+=3){
    const a=3*idx[j],b=3*idx[j+1],c=3*idx[j+2];
    if(Math.max(xyz[a+1],xyz[b+1],xyz[c+1])<.17||Math.min(xyz[a+1],xyz[b+1],xyz[c+1])>1.92)continue;
    const l=Math.floor(Math.min(xyz[a],xyz[b],xyz[c])-.26);
    const h=Math.floor(Math.max(xyz[a],xyz[b],xyz[c])+.26);
    const n=Math.floor(Math.min(xyz[a+2],xyz[b+2],xyz[c+2])-.26);
    const s=Math.floor(Math.max(xyz[a+2],xyz[b+2],xyz[c+2])+.26);
    for(let z=n;z<=s;z++)for(let x=l;x<=h;x++){
      const probes=index.get(x+128*z);
      if(!probes)continue;
      tri.a.fromArray(xyz,a);tri.b.fromArray(xyz,b);tri.c.fromArray(xyz,c);
      for(const {point,r,i} of probes){
        tri.closestPointToPoint(point,q);
        if(point.distanceToSquared(q)<r*r)assert.fail(label+' collides with seat '+i+' at '+q.toArray())
      }
    }
  }
  for(const [i,j] of model.guestPairs){
    const a=model.seats[i],b=model.seats[j],rad=a.yaw*Math.PI/180;
    const d=gap(a,b),dx=(b.x-a.x)/d,dz=(b.z-a.z)/d;
    assert(d>1.5&&d<1.92&&a.room===b.room&&a.tableY===b.tableY);
    assert(Math.abs(Math.abs(b.yaw-a.yaw)-180)<.001);
    assert(dx*Math.sin(rad)-dz*Math.cos(rad)>.999);
    assert(model.stage.blocked((a.x+b.x)*.5,(a.z+b.z)*.5,.04))
  }
  assert.equal(staff[0].reach,.418);
  assert.equal(staff[0].room,counters[0].id);
  assert.equal(staff[0].tableY,floor+1.04)
}

// Even a single reused texel can cast one shelf's shadow onto another
// wall. Check every rectangle, including the transposed tall patches.
function lighting({size,pages,charts}){
  const [width,height]=size;
  const used=new Uint8Array(width*height);
  let samples=0;
  for(const b of pages)for(let i=0;i<b.faces.length;i+=5){
    const first=b.faces[i],a=b.faces[i+2],d=b.faces[i+3];
    const code=b.finish[first*4+3];
    if(!a){
      assert(code>=21&&code<=27,'Missing light samples on '+b.label);
      continue
    }
    const x=a>>>16,y=a&65535,w=d>>>16,h=d&65535;
    assert(x+w<width&&y+h<height);
    assert.equal(b.light[first*2],x);
    assert.equal(b.light[first*2+1],y);
    assert.equal(b.light[first*2+4],x+w);
    assert.equal(b.light[first*2+5],y+h);
    for(let v=0;v<=h;v++)for(let u=0;u<=w;u++){
      const k=x+u+(v+y)*width;
      if(used[k])assert.fail('Overlapping light patches in '+b.label);
      used[k]=1;
      samples++
    }
  }
  assert.equal(samples,charts.samples);
  assert.equal(samples,2887943,'Rebake the light sheets after a geometry change')
}

function vet(){
  const model=collegeModel(true);
  lighting(model);
  const room=validateInterior({floor,bounds,id:2,spawn,counters,exits,staff,tables,seats:model.seats,
    entries:[outside],blocked:model.stage.blocked.bind(model.stage)});
  assert.deepEqual(model.size,[2048,1467]);
  assert.equal(model.bookCount,25309);
  assert.equal(model.lamps.length,446);
  for(const b of model.pages){
    assert(b.xyz.every(Number.isFinite)&&b.tex.every(Number.isFinite));
    assert(b.idx.every(i=>i<b.vertices)&&b.light.every((p,i)=>p<model.size[i%2]));
    for(let i=0;i<b.norm.length;i+=3){
      assert(Math.hypot(b.norm[i],b.norm[i+1],b.norm[i+2])>125.48,b.label+' normal')
    }
  }
  paths(room,campus());
  checkSolids(model);
  guests(model);
  console.log('Entrance, all seats, seven pairs, staff and exits clear')
}

if(resolve(process.argv[1]||'.')===fileURLToPath(import.meta.url))vet();
