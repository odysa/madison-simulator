import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rendererOption} from '#madison/bootstrap/settings/renderer-option.js';

for(const value of [null,'webgpu','webgl2','','webgl','hybrid','WebGPU','webgl2&renderer=webgpu']){
  const url=new URL('https://example.org/?quality=high'+(value===null?'':'&renderer='+value)+'#view');
  const expected=['webgl2','webgpu'].includes(value)?value:null;
  let count=0;
  assert.equal(rendererOption(url,()=>count++),expected);
  assert.equal(count,Number(value!==expected));
  assert.equal(url.searchParams.get('renderer'),expected);
  assert.equal(url.searchParams.get('quality'),'high');
  assert.equal(url.hash,'#view')
}
for(const name of ['lab/route','benchmark/compare']){
  const html=readFileSync(new URL('../devtool/'+name+'.html',import.meta.url),'utf8');
  assert.deepEqual([...html.matchAll(/href="\?renderer=([^"]+)"/g)].map(x=>x[1]).sort(),['webgl2','webgpu'])
}
