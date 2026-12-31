import * as T from 'three';
import {strict as assert} from 'node:assert';
import {highlightSupport,keepHighlights} from '../src/highlights.js';
import {Light} from '../src/light.js';
import {readBlocker,writeBlocker} from '../src/penumbra.js';

const fake=(ext=true,four=true)=>({getContext:()=>({
  getExtension:()=>ext,
  getInternalformatParameter:()=>Int32Array.from(four?[4]:[2])
})});
const dual={single:true,multi:true,two:false},legacy={single:false,multi:false,two:false};
assert.deepEqual(highlightSupport(fake(),true),legacy);
assert.deepEqual(highlightSupport(fake(false),false),legacy);
assert.deepEqual(highlightSupport(fake(true,false),false),{single:true,multi:false,two:false});
assert.deepEqual(highlightSupport(fake(),false),dual);
assert(!keepHighlights(dual,1260,760,0,0));
assert(!keepHighlights(dual,2650,2000,4,2));
assert(!keepHighlights(dual,2940,1660,4,2));
assert(!keepHighlights(dual,2940,1660,2,2));
assert(keepHighlights({single:true,multi:true,two:true},2940,1660,2,2));
assert(!keepHighlights({single:true,multi:true,two:true},2650,2000,2,2));
assert(!keepHighlights({single:true,multi:false},1380,770,4,2));
assert(keepHighlights(dual,1920,1080,0,1));
assert(keepHighlights(dual,2560,1440,4,2));

const mock=new Light({},{userData:{}},0);
assert.equal(mock.target.texture.format,T.RedFormat);
for(const tier of [1,2]){
  mock.setQuality(tier);
  assert.equal(mock.target.texture.format,T.RGFormat);
  assert.equal(mock.target.texture.magFilter,T.NearestFilter);
  assert.equal(mock.target.texture.minFilter,T.NearestFilter);
}
assert(mock.depth.fragmentShader.includes(writeBlocker));
assert(mock.solid.fragmentShader.includes(readBlocker));
let worst=0;
for(const moving of [0,1]){
  for(let i=1;i<100000;i++){
    const segment=i/100000;
    const base=(segment+moving)*127.5;
    const red=Math.floor(base)/255;
    const green=Math.round((base%1)*255)/255;
    const recovery=red+green/255;
    assert.equal(recovery>=.5,moving===1);
    const z=recovery*2-moving;
    worst=Math.max(worst,269*Math.abs(z-segment))
  }
}
assert(worst<.00415);
console.log('Filtered HDR, fallback and shadow storage checked. Max blocker distance error',1000*worst,'mm.');

