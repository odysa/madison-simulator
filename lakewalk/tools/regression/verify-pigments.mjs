// The release adapter and editable renderer must roll off the same diffuse
// pigments. Keep these curves before lighting so emission stays unrestricted.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => readFileSync(new URL('../../'+name,import.meta.url),'utf8');
const surface=read('engine/src/native-surface.js');
const details=read('engine/src/native-details.js');
const programs=JSON.parse(read('tools/console/active.json')).filter(f=>!f.startsWith('district-worker-'));
assert.equal(programs.length,2);
for(const [source,start,end] of [
  [surface,'    color*=.769+.35*grain;', '      rough=.69;'],
  [surface,'    if(k==3||k==4||k==21){\n      let peak=', '\n  }else if(k==5){'],
  [details,'  let dryDye=', '(1.-.183*frame.climate.y);']
]){
  const i=source.indexOf(start),j=source.indexOf(end,i);
  assert(i>=0&&j>i,start);
  const block=source.slice(i,j+end.length*(source===details));
  for(const program of programs)assert(read('dist/assets/'+program).includes(block),program+' '+start);
}
for(const [knee,width] of [[.88,.076],[.818,.148]]){
  let prev=0;
  for(let i=0;i<=4000;i++){
    const p=i/1000,x=Math.max(0,p-knee);
    const out=p*(1-x*x/((width+x)*Math.max(.001,p)));
    assert(out>=prev&&out<=p&&out<knee+width);
    if(p<=knee)assert.equal(out,p);
    prev=out;
  }
}
