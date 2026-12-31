// Run with node tests/visitor-cast.mjs. Build the paths once and check
// the actual assigned clothes, dye, helmets and packs on every route.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {decodeVisitors} from '../src/visitor-library.js';
import {routeWardrobe} from '../src/life-visitor.js';
import {gait} from '../src/life-walk.js';
import {People} from '../src/people.js';

const data=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const campus=new Campus(JSON.parse(data('campus')),new Int16Array(data('height').buffer));
const bytes=data('visitors');
const visitors=decodeVisitors(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const light={solid:new T.ShaderMaterial(),u:{},sun:new T.Vector3(.654,.602,.458),visitors};
// Return all roads at once. The remote camera requests the routes
// without also rendering, posing or triggering avoidance on any of them.
campus.street.near=()=>campus.roads;
const people=new People(new T.Scene(),campus,light);
const camera=new T.PerspectiveCamera(63,1.6,.073,300);
camera.position.set(100000,5,100000);
camera.updateMatrixWorld(true);
people.update(camera,0,.01,2);
assert.equal(people.active.size,0);

const cache=new Map();
function outfit(a){
  const grip=!a.ride&&!!gait(a).grip;
  const key=[a.style,a.wardrobe??a.style,a.ride,grip].join(':');
  if(cache.has(key))return cache.get(key);
  const actor=people.outfit(a,1),v=actor.visitor;
  const dye=v.shader.uniforms.coat.value.elements.join(',');
  const {id,geometry,distant}=v.asset;
  const value={id,dye,pack:v.pack,helmet:!!v.helmet,ride:a.ride,
    near:geometry.index.count/3,far:distant.index.count/3};
  cache.set(key,value);
  people.group.remove(actor.mesh);actor.shader.dispose();v.shader.dispose();
  return value
}

let crowd=0,duplicates=0,recoloured=0,changed=0,pedestrians=0,bikes=0;
let near=0,far=0;
for(const path of people.routes){
  const {agents}=path;
  if(path.shore||path.plaza||agents.length<2){
    assert(agents.every(a=>a.wardrobe===undefined));
    continue
  }
  crowd++;
  const original=agents.map(({wardrobe,...unchanged})=>unchanged);
  const replay=structuredClone(original);
  routeWardrobe(replay);
  assert.deepEqual(replay,agents,'A reloaded route changed outfits or motion');
  const seen=new Map(),before=new Set();
  for(const [i,a] of agents.entries()){
    const old=outfit(original[i]),now=outfit(a);
    if(a.ride)bikes++;else pedestrians++;
    assert.equal(now.pack,old.pack);
    assert.equal(now.helmet,old.helmet);
    if(old.id!==now.id)changed++;
    near+=now.near-old.near;far+=now.far-old.far;
    const match=seen.get(now.id);
    if(match){
      assert.notEqual(match.ride,now.ride,'Two walkers or riders have the same face');
      assert.notEqual(match.dye,now.dye,'A walker and rider wear identical clothes');
      recoloured++
    }
    seen.set(now.id,now);before.add(old.id)
  }
  if(before.size<agents.length)duplicates++;
  assert.equal(seen.size,Math.min(agents.length,visitors.size),'Unused faces on this route')
}
assert(crowd>100&&duplicates>10&&bikes>20&&pedestrians>200);
console.log({crowd,duplicates,changed,recoloured,pedestrians,bikes,near,far})
