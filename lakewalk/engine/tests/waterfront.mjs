// Compare the exact walkable tiers with both versions of the dock.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {waterline,stepRun,seats,deckLevel,swim,flights} from '../src/waterfront.js';
import {PLACES} from '../src/places.js';
import {Terrace} from '../src/terrace.js';
import {Player} from '../src/player.js';
import * as T from 'three';
const data=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const raw=data('height');
const w=new Campus(JSON.parse(data('campus')),new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2));
const scene=new T.Scene();
const terrace=new Terrace(scene,w,{solid:new T.ShaderMaterial(),u:{}});
const eq=(a,b)=>assert(Math.abs(a-b)<.0001,a+' should be '+b);
for(let x=-21;x<140;x+=.431){
  const z=waterline(x);
  eq(w.altitude(x,z-.04),-.52);
  for(let i=0;i<3;i++){
    eq(w.altitude(x,z+(i+.03)*stepRun),seats[i]);
    eq(w.altitude(x,z+(i+.97)*stepRun),seats[i]);
  }
  eq(w.altitude(x,z+3*stepRun+.21),deckLevel);
  eq(w.altitude(x,z+4.173),deckLevel)
}
for(const f of flights){
  for(const x of [11,18,25,40.2,52,61]){
    eq(w.altitude(x,f.z+f.n*f.run+.21),f.top)
  }
}
let chairs=0;
for(const cell of terrace.groups.values())for(const t of cell.sets){
  for(const [x,z] of t.seats){
    chairs++;
    eq(w.altitude(x,z),t.y);
    for(let a=0;a<6;a++)eq(w.altitude(x+.283*Math.sin(a),z+.283*Math.cos(a)),t.y);
  }
}
const main=PLACES.find(p=>p.id==='mendota');
for(const show of [false,true,false]){
  w.setPiers(show);
  assert.equal(w.piers.includes(w.swimPier),show);
  assert.equal(w.piers.includes(w.goodspeed),true);
  assert.equal(w.collide(main.x,main.z,.32),null);
  const porter=PLACES.find(p=>p.id==='boathouse');
  eq(w.floor(porter.x,porter.z),.86);
  // Traverse the old gap by increments below both controller step sizes.
  // Include a wheel track on either side of the main walking line.
  for(const x of [-1009.08,-1000.88])for(const d of [-.47,0,.47]){
    let last=w.floor(x+d,-180);
    for(let k=0;k<=1200;k++){
      const z=-180-k*.01,h=w.floor(x+d,z);
      assert.equal(w.collide(x+d,z,.33),null);
      assert(Math.abs(h-last)<.024,'Sudden ledge at '+(x+d)+', '+z);
      last=h
    }
  }
  for(let d=0;d<swim.length;d+=.208){
    const [x,z]=swim.point(0,d);
    if(show){
      eq(w.floor(x,z),swim.level);
      assert.equal(w.collide(x,z,.304),null);
    }else if(d>3.32)assert.equal(w.collide(x,z,.304),'lake');
  }
}
const state={mode:'walk'},player=new Player(w,state,{step(){}},()=>{});
player.relocate({x:49.26,z:5.893,yaw:0,pitch:-28});
player.keys.add('KeyW');
const path=[];
for(let i=0;i<210;i++){
  player.tick(1/60);
  const h=w.floor(state.x,state.z);
  if(h!==path.at(-1))path.push(h)
}
assert.deepEqual(path,[deckLevel,...seats.slice().reverse()]);
assert(state.z>=waterline(state.x));
player.keys.clear();player.keys.add('KeyS');
for(let i=0;i<137;i++)player.tick(1/60);
eq(w.floor(state.x,state.z),deckLevel);
console.log({chairs,walkedHeights:path,shore:'clear',optionalDocks:'clear'});
