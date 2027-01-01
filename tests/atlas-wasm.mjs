import assert from 'node:assert/strict';
import {atlasAlpha,atlasKernel} from '../src/atlas-kernel.js';
const kernel=atlasKernel();
assert(kernel);
const src=new Uint8ClampedArray(256*256*4+12);
for(let i=0;i<src.length;i+=4){
  const c=i>>2&255;
  src.set([c,255-c,c*13&255,i>>10&255],i)
}
const ref=src.slice();
atlasAlpha(ref,null);
let pages=0;
for(const api of [kernel,{page:kernel.page,api:{atlas_alpha(n){
  if(++pages>1)throw Error('second page failed');
  kernel.api.atlas_alpha(n)
}}}]){
  const actual=src.slice();
  atlasAlpha(actual,api);
  assert.deepEqual(actual,ref)
}
assert.equal(pages,2);
console.log('Exact alpha for 65,536 byte pairs, a short tail and mid-layer fallback');
