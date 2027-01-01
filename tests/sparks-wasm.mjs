import assert from 'node:assert/strict';
import {pavement,nativeKernels} from '../src/walk-bridge.js';
import {FireworksShow,INSTANCE_FLOATS,MAX_INSTANCES} from '../src/fireworks.js';

assert(await pavement().ready);
const api=nativeKernels();
let frames=0,calls=0,total=0,peak=0,errors=0;
const wasm={...api,spark_trails(...args){calls++;return api.spark_trails(...args)}};
const broken={...api,spark_trails(...args){
  api.spark_trails(...args);errors++;throw Error('trap')
}};
const pos={x:42,y:4,z:31};
const snap=show=>Buffer.from(show.instances.buffer,0,show.activeCount*INSTANCE_FLOATS*4);
const pair=(sparks=wasm)=>[null,sparks].map(k=>new FireworksShow({seed:3495,sparks:k}));
function compare([ref,test],dt,night,reduce=false,outside=true){
  const a=ref.step(dt,night,pos,reduce,outside);
  const b=test.step(dt,night,pos,reduce,outside);
  assert.equal(a,b);
  if(!snap(ref).equals(snap(test))){
    const i=ref.instances.findIndex((x,i)=>!Object.is(x,test.instances[i]));
    assert.fail('frame '+frames+' lane '+i+' '+ref.instances[i]+' vs '+test.instances[i])
  }
  frames++;total+=a;peak=Math.max(peak,a)
}
for(let type=0;type<5;type++){
  const p=pair();
  for(const show of p){
    show.wasActive=true;show.nextLaunch=Infinity;
    show.spawnShell({type,fuse:1.4})
  }
  for(const t of [0,.02,.085,.1,.115,.24,.42,.64,.7,.8,.92,1.3,1.74,1.99,2.35,2.86,3.6]){
    for(const a of p)a.shells[0].age=t+a.shells[0].fuse;
    compare(p,0,.67)
  }
  api.memory.grow(1)
}
for(const reduce of [true,false]){
  const p=pair();
  for(let i=0;i<(process.argv.includes('--full')?7200:1050);i++){
    pos.y=i%23?4:0;
    pos.z=30+40*Math.sin(i*.002);
    compare(p,1/30,.35+.65*(i%77)/76,reduce)
  }
  compare(p,0,0,reduce);
  compare(p,.02,1,reduce);
  compare(p,.02,1,reduce,false)
}
for(const api of [broken,wasm]){
  const p=pair(api);
  for(const show of p){
    show.wasActive=true;show.nextLaunch=Infinity;
    for(let i=0;i<18;i++){
      const shell=show.spawnShell({type:1});
      shell.age=shell.fuse+1.38
    }
  }
  compare(p,0,1);
  compare(p,.02,1)
}
assert.equal(errors,1);assert(calls>1000);assert.equal(peak,MAX_INSTANCES);
console.log({frames,calls,total,peak,errors})
