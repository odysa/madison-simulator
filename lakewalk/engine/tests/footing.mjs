import assert from 'node:assert/strict';
import {footing,contactBuffer} from '../src/audio.js';
const world={deck:x=>x===2,onLawn:x=>x!==0};
assert.equal(footing(world,0,0,false),'stone');
assert.equal(footing(world,1,0,false),'grass');
assert.equal(footing(world,2,0,false),'boards');
assert.equal(footing(world,2,0,true),'stone');
const ctx={sampleRate:44100,createBuffer:(_,n)=>{const samples=new Float32Array(n);return {getChannelData:()=>samples}}};
for(const kind of ['grass','boards']){
 const samples=contactBuffer(ctx,kind).getChannelData(0);
 const rms=a=>Math.sqrt(a.reduce((v,x)=>v+x*x,0)/a.length);
 assert(rms(samples.slice(0,500))>10*rms(samples.slice(-500)));
 assert(samples.every(v=>Math.abs(v)<=1));
}
console.log('Ground classification and contact envelopes passed');
