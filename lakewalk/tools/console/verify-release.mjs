import fs from 'node:fs';
import {startRenderer} from '../../engine/src/renderer-start.js';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=process.argv[2]||'../..';
const read=f=>fs.readFileSync(root+'/dist/'+f,'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const [game,lab,worker]=JSON.parse(fs.readFileSync('active.json'));
const old=read('index.html');
const prod=old.match(/assets\/(index-[\w-]+.js)/)[1];
for(const [page,asset] of [['index.html',prod],['test-v22.html',game],['lighting-lab.html',lab]]){
 const html=read(page),js=read('assets/'+asset),debug=asset===lab;
 assert(html.includes('assets/'+asset));
 for(const k of ['__lightLab','madison-inspector','Field console','globalThis.madison=','labPost','labScreen','lab-hour','survey-points.json','__MADISON_POINTS__']){
  if(!debug)assert(!(html+js).includes(k),asset+' leaked '+k);
 }
 if(debug)for(const q of ['madison-inspector','globalThis.madison=','__lightLab','A/B restores pose'])assert(js.includes(q));
 for(const m of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g))assert(fs.existsSync(root+'/dist/'+m[1]),m[1]);
 if(asset!==prod){
  assert(js.includes(worker));assert(asset.includes(sha(js).slice(0,12)));
  assert(js.includes(startRenderer.toString()),asset+' startup policy mismatch');
  assert(js.includes('searchParams.set(`renderer`,`webgl2`)'));
  for(const api of ['webgpu','webgl2'])assert.equal(js.split('getContext(`'+api+'`').length-1,1,asset+' '+api+' context count');
  for(const stale of ['gpu-world','gpuRequested','connectGPU','TemporalFrame','`webgl`',"'webgl'"])
   assert(!js.includes(stale),asset+' still includes '+stale);
 }
 console.log(page,asset,sha(js).slice(0,12),debug?'console':'no console')
}
const w=read('assets/'+worker);
assert(worker.includes(sha(w).slice(0,12)));assert(!/madison-inspector|__lightLab|globalThis\.madison=/.test(w));
// Anchor the release to the original V21 bytes, including historic review pages.
// A GitHub checkout may be nested and have different commit IDs.
const mutable=new Set(['dist/lighting-lab.html','dist/test-v22.html','dist/state-gpu.gz',
 ...[lab,game,worker].map(n=>'dist/assets/'+n)]);
const paths=execFileSync('git',['ls-files','-z','--','dist'],{encoding:'utf8',cwd:root})
 .split('\0').filter(p=>p&&!mutable.has(p)).sort();
const manifest=createHash('sha256');
for(const p of paths)manifest.update(p+'\0'+sha(fs.readFileSync(root+'/'+p))+'\n');
assert.equal(manifest.digest('hex'),'8b2de9238bbd5080a8e403fbba19758c84a5d659dc9249a2519a7cce06934f3a','Stable player or historical assets differ from V21');
console.log('V21 landing page and assets preserved, test player isolated, district worker clean.');
