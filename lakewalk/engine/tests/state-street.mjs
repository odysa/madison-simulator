// Check the retail thresholds with the same furniture and actual Guide
// used by both bike modes. Sample every 6 cm, including tight bends.
import {strict as assert} from 'node:assert';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {streetCenter,onStateMall} from '../src/state-street.js';
import {Terrace} from '../src/terrace.js';
import {Street} from '../src/street.js';
import {PLACES} from '../src/places.js';
import {Player} from '../src/player.js';
import {Guide} from '../src/guide.js';
const hooks=registerHooks({load:(url,c,next)=>url.endsWith('.css')?
  {format:'module',source:'',shortCircuit:true}:next(url,c)});
const {Atlas}=await import('../src/atlas.js');
hooks.deregister();
const read=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=read('height');
const world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),u:{}};
new Terrace(scene,world,light);
const street=new Street(scene,world,light);
const atlas=Object.assign(Object.create(Atlas.prototype),{world});
let trees=0,lights=0,pots=0;
for(const [x,z] of world.trees)if(onStateMall(x,z))trees++;
for(const items of street.tiles.cells.values())for(const item of items){
  if(!item.kind.startsWith('mall-'))continue;
  if(item.kind==='mall-pot')pots++;
  if(item.kind==='mall-light')lights++;
  const gap=Math.abs(item.z-streetCenter(item.x));
  assert(gap>4&&gap<7&&onStateMall(item.x,item.z));
  assert.equal(world.collide(item.x,item.z,.08),'furniture')
}
assert(trees>=45&&lights>=9&&pots>=10,'missing tree wells or street furniture');
for(let x=214;x<673;x+=1.25){
  for(const side of [-1,1]){
    const z=streetCenter(x)+side*4.98;
    assert(!world.onLawn(x,z),'Verge on the mall at '+x);
    assert(!onStateMall(x,z+side*7.5),'Mall spills into adjacent block')
  }
}
const shops=[
  {id:'brats',x:324.865,z:242.88,yaw:181.04,pitch:1},
  {id:'canes',x:363.4,z:243.65,yaw:180,pitch:1},
  {id:'colectivo',x:355.306,z:242.47,yaw:180.57,pitch:0}
];
const points=PLACES.filter(p=>['terrace','library','lakeshore','redgym','avenue','bascom'].includes(p.id));
const state={mode:'walk',target:null};
const player=new Player(world,state,{step(){}},()=>{});
const guide=new Guide(player,atlas);
let trips=0,meters=0;
function go(a,b,mode){
  const label=a.id+' to '+b.id+' by '+mode;
  state.mode=mode;
  player.relocate(a);
  state.target=b;
  atlas.routeTo(b,state);
  assert(guide.start(),label);
  let elapsed=0;
  const radius=mode==='recumbent'?.33:mode==='bike'?.302:.219;
  const dt=mode==='recumbent'?.0044:mode==='bike'?.009:.025;
  while(guide.active){
    meters+=guide.tick(dt);elapsed+=dt;
    assert(!world.collide(state.x,state.z,radius),label+' clipped a fixture');
    assert(elapsed<1200,label+' stalled')
  }
  assert.equal(guide.reason,'arrived',label);
  assert(Math.hypot(state.x-b.x,state.z-b.z)<.015,label);
  trips++
}
for(const mode of ['walk','bike','recumbent'])for(const shop of shops){
  for(const start of shops)if(start!==shop)go(start,shop,mode);
  for(const start of points){go(start,shop,mode);go(shop,start,mode)}
}
assert.equal(trips,126);
console.log({trees,lights,pots,trips,meters:Math.round(meters)})
