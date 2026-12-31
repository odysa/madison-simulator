// Audit the indexed surface data and move through each crossing on the
// actual Campus and Player. No browser, GPU or network is required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {registerHooks} from 'node:module';
import * as T from 'three';
import {Campus,closest,dist,inPolygon,RAD} from '../src/geo.js';
import {PLACES} from '../src/places.js';
import {Player} from '../src/player.js';
import {Terrace} from '../src/terrace.js';
import {Street} from '../src/street.js';
import {Roadside} from '../src/roadside.js';
import {Guide} from '../src/guide.js';
import {creekSpans,spanGrade} from '../src/campus-surfaces.js';
import {overpasses} from '../src/overpasses.js';
import {crossingTreatment} from '../src/crossings.js';
import {bridgeFloor,bridgeDeck,bridgeBlocked,bridgeExit} from '../src/park-bridge.js';

const loader=registerHooks({load(url,context,next){
  if(url.endsWith('.css'))return {format:'module',source:'',shortCircuit:true};
  return next(url,context);
}});
const {Atlas}=await import('../src/atlas.js');
loader.deregister();
const asset=n=>gunzipSync(readFileSync(new URL('../public/world/'+n+'.gz',import.meta.url)));
const raw=JSON.parse(asset('campus')),h=asset('height');
// Exercise the compatibility path even when the bundled geography is rebuilt.
const bad=raw.roads.find(r=>r[3]==='Observatory Drive'&&r[4][0]===-1903.2&&r[4].at(-2)===-1980.7);
assert(bad&&[8,78.8].includes(bad[1]));
bad[1]=78.8;
const w=new Campus(raw,new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
const scene=new T.Scene(),light={u:{},solid:new T.ShaderMaterial()};
new Terrace(scene,w,light);
new Street(scene,w,light);
const street=new Roadside(scene,w,light);
const state={mode:'walk'},player=new Player(w,state,{step(){}},()=>{});
const atlas=Object.assign(Object.create(Atlas.prototype),{world:w});
const guide=new Guide(player,atlas);
const point=(o,u,v=0)=>[o.x+o.c*u-o.s*v,o.z+o.s*u+o.c*v];

assert.equal(bad[1],8);
assert.equal(w.roadway(-1965.6,46.6),bad);
assert(w.street.get(-1964,48).includes(bad));
assert(!w.street.get(-1964,85).includes(bad),'road index retains the 78.8 m envelope');
assert(!w.roadsGrid.get(-1964,-2).includes(bad));
assert.notEqual(w.roadway(-1965.6,65),bad);
assert.equal(w.roads.filter(r=>w.overhead.has(r[4])).length,16);
const crossings={};
for(const road of w.roads)if(road[0]===5){
  const p=road[4],style=crossingTreatment(p)||'other';
  crossings[style]=(crossings[style]||0)+1;
  assert(w.street.get(p[0],p[1]).includes(road));
  assert.equal(w.roadsGrid.get(p[0],p[1]).includes(road),style!=='no'&&style!=='lines');
}
// The N Henry addition has 16 parallel-line and 15 other crossings.
assert.deepEqual(crossings,{no:110,lines:287,ladder:43,other:666});
for(const [x,z,n] of [[-81,791,1],[-66,798,1],[-88,788,0],[-59,801,0],[65.7,850,4]]){
  const r=w.roadway(x,z);
  assert(r&&r[0]===n,'missing tunnel way at '+[x,z]);
  assert(w.roadsGrid.get(x,z).includes(r));
}
let samples=0,dry=0;
const widths=[[.9,4.5],[5.8,18],[3.4,13],[1.7,8],[1,5],[2.4,4],[2,3],[3,3],[1,3]];
for(const [k,width,,,p] of w.roads){
  const [lo,hi]=widths[k];
  // The north side of Bascom Hill includes a wider slab and drainage
  // profile from the paired USGS cross sections in bascom-sections.py.
  if(k===0&&p[0]===-138.2&&p[1]===185.6&&p.at(-2)===-309.5&&p.at(-1)===158.8)assert.equal(width,4.68);
  else assert(width>=lo&&width<=hi,'implausible road width at '+p.slice(0,2));
  assert(p.length>=4&&p.length%2===0&&p.every(Number.isFinite));
  for(let i=2;i<p.length;i+=2){
    const x=p[i-2],z=p[i-1],u=p[i]-x,v=p[i+1]-z;
    const n=Math.ceil(Math.hypot(u,v)/.59);
    if(!n)continue;
    for(let j=0;j<=n;j++){
      const a=x+j*u/n,b=z+j*v/n;
      const y=w.floor(a,b);
      samples++;
      // Two boat ramps and one undeveloped trail end at the waterline.
      if(y<.14&&(k===0||k===3)&&((i===2&&!j)||(i===p.length-2&&j===n))){
        assert(closest(w.water[0][0],a,b,true).dist<1.72);
        continue;
      }
      assert(y>=.14,'water across the path at '+[a,b]);
      dry++;
    }
  }
}
for(const p of PLACES){
  assert(!w.collide(p.x,p.z,.34),p.name+' spawn obstructed');
  assert(!bridgeBlocked(p.x,p.z,.34,w.floor(p.x,p.z)));
  assert([p.x,p.z,p.yaw,p.pitch,w.floor(p.x,p.z)].every(Number.isFinite));
  player.relocate(p);
  assert.equal(state.x,p.x);
  assert.equal(state.z,p.z);
}
assert(samples>200000);
assert(dry>=samples-3);

// Every Willow Creek span crosses mapped water and has two solid railings.
// The terrain under it remains a channel. Its walkable path is continuous.
let scans=0,maxDeckError=0,maxStep=0;
for(const o of [...creekSpans,...overpasses]){
  const wet=creekSpans.includes(o);
  if(wet){
    assert(w.water.some(poly=>inPolygon(poly,o.x,o.z)));
    assert(w.altitude(o.x,o.z)<0);
    assert.equal(w.floor(o.x,o.z),o.mid);
  }else{
    assert.equal(bridgeDeck(o.x,o.z),o.mid);
    assert(w.floor(o.x,o.z)<o.mid-2.67);
  }
  for(const sign of [-1,1])for(const f of [-.65,0,.65]){
    const v=f*o.r;
    let y=w.floor(...point(o,-sign*(o.l+1.84),v));
    for(let i=-o.l-1.84;i<o.l+1.84;i+=.066){
      const u=i*sign,[x,z]=point(o,u,v);
      const g=w.floor(x,z);
      assert(!w.collide(x,z,.31)&&!bridgeBlocked(x,z,.31,y),'closed deck at '+[x,z]);
      const next=bridgeFloor(x,z,g,y);
      maxStep=Math.max(maxStep,Math.abs(next-y));
      assert(Math.abs(next-y)<.074,'step up on '+[x,z]);
      if(Math.abs(u)<o.l-.2){
        assert(!w.onLawn(x,z),'grass through the deck');
        const height=spanGrade(o,u);
        maxDeckError=Math.max(maxDeckError,Math.abs(height-next));
        assert(Math.abs(height-next)<.067,'missed upper level at '+[x,z]);
        const edge=point(o,u,Math.sign(sign)*(o.r-.02));
        assert(wet?w.collide(...edge,.219)==='railing':bridgeBlocked(...edge,.219,height),
          'missing handrail at '+edge);
      }
      y=next;
      scans++;
    }
  }
}

// No accidental layer changes while walking the road or sidewalk beneath.
const passages=[
  [-80.62,784.67,-81.58,797.9],[-66.5,804.6,-65.75,791.43],
  [-59.22,807.85,-58.42,794.65],[-87.67,781.62,-88.45,794.56],
  [65.63,862.7,65.81,839.5],[-2046.8,446.1,-2046.7,363.3],
  [-2345.2,464.3,-2349.4,426.2],[-2336.1,462.7,-2339.9,425.9],
  [-1363.1,1125.8,-1390.2,1135.1],
  [-1308,312.62,-1284,311.66],[-1308,321.8,-1284,320.8],
];
assert(bridgeBlocked(-1300.4,266,.31,w.floor(-1300.4,266)),'low ramp clearance');
for(const [x,z,u,v] of passages){
  const n=Math.ceil(dist(x,z,u,v)/.077);
  let y=w.floor(x,z),open=0;
  for(let i=1;i<=n;i++){
    const a=x+i*(u-x)/n,b=z+i*(v-z)/n,g=w.floor(a,b);
    assert(!w.collide(a,b,.31)&&!bridgeBlocked(a,b,.31,y),'closed passage '+[a,b]);
    assert.equal(bridgeFloor(a,b,g,y),g);
    assert(Math.abs(y-g)<.04,'bump on '+[a,b]);
    const height=bridgeDeck(a,b);
    if(height!==null){open++;assert(height>g+2.56,'clearance at '+[a,b])}
    y=g;
  }
  assert(open>25,'missed underpass');
}

// Check render batches, culling and actual keyboard motion in both modes.
let peak=0,runs=0;
const deltas=[.037,.059,.014,.109,.022,.078];
for(const o of [...creekSpans,...overpasses]){
  street.bridges.update(o.x,o.z,2);
  const mesh=street.bridges.active.get(o);
  assert(mesh?.isMesh&&mesh.geometry.index.count>200);
  for(const a of Object.values(mesh.geometry.attributes))assert(a.array.every(Number.isFinite));
  let tris=0;
  for(const m of street.bridges.active.values())tris+=m.geometry.index.count/3;
  peak=Math.max(peak,tris);
  for(const mode of ['walk','bike'])for(const side of [-1,1]){
    state.mode=mode;
    const [x,z]=point(o,-side*(o.l+1.25));
    player.relocate({x,z,yaw:(side===1?90:270)+Math.atan2(o.s,o.c)/RAD,pitch:0});
    player.keys.add('KeyW');
    let i=0;
    while(dist(x,z,state.x,state.z)<2*o.l+2.3){
      assert(i<880,'blocked at '+[state.x,state.z]);
      const old=state.foot;
      player.tick(deltas[i++%deltas.length]);
      assert(Math.abs(old-state.foot)<.16,'fell through at '+[state.x,state.z]);
    }
    runs++;
  }
}
assert(peak<24000,'bridge budget');
street.bridges.update(-1296,300,2);
const arch=street.bridges.ashman;
assert(arch?.isMesh);
for(const a of Object.values(arch.geometry.attributes))assert(a.array.every(Number.isFinite));
const archTris=arch.geometry.index.count/3;
assert(archTris>500&&archTris<15000);
street.bridges.update(41,30,2);
assert.equal(street.bridges.active.size,0);
assert(!street.bridges.ashman);

let departures=0;
const place=id=>PLACES.find(p=>p.id===id);
// Start both underneath and on top of each structure, including beside
// its railings. Continue beyond the portal until back on the road graph.
for(const mode of ['walk','bike'])for(const target of [place('terrace'),place('picnic'),place('stadium')]){
  for(const o of overpasses)for(const side of [-.68,0,.68,null]){
    const below=side===null;
    const [x,z]=point(o,.15*o.l,below?0:side*o.r);
    state.mode=mode;
    player.relocate({x,z,foot:below?w.floor(x,z):bridgeDeck(x,z),yaw:0,pitch:0});
    state.target=target;
    assert.equal(Boolean(bridgeExit(state)),!below);
    atlas.routeTo(target,state);
    assert(guide.start());
    for(let i=0;i<1800&&guide.active;i++){
      const old=state.foot;
      guide.tick(.088);
      if(i%13===0)atlas.follow(state);
      assert(Math.abs(state.foot-old)<.43,'changed levels '+[state.x,state.z]);
      if(dist(x,z,state.x,state.z)>77)break;
    }
    assert(guide.active&&dist(x,z,state.x,state.z)>77,'failed exit '+[x,z,target.id,mode]);
    guide.stop();
    departures++;
  }
}

// The middle of the Alicia Ashman Overpass is directly above its approach.
// Verify guided travel on both storeys and resuming after manual movement.
let maxRampStep=0;
for(const mode of ['walk','bike']){
  for(const [from,to] of [['picnic','stadium'],['stadium','picnic']]){
    state.mode=mode;
    player.relocate(place(from));
    state.target=place(to);
    atlas.routeTo(state.target,state);
    assert(guide.start());
    let high=false,turn=false,low=false;
    for(let i=0;i<36000&&guide.active;i++){
      const old=state.foot;
      guide.tick(.121);
      if(i%11===0)atlas.follow(state);
      if(state.x>=-1288||state.x<=-1306||state.z<=242||state.z>=338)continue;
      maxRampStep=Math.max(maxRampStep,Math.abs(old-state.foot));
      if(state.z>300&&state.z<315&&state.foot>16)high=true;
      if(state.z<251&&state.foot>11)turn=true;
      if(state.z>255&&state.z<268&&state.foot<10)low=true;
    }
    assert(maxRampStep<.105&&high&&turn&&low);
    assert.equal(guide.reason,'arrived');
    runs++;
  }
  const starts=[[-1291,251],[-1293.2,267],[-1297,245.8],[-1301,261],
    [-1296.5,307],[-1295.72,289],[-1293.2,267,true],[-1297.5,279.85,true]];
  for(const target of [place('terrace'),place('stadium')])for(const [x,z,lower] of starts){
    player.relocate({x,z,yaw:0,pitch:0,foot:lower?w.floor(x,z):bridgeDeck(x,z)});
    const preview=atlas.plan(target,state);
    state.target=target;
    assert(preview.exit?.via);
    assert.equal(preview.exit.z,target.id==='stadium'?351.1:228.6);
    atlas.routeTo(target,state);
    assert(guide.start());
    let clear=false;
    for(let i=0;i<2700&&guide.active;i++){
      const old=state.foot;
      guide.tick(deltas[i%deltas.length]);
      if(i%5===0)atlas.follow(state);
      if(state.z>351||state.z<229){clear=true;break}
      maxRampStep=Math.max(maxRampStep,Math.abs(old-state.foot));
      if(i===213){
        guide.stop();
        assert(guide.start());
      }
    }
    assert(guide.active&&clear,'could not leave ramp '+[x,z,target.id,mode,state.x,state.z]);
    assert(maxRampStep<.105,'jump between decks');
    guide.stop();
    departures++;
  }
}
console.log({surfaces:w.roads.length,places:PLACES.length,samples,dry,scans,passages:passages.length,
  crossings,runs,departures,maxStep,maxDeckError,maxRampStep,peak,archTris});

