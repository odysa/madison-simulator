// CPU costs of architecture and canopy streaming, isolated from browser
// tile painting, GPU uploads and rendering. Pass --full for a 2 km trip.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from 'three';
import {Campus} from '../src/geo.js';
import {WorldStream} from '../src/stream.js';
const read=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const h=read('height'),w=new Campus(JSON.parse(read('campus')),new Int16Array(h.buffer,h.byteOffset,h.length/2));
const q=+(process.env.Q||1),scene=new T.Scene(),cam=new T.PerspectiveCamera(64,1.63,.065,11200);
const l={solid:new T.ShaderMaterial(),plants:new T.ShaderMaterial(),u:{highQuality:{value:q}}};
const stream=new WorldStream(scene,w,l,q);
const view=(x,z,yaw)=>{
  cam.position.set(x,w.floor(x,z)+1.7,z);
  cam.rotation.set(-.06,-Math.PI*yaw/180,0,'YXZ');
  cam.updateMatrixWorld();
  stream.schedule(x,z,cam);
  stream.jobs=stream.jobs.filter(j=>j.kind!=='g');
  stream.step(x,z,true,cam)
};
const build=stream.build;
let stats={};
stream.build=function(j){
  const start=performance.now();
  build.call(this,j);
  const elapsed=performance.now()-start;
  (stats[j.kind+j.lod]??=[]).push({id:j.id,elapsed})
};
const report=key=>{
  const out={};
  for(const [type,lst] of Object.entries(stats)){
    const t=lst.map(j=>j.elapsed).sort((a,b)=>a-b);
    const max=lst.find(j=>j.elapsed===t.at(-1));
    out[type]=[t.length,Math.round(t.reduce((a,b)=>a+b)),+t[Math.floor(.95*t.length)].toFixed(1),+max.elapsed.toFixed(1),max.id]
  }
  console.log(key,JSON.stringify(out),Math.round(process.memoryUsage().arrayBuffers/1048576)+' MiB');
  stats={}
};
view(45,28,300);
report('first');
const full=process.argv.includes('--full');
for(const dir of [1,-1]){
  const start=performance.now(),N=full?64:19,steps=[];
  for(let j=0;j<N;j++){
    const i=dir>0?j+1:N-1-j;
    const now=performance.now();
    view(45-i*16,28-.205*i*16,dir===1?281:101);
    steps.push(performance.now()-now)
  }
  console.log('Schedule + rebuild ms',Math.round(performance.now()-start),'max',Math.round(Math.max(...steps)));
  report(dir===1?'outbound':'return')
}
stream.clear();
assert.equal(stream.active.size,0);
assert.equal(stream.forests.size,0);
