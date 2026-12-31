import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME,
  args:['--no-sandbox','--disable-dev-shm-usage']});
try{
  const p=await browser.newPage();
  const files=[];
  p.on('request',r=>{if(r.url().includes('/sound/'))files.push(r.url().split('/').pop())});
  await p.route(u=>u.pathname==='/src/main.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
  await p.goto(process.env.URL||'http://127.0.0.1:5174');
  await p.evaluate(async()=>{
    const {Outdoors}=await import('/src/audio.js');
    window.mix=new Outdoors({deck:()=>false,treesGrid:{near:()=>[[40,32,8]]}},true);
    window.s={x:41,z:30,yaw:0,speed:0,mode:'walk'};
    mix.mode('game');await mix.init();
    mix.hour=12;mix.nextBird=0;mix.update(s);
    await mix.loadingPerch;mix.nextBird=0;mix.update(s)
  });
  await p.waitForFunction(()=>mix.layers.get('commons')?.source);
  assert(!files.includes('rain.mp3'));
  const result=await p.evaluate(()=>{
    const first=mix.bird;
    mix.update(s);
    const stable=!!first&&first===mix.bird;
    mix.climate={rain:1};
    mix.update(s);
    return [stable,mix.layers.get('commons').filter.type]
  });
  assert.deepEqual(result,[true,'lowpass']);
  await p.waitForFunction(()=>mix.layers.get('rain')?.source);
  await p.evaluate(()=>{mix.hour=23;mix.climate={rain:0};mix.update(s)});
  await p.waitForFunction(()=>!mix.bird&&[...mix.layers.values()].every(c=>!c.source));
  for(const f of ['rain','perch','commons'])assert.equal(files.filter(k=>k===f+'.mp3').length,1);
  console.log('Web Audio passed. Decoded on demand, one bird, filtered voices, rain and teardown.')
}finally{await browser.close()}
