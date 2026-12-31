import {doors} from './candidate/src/landmark-corridor-kit.js';import {Batch} from './candidate/src/mesh.js';
import fs from 'node:fs';import assert from 'node:assert/strict';
for(const f of JSON.parse(fs.readFileSync('active.json'))){
 const code=fs.readFileSync('stage/dist/assets/'+f,'utf8');
 assert.equal(code.split('a>0&&e.panel(i+.481,n+1.16,r+.053,.022,2.32,1315858)').length,2);
 assert(!code.includes('i+a*.479,n+1.16,r+.047'));
}
for(let pairs=1;pairs<=6;pairs++){
 const m=new Batch(),record=[];
 const orig=m.panel.bind(m);m.panel=(...args)=>{if(args[5]===0x141412)record.push(args);orig(...args)};
 doors(m,0,0,0,pairs);assert.equal(record.length,pairs);
 for(let i=0;i<pairs;i++){
  const [x,y,z,w,h]=record[i];
  assert(Math.abs(x-(i-(pairs-1)/2)*1.924)<1e-6);
  assert(w===.022&&h===2.32&&z>.045+.002&&z<.056)
 }
}
console.log('Door joints centered, 1–6 pairs. Checked all three runtime assets.');
