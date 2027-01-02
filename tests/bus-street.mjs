// The buses in the street: wheels on the pavement, stops where the signs
// are, nobody inside a bus, and no bus that pops up or away in sight.
// node tests/bus-street.mjs
import assert from 'node:assert/strict';
import * as T from 'three';
import {world,net,duties,light,Clock,buses,eyes} from './bus-near.mjs';
import {closest} from '../src/geo.js';
import {upperLevel} from '../src/overpasses.js';
import {onStateMall,isStateRoad} from '../src/state-street.js';
import {body,place,pull} from '../src/bus-chassis.js';
import {People} from '../src/people.js';
import {Traffic} from '../src/life-traffic.js';
import {Buses} from '../src/bus-fleet.js';
import {Street} from '../src/street.js';
import {corners} from '../src/wayfinding.js';

const nobody=new Map(),DT=.1;

// ---- every wheel on every line. The game draws corners square, so a rear
// wheel cuts the curb in these places until the curbs are round.
const cut=`-502,391 -2355,422 -2351,-14 -511,218 -1032,198 -2741,392 -2467,-172
-1040,69 -2340,989 -2749,341 -44,120 599,916 -2730,-779 602,319 399,1110
-70,685 -2305,-217 -2329,540 -738,765 -3435,-1155 -43,404 -2946,331 207,672
-2958,608 -1137,408 -3551,199 -484,105 770,750 471,689 930,-4 -2050,-204 -204,535
-693,491 -60,554 212,137 -2337,469 -1302,65 -77,1032 -2068,37 -2743,-1018
-464,529 -2775,362 -1130,1015 -53,86 -2664,402 525,532`.split(/\s/).map(s=>s.split(',').map(Number));
const over=(x,z)=>{
  let most=onStateMall(x,z)?0:99;
  for(const [code,width,,,p] of world.street.get(x,z))
    if(code>0&&code<4)most=Math.min(most,closest(p,x,z).dist-width/2);
  return most
};
// Signals, lamps and street names at the curb. The poles at the stops have a test of their own.
const posts=new Map(),cell=(x,z)=>(x>>4)+','+(z>>4);
{
  const {tiles}=new Street(new T.Scene(),world,light);
  const all=[...tiles.cells.values()].flat().filter(o=>o.kind!=='bus_stop'&&o.kind!=='car');
  for(const {kind,x,z} of [...all,...corners.map(([x,z,name])=>({kind:name,x,z}))])
    for(const i of [-16,0,16])for(const j of [-16,0,16]){
      const k=cell(x+i,z+j);if(!posts.has(k))posts.set(k,[]);posts.get(k).push({kind,x,z})
    }
}
const [x0,z0,x1,z1]=world.bounds;let wheels=0,off=0;
for(const l of net.lines){
  const b=place(body(l.kind),l,0);
  for(let s=0;s<=l.length;s++){
    pull(b,s);
    for(const o of b.boxes)for(const {kind,x,z} of posts.get(cell(o.x,o.z))??[]){
      const u=x-o.x,v=z-o.z;
      assert.ok(Math.abs(u*o.dx+v*o.dz)>o.half||Math.abs(v*o.dx-u*o.dz)>o.width+.1,
        `the ${l.key} drives through ${kind} at ${x|0},${z|0}`)
    }
    const axles=[[b.fx,b.fz,b.dx,b.dz],[b.rx,b.rz,b.dx,b.dz]];
    if(l.long)axles.push([b.tx,b.tz,b.ex,b.ez]);
    for(const [x,z,u,v] of axles)for(const e of [-1.15,1.15]){
      const a=x+e*v,c=z-e*u;
      if(a<x0+20||c<z0+20||a>1020||c>z1-20)continue;
      wheels++;if(over(a,c)<=.05)continue;
      off++;assert.ok(cut.some(([x,z])=>Math.hypot(a-x,c-z)<32),
        `${l.key} has a wheel beside the street at ${a|0},${c|0}`)
    }
  }
}
assert.ok(wheels>6e5&&off/wheels<.0025,`${off} of ${wheels}`);

// ---- stands: at the stop, or behind it in a row of resting buses
{
  let exact=0,row=0;
  for(const d of duties())for(const {t,s,open,from,to,line} of d.legs)for(let i=from;i<to-1;i++){
    if(!open[i]||s[i]!==s[i+1]||s[i]<20||s[i]>line.length-20)continue;
    const near=Math.min(...line.stops.map(o=>Math.abs(o.s-s[i])));
    // Route C rests where it turns, 45 m into its way back, between stops
    if(line.key==='C east'&&s[i]<46)continue;
    assert.ok(near<=38,`${line.key} opens its doors at ${s[i]}`);
    if(near<.2)exact++;else row++
  }
  assert.ok(exact>5000&&row<exact*.05,`${exact} ${row}`)
}

// ---- State Street: people walk beside the buses, not in them
{
  const camera=new T.PerspectiveCamera(65,1.65,.073,10000);
  const old=world.roads.filter(r=>isStateRoad(r[3],r[4]));assert.equal(old.length,6);
  let seen=0;
  for(const [x,z,yaw] of [[800,252,-1.57],[720,250,1.4],[900,253,null]]){
    const people=new People(new T.Scene(),world,light),fleet=buses(16*3600);
    camera.position.set(x,world.floor(x,z)+1.7,z);let late=0;
    for(let k=1;k<=6000;k++){
      camera.rotation.set(0,yaw??k*.01,0,'YXZ');camera.updateMatrixWorld(true);
      people.update(camera,12+k*DT,DT,1);
      fleet.step(12+k*DT,DT,people.active,camera.position);
      for(const b of fleet.near){
        late=Math.max(late,b.late);
        for(const [,{mesh}] of people.active)if(mesh.visible){
          const p=mesh.position;seen++;
          for(const o of b.boxes){
            const u=p.x-o.x,v=p.z-o.z;
            assert.ok(Math.abs(u*o.dx+v*o.dz)>o.half||Math.abs(v*o.dx-u*o.dz)>o.width,
              `a walker in the ${b.line.key} at ${p.x|0},${p.z|0}`)
          }
        }
      }
    }
    assert.ok(late<20,'walkers hold up the buses: '+late)
  }
  assert.ok(seen>20000)
}

// ---- beside three terminals: nothing appears, jumps or goes in sight
{
  let gone=0,came=0;
  for(const [x,z,h] of [[24,133,9],[-205,478,8],[-2360,30,13]]){
    const fleet=buses(h*3600),me=eyes(x,z);let was=new Map();
    for(let k=1;k<=18000;k++){
      fleet.step(k*DT,DT,nobody,me);const now=new Map();
      for(const b of fleet.near){
        const away=Math.hypot(b.x-x,b.z-z),o=was.get(b.id);
        now.set(b.id,{x:b.x,z:b.z,alpha:b.alpha,away});
        if(!o){came++;assert.ok(k<2||b.alpha<.3||away>150,'popped up');continue}
        if(away<60)assert.ok(b.alpha-o.alpha<DT/.4+.01&&o.alpha-b.alpha<DT/3.9+.01,'too quick')
        if(b.alpha>.1&&o.alpha>.1&&away<200)
          assert.ok(Math.hypot(b.x-o.x,b.z-o.z)<1.6,b.line.key+' jumped')
      }
      for(const [id,o] of was)if(!now.has(id)){
        gone++;assert.ok(o.alpha<.2||o.away>240,`gone at ${o.away|0} m with ${o.alpha}`)
      }
      was=now
    }
  }
  assert.ok(gone>20&&came>20)
}

// ---- the whole traffic at work: bodies, stand-ins, heights
{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1.8,.07,10500);
  const traffic=new Traffic(scene,world,light,{uniforms:{wisconsin:{value:null}}});
  const fleet=traffic.buses=new Buses(traffic,{clock:new Clock(8*3600)});
  fleet.net=net;fleet.day={kind:'class',off:[]};fleet.duties=duties();fleet.date=fleet.clock.date;
  let time=12;const go=(x,z,n,dt=.05,up=1.7)=>{
    const p=eyes(x,z,up);camera.position.set(p.x,p.y,p.z);
    for(let k=0;k<n;k++)traffic.update(camera,time+=dt,dt,1,nobody)
  };
  for(let k=0;k<200&&!fleet.near.length;k++)go(-1500,69,60);
  assert.ok(fleet.near.length&&!traffic.flow,'buses on Observatory Drive need no cars');
  go(-60,415,2400);let met=0;
  for(let k=0;k<1200;k++){
    go(-60,415,1);
    for(const l of traffic.flow.lanes)for(const v of l.units)if(v.guest){
      met++;const p=l.at(v.s);
      assert.ok(fleet.near.some(b=>b.boxes.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<v.half+o.half+17)));
      assert.ok(v.half>1.2&&v.half<20&&v.bus&&v.width>1&&v.speed>=0&&[v.x,v.z,v.dx,v.dz].every(Number.isFinite))
    }
  }
  assert.ok(met>200&&traffic.flow.units.every(v=>!v.guest));
  const seen=fleet.near.filter(b=>b.skin?.mesh.visible);
  assert.ok(seen.length&&scene.getObjectByName('Buses').children.length<9);
  for(const b of seen){
    assert.ok(Math.abs(b.y-world.floor(b.x,b.z))<.4&&b.x===b.boxes[0].x&&b.half===b.boxes[0].half);
    assert.ok(b.sign?.label&&b.doors.right>=0&&Number.isFinite(b.turn))
  }
  // An hour later there are no more bodies than buses at one time.
  for(let k=0;k<3600;k++)go(-60,415,1,1);
  assert.ok(scene.getObjectByName('Buses').children.length<12,'bodies are not used again');
  // Eight stops have their platform on the left.
  for(const id of ['10057','10071']){
    const {line:l,n,s}=net.stop.get(id).calls[0],{left}=l.stops[n],{x,z}=l.at(s);
    let open;for(let k=0;k<4000&&!open;k++){
      go(x+9,z+9,1,.2);open=fleet.near.find(b=>b.line===l&&b.door===1&&Math.abs(b.s-s)<2)
    }
    assert.deepEqual(open.doors,left?{right:0,left:1}:{right:1,left:0},id);
    assert.equal(left,id==='10057')
  }
  // With a camera of its own the visitor is the walker, not the camera.
  go(-60,415,1);traffic.update(camera,time+=DT,DT,1,nobody,{x:5,y:9,z:7});
  assert.equal(fleet.me.x,5);go(-60,415,300);
  // whoever is inside a bus sees the street, not its back side
  const b=fleet.near.find(b=>b.fade===1);camera.position.set(b.x,b.y+1.7,b.z);traffic.update(camera,time,0,1,nobody);
  assert.ok(!b.skin.mesh.visible||b.fade===0,'camera in a bus');
  // from a drone or a footbridge above it, or below a bridge, one sees it
  for(const up of [7,5.1,-3.4]){
    camera.position.y=b.y+up;traffic.update(camera,time+=DT,DT,1,nobody);
    assert.ok(b.skin.mesh.visible&&b.fade>.5,`gone from ${up} m above`)
  }
  // on the bridge of Campus Drive a bus stands on the deck
  const l=net.lines.find(l=>l.key==='A west'),p=l.at(3462);let high=0;
  for(let k=0;k<12000&&high<9;k++){
    fleet.step(time+=DT,DT,nobody,eyes(p.x+30,p.z+30));
    for(const o of fleet.near)if(o.line===l&&Math.abs(o.s-3462)<20){
      assert.ok(Math.abs(o.y-upperLevel(o.x,o.z))<.2);
      if(o.y>world.floor(o.x,o.z)+5)high++
    }
  }
  assert.ok(high>5)
}
console.log(`bus street: ${wheels} wheels, ${off} over a curb`);
