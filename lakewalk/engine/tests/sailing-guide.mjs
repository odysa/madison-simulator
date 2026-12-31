// CPU-only, no network or browser. --all pilots every ordered pair.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,dist,wrap,RAD} from '../src/geo.js';
import {PLACES} from '../src/places.js';
import {berthRadius} from '../src/water-access.js';
import {Terrace} from '../src/terrace.js';
import {Street} from '../src/street.js';
import {Lake} from '../src/lake.js';
import {Player} from '../src/player.js';
import {Guide} from '../src/guide.js';
import {canDock,sailingWater} from '../src/sailing-chart.js';
import {lakeDepth} from '../src/mendota-depth.js';
import {boatClearance,breezeFrom} from '../src/sailing-rules.js';

const loader=registerHooks({load(url,context,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  return next(url,context)
}});
const {Atlas}=await import('../src/atlas.js');
loader.deregister();
const asset=f=>gunzipSync(readFileSync(new URL('../public/world/'+f+'.gz',import.meta.url)));
const h=asset('height');
const w=new Campus(JSON.parse(asset('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{}};
new Terrace(scene,w,light);
new Street(scene,w,light);
const atlas=Object.assign(Object.create(Atlas.prototype),{world:w,base:{},miniBase:{}});
const s={mode:'sail',target:null},p=new Player(w,s,{step(){assert.fail('footsteps')}},()=>{});
const guide=new Guide(p,atlas),all=process.argv.includes('--all');
const elapsed=[.014,.09,.13,.23,.36,.017,.011,.072];
const gap=(a,b)=>dist(a.x,a.z,b.x,b.z);
const nearAngle=(a,b)=>Math.abs(wrap((a-b)*RAD))/RAD;
const at=id=>PLACES.find(p=>p.id===id);
let lake,previews=0,trips=0,probes=0,meters=0,tacks=0,maxTurn=0,departures=0;
function layout(summer){
  lake?.dispose();
  w.setPiers(summer);
  lake=new Lake(scene,w,light);
  w.moorings=lake.moored;
  w.sailFleet=lake.fleet;
  atlas.updateDocks();
  const water=sailingWater(w);
  for(const pin of w.moorings)assert(water.collideWater(pin.x,pin.z,boatClearance));
  for(const pin of w.sailFleet.filter(f=>!f.open))
    assert.equal(water.collideWater(pin.x,pin.z,boatClearance),'mooring');
  assert.equal(water,sailingWater(w))
}
function check(x,z,r=boatClearance){
  const collision=sailingWater(w).collideWater(x,z,r);
  if(collision)assert.fail(collision+' at '+[x,z]);
  probes++
}
function finish(goal){
  let i=0,time=0,remaining=Infinity;
  while(guide.active){
    const dt=elapsed[i++%elapsed.length],{x,z,yaw}=s,moved=guide.tick(dt);
    assert(moved<=3.68*dt+.0001&&dist(s.x,s.z,x,z)<=moved+.001);
    maxTurn=Math.max(maxTurn,nearAngle(yaw,s.yaw)/dt);
    if(!(i%6)){
      const nav=atlas.follow(s);
      assert(nav?.path.length&&nav.distance<=remaining+.015);
      remaining=nav.distance
    }
    check(s.x,s.z);
    assert(s.foot===0&&p.eye===1.235);
    meters+=moved;
    time+=dt;
    if(time>6000)assert.fail(goal.id+' stalled')
  }
  const nav=atlas.follow(s);
  assert.equal(guide.reason,'arrived',goal.id+' stopped near '+[s.x,s.z]);
  assert(nav.water&&nav.landfall&&gap(s,nav.water)<.012);
  assert(nearAngle(nav.water.yaw,s.yaw)<.001);
  assert(canDock(w,s.x,s.z),goal.id+' no safe land');
  assert.equal(s.speed,0);
  assert(!p.sail.engaged&&guide.tick(.1)===0);
  trips++
}
function plan(start,goal,run){
  s.mode='sail';s.target=goal;
  assert(p.relocate(start));
  assert(gap(s,start)<.01);
  const r=atlas.routeTo(goal,s);
  assert(atlas.channel.sailing&&r.water&&r.path.length>1,start.id+' → '+goal.id);
  check(r.water.x,r.water.z,berthRadius);
  assert.deepEqual(r.path.at(-1),[r.water.x,r.water.z]);
  let total=0;
  for(let i=1;i<r.path.length;i++){
    const [x,z]=r.path[i-1],[a,b]=r.path[i];
    const d=dist(x,z,a,b),steps=Math.max(1,Math.ceil(d/.4));
    if(all||run||i===1||i===r.path.length-1)
      for(let j=0;j<=steps;j++)check(x+(a-x)*j/steps,z+(b-z)*j/steps);
    if(d>26&&Math.abs(wrap(Math.atan2(a-x,z-b)-breezeFrom))<53*RAD)tacks++;
    total+=d
  }
  assert(Math.abs(r.distance-total)<.001);
  previews++;
  if(run){assert(guide.start());finish(goal)}
}
for(const summer of [false,true]){
  layout(summer);
  const launches=PLACES.map((pin,i)=>{
    s.mode='walk';p.relocate(pin);
    s.mode='sail';assert(p.launchWater());
    const {x,z,yaw}=s;
    check(x,z,berthRadius);
    for(let d=.1;d<6;d+=.14)check(x+d*Math.sin(yaw*RAD),z-d*Math.cos(yaw*RAD));
    assert(Math.abs(wrap(yaw*RAD-breezeFrom))>34*RAD);
    assert.equal(p.sail.depth,lakeDepth(w,x,z));
    if(pin.id==='terrace')assert(p.sail.board===0&&p.sail.pace<.8);
    // Let go after starting. Both the exposed Porter pier and the
    // enclosed summer landing should give time to learn to steer.
    const before=p.distance;
    p.sail.go();
    for(let j=0;j<90;j++){
      p.tick(.185);
      check(s.x,s.z);
      assert(p.sail.depth>0&&p.sail.board>=0&&p.sail.board<=1);
      assert(p.sail.pace>=.75&&p.sail.pace<=1)
    }
    assert(p.sail.engaged&&p.distance>before+18&&p.speed>.8,pin.id+' first reach');
    if(!summer&&pin.id==='terrace')assert(p.sail.board>.94&&p.sail.depth>1.25);
    assert(p.relocate({x,z,yaw,pitch:-9}));departures++;
    s.mode=['walk','bike','recumbent'][i%3];
    assert(p.landShore()&&!w.collide(s.x,s.z,.46));
    assert(atlas.routeTo(pin,s).path.length);
    s.mode='kayak';assert(p.launchWater());
    assert(atlas.routeTo(pin,s).path.length&&!atlas.channel.sailing);
    s.mode='sail';assert(p.launchWater());check(s.x,s.z);
    return {id:pin.id,x,z,yaw,pitch:-9}
  });
  // The shallow flats in University Bay remain navigable.
  s.mode='sail';
  assert(p.relocate({x:-1920,z:-254,yaw:22,pitch:-8}));
  assert(p.sail.depth<.36&&p.sail.board===0&&p.sail.pace===.755);
  p.sail.go();
  for(let k=0;k<60;k++)p.tick(.083);
  assert(s.speed>1&&s.z< -257);
  const open=[[145,-70],[-100,-115],[-430,-1200],[-1220,-1400],[-3170,-1502]];
  for(const [i,[x,z]] of open.entries())launches.push({x,z,id:'open'+i,yaw:340,pitch:-5});
  for(const [i,start] of launches.entries())for(const [j,goal] of PLACES.entries())
    plan(start,goal,all||j===(i+1)%PLACES.length||i===0);
  // Steering close to a point of land can leave less room than the
  // normal planning radius. Check that the first leg turns out to sea.
  for(const [x,z] of [[-669.41,-105.75],[-1229.43,-1418.93],[-1229.92,-1420.53]]){
    const destination=x<-950?at('terrace'):at('picnic');
    plan({x,z,yaw:177,pitch:-9,id:'alongside'},destination,true)
  }
  console.log({summer,moorings:w.moorings.length,previews,trips})
}
// Interrupt the guide, resume from here, then rebuild on a pier change.
s.mode='sail';p.relocate(at('terrace'));s.target=at('picnic');
assert(guide.start());
for(let k=0;k<110;k++)guide.tick(.14);
assert(guide.active);p.keys.add('KeyD');guide.stop();
assert(p.keys.has('KeyD'));p.tick(.18);p.keys.clear();
const resumed=atlas.follow(s);
assert.deepEqual(resumed.path[0],[s.x,s.z]);
assert(guide.start());guide.tick(.32);
const old=guide.chart;
layout(false);p.launchWater(true);guide.tick(.17);
assert.notEqual(guide.chart,old);
finish(s.target);
assert(tacks>10&&maxTurn<59);
lake.dispose();
console.log({departures,previews,trips,meters:Math.round(meters),probes,tacks,maxTurn:+maxTurn.toFixed(2)});
