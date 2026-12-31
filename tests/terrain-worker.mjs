// Compare the production Rust worker path against the original sampler.
// Pass --full to check all campus grid cells and LODs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {Campus} from '../src/geo.js';
import {DistrictQueue} from '../src/district-client.js';
import {WorldStream} from '../src/stream.js';
import {terrainGeo} from '../src/ground.js';
import {terrainGeometry,scales,steps,specialTile} from '../src/terrain-geometry.js';

if(!isMainThread){
  globalThis.self={postMessage:(msg,buf)=>parentPort.postMessage(msg,buf)};
  await import('../src/district-worker.js');
  parentPort.on('message',data=>self.onmessage({data}))
}else await test();

async function test(){
  const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
  const h=read('height'),world=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
  const worker=new Worker(new URL(import.meta.url));
  const adapter={postMessage:msg=>worker.postMessage(msg),terminate:()=>worker.terminate()};
  worker.on('message',data=>adapter.onmessage({data}));
  worker.on('error',e=>adapter.onerror(e));
  const q=new DistrictQueue(world,{worker:adapter});
  const job=(x,z,lod)=>({kind:'g',x,z,lod});
  const equal=(a,b,label)=>assert.ok(Buffer.from(a.buffer).equals(Buffer.from(b.buffer)),label);
  let checked=0,empty=0,direct=0;
  try{
    // Missing the worker deadline must neither hold up nor reorder jobs.
    const first=job(256,256,0),original=[first];
    q.plan(original,2);
    assert.equal(q.terrainStats.requested,0); // no prefetch on arrival
    q.prefetchTerrain(original);
    assert.equal(q.take(original),first);
    assert.ok(!('terrain' in first));
    await q.terrainReady;
    const cells=[[256,256],[-3584,-1792],[-128,0],[-384,128],[768,128],[0,-128],[640,640],[-512,-512]];
    if(process.argv.includes('--full')){
      cells.length=0;
      const [west,north,east,south]=world.bounds;
      for(let x=west;x<east;x+=128)for(let z=north;z<south;z+=128)cells.push([x,z])
    }
    for(const [x,z] of cells){
      const jobs=steps.map((_,lod)=>job(x,z,lod));
      q.prefetchTerrain(jobs);
      q.plan(jobs,2);
      await q.terrainReady;
      for(let lod=0;lod<steps.length;lod++){
        const j=q.take(jobs);
        assert.equal(j.lod,lod);
        if(lod>1||specialTile(world,x,z)){
          assert.ok(!('terrain' in j));direct++;
          continue
        }
        assert.ok('terrain' in j);
        const a=terrainGeo(world,x,z,steps[lod],scales[lod]);
        const b=terrainGeometry(j.terrain);
        const label=[x,z,lod].join('/');
        assert.equal(!!a,!!b,label);
        if(!a){empty++;continue}
        assert.equal(a.userData.needsClip,b.userData.needsClip,label);
        for(const name of ['position','normal','uv'])equal(a.attributes[name].array,b.attributes[name].array,label+' '+name);
        equal(a.index.array,b.index.array,label+' index');
        a.dispose();b.dispose();checked++
      }
    }
    assert.equal(q.terrainStats.failed,0);
    assert.equal(q.terrainStats.used,checked+empty);
    assert.ok(checked&&empty&&direct);
    assert.equal(q.terrainStats.missed,1);
    console.log({checked,empty,direct})
  }finally{q.fallback()}

  // A predicted 16m step takes this active cell from 80m away to
  // 64m away, just inside the 72m high-detail threshold.
  const sent=[],idle=new DistrictQueue(world,{worker:{postMessage:m=>sent.push(m),terminate(){}}});
  const stream=Object.assign(Object.create(WorldStream.prototype),{
    walk:{update(){}},shopX:184,shopZ:300,lastX:176,lastZ:300,quality:1,
    queue:idle,active:new Map([['g2_2',{lod:1}]])
  });
  sent.length=0;
  idle.terrainEnabled=false;
  stream.schedule(184,300);
  assert.equal(sent.length,0);
  idle.terrainEnabled=true;
  stream.schedule(184,300);
  stream.schedule(185,300);
  assert.deepEqual(sent,[{terrain:[{x:256,z:256,lod:0}]}]);
  idle.fallback();

  // A failed terrain module must leave the district queue usable.
  const mock={postMessage(){},terminate(){}},fallback=new DistrictQueue(world,{worker:mock});
  const jobs=[job(256,256,1),{kind:'b',items:[],lod:1}];
  fallback.prefetchTerrain(jobs);
  fallback.plan(jobs,1);
  fallback.prefetchTerrain([job(384,256,0)]);
  assert.equal(fallback.terrainStats.requested,1);
  mock.onmessage({data:{terrain:null}});
  await fallback.terrainReady;
  assert.equal(fallback.terrainEnabled,false);
  assert.ok(!('terrain' in fallback.take(jobs)));
  mock.onmessage({data:{packet:null,bytes:0}});
  assert.equal(fallback.take(jobs).packet,null);
  fallback.fallback()
}
