import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {cycleLevels,canopyLevel,lakeLevel} from '../src/soundscape.js';
const near={near:()=>[[0,0,12]]};
assert(canopyLevel(near,{x:0,z:1})>canopyLevel(near,{x:0,z:10}));
assert.equal(canopyLevel(near,{x:0,z:23}),0);
const lake=[[-200,0,200,0,200,-200,-200,-200]];
const at=z=>lakeLevel(lake,{x:0,z},false,7,0);
assert(at(1)>at(4)&&at(4)>at(8)&&at(8)>at(12)&&at(12)>at(16)&&at(16)===0);
assert.equal(cycleLevels(0,1,'stone',0).roll,0);
assert(cycleLevels(4,1,'stone',0).drive>cycleLevels(4,0,'stone',0).drive);
assert(cycleLevels(4,1,'grass',0).cutoff<cycleLevels(4,1,'stone',0).cutoff);
const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});
try{
  const page=await browser.newPage();
  await page.route(u=>u.pathname==='/src/main.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
  await page.goto(process.env.URL||'http://127.0.0.1:5431/');
  await page.evaluate(async lake=>{
    const {Outdoors}=await import('/src/audio.js');
    window.mix=new Outdoors({water:[lake],deck:()=>false,onLawn:()=>false,treesGrid:{near:()=>[[0,0,12]]}},true);
    mix.windSpeed=7;mix.windFrom=0;mix.mode('game');mix.listen();
    await mix.init();
    window.a=mix.ctx;
    window.s={x:0,z:1,mode:'bike',speed:4,pedalling:1};
    mix.update(s)
  },lake);
  await page.waitForFunction(()=>mix.tracks.lake.gain.value>.26&&mix.tracks.tire.gain.value>.02);
  await page.evaluate(()=>{s.z=100;s.speed=0;mix.update(s)});
  await page.waitForFunction(()=>['lake','grove','bike','tire'].every(k=>mix.tracks[k].gain.value<.001));
  for(const event of ['visibilitychange','focus','pageshow','pointerup','touchend','keydown']){
    await page.evaluate(async name=>{
      await a.suspend();
      (name==='visibilitychange'?document:window).dispatchEvent(new Event(name))
    },event);
    await page.waitForFunction(()=>mix.ctx===a&&a.state==='running'&&mix.mix.gain.value>.8,null,{timeout:5000});
  }
  // Hold a real context clock still but report Safari's stale "running"
  // state. Returning must reopen the device once, without a game tick.
  await page.waitForFunction(()=>!mix.lifecycle.pending);
  await page.evaluate(()=>{
    s.speed=4;s.z=1;
    mix.climate={rain:.8};
    mix.update(s);
    window.loops=Object.values(mix.tracks).map(t=>t.source);
    window.hide=()=>window.dispatchEvent(new Event('pagehide'));
    window.show=()=>window.dispatchEvent(new Event('pageshow'));
    window.nativeSuspend=a.suspend.bind(a);
    window.nativeResume=a.resume.bind(a);
  });
  await page.waitForFunction(()=>mix.layers.get('rain')?.source);
  await page.evaluate(()=>hide());
  await page.waitForFunction(()=>!mix.layers.get('rain').source&&mix.mix.gain.value<.001);
  await page.evaluate(async()=>{
    await nativeSuspend();
    Object.defineProperty(a,'state',{value:'running',configurable:true});
    window.restarts=0;
    a.suspend=()=>{restarts++;delete a.state;return nativeSuspend()};
    show();window.dispatchEvent(new Event('focus'));show()
  });
  await page.waitForFunction(()=>restarts===1&&!mix.lifecycle.pending&&a.state==='running'&&
    mix.mix.gain.value>.8&&mix.tracks.lake.gain.value>.2&&mix.tracks.tire.gain.value>.02&&
    mix.layers.get('rain').gain?.gain.value>.4,null,{timeout:5000});
  assert(await page.evaluate(()=>a===mix.ctx&&Object.values(mix.tracks).every((t,i)=>t.source===loops[i])));

  // Neither operation settles while the output route is interrupted.
  // Do not spin. Retry in the actual pointer event, not a later task.
  await page.evaluate(async()=>{
    hide();await nativeSuspend();
    Object.defineProperty(a,'state',{value:'interrupted',configurable:true});
    window.requests=0;
    a.suspend=()=>{restarts++;return new Promise(()=>{})};
    a.resume=()=>{
      requests++;
      if(!window.event?.isTrusted)return new Promise(()=>{});
      delete a.state;delete a.resume;delete a.suspend;
      return nativeResume()
    };
    show();show();window.dispatchEvent(new Event('focus'))
  });
  await page.waitForFunction(()=>mix.lifecycle.needsInput,null,{timeout:4000});
  assert.deepEqual(await page.evaluate(()=>[requests,restarts]),[2,2]);
  await page.mouse.click(12,12);
  await page.waitForFunction(()=>a.state==='running'&&!mix.lifecycle.pending&&mix.mix.gain.value>.8);

  // Some devices keep *both* operations pending and never change state.
  // Even in this case the fallback resume must run inside the input event.
  await page.evaluate(async()=>{
    hide();await nativeSuspend();
    Object.defineProperty(a,'state',{value:'running',configurable:true});
    a.suspend=()=>new Promise(()=>{});
    a.resume=()=>{
      if(!window.event?.isTrusted)return new Promise(()=>{});
      delete a.state;delete a.resume;delete a.suspend;
      return nativeResume()
    };
    show()
  });
  await page.waitForFunction(()=>mix.lifecycle.needsInput,null,{timeout:4000});
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>a.state==='running'&&!mix.lifecycle.pending&&!mix.lifecycle.needsInput&&
    mix.mix.gain.value>.8,null,{timeout:4000});

  // Stale suspend completion after another pagehide must not wake a
  // hidden page or overwrite the gain envelope on the next foreground.
  await page.evaluate(async()=>{
    hide();await nativeSuspend();
    Object.defineProperty(a,'state',{value:'running',configurable:true});
    a.suspend=()=>new Promise(resolve=>{window.finishSuspend=resolve});
    show()
  });
  await page.waitForFunction(()=>!!window.finishSuspend);
  await page.evaluate(async()=>{
    hide();delete a.suspend;delete a.state;finishSuspend();
    await Promise.resolve()
  });
  assert.equal(await page.evaluate(()=>a.state),'suspended');
  await page.evaluate(()=>show());
  await page.waitForFunction(()=>a.state==='running'&&!mix.lifecycle.pending&&mix.mix.gain.value>.8);
  await page.evaluate(async()=>{
    mix.toggle();await a.suspend();window.dispatchEvent(new Event('focus'))
  });
  assert.equal(await page.evaluate(()=>a.state),'suspended');
  await page.evaluate(async()=>{mix.toggle();await a.resume();await a.close();window.dispatchEvent(new Event('pageshow'))});
  await page.waitForFunction(()=>a!==mix.ctx&&mix.ctx.state==='running'&&mix.tracks.bike);
  console.log('Web Audio shore, grove and bike fades, six resume paths, stalled clocks, interruptions, trusted input, tab races, mute and replacement passed')
}finally{await browser.close()}
