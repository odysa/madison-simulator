import assert from 'node:assert/strict';
import {startRenderer} from '../src/renderer-start.js';

// Exercise the exact selection function that ships in the V22 lab and player.
const failure=Error('simulated initialization failure');
const run=async(preference,fail,expected)=>{
  const log=[];
  const prepare=async native=>{
    log.push(native?'webgpu':'webgl2');
    if(native&&fail==='configured')native.context={};
    if(native&&['prepare','configured'].includes(fail)||!native&&fail==='gl')throw failure;
    return native?'webgpu':'webgl2'
  };
  const open=async()=>{
    log.push('open');
    if(fail==='adapter')return null;
    if(fail==='device')throw failure;
    return {device:{destroy(){log.push('destroy')}},recover(){log.push('reload')}}
  };
  if(['configured','gl'].includes(fail))await assert.rejects(startRenderer(preference,open,prepare),failure);
  else assert.equal(await startRenderer(preference,open,prepare),expected.at(-1));
  assert.deepEqual(log,expected)
};
for(const name of [null,'webgpu','native','webgl','unknown'])await run(name,null,['open','webgpu']);
await run('webgl2',null,['webgl2']);
await run('webgl2','gl',['webgl2']);
await run(null,'adapter',['open','webgl2']);
await run(null,'device',['open','webgl2']);
await run('webgpu','prepare',['open','webgpu','destroy','webgl2']);
await run(null,'configured',['open','webgpu','destroy','reload']);
console.log('Renderer startup, forced WebGL 2 and one-way fallback passed.');
