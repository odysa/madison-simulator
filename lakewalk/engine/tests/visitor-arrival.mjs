// Recover only the damaged visitor stream, even after an HTTP 200.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {visitorPack} from '../scripts/visitor-packs.mjs';
import {loadVisitors} from '../src/visitor-library.js';

const rig=readFileSync(new URL('../public/world/visitors.gz',import.meta.url));
const raw=gunzipSync(rig);
const real=globalThis.fetch;
const Image=globalThis.Image;
const rigPath='world/visitors.gz';
let rejectImage=false;
class Picture{
  async decode(){
    if(rejectImage){rejectImage=false;throw Error('WebP decode failed')}
    const image=await real(this.src);
    const b=Buffer.from(await image.arrayBuffer());
    assert.equal(b.toString('ascii',8,12),'WEBP');
    this.width=b.length
  }
}
try{
  globalThis.Image=Picture;
  for(const [compact,damaged] of [[false,'gzip'],[true,'mesh'],[false,'index'],[true,'decode'],[false,'offline']]){
    const artPath='art/'+(compact?'compact/':'')+'visitors.bin';
    const art=visitorPack(compact);
    const offline=damaged==='offline';
    const badRig=damaged==='gzip'||damaged==='mesh';
    const urls=[],counts=[0,0],keys=new Set();
    const local={
      [rigPath]:'data:application/octet-stream,local-models',
      [artPath]:'data:application/octet-stream,local-maps'
    };
    if(offline)globalThis.MENDOTA_FILES=local;
    rejectImage=damaged==='decode';
    globalThis.fetch=async (url,options)=>{
      const path=offline?Object.keys(local).find(key=>local[key]===url):url.split('?')[0].slice(2);
      if(!offline)keys.add(new URL(url,'https://example.org/game/').searchParams.get('v'));
      assert(path===rigPath||path===artPath,url);
      urls.push(url);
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
    for(const person of people.values()){
      assert(person.map.image.width>1024&&person.detail.image.width>1024);
      assert.equal(person.map.anisotropy,compact?1:2)
    }
    assert.deepEqual(counts,[badRig?2:1,offline||badRig?1:2]);
    if(offline)assert.deepEqual(urls,Object.values(local));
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
