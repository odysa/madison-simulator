/** Offline release smoke test. Pass the package directory as an argument.
 * Set PACKAGE_URL to compare the inline JS with a running production server.
 * INSIDE=college START=second-floor begins upstairs in the library. */
import {existsSync,readFileSync} from 'node:fs';
import {inflateRawSync,crc32} from 'node:zlib';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {root,standalone} from '../scripts/standalone.mjs';
import {title} from '../scripts/package.mjs';
import {activityList} from '../src/activities.js';
import {BIKES} from '../src/motorcycle-garage.js';
import {visitorPack} from '../scripts/visitor-packs.mjs';

const out=resolve(process.argv[2]||join(root,'..'));
const path=join(out,title+'.html');
const html=readFileSync(path,'utf8');
assert.doesNotMatch(html,/__madversePerf|perf-hud|__madverse_perf|__lightLab|console-ui\.html/,'Devtool in the offline release');
for(const compact of [true,false])
  assert(html.includes(visitorPack(compact).toString('base64')),'Missing or stale textures for visitors');
const archive=readFileSync(join(out,title+'-source.zip'));
const end=archive.length-22;
assert.equal(archive.readUInt32LE(end),0x06054b50,'Missing ZIP end record');
const names=new Set();
let cursor=archive.readUInt32LE(end+16);
for(let i=0;i<archive.readUInt16LE(end+10);i++){
  assert.equal(archive.readUInt32LE(cursor),0x02014b50);
  const n=archive.readUInt16LE(cursor+28),offset=archive.readUInt32LE(cursor+42);
  const name=archive.toString('utf8',cursor+46,cursor+46+n);
  assert(name.startsWith(title+'/')&&!name.includes('..')&&!name.includes('\\'),name);
  assert(!/(?:\/(?:node_modules|dist|__pycache__)\/|\/tests\/.*\.jpe?g$|\/tmp-wave\.glsl$|\.pyc$)/i.test(name),name);
  assert.equal(archive.readUInt32LE(offset),0x04034b50);
  assert.equal(archive.toString('utf8',offset+30,offset+30+n),name);
  const file=name.slice(title.length+1);
  assert(!names.has(file),'Duplicate archive entry '+file);
  names.add(file);
  const start=offset+30+n+archive.readUInt16LE(offset+28);
  const bytes=archive.subarray(start,start+archive.readUInt32LE(cursor+20));
  const data=archive.readUInt16LE(cursor+10)===8?inflateRawSync(bytes):bytes;
  assert.equal(data.length,archive.readUInt32LE(cursor+24),file);
  assert.equal(crc32(data),archive.readUInt32LE(cursor+16),file);
  if(file==='public/credits.txt')assert(html.includes(data.toString()),'Missing credits');
  else if(file.startsWith('public/'))assert(html.includes(data.toString('base64')),'Stale build or missing asset: '+file);
  cursor+=46+n+archive.readUInt16LE(cursor+30)+archive.readUInt16LE(cursor+32)
}
assert.equal(cursor,end,'Corrupt ZIP index');
for(const file of ['devtool/lab/console-ui.html','devtool/lab/survey-points.json','devtool/lab/vite-plugin.mjs',
  'public/world/campus.gz','public/world/height.gz','public/world/backdrop.gz','public/world/light.gz','public/world/groves.gz','public/world/henry.gz','public/world/hilldale.gz','public/world/afternoon.gz','public/art/afternoon.webp','public/art/treeline-late.webp',
  'public/art/treeline.webp','public/art/perennials.webp','public/art/close.webp','public/art/close-maps.webp',
  'public/credits.txt','public/art/activities/pool.webp','public/art/terrace.webp','public/art/relief.webp','public/art/woodland.gz','public/art/woodland.webp',
  'docs/watch/index.html','docs/watch/watch.js','docs/watch/watch.css','docs/watch/terrace.jpg','docs/watch/madverse.mp4','docs/watch/sounds.vtt',
  'tsconfig.registries.json','engine/code/runtime/assets/contracts.ts','engine/tests/unit/registry.mjs',
  'projects/madison/code/runtime/render/materials/art.js','projects/madison/tests/world/registries.ts',
  'projects/madison/code/runtime/gameplay/activities/activity-registry.js',
  'projects/madison/code/runtime/world/levels/campus/interiors/scene-registry.js',
  'src/activities.js','src/activities.css','scripts/activities.mjs','public/art/activities/pike.webp',
  'public/art/activities/dinghy.webp','public/art/activities/terrace.webp',
  'src/servings.js','src/snack.js','src/snack-menu.js','public/art/snack/pantry.webp','public/art/snack/contact.gz',
  'scripts/snack-pantry.py','scripts/snack-occlusion.mjs','docs/snack.md',
  'server/go/main.go','server/go/go.mod','server/go/Dockerfile','src/world.js','server/meeting.js','server/local.mjs','server/site.js','drizzle/0000_rooms.sql','scripts/build-rooms.mjs',
  'vite.rooms.config.js','src/room-wire.js','src/friend-room.js','public/world/visitors.gz','src/rathskeller.js','src/indoor-sites.js',
  'src/redgym.js','public/inside/redgym-light.webp','src/college-visit.js','public/inside/hcw-light.webp','public/inside/hcw-volumes.webp','public/art/windows/library.webp',
  'public/inside/rath-light.webp','public/inside/rath-tiles.webp','src/district-worker.js','src/texture-worker.js','src/ray-worker.js','src/ray-shader.js','src/main.js','README.md','package.json','package-lock.json','scripts/package.mjs','tests/portable.mjs']){
  assert(names.has(file),'Missing '+file)
}
assert(names.has('devtool/perf/enabled.js')&&names.has('devtool/perf/vite-plugin.mjs'));
assert(![...names].some(file=>file.startsWith('devtool/perf/logs/')&&file.endsWith('.json')));
assert(![...names].some(file=>file.startsWith('scripts/blender/')),'Offline Blender scripts must be excluded from source archive');
for(const dep of ['three','lucide','@fontsource-variable/dm-sans','@fontsource-variable/fraunces']){
  assert(html.includes(readFileSync(join(root,'node_modules',dep,'LICENSE'),'utf8').trim()),'Missing license for '+dep)
}
console.log('Verified all '+names.size+' ZIP entries, embedded assets and license texts.');
if(process.env.PACKAGE_URL){
  const url=process.env.PACKAGE_URL;
  const served=await fetch(url);
  assert(served.ok,'Build unavailable at '+url);
  const js=(await served.text()).match(/<script\b[^>]*\bsrc="([^"]+)"/)?.[1];
  assert(js,'Missing Vite entry in hosted build');
  const local=join(root,'dist'),home=readFileSync(join(local,'index.html'),'utf8');
  assert(home.includes(js),'Different production entry');
  // Check every hosted script against the precise set of chunks used to
  // link the standalone HTML, including late imports and all workers.
  const {readdirSync}=await import('node:fs');
  for(const file of readdirSync(join(local,'assets')).filter(f=>f.endsWith('.js'))){
    const res=await fetch(new URL(file,new URL(js,served.url)));
    assert(res.ok,file);
    assert(Buffer.from(await res.arrayBuffer()).equals(readFileSync(join(local,'assets',file))),file+' differs')
  }
  assert(html===await standalone(local),'Offline modules differ from the production build');
  console.log('Matched production JavaScript at '+url)
}

const bin=process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath:bin,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
  const context=await browser.newContext({viewport:{width:910,height:560},offline:true,serviceWorkers:'block'});
  const page=await context.newPage();
  const pool=process.env.POOL==='1';
  const race=!pool&&process.env.RACE==='1';
  const location=pool?'union':race?'':process.env.INSIDE||'',start=process.env.START||'rathskeller';
  const indoorLink=race?'?race=terrace&quality=performance':pool?'?start=stiftskeller&inside=union&pool=1&quality=performance':location?'?start='+encodeURIComponent(start)+'&quality=performance&mode=walk&inside='+encodeURIComponent(location):'';
  let url=pathToFileURL(path).href+indoorLink;
  const trace=process.env.RT==='on';
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))});
  page.on('request',req=>{
    if(req.url()!==url&&!/^(blob|data):/.test(req.url()))requests.push(req.url().slice(0,200))
  });
  page.setDefaultTimeout(trace?180000:120000);
  try{
    await page.goto(url)
  }catch(error){
    if(!error.message.includes('ERR_BLOCKED_BY_ADMINISTRATOR'))throw error;
    // Some managed browsers disable all file:// navigation. Respect that
    // setting and feed the same bytes to a local test URL, still offline.
    console.log('Local files blocked by browser policy. Testing the HTML as an isolated offline page.');
    url=new URL(title+'.html'+indoorLink,process.env.PACKAGE_URL||'http://127.0.0.1:3000/').href;
    // route.fulfill base64-encodes its response again. A 76 MiB
    // standalone page can exceed the browser's protocol message limit
    // and close the connection. Use an empty local document and feed the
    // exact same HTML to its parser in smaller messages, still offline.
    await page.route(url,route=>route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html>'}));
    await page.goto(url);
    await page.evaluate(()=>document.open());
    const chunk=4*1024*1024;
    for(let i=0;i<html.length;i+=chunk)
      await page.evaluate(text=>document.write(text),html.slice(i,i+chunk));
    await page.evaluate(()=>document.close())
  }
  await page.waitForSelector('#where svg');
  const featured=page.locator('#featured [data-quick] img');
  assert.equal(await featured.count(),4);
  const ready=await page.evaluate(async()=>{
    await document.fonts.ready;
    // At 910 × 560 the quick-play row is hidden. A hidden lazy image
    // never enters the viewport, so decode() alone would wait forever.
    await Promise.all([...document.images].map(img=>{
      img.loading='eager';
      return img.decode()
    }));
    return {missing:[...document.fonts].filter(font=>font.status==='error').length,
      loaded:[...document.fonts].filter(font=>font.status==='loaded').length}
  });
  assert.equal(ready.missing,0);
  assert(ready.loaded>=2,'Expected both typefaces');
  const click=s=>page.locator(s).first().click();
  await click('#title [data-do=activities]');
  assert.deepEqual(await page.locator('[data-outing]').evaluateAll(nodes=>nodes.map(b=>b.dataset.outing)),activityList.map(a=>a.id));
  await page.evaluate(async()=>{
    const cards=document.querySelectorAll('[data-outing] img');
    for(const img of cards){
      img.loading='eager';
      await img.decode();
      if(!img.naturalWidth)throw Error('Missing activity picture')
    }
  });
  await page.keyboard.press('Escape');
  await click('#title [data-do=about]');
  for(const f of ['credits.txt','campus.gz','height.gz','backdrop.gz','groves.gz','henry.gz','hilldale.gz','light.gz','afternoon.gz','bus-lines.gz','bus-times.gz']){
    const selector='#panel a[download="'+f+'"]';
    const type=await page.locator(selector).evaluate(a=>a.href.slice(0,5));
    assert.equal(type,'data:')
  }
  await page.keyboard.press('Escape');
  await click('#tools [data-do=options]');
  if(trace)await page.selectOption('#rays','on');
  await page.selectOption('#sunlight','afternoon');
  await page.waitForFunction(()=>!document.querySelector('#sunlight')?.disabled,null,{timeout:120000});
  assert.equal(await page.locator('#sunlight-status').textContent(),'');
  assert.equal(await page.locator('#sunlight').inputValue(),'afternoon');
  await click('#panel .primary[data-do=close]');
  await click('#play');
  if(pool){
    await page.waitForSelector('#pool[open] canvas');
    await click('[data-pool="racks"]');
    await click('[data-pool="quick"]');
    await click('[data-pool="shoot"]');
    await page.waitForFunction(()=>document.querySelector('.pool-stats')?.textContent.startsWith('1 shot')&&
      document.querySelectorAll('#pool-remaining i').length===3&&!document.querySelector('[data-pool=shoot]').disabled);
    await click('[data-pool=leave]');
    await page.waitForSelector('#hud.inside #pool-near:visible');
    assert.equal(await page.textContent('#area'),'Der Stiftskeller');
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    console.log('Verified offline play at the pool table and return to Der Stiftskeller.');
  }
  await page.waitForSelector('#hud:visible');
  // Chrome lets a page refuse Escape on a dialog only a few times. Every
  // panel must still lead back to the pause menu, and never to a frozen game.
  await page.waitForSelector('#loading',{state:'hidden'});
  await page.keyboard.press('Escape');
  for(const name of ['help','options','about','friends','help']){
    await click('#panel .pause-item[data-do='+name+']');
    await page.waitForSelector('#panel[data-name='+name+']');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    assert(await page.locator('#panel [data-do=resume]').isVisible(),'Escape from '+name+' lost the pause menu')
  }
  await page.keyboard.press('Escape');
  await page.waitForSelector('#panel',{state:'hidden'});
  if(location){
    await page.waitForSelector('#hud.inside #door:visible');
    console.log('Visited',await page.textContent('#area'),'offline.');
    if(location==='union'&&!pool){
      // The entrance offers both the counter and the door. Order here,
      // then take the serving back indoors before the next exit.
      await click('#door');
      await page.waitForSelector('#hud:not(.inside) .market-visit:visible');
      await page.keyboard.press('o');
      await page.waitForSelector('#market');
      const item=page.locator('[data-product]:has([data-buy=more])').first();
      const key=await item.getAttribute('data-product');
      await item.locator('[data-buy=more]').click();
      await click('[data-buy=pay]');
      await click('[data-buy=bag]');
      await click('[data-product="'+key+'"] [data-buy=use]');
      await page.waitForSelector('#serving:visible');
      const left=()=>page.locator('#serving i.full').count();
      const initial=await left();
      assert(initial>=2);
      await click('#serving [data-do=taste]');
      assert.equal(await left(),initial-1);
      await page.waitForSelector('#serving [aria-disabled=false]');
      await click('#door');
      await page.waitForSelector('#hud.inside #serving:visible');
      console.log('Held and tasted',key,'offline.')
    }else if(location==='college'||location==='redgym'){
      assert.equal(await page.textContent('#area'),start==='second-floor'?'Quiet study · 2191':location==='college'?'College Library':'Entrance Hall');
      await page.keyboard.down('w');
      await page.waitForTimeout(500);
      await page.keyboard.up('w')
    }
    await click('#door');
    await page.waitForSelector('#hud:not(.inside):visible');
    if(location==='union'&&!pool){
      await page.waitForSelector('#serving:visible');
      await page.keyboard.press('k');
      await page.waitForSelector('#serving',{state:'hidden'})
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    console.log('Indoor module and return outdoors available without a connection.');
  }else{
    if(race){
      await page.waitForSelector('#race-status:visible');
      assert.match(await page.textContent('#race-status'),/Gate 1\/5/);
      await page.keyboard.press('w');
      await page.waitForFunction(()=>document.querySelector('.race-clock b').textContent!=='0:00.0');
      await click('#race-status');
      await click('[data-do=race-leave]');
      await page.waitForSelector('#race-status',{state:'hidden'});
      assert(await page.isVisible('#sail-panel'));
      assert.deepEqual(requests,[]);
      assert.deepEqual(errors,[]);
      console.log('Verified offline start, timer and return to free sailing.')
    }else{
      assert.equal(await page.locator('#area').textContent(),'Memorial Union Terrace');
      // The motorcycle waits in the nearest lane and pulls away.
      await page.keyboard.press('7');
      await page.waitForSelector('#limit:visible');
      await page.keyboard.down('w');
      // W goes past the posted speed, which can be just 20 mph by the Terrace.
      const pastLimit=()=>{
        const limit=Number(document.querySelector('#limit strong').textContent);
        return limit>=20&&Number(document.querySelector('#speed b').textContent)>limit
      };
      await page.waitForFunction(pastLimit);
      await page.keyboard.up('w');
      // The others are packed too. Each one's shapes are asked for when it is chosen.
      const missing=[];page.on('console',m=>{if(/^No (view|picture)/.test(m.text()))missing.push(m.text().slice(0,300))});
      for(const {id} of [...BIKES.slice(1),BIKES[0],BIKES.at(-1)]){
        await page.keyboard.press('7');
        await click(`[data-bike=${id}]`);
        await page.waitForSelector('#panel',{state:'hidden'});
        assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('mendota.v1')).bike),id);
        await page.waitForTimeout(700)
      }
      await page.keyboard.down('w');
      await page.waitForFunction(pastLimit);
      await page.keyboard.up('w');
      assert.deepEqual(missing,[],'Shapes of a motorcycle are missing offline')
    }
    await page.keyboard.press('2');
    await page.waitForSelector('#speed:visible');
    await page.keyboard.press('r');
    // Keys repeat while they are held. The map must open once and stay.
    const overlay=page.locator('.atlas-overlay');
    await page.keyboard.down('m');
    await page.keyboard.down('m');
    await page.keyboard.up('m');
    assert(await overlay.isVisible(),'Holding M closed the map');
    await page.fill('.atlas-input input','Van Vleck');
    await click('.atlas-results [data-destination="uw-482"]');
    await page.selectOption('.atlas-rooms select','B115');
    await page.press('.atlas-rooms select','Escape');
    assert(await overlay.isHidden(),'Escape left the map open after picking a room');
    await page.keyboard.press('m');
    await page.fill('.atlas-input input','');
    await click('[data-place="bascom"]');
    await click('[data-action="travel"]');
    await page.waitForFunction(()=>document.querySelector('#area').textContent==='Bascom Hill'&&document.querySelector('#loading').hidden);
    await page.keyboard.press('1');
    await page.keyboard.press('p');
    await page.waitForSelector('#photo:visible');
    const snap=page.waitForEvent('download');
    await click('#photo [data-do=save]');
    const photo=await snap;
    assert.match(photo.suggestedFilename(),/\.png$/i);
    const png=readFileSync(await photo.path());
    assert.equal(png.readUInt32BE(0),0x89504e47);
    assert(png.length>12000,'Expected a detailed scene in the saved photo');
    const workers=await Promise.all(page.workers().filter(w=>w.url().startsWith('blob:')).map(w=>w.evaluate(()=>self.name)));
    if(await page.evaluate(()=>(navigator.deviceMemory||4)>=3)){
      assert(workers.includes('Campus geometry'),'Offline campus generation worker failed')
    }
    if(trace)assert(workers.includes('Local reflections'),'Offline ray tracing worker failed');
    console.log('Running offline workers',workers);
    assert.deepEqual(requests,[],'Unexpected resources requested while offline');
    assert.deepEqual(errors,[],'Browser errors');
    console.log('Verified offline launch, walk, all '+BIKES.length+' motorcycles, bike, map travel, light switching, About downloads and photo capture.')
  }
}finally{await browser.close()}
