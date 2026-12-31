import assert from 'node:assert/strict';
import {spectrum,inverseLine,LakeSpectrum} from '../src/wave-spectrum.js';

const a=new Float32Array(64);
a[6]=1;
inverseLine(a,0,2);
for(let i=0;i<32;i++){
  const angle=2*Math.PI*i*3/32;
  assert(Math.abs(a[2*i]-Math.cos(angle))<1e-6);
  assert(Math.abs(a[2*i+1]-Math.sin(angle))<1e-6)
}
const lake=new LakeSpectrum();
lake.update(2,false);
assert.equal(lake.u.chopMix.value,-1);
lake.update(2,true);
const before=lake.data.slice();
lake.update(2.01,true);
assert.deepEqual(before,lake.data);
lake.update(2.09,true);
for(let i=0;i<before.length;i+=4){
  assert.equal(before[i+2],lake.data[i]);
  assert.equal(before[i+3],lake.data[i+1])
}
const skip=new LakeSpectrum();
skip.update(2.09,true);
assert.deepEqual(skip.data,lake.data);
const start=performance.now();
let peak=0;
for(let j=0;j<180;j++){
  const values=spectrum(j*3);
  let energy=0,mean=0;
  for(const v of values){
    energy+=v*v;mean+=v;
    peak=Math.max(peak,Math.abs(v))
  }
  assert(Math.abs(mean)<.0001);
  assert(energy>.1&&energy<10)
}
assert(peak<.23);
console.log({peak,msPerTransform:(performance.now()-start)/180})
