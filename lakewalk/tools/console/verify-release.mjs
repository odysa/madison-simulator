import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root=process.argv[2]||'../..';
const read=f=>fs.readFileSync(root+'/dist/'+f,'utf8');
const sha=s=>createHash('sha256').update(s).digest('hex');
const [game,lab,worker]=JSON.parse(fs.readFileSync('active.json'));
const original='3ac516c401d449c7e0e65bf913dd27fc25f19955';
const old=execFileSync('git',['show',original+':dist/index.html'],{encoding:'utf8',cwd:root});
assert.equal(read('index.html'),old);
const prod=old.match(/assets\/(index-[\w-]+.js)/)[1];
for(const [page,asset] of [['index.html',prod],['test-v22.html',game],['lighting-lab.html',lab]]){
 const html=read(page),js=read('assets/'+asset),debug=asset===lab;
 assert(html.includes('assets/'+asset));
 for(const k of ['__lightLab','madison-inspector','Field console','globalThis.madison=','labPost','labScreen','lab-hour','survey-points.json','__MADISON_POINTS__']){
  if(!debug)assert(!(html+js).includes(k),asset+' leaked '+k);
 }
 if(debug)for(const q of ['madison-inspector','globalThis.madison=','__lightLab','A/B restores pose'])assert(js.includes(q));
 for(const m of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g))assert(fs.existsSync(root+'/dist/'+m[1]),m[1]);
 if(asset!==prod){assert(js.includes(worker));assert(asset.includes(sha(js).slice(0,12)))}
 console.log(page,asset,sha(js).slice(0,12),debug?'console':'no console')
}
const w=read('assets/'+worker);
assert(worker.includes(sha(w).slice(0,12)));assert(!/madison-inspector|__lightLab|globalThis\.madison=/.test(w));
const changes=execFileSync('git',['diff','--name-only',original,'--','dist'],{encoding:'utf8',cwd:root}).trim().split('\n').filter(Boolean);
for(const p of changes)assert(['dist/lighting-lab.html','dist/test-v22.html',...([lab,game,worker].map(n=>'dist/assets/'+n))].includes(p),'Unexpected change '+p);
console.log('V21 landing page and assets preserved, test player isolated, district worker clean.');
