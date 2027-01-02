// Check the retail thresholds with the same furniture and actual Guide
// used by both bike modes. Sample every 6 cm, including tight bends.
import {strict as assert} from 'node:assert';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Batch} from '../src/mesh.js';
import {building} from '../src/architecture.js';
import {MIN_AWNING_CLEARANCE} from '../src/street-kit.js';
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
// A bike should fit just inside either curb, including at the racks
// west of Gilman and the signal pole at Gorham.
for(let x=218;x<860;x+=.25)for(const side of [-1,1]){
  const z=streetCenter(x)+side*3.2;
  assert(!world.collide(x,z,.34),'blocked edge of State Street at '+[x,z])
}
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

// Verify State Street awning pedestrian clearance (>= 2.65 m above local grade),
// zero fascia sign occlusion (awningTop <= signBottom - 0.04 m, signTop <= beltBottom),
// and presence/LOD falloff of Target (610 State), The Towers on State (502 N Frances),
// realistic 7-Eleven (673 State), and The Four Lakes bronze badger sculpture in Frances Plaza.
let checkedAwnings=0,checkedSignedAwnings=0;
for(const b of world.buildings){
  if(b.x<200||b.x>900||b.z<180||b.z>300)continue;
  const batch=new Batch();
  batch.awnings=[];
  batch.doors=[];
  building(batch,b,world,0);
  for(const aw of batch.awnings){
    checkedAwnings++;
    const clearance=aw.awningBottom-aw.grade;
    assert(clearance>=MIN_AWNING_CLEARANCE-1e-6,
      `Low awning on building ${b[0]} (${aw.name}): ${clearance.toFixed(3)} m < ${MIN_AWNING_CLEARANCE} m`);
    if(aw.signBottom!=null){
      checkedSignedAwnings++;
      assert(aw.awningTop<=aw.signBottom-.04+1e-6,
        `Awning occludes sign on building ${b[0]} (${aw.name}): awningTop=${aw.awningTop.toFixed(3)}, signBottom=${aw.signBottom.toFixed(3)}`);
      assert(aw.signTop<=aw.beltBottom+1e-6,
        `Belt crowds sign on building ${b[0]} (${aw.name}): signTop=${aw.signTop.toFixed(3)}, beltBottom=${aw.beltBottom.toFixed(3)}`)
    }
  }
}
assert(checkedAwnings>=40&&checkedSignedAwnings>=25,
  `Expected State Street awning audit coverage, got ${checkedAwnings}/${checkedSignedAwnings}`);

for(const [id,label,doorName] of [
  [245018516,'Target (610 State St)','Target'],
  [102316970,'The Towers on State (502 N Frances St)','Urban Outfitters'],
  [102377604,'7-Eleven (673 State St)','7-Eleven']
]){
  const b=world.buildings.find(x=>x[0]===id);
  assert(b,`Missing OSM building ${id} (${label})`);
  const tris=[];
  for(let lod=0;lod<3;lod++){
    const batch=new Batch();
    batch.doors=[];
    building(batch,b,world,lod);
    const t=batch.idx.length/3;
    assert(t>0&&t<[12000,5000,2500][lod],`${label} LOD ${lod} triangles out of budget: ${t}`);
    tris.push(t);
    if(lod===0)assert(batch.doors.some(d=>d.name===doorName),`${label} missing door ${doorName}`)
  }
  assert(tris[0]>tris[1]&&tris[1]>tris[2],`${label} LOD falloff broken: ${tris}`)
}

// Verify The Four Lakes bronze badger & granite sculpture in Frances Plaza.
let fourLakesCount=0,kiosks=0,pairedBins=0,bollards=0,newsboxes=0,utilities=0,treeGrates=0,aFrames=0,styledLamps=0;
for(const items of street.tiles.cells.values())for(const item of items){
  if(item.kind==='four-lakes'){
    fourLakesCount++;
    assert(Math.hypot(item.x-338.2,item.z-249.0)<1,'Four Lakes moved out of Frances Plaza');
    assert.equal(world.collide(item.x,item.z,.08),'furniture','Four Lakes missing collision')
  }else if(item.kind==='mall-kiosk')kiosks++;
  else if(item.kind==='mall-bins')pairedBins++;
  else if(item.kind==='mall-bollard')bollards++;
  else if(item.kind==='mall-newsbox')newsboxes++;
  else if(item.kind==='mall-utility')utilities++;
  else if(item.kind==='tree-grate')treeGrates++;
  else if(item.kind==='a-frame'){
    aFrames++;
    assert.equal(world.collide(item.x,item.z,.08),'furniture','A-frame missing collision')
  }else if(item.kind==='street_lamp'&&item.mall)styledLamps++;
}
assert.equal(fourLakesCount,1,'Missing Four Lakes sculpture in Frances Plaza');
assert(kiosks>=6,'Expected State Street wayfinding kiosks, got '+kiosks);
assert(pairedBins>=8,'Expected paired trash+recycling stations, got '+pairedBins);
assert(bollards>=12,'Expected gateway bollards, got '+bollards);
assert(newsboxes>=4&&utilities>=4,'Expected publication stands and utility cabinets');
assert(treeGrates>=100,'Expected cast-iron tree grates around State Mall trees, got '+treeGrates);
assert(aFrames>=8,'Expected storefront A-frame chalkboards, got '+aFrames);
assert(styledLamps>=15,'Expected State Mall street lamps styled with block banners, got '+styledLamps);

console.log({trees,lights,pots,trips,meters:Math.round(meters),checkedAwnings,checkedSignedAwnings,fourLakesCount,kiosks,pairedBins,bollards,newsboxes,utilities,treeGrates,aFrames,styledLamps})
