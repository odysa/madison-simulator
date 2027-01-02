// Recover only the damaged visitor stream, even after an HTTP 200.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {visitorPack} from '../scripts/visitor-packs.mjs';
import {loadVisitors,visitorTextures} from '../src/visitor-library.js';

const rig=readFileSync(new URL('../public/world/visitors.gz',import.meta.url));
const raw=gunzipSync(rig);
const real=globalThis.fetch;
const Image=globalThis.Image;
const rigPath='world/visitors.gz';
const crowdFiles=new Map(['f14','m04','m16','f07','m11','m07','m09','f09','f04','m20','m17','m06','f05'].map(id=>{
  const path='art/hero-avatars/'+id+'-low.glb';
  return [path,readFileSync(new URL('../public/'+path,import.meta.url))]
}));
let damagedImage=null;
class Picture{
  async decode(){
    const image=await real(this.src);
    const b=Buffer.from(await image.arrayBuffer());
    assert.equal(b.toString('ascii',8,12),'WEBP');
    if(damagedImage?.equals(b)){
      damagedImage=null;
      throw Error('WebP decode failed')
    }
    this.width=b.length
  }
}
try{
  globalThis.Image=Picture;
  for(const [compact,damaged] of [[true,'healthy'],[false,'healthy'],[false,'local'],[true,'wrong-id'],[true,'truncated'],[false,'gzip'],[true,'mesh'],[false,'index'],[true,'decode'],[false,'offline']]){
    const artPath='art/'+(compact?'compact/':'')+'visitors.bin';
    const art=visitorPack(compact);
    const offline=['local','offline','wrong-id'].includes(damaged);
    const ready=['healthy','local','truncated'].includes(damaged);
    const missing='art/hero-avatars/m09-low.glb';
    let attempts=0;
    const badRig=damaged==='gzip'||damaged==='mesh';
    const urls=[],counts=[0,0],keys=new Set(),crowdRequests=new Set();
    const local={
      [rigPath]:'data:application/octet-stream,local-models',
      [artPath]:'data:application/octet-stream,local-maps',
      ...Object.fromEntries(Array.from(crowdFiles.keys(),path=>[path,'data:model/gltf-binary,'+path]))
    };
    if(offline)globalThis.MENDOTA_FILES=local;
    else delete globalThis.MENDOTA_FILES;
    if(damaged==='decode'){
      const images=visitorTextures(await new Response(art).arrayBuffer());
      damagedImage=Buffer.from(await images.values().next().value.arrayBuffer())
    }
    globalThis.fetch=async (url,options)=>{
      const path=offline?Object.keys(local).find(key=>local[key]===url):url.split('?')[0].slice(2);
      urls.push(url);
      if(crowdFiles.has(path)){
        if(path===missing){
          attempts++;
          if(!ready){
            crowdRequests.add(path);
            if(damaged==='wrong-id')return new Response(crowdFiles.get('art/hero-avatars/m11-low.glb'));
            return new Response('Missing',{status:404})
          }
          if(damaged==='truncated'){
            if(attempts===1)return new Response(crowdFiles.get(path).subarray(0,500));
            assert.equal(options.cache,'reload')
          }
        }
        assert(!crowdRequests.has(path),'Unexpected compact avatar retry');
        crowdRequests.add(path);
        return new Response(crowdFiles.get(path))
      }
      assert(path===rigPath||path===artPath,url);
      if(!offline)keys.add(new URL(url,'https://example.org/game/').searchParams.get('v'));
      const i=path===rigPath?0:1;
      const attempt=counts[i]++;
      if(attempt)assert.equal(options.cache,'reload');
      if(!attempt){
        if(!i&&damaged==='gzip')return new Response(rig.subarray(0,1024));
        if(!i&&damaged==='mesh')return new Response(raw.subarray(0,raw.length-8));
        if(i&&damaged==='index')return new Response(art.subarray(0,art.length-9))
      }
      return new Response(i?art:damaged==='mesh'?raw:rig)
    };
    const people=await loadVisitors(compact);
    assert.equal(people.size,13);
    assert.equal(attempts,damaged==='truncated'?2:1);
    assert.deepEqual([...people.keys()],[...people.keys()].sort());
    assert.equal(damagedImage,null);
    assert.deepEqual(crowdRequests,new Set(crowdFiles.keys()));
    for(const [id,person] of people){
      assert(person.map.image.width>1024&&person.detail.image.width>1024);
      assert.equal(!!person.low,ready||id!=='m09');
      assert.equal(person.map.anisotropy,person.low?4:compact?1:2)
    }
    if(ready){
      assert.deepEqual(counts,[0,0]);
      assert.equal(urls.length,crowdFiles.size+attempts-1);
      if(offline)assert.deepEqual(new Set(urls),new Set([...crowdFiles.keys()].map(path=>local[path])));
      delete globalThis.MENDOTA_FILES;
      continue
    }
    assert.deepEqual(counts,[badRig?2:1,offline||badRig?1:2]);
    if(offline)assert.deepEqual(new Set(urls),new Set(Object.values(local)));
    else{
      assert.equal(keys.size,1);
      assert([...keys][0],'Both streams need a shared release key')
    }
  }
}finally{
  globalThis.fetch=real;
  if(Image)globalThis.Image=Image;
  else delete globalThis.Image;
  delete globalThis.MENDOTA_FILES
}
console.log('Visitor rig and texture downloads recovered separately, offline paths unchanged');
