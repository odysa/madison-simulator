// Replay all eight stored service patterns and compare the exact velocity,
// time and interpolation at the start, middle and end of each sampled leg.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {network} from '../src/bus-net.js';
import {readPlan,drive,driven} from '../src/bus-plan.js';
import {nativeKernels,pavement} from '../src/walk-bridge.js';
import {dayKinds} from '../src/bus-clock.js';

const load=id=>gunzipSync(readFileSync(new URL('../public/world/'+id+'.gz',import.meta.url)));
const net=network(...['bus-lines','bus-times'].map(k=>JSON.parse(load(k))));
assert(await pavement().ready);
const api=nativeKernels('bus');
let profiles=0,points=0,calls=0,traps=0;
const tracked={...api,drive_profile(...args){
  const p=api.drive_profile(...args);
  if(++calls%2017===1)api.memory.grow(1);
  return p
}};
const full=process.argv.includes('--full');
const equal=(a,b)=>{
  for(const name of ['n','a','h','f'])assert.equal(a[name],b[name]);
  for(const name of ['T','V']){
    const bytes=t=>Buffer.from(t.buffer,t.byteOffset,t.byteLength);
    assert.notEqual(b[name].buffer,api.memory.buffer);
    if(!bytes(a[name]).equals(bytes(b[name])))assert.deepEqual(a[name],b[name])
  }
};
const lines=new Set();
let all=0;
for(const kind of Object.keys(dayKinds)){
  const {duties}=readPlan(load('bus-'+kind),net);
  for(const d of duties)for(const {t,s,v,from,to,line} of d.legs)for(let i=from;i<to-1;i++){
    if(s[i+1]===s[i])continue;
    if(++all%233&&!full)continue;
    const dt=t[i+1]-t[i];
    const build=wasm=>drive(line,s[i],v[i],s[i+1],v[i+1],dt,wasm);
    const b=build(tracked),a=build(null);
    equal(a,b);
    if(profiles%11===0)for(const time of [0,.49*dt,dt])assert.deepEqual(driven(a,time),driven(b,time));
    points+=a.n+1;profiles++;lines.add(line)
  }
}
assert.equal(calls,profiles);assert(profiles>1000);
const line=net.lines[0],build=api=>drive(line,12,3,150,5,50,api);
for(const name of ['drive_limits','drive_profile']){
  const error={...api,[name](){traps++;api.memory.grow(1);throw Error('trap')}};
  equal(build(null),build(error));equal(build(null),build(error))
}
assert.equal(traps,2);
const before=calls;
equal(drive(line,0,1,18000,3,4000,null),drive(line,0,1,18000,3,4000,tracked));
assert.equal(calls,before);
console.log({profiles,all,points,calls,traps,lines:lines.size});
