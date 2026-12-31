// Run on a dev server. Keep both audio tracks dormant until the mode
// actually changes, react to trim and wind, and release nodes after landing.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'});
try{
  const page=await browser.newPage();
  const files=[];
  page.on('request',r=>{if(r.url().includes('/sound/'))files.push(new URL(r.url()).pathname.split('/').pop())});
  await page.routeWebSocket(u=>u.protocol==='ws:',()=>{});
  await page.route(u=>u.pathname==='/src/main.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
  await page.goto(process.env.URL||'http://127.0.0.1:5174');
  await page.evaluate(async()=>{
    const {Outdoors}=await import('/src/audio.js');
    window.mix=new Outdoors({deck:()=>false,water:[[[0,0,200,0]]]},false);
    mix.mode('game');
    await mix.init();
    mix.update({x:40,z:2,speed:4,mode:'sail'},{load:1})
  });
  assert.deepEqual(files,[]);
  await page.evaluate(async()=>{
    mix.enabled=true;await mix.init();
    mix.update({x:40,z:2,speed:1,mode:'walk'})
  });
  assert(!files.includes('dinghy.mp3')&&!files.includes('luff.mp3'));
  await page.evaluate(()=>mix.update({x:40,z:-8,speed:0,mode:'sail'},{load:0}));
  await page.waitForFunction(()=>['dinghy','luff'].every(k=>mix.layers.get(k)?.source));
  const levels=await page.evaluate(()=>{
    const idle=Array.from(mix.layers.values(),s=>s.level);
    mix.update({x:40,z:-12,speed:4.1,mode:'sail'},{load:1});
    const filled=Array.from(mix.layers.values(),s=>s.level);
    const looping=Array.from(mix.layers.values(),s=>s.source.loop);
    mix.mode('pause');
    return {idle,filled,looping}
  });
  assert(levels.looping.every(Boolean));
  assert(levels.idle[0]<levels.filled[0]&&levels.idle[1]>levels.filled[1]);
  await page.waitForFunction(()=>[...mix.layers.values()].every(s=>!s.source));
  await page.evaluate(()=>{
    mix.mode('game');mix.update({x:40,z:-12,speed:3,mode:'sail'},{load:.5});
    mix.update({x:40,z:2,speed:1,mode:'bike'})
  });
  await page.waitForFunction(()=>[...mix.layers.values()].every(s=>!s.source));
  for(const k of ['dinghy.mp3','luff.mp3'])assert.equal(files.filter(f=>f===k).length,1);
  console.log('Boat audio checked mute, lazy load, looping, sail pressure, speed, pause and release.')
}finally{await browser.close()}
