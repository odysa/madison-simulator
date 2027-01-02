// Run after build:pages. Model an update between opening the page and entering a room.
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {includeHistory,mergeAssets} from '../scripts/pages-history.mjs';
import {staticFiles} from '../scripts/pages-report.mjs';
import {dependencies,violations} from '../scripts/check-imports.mjs';

const graph=new Map([
  ['src/main.js',dependencies('src/main.js',"import './shared.js';")],
  ['src/shared.js',dependencies('src/shared.js',"export * from './snack.js';")],
  ['src/activities/demo.js',dependencies('src/activities/demo.js',"import('../runtime.js');")]
]);
assert.equal(violations(graph).length,2);
graph.set('src/shared.js',dependencies('src/shared.js',"import('./snack.js');"));
graph.delete('src/activities/demo.js');
assert.deepEqual(violations(graph),[]);

const registry='projects/madison/code/runtime/gameplay/activities/activity-registry.js';
graph.set('src/main.js',dependencies('src/main.js',"import '#madison/gameplay/activities/activity-registry.js'"));
graph.set(registry,dependencies(registry,"import '#src/bags-session.js'"));
assert.match(violations(graph)[0],/bypasses lazy loading/);
graph.set(registry,dependencies(registry,"import('#src/bags-session.js')"));
assert.deepEqual(violations(graph),[]);
const engine='engine/code/runtime/assets/registry.js';
graph.set(engine,dependencies(engine,"import '#madison/audio/sounds.js'"));
assert.match(violations(graph)[0],/couples the engine/);

for(const main of ['src/main.js','projects/madison/code/runtime/bootstrap/main.js']){
  const pool='projects/madison/code/runtime/gameplay/activities/pool/pool.js';
  const mixed=new Map([
    [main,dependencies(main,"import '#madison/gameplay/activities/activity-registry.js'")],
    [registry,dependencies(registry,"export * from './pool/pool.js'")]
  ]);
  assert.deepEqual(violations(mixed),[main+' → '+registry+' → '+pool+' bypasses lazy loading']);
  mixed.set(registry,dependencies(registry,"import('./pool/pool.js')"));
  assert.deepEqual(violations(mixed),[]);
  mixed.set(pool,dependencies(pool,"import '#madison/bootstrap/runtime.js'"));
  assert.match(violations(mixed)[0],/application entry layer/)
}

const manifest=JSON.parse(readFileSync('dist-pages/.vite/manifest.json'));
const initial=staticFiles(manifest,'index.html');
for(const key of ['src/pool.js','src/bags-session.js','src/bowling-session.js','src/field-goal-session.js',
  'src/badminton-session.js','src/native-renderer.js','src/college-visit.js','src/nick-room.js','src/motorcycle-sport-model.js']){
  assert(manifest[key].isDynamicEntry&&!initial.has(manifest[key].file),key)
}
const dir=mkdtempSync(join(tmpdir(),'pages-'));
const assets=join(dir,'assets');
mkdirSync(assets);
const server=await preview({configFile:false,build:{outDir:dir},preview:{host:'127.0.0.1',port:0}});
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--disable-gpu']});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{window.requestIdleCallback=()=>1});
  // Serve the original shell and static modules, then change the files on disk.
  writeFileSync(join(dir,'index.html'),readFileSync('dist-pages/index.html'));
  for(const file of initial)writeFileSync(join(dir,file),readFileSync('dist-pages/'+file));
  for(const file of Object.values(manifest).map(m=>m.file).filter(f=>f.endsWith('.css')))
    writeFileSync(join(dir,file),readFileSync('dist-pages/'+file));
  await page.goto(server.resolvedUrls.local[0],{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#where svg');
  console.log('Title controls visible after navigation (ms)',await page.evaluate(()=>Math.round(performance.now())));
  // An open tab first enters the Nick after several other releases. Only
  // the eighth prior archive contains its room code and shared dependencies.
  const nick=manifest['src/nick-room.js'].file;
  const history=async(...args)=>{
    if(args[1]==='list'){
      const n=Number(args[args.indexOf('--limit')+1]);
      return JSON.stringify(Array.from({length:n},(_,i)=>({databaseId:i+1})))
    }
    if(args[0]==='api')return JSON.stringify({artifacts:[{name:'pages-assets',expired:false}]});
    assert.equal(args[1],'download');
    const previous=args.at(-1);
    mkdirSync(previous);
    if(args[2]==='8')mergeAssets('dist-pages/assets',previous);
    else writeFileSync(join(previous,'room-0000000'+args[2]+'.js'),'export const room=1')
  };
  await includeHistory(history,dir,assets);
  assert.equal(await page.evaluate(async file=>typeof (await import('./'+file)).createNick,nick),'function');
  const room=manifest['src/college-visit.js'].file;
  assert.equal(await page.evaluate(async file=>typeof (await import('./'+file)).createCollege,room),'function');
  assert.deepEqual(errors,[]);
  writeFileSync(join(dir,room),'conflicting content');
  assert.throws(()=>mergeAssets('dist-pages/assets',assets),{code:'EEXIST'});
  assert.equal(readFileSync(join(dir,room),'utf8'),'conflicting content')
}finally{
  await browser?.close();
  await server.close();
  rmSync(dir,{recursive:true,force:true})
}
