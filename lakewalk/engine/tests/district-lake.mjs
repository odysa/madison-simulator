// Exercise transfers to and from the same worker used for nearby
// districts. Compare mesh, vertex normals and water textures byte for byte.
import {Worker,isMainThread,parentPort} from 'node:worker_threads';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {DistrictQueue} from '../src/district-client.js';
import {Weather} from '../src/weather.js';

if(!isMainThread){
  globalThis.self={postMessage:(msg,buf)=>parentPort.postMessage(msg,buf)};
  await import('../src/district-worker.js');
  parentPort.on('message',data=>self.onmessage({data}))
}else await test();

async function test(){
  const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
  const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2),read('backdrop'));
  const worker=new Worker(new URL(import.meta.url));
  const adapter={postMessage:msg=>worker.postMessage(msg),terminate:()=>worker.terminate()};
  worker.on('message',data=>adapter.onmessage({data}));
  const queue=new DistrictQueue(w,{worker:adapter});
  let bytes=0;
  function same(array,other,key){
    assert.equal(array.constructor,other.constructor);
    assert.equal(array.byteLength,other.byteLength);
    assert(!Buffer.compare(Buffer.from(array.buffer,array.byteOffset,array.byteLength),
      Buffer.from(other.buffer,other.byteOffset,other.byteLength)),key);
    bytes+=array.byteLength
  }
  try{
    for(const compact of [true,false]){
      const light={compact,u:{reflectionSky:{},sun:{value:new T.Vector3(.65,.6,.46)}},plants:{uniforms:{trees:{value:null}}}};
      const pending=queue.prepareLake(w,compact);
      const sync=new Weather(new T.Scene(),w,light);
      const packet=await pending;
      assert(packet?.geometry);
      const transferred=new Weather(new T.Scene(),w,light,packet);
      const a=sync.horizon.geometry,b=transferred.horizon.geometry;
      for(const [key,v] of Object.entries(a.attributes)){
        const z=b.attributes[key];
        assert.equal(v.normalized,z.normalized);
        assert.equal(v.itemSize,z.itemSize);
        same(v.array,z.array,key)
      }
      same(a.index.array,b.index.array,'indices');
      assert(a.boundingSphere.equals(b.boundingSphere));
      const materials=['slopes','focusField','lakeBed'];
      for(const key of materials){
        const first=sync.waterUniforms[key].value,other=transferred.waterUniforms[key].value;
        for(const setting of ['format','minFilter','magFilter','wrapT','wrapS','generateMipmaps','anisotropy'])
          assert.equal(first[setting],other[setting],key);
        assert.equal(first.image.width,other.image.width);
        same(first.image.data,other.image.data,key)
      }
      assert.equal(transferred.waterUniforms.lakeBed.value.image.data,packet.bed);
      assert.equal(transferred.horizon.geometry,packet.geometry);
      assert(w.backdrop.byteLength>213*225&&w.treesGrid.get(0,0).length>0);
    }
    // The worker remains usable for a stream job. An immediate worker error
    // mid-setup also has to unblock the ordinary main-thread fallback.
    const job={kind:'t',lod:1,items:w.trees.slice(3,6)};
    queue.plan([job],1);
    await queue.completion;
    assert.equal(queue.take([job]),job);
    assert(job.packet);
    const mock={postMessage(){},terminate(){}};
    const other=new DistrictQueue(w,{worker:mock});
    const pending=other.prepareLake(w,true);
    mock.onerror({});
    assert.equal(await pending,undefined);
    assert.equal(other.worker,null);
    console.log({bytes,compact:true,desktop:true,stream:true,fallback:true});
  }finally{queue.fallback()}
}
