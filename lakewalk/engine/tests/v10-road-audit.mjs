// Node survey for the street surface materials. Run from the game root.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus,closest} from '../src/geo.js';
import {Roadside} from '../src/roadside.js';
import {roads} from '../src/road-surface.js';
import {finish} from '../src/roadside-material.js';
const pack=name=>gunzipSync(readFileSync(new URL('../public/world/'+name+'.gz',import.meta.url)));
const raw=pack('height');
const w=new Campus(JSON.parse(pack('campus')),new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2));
const shape=JSON.stringify(w.roads);
const scene=new T.Scene(),light={solid:new T.ShaderMaterial(),
  u:{sun:{value:new T.Vector3().set(.71,.602,.367).normalize()}}};
const r=new Roadside(scene,w,light),before=w.solid.cells.size;
assert.equal(r.street.uniforms.sun,light.u.sun);
const maxSeparation=.18;

// Measure against the actual local polylines, including both approaches
// where Park divides into separate carriageways. The profiles only drive
// material response. The original centerline still drives the vehicles.
let stations=0,tally=0,largest=0;
for(const [name,line] of Object.entries(roads)){
  const vertical=['park','southbound','northbound'].includes(name);
  const street=vertical?'North Park Street':({
    johnson:'West Johnson Street',langdon:'Langdon Street',university:'University Avenue'
  })[name];
  const courses=w.roads.filter(([k,,,n])=>n===street&&(k===1||k===2));
  let worst=0;
  for(let i=1;i<line.length;i++){
    const [u,v]=line[i-1],[U,V]=line[i];
    assert(U>u);
    for(let j=0;j<U-u;j+=.125){
      const x=u+j,z=v+j/(U-u)*(V-v);
      const d=Math.min(...courses.map(t=>closest(t[4],vertical?z:x,vertical?x:z).dist));
      tally+=d*d;worst=Math.max(worst,d);stations++
    }
  }
  assert(worst<maxSeparation,name+' course misses roadway by '+worst+' m');
  largest=Math.max(largest,worst)
}
const count={},seen=new WeakSet(),retired=new WeakSet();
let disposals=0;
let frames=0,chunks=0,peak=0,depth=0,calls=0,bytes=0;
let unlit=0,maxLeaf=0,maxLeafOffset=0,maxPlate=0,maxCover=0;
const ids=new Set([0,3,37,46,...Object.values(finish)]);
function inspect(mesh,near){
  const g=mesh.geometry;
  assert.equal(mesh.material,r.street);
  assert(!retired.has(g));
  if(seen.has(g))return;
  g.addEventListener('dispose',()=>{
    assert(!retired.has(g),'dispose called twice for live curb geometry');
    retired.add(g);disposals++;
  });
  seen.add(g);chunks++;
  const {position:p,normal:n,tile,uv}=g.attributes;
  const strip=tile.array;
  for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite));
  const idx=g.index.array;
  for(let j=0;j<idx.length;j+=3){
    const a=strip[idx[j]];
    assert(a===strip[idx[j+1]]&&a===strip[idx[j+2]],'interpolated surface code');
  }
  for(let i=0;i<p.count;i++){
    const id=strip[i],leaf=id>=48&&id<=60;
    assert(ids.has(id)||leaf);
    const tag=leaf?'leaves':id;
    count[tag]=(count[tag]||0)+1;
    if(leaf||[finish.inlet,finish.grate,finish.square,finish.mend,finish.lid,finish.dome].includes(id))assert(near);
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i),h=y-w.altitude(x,z);
    if(!n.getX(i)&&!n.getY(i)&&!n.getZ(i))unlit++;
    if(leaf){
      const street=w.street.get(x,z).filter(([k,,mat,,path])=>[1,2].includes(k)&&mat!==4&&!w.overhead.has(path));
      const gap=Math.min(...street.map(t=>closest(t[4],x,z).dist-t[1]/2));
      const access=w.street.get(x,z).filter(t=>t[0]===5||t[0]===3);
      const cross=Math.min(...access.map(t=>closest(t[4],x,z).dist-t[1]/2));
      maxLeaf=Math.max(maxLeaf,h);
      maxLeafOffset=Math.max(maxLeafOffset,Math.abs(gap));
      assert(gap>-.62&&gap<.11,'leaf drifted off channel by '+gap+' at '+[x,z]);
      assert(cross>.024,'leaf across curb cut at '+[x,z]);
      assert(h>-.01&&h<.084,'leaf floating '+h+' m at '+[x,z])
    }
    if(id===finish.dome){
      assert(Math.abs(uv.getX(i))<.471&&Math.abs(uv.getY(i))<.313);
      assert(Math.abs(h-.025)<.0002);
      maxPlate=Math.max(maxPlate,h)
    }
    if(id===finish.lid||id===finish.mend||id===finish.square){
      const expected=id===finish.lid?.017:id===finish.mend?.009:.019;
      assert(Math.abs(h-expected)<.0002,'casting height at '+[x,z]);
      maxCover=Math.max(maxCover,h)
    }
  }
}
function survey(x,z,q){
  let steps=0;
  do{
    r.update(x,z,q);frames++;
    assert(++steps<50)
  }while(r.jobs.length);
  assert.equal(r.update(x,z,q),false);
  const buffers=new Set();
  let sum=0,shadow=0;
  for(const {mesh,fine} of r.active.values())if(mesh){
    inspect(mesh,fine);
    sum+=mesh.geometry.index.count/3;
    for(const m of mesh.children)shadow+=m.geometry.index.count/3;
    mesh.traverse(m=>{
      for(const a of [...Object.values(m.geometry.attributes),m.geometry.index])buffers.add(a.array.buffer)
    })
  }
  const mem=[...buffers].reduce((n,b)=>n+b.byteLength,0);
  calls=Math.max(calls,r.group.children.length);
  peak=Math.max(peak,sum);depth=Math.max(depth,shadow);bytes=Math.max(bytes,mem);
}
const views=[[-49,125],[-51,226],[102,144],[-51,412],[-67,544],[-483,102],
  [-732,405],[-1133,741],[-1029,64],[-859,37],[-1530,57],[77,415],[-224,418],[0,125]];

// Fast travel, all detail settings and incremental riding along both axes.
for(let q=0;q<3;q++)for(const [x,z] of views)survey(x,z,q);
for(let x=-493;x<319;x+=14.1)survey(x,413+x*.019,1);
for(let z=21;z<556;z+=10.7)survey(-51,z,0);
// Confirm the two turn bays identified by the OSM turn:lanes tags.
// Test the actual stencil vertices, including across the streamed tile
// boundary. Tips point west. Both approach markings clear the gutter.
survey(-52,418,2);
let clearance=Infinity;
for(const [a,b,u,v,turn] of [
  [-56.47,394.7,.091,.99585,1],[-47.75,435.1,.01995,-.9998,-1],
  [-48.06,450.7,.01995,-.9998,-1]
]){
  let left=Infinity,tip=0,n=0;
  for(const {mesh} of r.active.values())if(mesh){
    const {position:p,tile}=mesh.geometry.attributes;
    for(let i=0;i<p.count;i++){
      if(tile.getX(i)!==finish.ink)continue;
      const x=p.getX(i),z=p.getZ(i);
      const s=u*(x-a)+v*(z-b),t=turn*(-v*(x-a)+u*(z-b));
      if(Math.abs(s)>1.8||Math.abs(t)>1.05)continue;
      tip=Math.max(tip,t);left=Math.min(left,t);n++;
      assert(Math.abs(p.getY(i)-w.altitude(x,z)-.018)<.0001);
      if(t>.95)assert(x<a-.88);
      const streets=w.street.get(x,z).filter(q=>q[0]===1&&q[3]==='North Park Street');
      const gap=Math.max(...streets.map(q=>q[1]/2-closest(q[4],x,z).dist));
      clearance=Math.min(clearance,gap);
    }
  }
  assert(n>26&&tip>.98&&left>-.65&&left<-.634);
}
assert(clearance>.485);
const verifyReload=()=>{
  survey(102,136,2);
  return [...r.active].filter(([,m])=>m.mesh).map(([k,m])=>[
    k,m.mesh.geometry.attributes.position.array,m.mesh.geometry.attributes.tile.array
  ])
};
survey(0,-600,0);
const first=verifyReload();
survey(0,-600,0);
assert.deepEqual(first,verifyReload(),'tile regeneration changed leaf or lid placement');
survey(0,-600,0);
assert.equal(r.group.children.length,0);
assert(calls<30&&peak<29000&&depth<3600);
// The optional district sweep includes streets on the urban fringe,
// where a single position can have up to thirty occupied street cells.
if(process.argv.includes('--district')){
  for(let x=-2185;x<610;x+=77)for(let z=-366;z<1100;z+=77)survey(x,z,2);
  survey(0,-600,0);
  assert.equal(r.group.children.length,0);
  assert(calls<=30&&peak<29000&&depth<4000);
}
assert.equal(disposals,chunks);
assert.equal(w.solid.cells.size,before);
assert.equal(JSON.stringify(w.roads),shape);
assert.equal(unlit,0);
for(const f of Object.values(finish))assert(count[f]>0,'unexercised finish '+f);
assert(count.leaves>600);
console.log({stations,largest,rms:Math.sqrt(tally/stations),frames,chunks,
  maxLeaf,maxLeafOffset,maxPlate,maxCover,clearance,unlit,peak,depth,calls,bytes});
