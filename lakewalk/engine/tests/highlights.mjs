import * as T from 'three';
import {strict as assert} from 'node:assert';
import {highlightSupport,keepHighlights} from '../src/highlights.js';
import {Light} from '../src/light.js';

const fake=(ext=true,four=true)=>({getContext:()=>({
  getExtension:()=>ext,
  getInternalformatParameter:()=>Int32Array.from(four?[4]:[2])
})});
const dual={single:true,multi:true},legacy={single:false,multi:false};
assert.deepEqual(highlightSupport(fake(),true),dual);
assert.deepEqual(highlightSupport(fake(false),false),legacy);
assert.deepEqual(highlightSupport(fake(true,false),false),{single:true,multi:false});
assert.deepEqual(highlightSupport(fake(),false),dual);
assert(!keepHighlights(dual,1260,760,0,0));
assert(!keepHighlights(dual,2650,2000,4,2));
assert(keepHighlights(dual,3840,2160,0,2));
assert(!keepHighlights({single:true,multi:false},1380,770,4,2));
assert(keepHighlights(dual,1920,1080,0,1));
assert(keepHighlights(dual,2560,1440,4,2));

const mock=new Light({},{userData:{}},0);
assert.equal(mock.target.texture.format,T.RedFormat);
const {cascadeTile,texel,shadows}=mock.u;
const small=[[0,0,512],[512,0,512],[0,512,512],[512,512,512]];
const high=[[0,0,768],[0,768,768],[768,0,1024],[1792,0,1536]];
const fallback=[[0,0,768],[768,0,768],[0,768,768],[768,768,768]];
for(const [tier,cap,width,height,tiles] of [
  [2,undefined,3328,1536,high],[0,4096,1024,1024,small],
  [2,3327,1536,1536,fallback],[1,4096,1024,1024,small],[2,3328,3328,1536,high]
]){
  if(cap)mock.renderer.capabilities={maxTextureSize:cap};
  mock.setQuality(tier);
  assert.equal(mock.target.width,width);
  assert.equal(mock.target.height,height);
  assert.equal(shadows.value,mock.target.depthTexture);
  assert.equal(shadows.value.image.width,width);
  assert.equal(shadows.value.image.height,height);
  assert.deepEqual(texel.value.toArray(),[1/width,1/height]);
  assert.deepEqual(cascadeTile.value.map(t=>t.toArray()),tiles);
  assert.equal(mock.target.texture.format,T.RedFormat);
  assert.equal(mock.target.depthTexture.compareFunction,T.LessEqualCompare);
  assert.equal(mock.target.depthTexture.minFilter,T.LinearFilter);
  assert.equal(mock.target.depthTexture.type,T.UnsignedIntType);
  assert.equal(mock.target.texture.magFilter,T.NearestFilter);
  assert.equal(mock.target.texture.minFilter,T.NearestFilter);
}
assert.equal(mock.depth.colorWrite,false);
assert(!mock.solid.fragmentShader.includes('sampler2D blockers'));
assert(!mock.depth.fragmentShader.includes('texture('));
console.log('Filtered HDR, fallback and hardware depth comparison checked.');
