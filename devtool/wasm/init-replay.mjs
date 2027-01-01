// Isolate the incremental cost of storing the client module as gzip before
// base64 encoding. Both alternatives must compile the identical Rust module.
import {chromium} from 'playwright';
import {strict as assert} from 'node:assert';
import {cpus} from 'node:os';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {ordered,stats} from './timing.mjs';

const root=resolve(process.env.CANDIDATE||'.');
const load=async id=>import(pathToFileURL(resolve(root,'src',id+'.js')));
const {default:packed}=await load('walk-binary');
const {embeddedBytes}=await load('embedded-bytes');
const {walkKernel}=await load('walk-kernel');
const raw=gunzipSync(Buffer.from(packed,'base64')).toString('base64');
const rounds=+(process.env.ROUNDS||40);
assert(Number.isInteger(rounds)&&rounds>0);
const report={kind:'client-init',head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
  cpu:cpus()[0].model,rounds,runs:[],bytes:{raw:Buffer.from(raw,'base64').length,packed:Buffer.from(packed,'base64').length}};
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--disable-dev-shm-usage','--disable-background-networking','--disable-background-timer-throttling']});
try{
  report.chromium=browser.version();
  const page=await browser.newPage();
  // Inject the actual helpers once, outside the timings. No application
  // modules, scene, renderer, network transfers or game clock are required.
  await page.addScriptTag({content:embeddedBytes.toString()+'\n'+walkKernel.toString()});
  await page.evaluate(async({raw,packed})=>{
    const inflate=async data=>{
      const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream).arrayBuffer()
    };
    const expected=embeddedBytes(raw),actual=new Uint8Array(await inflate(embeddedBytes(packed)));
    if(!actual.length||actual.length!==expected.length||!actual.every((v,i)=>v===expected[i]))throw Error('Payload mismatch');
    window.clientTime=async key=>{
      const t=performance.now();
      const code=embeddedBytes(key==='raw'?raw:packed);
      const bytes=key==='raw'?code:await inflate(code);
      const unpack=performance.now()-t;
      const {instance}=await WebAssembly.instantiate(bytes,{math:Math,vectors:{len3:Math.hypot},campus:{lawn:()=>0}});
      const kernel=walkKernel(instance.exports);
      const ready=performance.now()-t;
      if(typeof kernel!=='function'||!instance.exports.panel_expand)throw Error('Initialization failed');
      return {unpack,ready,linear:instance.exports.memory.buffer.byteLength}
    }
  },{raw,packed});
  for(let i=0;i<rounds+4;i++)for(const key of ordered(['raw','packed'],i)){
    const row=await page.evaluate(key=>window.clientTime(key),key);
    if(i>=4)report.runs.push({key,round:i-4,...row})
  }
  for(const key of ['raw','packed'])for(const phase of ['unpack','ready']){
    const values=report.runs.filter(s=>s.key===key).map(s=>s[phase]);
    console.log(key,phase,stats(values))
  }
  assert.equal(new Set(report.runs.map(r=>r.linear)).size,1);
  if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(report))
}finally{await browser.close()}
