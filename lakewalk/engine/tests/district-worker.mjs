// Compare every vertex from the moving camera's districts with the direct
// builder. The worker uses real transfers and never borrows the live index.
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {WorldStream} from '../src/stream.js';
import {DistrictQueue} from '../src/district-client.js';
import {updateCanopy} from '../src/near-canopy.js';

if(!isMainThread){
  globalThis.self={postMessage:(msg,buf)=>parentPort.postMessage(msg,buf)};
  await import('../src/district-worker.js');
  parentPort.on('message',data=>self.onmessage({data}))
}else await test();

async function test(){
  const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
  const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
  const worker=new Worker(new URL(import.meta.url));
  const adapter={postMessage:msg=>worker.postMessage(msg),terminate:()=>worker.terminate()};
  worker.on('message',data=>adapter.onmessage({data}));
  const queue=new DistrictQueue(w,{worker:adapter});
  const mode=+(process.env.Q||1);
  const l={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{highQuality:{value:mode}}};
  const stream=new WorldStream(new T.Scene(),w,l,mode,queue);
  const direct=new WorldStream(new T.Scene(),w,l,mode);
  const cam=new T.PerspectiveCamera(64,1.77,.065,11200);
  let bytes=0,regions=0;
  const memory=(a,b,label)=>{
    assert.equal(a.length,b.length,label);
    assert.equal(Buffer.compare(Buffer.from(a.buffer,a.byteOffset,a.byteLength),Buffer.from(b.buffer,b.byteOffset,b.byteLength)),0,label);
    bytes+=a.byteLength
  };
  const check=(a,b,id)=>{
    assert.equal(!!a,!!b,id);
    if(!a)return;
    assert.equal(a.children.length,b.children.length,id);
    assert.equal(a.layers.mask,b.layers.mask,id);
    if(a.geometry){
      const x=a.geometry,y=b.geometry;
      assert.equal(a.material,b.material,id);
      memory(x.index.array,y.index.array,id+' index');
      for(const [name,attr] of Object.entries(y.attributes)){
        if(name==='opening')continue;
        memory(x.attributes[name].array,attr.array,id+' '+name)
      }
      assert.deepEqual(x.boundingSphere,y.boundingSphere,id+' radius');
      if(a.isInstancedMesh){
        assert.equal(a.count,b.count);
        memory(a.instanceMatrix.array,b.instanceMatrix.array,id+' pose');
        memory(a.instanceColor.array,b.instanceColor.array,id+' shade')
      }
    }
    for(let i=0;i<a.children.length;i++)check(a.children[i],b.children[i],id)
  };
  try{
    for(const [x,z,yaw] of [[41,29,359],[-196,-13,279],[-690,-100,281],[120,218,11],[349,238,173],[461,242,258],
      [762,244,91],[796,214,47],[783,285,137],[345,459,91],[349,555,163],[335,623,91],[505,802,46]]){
      cam.position.set(x,w.floor(x,z)+1.7,z);
      cam.rotation.set(-.07,-yaw*Math.PI/180,0,'YXZ');
      cam.updateMatrixWorld();
      stream.schedule(x,z,cam);
      const jobs=stream.jobs.filter(j=>j.lod<2&&j.kind!=='g').slice(0,8);
      queue.plan(jobs,mode);
      while(jobs.length){
        const j=queue.take(jobs);
        if(!j){await queue.completion;continue}
        assert('packet' in j,'Worker unavailable for '+j.id);
        const {packet,...initial}=j;
        stream.build(j);direct.build(initial);
        regions++
      }
      for(const s of [stream,direct])updateCanopy(s.active,x,z,mode,cam);
      for(const [id,m] of stream.active)check(m.node,direct.active.get(id).node,id);
      stream.clear();direct.clear()
    }
    const j={kind:'t',lod:1,items:w.trees.slice(3,5)};
    queue.plan([j],mode);
    queue.plan([],mode);
    await queue.completion;
    assert.equal(queue.ready.size,0);
    assert.equal(queue.discarded,1);
    assert.equal(queue.finished,regions);
    queue.plan([j],mode);
    queue.fallback();
    assert.equal(queue.take([j]),j);
    assert.equal(queue.worker,null);
    console.log({regions,checkedMiB:Math.round(bytes/1048576),lateRepliesDiscarded:queue.discarded})
  }finally{queue.fallback()}
}
