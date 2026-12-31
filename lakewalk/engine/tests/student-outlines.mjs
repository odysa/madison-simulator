// Run with node tests/student-outlines.mjs. A facade can draw normally
// even when a setback doubles back through the roof above it.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {students} from '../src/street-students.js';

const {buildings}=JSON.parse(gunzipSync(readFileSync(new URL('../public/world/campus.gz',import.meta.url))));
const eps=1e-6;
const turn=([x,z],[u,v],[a,b])=>Math.sign((u-x)*(b-z)-(v-z)*(a-x));
const apart=(a,b,c,d)=>Math.max(a,b)<Math.min(c,d)-eps||Math.max(c,d)<Math.min(a,b)-eps;
function simple(p,id){
  assert.ok(p.length>=6&&p.length%2===0&&p.every(Number.isFinite),id);
  const verts=Array.from({length:p.length/2},(_,i)=>p.slice(i*2,i*2+2));
  const edges=verts.map((v,i)=>[verts.at(i-1),v]);
  let twiceArea=0;
  for(const [i,[a,b]] of edges.entries()){
    assert.ok(Math.hypot(b[0]-a[0],b[1]-a[1])>.012,`${id} collapsed edge ${i}`);
    twiceArea+=a[0]*b[1]-a[1]*b[0];
    for(let j=i+2;j<edges.length;j++){
      if(!i&&j===edges.length-1)continue;
      const [c,d]=edges[j];
      if(apart(a[0],b[0],c[0],d[0])||apart(a[1],b[1],c[1],d[1]))continue;
      assert.ok(turn(a,b,c)*turn(a,b,d)>0||turn(c,d,a)*turn(c,d,b)>0,`${id} edges ${i} and ${j} intersect`);
    }
  }
  assert.ok(twiceArea>0,`${id} winding`);
  return edges;
}
function intervals(edges,z){
  const xs=[];
  for(const [[x,a],[u,b]] of edges)if((a>z)!==(b>z))xs.push(x+(u-x)*(z-a)/(b-a));
  xs.sort((a,b)=>a-b);
  assert.equal(xs.length%2,0);
  return Array.from({length:xs.length/2},(_,j)=>xs.slice(j*2,j*2+2));
}
const podiums=new Set([603742823,245021126]); // Waterfront and Lark share a slab with the tower.
let pieces=0,sections=0;
for(const [id,model] of students){
  if(!model.masses)continue;
  const b=buildings.find(b=>b[0]===id);
  const footprint=simple(b[6][0],id);
  const parts=model.masses(b).map(([p,h])=>({edges:simple(p,id),h}));
  pieces+=parts.length;
  const zs=[...new Set([...footprint,...parts.flatMap(p=>p.edges)].map(([,v])=>v[1]))].sort((a,b)=>a-b);
  for(let i=1;i<zs.length;i++)for(const f of [.25,.75]){
    const z=zs[i-1]+f*(zs[i]-zs[i-1]),union=[];
    for(const [x,x1] of parts.flatMap(p=>intervals(p.edges,z)).sort((a,b)=>a[0]-b[0])){
      const end=union.at(-1);
      if(!end||x>end[1]+eps)union.push([x,x1]);
      else{
        assert.ok(podiums.has(id)||end[1]-x<=eps,`${id} overlaps at ${z}`);
        end[1]=Math.max(end[1],x1);
      }
    }
    const target=intervals(footprint,z).flat(),got=union.flat();
    assert.ok(target.length===got.length&&target.every((x,j)=>Math.abs(x-got[j])<eps),`${id} gap or overhang at ${z}`);
    sections++;
  }
  const roof=(x,z)=>Math.max(...parts.filter(p=>intervals(p.edges,z).some(([a,b])=>x>a&&x<b)).map(p=>p.h));
  if(id===360724943){assert.equal(roof(-219,432),19.1);assert.equal(roof(-226,439),b[4])}
  if(id===159530353){assert.equal(roof(-519,805),10.95);assert.equal(roof(-519,800),b[4])}
}
assert.equal(pieces,10);
console.log(`${pieces} apartment volumes cover ${sections} sections of their original footprints`);
