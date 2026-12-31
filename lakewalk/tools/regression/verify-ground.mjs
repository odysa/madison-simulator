import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import assert from 'node:assert/strict';
import {Campus,closest} from './candidate/src/geo.js';import {Campus as Baseline} from './original/src/geo.js';
import {Batch} from './candidate/src/mesh.js';import {building as before} from './original/src/architecture.js';import {building as after} from './candidate/src/architecture.js';
const data=n=>gunzipSync(readFileSync('stage/dist/world/'+n+'.gz'));
function load(C){const raw=data('height');return new C(JSON.parse(data('campus')),new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2))}
const w=load(Campus),old=load(Baseline);assert.equal(w.trees.length,old.trees.length);
const moved=w.trees.filter((t,i)=>t[0]!==old.trees[i][0]||t[1]!==old.trees[i][1]);assert.equal(moved.length,2);
function room(world,x,z){return Math.min(...world.street.get(x,z).map(([k,ww,m,n,p])=>closest(p,x,z,false).dist-ww/2))}
for(const t of moved){
 const [x,z]=t,[u,v]=old.trees[t.id];
 assert.equal(w.collide(x,z),'tree');assert.equal(w.collide(u,v),null);
 assert(w.treesGrid.get(x,z).includes(t));assert(old.onLawn(x,z));assert(room(w,x,z)>.8);assert.equal(t[2],old.trees[t.id][2]);
 console.log('tree',t.id,[u,v],[x,z],'distance to nearest path edge',room(old,u,v).toFixed(3),room(w,x,z).toFixed(3))
}
const env=w;
let totals=0;
for(const b of w.buildings){
 if(b[2]!=='parking'||b[4]<=5)continue;
 for(let l=0;l<3;l++){
  const u=new Batch(),v=new Batch();before(u,b,env,l);after(v,b,env,l);
  assert.deepEqual(u.idx,v.idx);assert.deepEqual(u.tile,v.tile);
  let probes=0,bad=0,fixed=0,panels=0,maxGap=-100,mindepth=100;
  for(let i=0;i<v.pos.length;i+=3){
   for(const k of [0,2])assert.equal(u.pos[i+k],v.pos[i+k]);
   if(u.pos[i+1]===v.pos[i+1])continue;
   assert(u.pos[i+1]>v.pos[i+1]);assert(u.pos[i+1]<=b[3]-.59999);
   if(v.pos[i+4]!==v.pos[i+1])continue;panels++;
   const [x,y,z,X,Y,Z]=v.pos.slice(i,i+6),steps=Math.ceil(Math.hypot(X-x,Z-z)*10);
   for(let j=0;j<=steps;j++){
    const floor=w.altitude(x+(X-x)*j/steps,z+(Z-z)*j/steps);
    const gap=u.pos[i+1]-floor;probes++;bad+=gap>0;fixed+=y>floor;maxGap=Math.max(maxGap,gap);mindepth=Math.min(mindepth,floor-y)
   }
  }
  if(probes){console.log(b[0],l,panels,probes,bad,fixed,maxGap.toFixed(3),mindepth.toFixed(3));totals+=bad;assert.equal(fixed,0)}
  if(b[0]===1229166571)assert(bad>0);
 }
}
assert(totals>0);console.log('original exposed probes across LOD',totals);
