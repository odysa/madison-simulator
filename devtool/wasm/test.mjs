import {gunzipSync} from 'node:zlib';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {Campus} from '../../src/geo.js';
import {verify,makeKernels} from './verify.mjs';
const get=path=>readFileSync(new URL(path,import.meta.url));
const data=name=>gunzipSync(get('../../public/world/'+name+'.gz'));
const height=data('height');
const w=new Campus(JSON.parse(data('campus')),new Int16Array(height.buffer,height.byteOffset,height.byteLength/2));
const modules={};
for(const name of ['scalar','simd']){
  const {instance}=await WebAssembly.instantiate(get('dist/'+name+'.wasm'));
  modules[name]=instance.exports;
}
const kit=makeKernels(w,modules);
const checks=verify(w,kit);
console.log(checks);
if(process.argv.includes('--full')){
  const {coverage}=await import('./coverage.mjs');
  const exhaustive=coverage(w,kit);
  console.log(exhaustive);
  mkdirSync(new URL('results/',import.meta.url),{recursive:true});
  writeFileSync(new URL('results/checks.json',import.meta.url),JSON.stringify({checks,exhaustive},null,2)+'\n');
}
