// Guard against vertical breaks at both sides of the Terrace, the stage,
// the sidewalk to Alumni Park and the western return stairs. Use the same
// furniture, input integration and solid grid as the playable scene.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Player} from '../src/player.js';
import {Terrace} from '../src/terrace.js';
import {west,deckLevel,topOfStairs,waterline} from '../src/waterfront.js';
const data=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=data('height');
const world=new Campus(JSON.parse(data('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const scene=new T.Scene();
new Terrace(scene,world,{solid:new T.ShaderMaterial(),u:{}});
const state={mode:'walk'},player=new Player(world,state,{step(){},ring(){}},()=>{});
const near=(a,b)=>assert(Math.abs(a-b)<.0003,a+' vs '+b);
function walk(label,x,z,yaw,length,min,max){
  player.relocate({x,z,yaw,pitch:-14});
  player.keys.add('KeyW');
  let last=state.foot,peak=0,lifts=0,eye=player.eye,jolt=0,d=0;
  for(let i=0;i<Math.ceil(length*90/2.23);i++){
    d+=player.tick(1/90);
    peak=Math.max(peak,Math.abs(state.foot-last));
    jolt=Math.max(jolt,Math.abs(player.eye-eye));
    if(Math.abs(state.foot-last)>.09)lifts++;
    last=state.foot;eye=player.eye
  }
  player.stop();
  assert(d>min,label+' was blocked after '+d+' m');
  assert(peak<=max,label+' foot change '+peak);
  assert(jolt<.045,label+' eye change '+jolt);
  console.log(label,d.toFixed(2)+'m',lifts+' risers',peak.toFixed(4)+' m max');
  return lifts
}
for(const x of [-21,-14]){
  assert.equal(walk('West ascent',x,-7.3,180,14,13,.165),west.n*2);
  near(state.foot,west.top);
  assert.equal(walk('West descent',x,6.4,0,14,13,.165),west.n*2);
  near(state.foot,deckLevel)
}
assert.equal(walk('Cross stair',-4.7,8.2,270,8,7,.167),west.sideCount);
near(state.foot,west.top);
assert.equal(walk('Back to plaza',-12.8,8.2,90,8,7,.167),west.sideCount);
near(state.foot,topOfStairs);
walk('West seam',6,4,90,10,9,.001);
walk('Bandstand',17.3,6.56,90,4,1.5,.161);
walk('East path',66.45,16.1,270,5,4,.012);
walk('Lower walk',63,7.67,90,27,24,.001);
walk('Temin approach',-29,-9.64,103,16,14,.01);
walk('Main flights',40.37,40,0,25,23,.151);
walk('Lake steps',40.37,16,0,18,15,.236);
walk('Goodspeed',145.08,7.8,1,18,16,.026);
let count=0;
function seam(x,z,X,Z){
  if(world.collide(x,z,.219)||world.collide(X,Z,.219))return;
  if(world.deck(x,z)||world.deck(X,Z))return;
  const diff=Math.abs(world.floor(x,z)-world.floor(X,Z));
  assert(diff<=.239,`Unexpected ${diff} m break at ${x},${z}`);
  count++
}
for(const x of [-24,-12,-6,8,19.5,33.5,64])for(let j=-1300;j<=4500;j++){
  const z=j*.01;
  if(z>waterline(x)+.02)seam(x-.014,z,x+.014,z)
}
for(const z of [6,16,40,60])for(let j=-2700;j<9900;j++){
  const x=j*.01;
  seam(x,z-.014,x,z+.014)
}
assert(count>39000);
console.log(count+' walkable seam pairs')
