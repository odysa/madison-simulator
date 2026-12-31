// Validate both levels of the North Park Street bridge on real campus terrain.
import assert from 'node:assert/strict';
import * as T from 'three';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus,dist,RAD} from '../src/geo.js';
import {PLACES} from '../src/places.js';
import {Terrace} from '../src/terrace.js';
import {Street} from '../src/street.js';
import {Player} from '../src/player.js';
import {Guide} from '../src/guide.js';
import {Roadside} from '../src/roadside.js';
import {bridgeFloor,bridgeBlocked,bridgeDeck,bridgeExit} from '../src/park-bridge.js';

const loader=registerHooks({load(url,context,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  return next(url,context);
}});
const {Atlas}=await import('../src/atlas.js');
loader.deregister();
const asset=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=asset('height');
const world=new Campus(JSON.parse(asset('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
if(process.argv.includes('--summer'))world.setPiers(true);
new Terrace({add(){}},world,{u:{}});
new Street({add(){}},world,{solid:{}});
new Roadside({add(){}},world,{solid:{}});
const atlas=Object.assign(Object.create(Atlas.prototype),{world});
const state={mode:'walk'};
const player=new Player(world,state,{step(){}},()=>{});
const guide=new Guide(player,atlas);

const a=Math.atan2(7.30,50.09),c=Math.cos(a),s=Math.sin(a);
const point=(u,v=0)=>[-78.59+u*c-(v+.58)*s,247.29+u*s+(v+.58)*c];
const terrain=(u,v)=>world.floor(...point(u,v));
assert.equal(bridgeDeck(0,0),null);
assert.equal(bridgeBlocked(0,0,.32,11),false);
assert.equal(bridgeFloor(0,0,5,11),5);
assert(Math.abs(bridgeDeck(...point(27.5))-11.08)<.045);
assert(Math.abs(terrain(27.5,0)-6.1)<.1);

// Climbing from Bascom Hill must preserve the upper surface all the way
// to the exterior of Humanities. Walk back through the same open end.
for(const r of [.219,.302])for(const offset of [-1.2,-.58,0,.58,1.2]){
  let foot=terrain(-2,offset);
  const path=Array.from({length:511},(_,i)=>i*.1-2);
  for(const u of [...path,...path.reverse()]){
    const p=point(u,offset),g=world.floor(...p);
    assert(!world.collide(...p,r)&&!bridgeBlocked(...p,r,foot),'deck blocked at '+p);
    const next=bridgeFloor(...p,g,foot);
    assert(Math.abs(next-foot)<.062,'discontinuous deck at '+p);
    if(bridgeDeck(...p)!==null)assert(Math.abs(next-bridgeDeck(...p))<.025,'fell through deck at '+p);
    else assert.equal(next,g);
    foot=next;
  }
  assert(bridgeBlocked(...point(49.8,offset),r,bridgeDeck(...point(49.5,offset))),'missing entrance barrier');
  for(let u=.2;u<=49;u+=.36){
    const deck=bridgeDeck(...point(u));
    for(const dir of [-1,1])assert(bridgeBlocked(...point(u,dir*1.51),r,deck),'missing parapet');
  }
}
for(const u of [5,11,14,16,40,42,44,45]){
  assert(bridgeBlocked(...point(u),.219,terrain(u,0)),'missing pier at '+u);
}

// Use both mapped sidewalk alignments and the open width of the street.
function below(x,z,u,v,r=.302){
  let foot=world.floor(x,z);
  for(let i=0,n=Math.max(1,Math.ceil(dist(x,z,u,v)/.055));i<=n;i++){
    const X=x+(u-x)*i/n,Z=z+(v-z)*i/n,g=world.floor(X,Z);
    assert(!bridgeBlocked(X,Z,r,foot),'ground path blocked at '+[X,Z]);
    foot=bridgeFloor(X,Z,g,foot);
    assert.equal(foot,g,'incorrect ascent at '+[X,Z]);
  }
}
below(-60.1,246,-60.1,254);
below(-42.1,248.4,-41.71,256.2);
for(let x=-56;x<=-46;x+=.5)below(x,245,x,258);

// Ascend and descend the short flight on either side of the central
// handrail at the foot of Bascom Hill. The survey grade is continuous.
for(const t of [-1.04,1.25])for(const mode of ['walk','bike'])for(const direction of [-1,1]){
  state.mode=mode;
  const x=direction===1?-69.22:-58.4;
  player.relocate({x,z:226.27+(x+60.1)*.025+t,yaw:(direction===1?90:270)+1.432,pitch:0});
  player.keys.add('KeyW');
  let n=0;
  while(Math.abs(state.x-x)<10.72){
    assert(n++<230,'short staircase obstructed');
    const y=state.foot;
    player.tick(.063);
    assert(Math.abs(y-state.foot)<.213&&state.foot===world.floor(state.x,state.z));
    assert(!world.collide(state.x,state.z,mode==='bike'?.302:.219));
  }
  player.stop();
}

const segments=new Set();
let routes=0;
for(const mode of ['walk','bike'])for(const a of PLACES)for(const b of PLACES){
  if(a===b)continue;
  const {path}=atlas.routeTo(b,{...a,mode});
  assert(path.length);
  routes++;
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i];
    if(Math.min(x,u)<-58&&Math.max(x,u)>-70&&Math.min(z,v)<234&&Math.max(z,v)>218){
      const steps=Math.ceil(dist(x,z,u,v)/.073);
      for(let j=0;j<=steps;j++)assert(!world.collide(x+(u-x)*j/steps,z+(v-z)*j/steps,mode==='bike'?.302:.219),
        mode+' route intersects a railing on Library Mall');
    }
    if(Math.min(x,u)>-25||Math.max(x,u)<-82||Math.min(z,v)>260||Math.max(z,v)<243)continue;
    const key=[x,z,u,v].join();
    if(segments.has(key))continue;
    segments.add(key);
    below(x,z,u,v);
  }
}

// Test the same movement integration used by the game, including a fast
// bicycle, uneven browser frames, both directions and on-deck navigation.
const deltas=[.011,.029,.08,.127,.204,.042,.31];
let upper=0;
for(const mode of ['walk','bike']){
  state.mode=mode;
  for(const [from,to] of [[[-51.1,245],[-51.1,258]],[[-51.1,258],[-51.1,245]]]){
    const [x,z]=from;
    player.relocate({x,z,yaw:z<to[1]?180:0,pitch:0});
    player.keys.add('KeyW');
    player.keys.add('ShiftLeft');
    for(let i=0;dist(state.x,state.z,...from)<13;i++){
      assert(i<220,'roadway obstructed');
      player.tick(deltas[i%deltas.length]);
      assert.equal(state.foot,world.floor(state.x,state.z));
      assert(!bridgeExit(state));
    }
  }
  for(const v of [-1.15,0,1.15]){
    const [x,z]=point(-2,v);
    player.relocate({x,z,yaw:90+a/RAD,pitch:0});
    for(const direction of [1,-1]){
      player.stop();
      player.keys.add('KeyW');
      player.keys.add('ShiftLeft');
      state.yaw=(direction>0?90:270)+a/RAD;
      for(let i=0;direction>0 ? state.x< -30.9 : state.x> -80.2;i++){
        assert(i<470,'blocked on span at '+[state.x,state.z]);
        player.tick(deltas[i%deltas.length]);
        const deck=bridgeDeck(state.x,state.z);
        if(deck!==null)assert(Math.abs(state.foot-deck)<.03,'fell through bridge');
      }
    }
    for(const target of PLACES){
      const [x,z]=point(41.6,v);
      player.relocate({x,z,foot:bridgeDeck(x,z),yaw:90+a/RAD,pitch:0});
      state.target=target;
      assert(bridgeExit(state));
      const {next}=atlas.routeTo(target,state);
      assert(next.x< -81);
      assert(guide.start());
      let i=0;
      while(guide.active && (i<100 || state.x> -84 && i<600)){
        guide.tick(deltas[i++%deltas.length]);
        atlas.follow(state);
        if(!bridgeExit(state)&&i>80)break;
      }
      assert(!bridgeExit(state),'did not leave bridge');
      assert(guide.active,mode+' to '+target.id+' failed to exit upper deck '+guide.reason);
      while(guide.active && i<25000){
        guide.tick(deltas[i++%deltas.length]);
        if(i%11===0)atlas.follow(state);
      }
      assert.equal(guide.reason,'arrived',mode+' to '+target.id+' failed at '+state.x+','+state.z);
      assert(dist(state.x,state.z,target.x,target.z)<.04);
      upper++;
    }
  }
}
// Depart within centimeters of the wall and turn around the corner. This
// catches straight-line and rounded-turn clipping near the abutments.
let corners=0;
for(const mode of ['walk','bike']){
  state.mode=mode;
  const narrow=mode==='walk'?2.38:2.463;
  for(const [u,v] of [[0,-narrow],[2.75,narrow],[17.8,-2.51],[17.8,2.51],[44.3,-narrow]]){
    for(const id of ['library','union']){
      const target=PLACES.find(place=>place.id===id);
      const [x,z]=point(u,v);
      Object.assign(state,{x,z,foot:world.floor(x,z),yaw:0,pitch:0,target});
      player.eye=state.foot+1.7;
      atlas.routeTo(target,state);
      assert(guide.start(),'No way off the sidewalk at '+[u,v]);
      for(let i=0;i<380&&guide.active;i++){
        guide.tick(deltas[i%deltas.length]);
        atlas.follow(state);
        if(dist(x,z,state.x,state.z)>22)break;
      }
      assert(guide.active,'clipped support at '+[u,v]);
      assert(dist(x,z,state.x,state.z)>22);
      guide.stop();
      corners++;
    }
  }
}
// Point-and-walk projects a ray to the correct layer at the same x,z.
globalThis.innerWidth=900;
globalThis.innerHeight=550;
const camera=new T.PerspectiveCamera(64,900/550,.065,11200);
for(const deck of [false,true]){
  const [x,z]=point(27.5),[a,b]=deck?point(19):[x,z-8];
  const h=deck?bridgeDeck(x,z):world.floor(x,z);
  camera.position.set(a,(deck?bridgeDeck(a,b):world.floor(a,b))+1.71,b);
  camera.lookAt(x,h,z);
  camera.updateMatrixWorld(true);
  const goal=player.moveToPoint(camera,450,275);
  assert(goal&&dist(...goal,x,z)<.55,'click did not target the correct surface');
}
console.log({routes,upper,corners,nearbySegments:segments.size});
