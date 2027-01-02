import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus} from '../src/geo.js';
import {neighbors} from '../src/union-neighbors.js';
import {neighborModel} from '../src/neighbor-visit.js';
import {INDOORS,approach,entrance,findSite,stepOut,validateInterior} from '../src/indoor-sites.js';
import {ground,stepHeight} from '../src/indoor-level.js';
import {freeChairs} from '../src/indoor-chair.js';
import {assemble} from '../src/venue-build.js';
import {decodeLight} from '../src/venue-light.js';

const unpack=file=>gunzipSync(readFileSync(new URL('../public/'+file,import.meta.url)));
const h=unpack('world/height.gz'),world=new Campus(JSON.parse(unpack('world/campus.gz')),new Int16Array(h.buffer,h.byteOffset,h.byteLength/2));
for(const field of ['id','slug'])assert.equal(new Set(INDOORS.map(s=>s[field])).size,INDOORS.length);
for(const site of neighbors){
  const {slug,id}=site,{x,z}=stepOut(site,0);
  assert.equal(findSite(id),site);
  assert.equal(entrance({x,z,mode:'walk',foot:world.floor(x,z)})?.site,site);
  assert(!world.collide(x,z,.42),slug+' street approach');
  const kit=neighborModel(site),model=assemble(kit),{walk}=model;
  // Every outlook tree crown must clear the building footprint so zero branches clip inside windows.
  const R=site.width/2;
  for(const [tu,tv,th=11,tw=.36] of kit.plan.outlook.trees){
    const crown=th*tw*(.56+.74*1.2);
    const dx=Math.max(0,Math.abs(tu)-R),dz=Math.max(0,tv>0?tv:tv<-site.depth?-site.depth-tv:0);
    assert(Math.hypot(dx,dz)-crown>=3.0,`${slug} outlook tree (${tu},${tv}) clips near wall`)
  }
  const room=validateInterior({...site,...walk.visit(),...kit.extra({walk})});
  const spot=approach(room,0);
  assert(!room.blocked(spot.x,spot.z,.36,ground(room,spot)),slug+' spawn');
  assert(freeChairs(room).length>0,slug+' seats');
  for(const part of model.parts){
    assert(part.xyz.every(Number.isFinite)&&part.norm.every(Number.isFinite),slug);
    assert(part.idx.every(k=>k>=0&&k<part.count),slug)
  }
  if(slug==='science-hall'){
    assert.equal(model.signs.filter(s=>s.text==='Science Hall').length,1);
    assert(kit.plan.ceilings.some(c=>c.y>2.5&&c.y<3.0),'Science Hall mezzanine needs structural soffit');
    let y=site.floor;
    for(let i=0;i<=200;i++){
      const p=walk.pose(0,-4-i*.05);
      y=stepHeight(room,p.x,p.z,.34,y);
      assert(y!==null,'stair '+i)
    }
    assert.equal(y,site.floor+3.1)
  }
  if(slug==='radio-hall'){
    assert(model.signs.some(s=>s.text==='ON AIR'),'Radio Hall ON AIR sign missing')
  }
  const light=decodeLight(model,unpack('inside/'+slug+'.bin'));
  assert(light.lamp.some(y=>y>0)&&light.day.some(y=>y>0));
  if(slug==='historical'){
    const lit=light.lamp.reduce((n,v)=>n+(v>.1),0);
    assert(lit>light.lamp.length*.4,'Reading room lamps blocked by ceiling beams')
  }
  console.log(slug,model.triangles,freeChairs(room).length)
}
