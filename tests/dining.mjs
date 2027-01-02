import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Campus, dist, wrap, RAD } from '../src/geo.js';
import { PLACES } from '../src/places.js';
import { Terrace } from '../src/terrace.js';
import { Street } from '../src/street.js';
import { Player } from '../src/player.js';
import { Guide } from '../src/guide.js';
import * as T from 'three';
import { DirectoryIndex, resolveDestination } from '../src/destinations.js';
import { Lake } from '../src/lake.js';
import { bridgeBlocked } from '../src/park-bridge.js';


import { VENUES,PRODUCTS,VENUE_BY_ID } from '../src/dining.js';
const directory=new DirectoryIndex(VENUES);
for(const [query,id] of [['煲仔饭','a8'],['盐水鸡','a8'],['茄子牛肉','a8'],['brunch club','brunch-club'],
  ['四拼饭','hkstation'],['HK Station','hkstation'],['Rising Canes','canes'],
  ['The Towers on State','towers'],['Lark at Kohl','lark-kohl']]){
  assert.equal(directory.search(query)[0]?.place,resolveDestination(id,VENUES),query)
}
assert.equal(directory.extras.length,VENUES.length);
assert.equal(VENUE_BY_ID.size,VENUES.length);
assert.equal(PRODUCTS.size,VENUES.reduce((sum,v)=>sum+v.menu.length,0));
for(const venue of VENUES){
  assert.equal(resolveDestination(venue.id,VENUES),venue);
  for(const needle of [venue.name,venue.address])assert(directory.search(needle).some(r=>r.place===venue),needle);
  assert(venue.menu.length>=2);
  for(const item of venue.menu){
    assert.equal(PRODUCTS.get(item.key).site,venue);
    assert.equal(PRODUCTS.get(item.key).item,item);
    assert(Number.isSafeInteger(item.cents)&&item.cents>0&&item.cents<=6000)
  }
}
for(const [keyword,expected] of Object.entries({
  'fried chicken':['canes','brats','sett-pub','gritty'],'beer':['stiftskeller','brats','gritty'],
  'ice cream':['daily-scoop','daily-scoop-south','babcock-dairy','chocolate-shoppe'],
  'hot apple cider':['open-book'],'Zanzibar':['chocolate-shoppe'],'Spotted Cow':['gritty','brats'],
  '3 Finger Combo':['canes'],'bookstore':['book-store'],'coffee':['open-book','colectivo','peets'],
  'cheese curds':['rathskeller','sett-pub','brats'],'pizza':['ians','strada'],
  'momos':['globe'],'Ovation 309':['globe'],'rose lassi':['globe']
})){
  const ids=directory.search(keyword).map(m=>m.place.id);
  for(const id of expected)assert(ids.includes(id),keyword+' missing '+id);
}
console.log(VENUES.length+' counters with '+PRODUCTS.size+' menu entries and '+
 [...PRODUCTS.values()].filter(p=>!p.item.simulated).length+' reference prices.');

// Load the real routing methods in Node without the canvas UI.
const loader=registerHooks({load(url,context,next) {
  if (url.endsWith('.css')) return {format:'module',source:'',shortCircuit:true};
  return next(url,context);
}});
const {Atlas}=await import('../src/atlas.js');
loader.deregister();
const asset=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const h=asset('height');
const world=new Campus(JSON.parse(asset('campus')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{}};
new Terrace(scene,world,light);
new Street(scene,world,light);
const atlas=Object.assign(Object.create(Atlas.prototype),{world,base:{},miniBase:{}});
const state={mode:'walk',target:null};
let steps=0;
const player=new Player(world,state,{step(){steps++}},()=>{});
const guide=new Guide(player,atlas);
const all=process.argv.includes('--all');

for(const id of ['towers','lark-kohl']){
  const p=resolveDestination(id);
  assert(!world.collide(p.x,p.z,.65),id+' arrival');
  if(id==='lark-kohl')for(let d=.25;d<4.1;d+=.25){
    const x=p.x+Math.sin(p.yaw*RAD)*d,z=p.z-Math.cos(p.yaw*RAD)*d;
    assert(!world.onLawn(x,z),'Lark approach crosses grass at '+d)
  }
}
const failures=[];
let meters=0,trips=0,tests=0;
function check(p,fn) {
  try { fn(); tests++; }
  catch (e) {
    const label=p.id+' ('+p.name+') · '+e.message;
    failures.push(label);
    console.error(label);
  }
}

for (const p of VENUES) check(p,()=>{
  assert(!world.collide(p.x,p.z,.65),'service stop blocked');
  assert(!bridgeBlocked(p.x,p.z,.35,world.floor(p.x,p.z)));
  let hit;
  for(let d=.35;d<=8;d+=.08){
    hit=world.collide(p.x+Math.sin(p.yaw*RAD)*d,p.z-Math.cos(p.yaw*RAD)*d,.06);
    if(hit)break
  }
  assert.equal(hit,'building','must face a clear storefront at '+p.id)
});
function run(a,b,mode) {
  state.mode=mode;
  player.relocate(a);
  state.target=b;
  const route=atlas.routeTo(b,state);
  const label=mode+' · '+a.id+' → '+b.id;
  assert(route.path.length>1,label+' no path');
  if (!all) {
    // Include at least the final 30 metres for each stop.
    let i=route.path.length-1,range=0;
    while (i>0&&range<30) {
      range+=dist(...route.path[i],...route.path[i-1]);
      i--;
    }
    const [x,z]=route.path[i];
    player.relocate({...a,x,z});
    atlas.routeTo(b,state);
  }
  assert(guide.start(),label+' could not start');
  const dt=[.011,.26,.378,.081,.33,.215,.127,.025];
  let n=0,t=0;
  while (guide.active) {
    const h=dt[n++%dt.length],{x,z}=state;
    const moved=guide.tick(h);
    meters+=moved;
    t+=h;
    if (n%8===0) atlas.follow(state);
    assert(!world.collide(state.x,state.z,mode==='bike'?.302:mode==='walk'?.219:.33),label+' obstacle');
    assert(dist(x,z,state.x,state.z)<=moved+.0001,label+' jumped');
    assert(t<route.distance*1.5+60,label+' stalled');
  }
  assert.equal(guide.reason,'arrived',label+' '+guide.reason+' near '+state.x+', '+state.z);
  assert(dist(state.x,state.z,b.x,b.z)<.015,label+' missed stop');
  assert(Math.abs(wrap((state.yaw-b.yaw)*RAD))<.001,label+' heading');
  assert(Math.abs(state.pitch-b.pitch)<.001,label+' pitch');
  assert.equal(state.speed,0);
  assert(atlas.follow(state)?.arrived,label+' navigation remains active');
  trips++;
}

for (const summer of (all?[false,true]:[false])) {
  world.setPiers(summer);
  const lake=new Lake(scene,world,light);
  world.moorings=lake.moored;
  atlas.updateDocks();
  const modes=all?['walk','bike','recumbent']:['walk'];
  for (const mode of modes) {
    for (const [i,p] of VENUES.entries()) {
      const from=summer ? PLACES[i%PLACES.length] : PLACES[0];
      check(p,()=>run(from,p,mode));
    }
    console.log({summer,mode,trips,meters:Math.round(meters),failed:failures.length});
  }
  for (const p of VENUES) check(p,()=>{
    const back=atlas.routeTo(PLACES[0],{...p,mode:'bike'});
    assert(back.path.length>1,'cannot return to Terrace');
    const r=atlas.routeTo(p,{x:43,z:-89,mode:'kayak'});
    assert(r.path.length>1&&r.water&&!r.arrived,'missing shore route');
    assert(!world.collideWater(r.water.x,r.water.z),'invalid landing');
  });
  lake.dispose();
}
console.log({tests,trips,meters:Math.round(meters),steps,failures:failures.length});
assert.deepEqual(failures,[]);
