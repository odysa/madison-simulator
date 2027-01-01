// Compare the actual worker contract, including the double-precision root
// positions used to attach individual leaves to each low branch.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Campus,Grid} from '../src/geo.js';
import {districtPacket} from '../src/district-packets.js';
import {pavement,nativeKernels} from '../src/walk-bridge.js';
import {districtKernels,terrainPacketBuilder} from '../src/terrain-kernel.js';
const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
assert(await pavement().ready);
const client=nativeKernels('sprays'),worker=districtKernels(),grid=new Grid(48);
for(const t of w.trees)grid.insert(t,t[0],t[1]);
const cells=[...grid.cells.values()];
const sample=[
  ...[t=>!t[3],t=>t[3],t=>t.crownScale,t=>t.shore,t=>t.outerTipsOnly].map(fn=>w.trees.filter(fn).slice(0,3)).filter(a=>a.length),
  ...cells.filter(a=>a.length>=5).slice(0,5),
  ...cells.filter(a=>a.some(t=>t.shore)).slice(0,6)
];
const full=process.argv.includes('--full'),groups=full?cells:sample;
let limbs=0,budTraps=0,calls=0,bark=0,trees=0,vertices=0,wood=0,tips=0,traps=0,barkTraps=0;
const track=api=>({...api,bud_grow(count,seed){
  limbs++;return api.bud_grow(count,seed)
},spray_near(slope){
  const ptr=api.spray_near(slope);
  if(calls++===0)api.memory.grow(1);
  return ptr
},bark_mesh(n){
  const ptr=api.bark_mesh(n);
  if(bark++===0)api.memory.grow(1);
  return ptr
}});
const apis=[track(client),track(worker)];
const fetchTile=terrainPacketBuilder(w,worker);
function run(items,quality,api){
  const transfer=[];
  const packet=districtPacket({items,quality,kind:'t',lod:0},w,transfer,api,true,fetchTile.refresh);
  fetchTile.refresh();
  return {packet,transfer}
}
function compare(a,b,label){
  assert.equal(a.transfer.length,b.transfer.length,label);
  for(const [i,buf] of a.transfer.entries()){
    const x=Buffer.from(buf),y=Buffer.from(b.transfer[i]);
    if(!x.equals(y)){
      const k=x.findIndex((v,j)=>v!==y[j]);
      throw Error('Mismatch '+[label,i,k,x[k],y[k],x.length,y.length].join('/'))
    }
  }
  assert.deepEqual(a.packet.sections.map(s=>s.meshes.map(m=>[m.data.center,m.data.radius])),
    b.packet.sections.map(s=>s.meshes.map(m=>[m.data.center,m.data.radius])),label)
}
for(const [i,items] of groups.entries())for(const q of full?[1]:[0,1]){
  const ref=run(items,q,null),test=run(items,q,apis[i%2]);
  compare(ref,test,[i,q,items[0][0],items[0][1]]);
  if(!full&&i<4){
    // The third arm fails after two successful batches. Starting again
    // from seed zero would reshuffle all the lower branches.
    let branch=0;
    const interrupted={...worker,bud_grow(count,seed){
      if(++branch===3){budTraps++;worker.memory.grow(1);throw Error('interrupted limb')}
      return worker.bud_grow(count,seed)
    }};
    compare(ref,run(items,q,interrupted),'bud trap'+i);
    const failed={...worker,spray_near(){traps++;worker.memory.grow(1);throw Error('trap')}};
    compare(ref,run(items,q,failed),'trap'+i);
    const broken={...worker,bark_mesh(){barkTraps++;worker.memory.grow(1);throw Error('trap')}};
    compare(ref,run(items,q,broken),'bark trap'+i)
  }
  trees+=items.length;
  for(const s of test.packet.sections){
    for(const m of s.meshes){
      if(m.plant)vertices+=m.attr[0][1].length/3;
      else wood+=m.attr[0][1].length/3
    }
    for(const tree of s.trees)tips+=tree.data.length
  }
  if(full&&i%500===0)console.log(i,groups.length,trees,vertices)
}
assert(limbs>0);assert(full||budTraps>0);assert(calls>=groups.length);assert(bark>groups.length/2);assert(full||traps&&barkTraps);
console.log({limbs,budTraps,trees,vertices,wood,calls,bark,traps,barkTraps,tipDoubles:tips});
