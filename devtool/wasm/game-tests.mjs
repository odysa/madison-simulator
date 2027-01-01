// Run the repository's existing browser checks on the isolated server.
// Never point them at an unrelated running checkout.
import {serve} from './live.mjs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const cwd=fileURLToPath(new URL('../../',import.meta.url));
const out=fileURLToPath(new URL('results/game/',import.meta.url));
mkdirSync(out,{recursive:true});
const {url,server}=await serve();
try{
  for(const name of ['ray-stream','ray-motion']){
    if(process.argv.length>2&&!process.argv.slice(2).includes(name))continue;
    const args=['tests/'+name+'.mjs'];
    const mode=process.env.MODE||'bvh';
    assert(['bvh','auto','simd','scalar','off'].includes(mode));
    const expected=mode==='off'?'js':mode==='scalar'?'scalar':'simd';
    const env={...process.env,EXPECT_BVH:expected,OUT:out,URL:url+'/?renderer=webgl2&wasm='+mode+'&rt=on&quality=performance'};
    const child=spawn(process.execPath,args,{cwd,env,stdio:['ignore','pipe','pipe']});
    let output='';
    for(const stream of [child.stdout,child.stderr])stream.on('data',b=>{
      output+=b;process.stdout.write(b);
    });
    const code=await new Promise((resolve,reject)=>{child.on('exit',resolve);child.on('error',reject)});
    writeFileSync(out+name+'-'+mode+'.log',output);
    assert.equal(code,0,name);
    if(name==='ray-stream'){
      const matches=[...output.matchAll(/"wasmKind":\s*"(\w+)"/g)].map(m=>m[1]);
      assert.equal(matches.length,8);
      assert(matches.every(kind=>kind===expected));
    }
  }
}finally{
  await server.close();
}
