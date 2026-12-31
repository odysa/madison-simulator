// Measure live mesh memory and rebuild latency without a renderer.
// Run from the game root. BASE=../prior/src compares a second local copy
// against this revision. OUT=../foliage-qa saves the optional JSON report.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {Roadside} from '../src/roadside.js';
const data=n=>gunzipSync(readFileSync('public/world/'+n+'.gz'));
const raw=data('height');
const w=new Campus(JSON.parse(data('campus')),new Int16Array(raw.buffer,raw.byteOffset,raw.byteLength/2));
const args=[['v10',Roadside]];
if(process.env.BASE){
  const src=readFileSync(resolve(process.env.BASE,'roadside.js'),'utf8')
    .replaceAll("from './","from '"+new URL('../src/',import.meta.url).href)
    .replaceAll("from 'three'","from '"+import.meta.resolve("three")+"'");
  const baseline=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
  args.unshift(['v9',baseline.Roadside])
}
const places=[[-48,128],[102,144],[-6,403],[-51,412],[-67,544],[-51,226],[-732,405],[-1031,68]];
function b(C,q) {
 const r=new C(new T.Scene(),w,{solid:new T.ShaderMaterial(),u:{}});
 let peak=0,calls=0,mem=0;
 const jumps=[],ride=[],frames=[];
 const state=(x,z,arr)=>{
   const t=performance.now();
   do {r.update(x,z,q);} while(r.jobs.length);
   arr.push(performance.now()-t);
   const start=performance.now();
   for(let i=0;i<40;i++)r.update(x+.01*i,z,q);
   frames.push((performance.now()-start)/40);
   const buffers=new Set();let tris=0;
   for(const mesh of r.group.children){
     tris+=mesh.geometry.index.count/3;
     mesh.traverse(({geometry:g})=>{for(const a of [...Object.values(g.attributes),g.index])buffers.add(a.array.buffer)})
   }
   peak=Math.max(peak,tris);calls=Math.max(calls,r.group.children.length);
   mem=Math.max(mem,[...buffers].reduce((n,a)=>n+a.byteLength,0))
 };
 for(const p of places) state(...p,jumps);
 for(const z of [100,210,320]){
   state(-51,z,jumps);
   for(let i=1;i<14;i++)state(-51,z+7.52*i,ride)
 }
 state(-410,406,jumps);
 for(let i=1;i<=74;i++)state(-410+i*7.51,405.8+.133*i,ride);
 state(-39,127,jumps);
 for(let i=1;i<=29;i++)state(-39+i*7.51,126.4+.16*i,ride);
 return {peak,calls,mem,jumps,ride,frames}
}

// Alternate order to account for JIT warm-up and garbage collection.
for(const [,C] of args)b(C,1);
const table=[];
for(const q of [0,1,2]){
  const rows=Object.fromEntries(args.map(([name])=>[name,[]]));
  for(let i=0;i<3;i++)for(const [name,C] of args.reverse())rows[name].push(b(C,q));
  for(const [name,list] of Object.entries(rows)){
    const pct=(k,v)=>{
      const vals=list.flatMap(p=>p[k]).sort((a,b)=>a-b);
      return +vals[Math.floor(v*vals.length)].toFixed(4);
    };
    const {calls:draws,peak:tris,mem:bytes}=list[0];
    table.push({name,q,draws,tris,bytes,p50:pct('ride',.5),p95:pct('ride',.95),
      fixed:pct('frames',.5),teleport:pct('jumps',.5)});
    if(name==='v10'){
      assert(draws<=29&&tris<29_000&&bytes<2_220_000);
      if(rows.v9){
        assert(draws===rows.v9[0].calls);
        assert(tris<rows.v9[0].peak&&bytes<rows.v9[0].mem);
      }
    }
  }
}
console.table(table);
if(process.env.OUT)writeFileSync(resolve(process.env.OUT,'road-performance.json'),JSON.stringify(table,null,2));
