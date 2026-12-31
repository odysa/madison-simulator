// Run against npm run dev. Use the game's outdoor ambience as local test files.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {radioScript} from '../scripts/standalone.mjs';

// Ordinary offline builds stay empty. An opt-in build embeds only the audio
// and display data, even when the title contains HTML.
assert.equal(radioScript(),'');
const embedded=radioScript([{path:'public/sound/lake.mp3',title:'Lake </script>',trimDb:-6}]);
assert.doesNotMatch(embedded,/<|public\/sound/);
assert.match(embedded,/data:audio\/mpeg;base64,/);

const url=new URL('?start=library&mode=moto&quality=performance&rt=off',process.env.URL||'http://127.0.0.1:5174/');
const backend=process.env.RENDERER;
if(backend){
  assert(['webgl','webgpu'].includes(backend));
  url.searchParams.set('renderer',backend);
  url.searchParams.set('benchmark','1')
}
const software=process.env.SOFTWARE==='1';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage',
    ...(software?['--enable-features=Vulkan','--use-vulkan=swiftshader','--enable-unsafe-webgpu','--use-angle=swiftshader']:[])]});
try{
  const page=await browser.newPage({viewport:{width:1080,height:680},hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(software?360000:60000);
  const checkBackend=async()=>{
    if(!backend)return;
    const active=await page.evaluate(()=>{
      const r=tour.game.renderer;
      return r.backend?.isWebGPUBackend?'webgpu':r.isWebGLRenderer?'webgl':'unknown'
    });
    assert.equal(active,backend,'unexpected renderer fallback')
  };
  const key=k=>page.keyboard.press(k);
  const mode=m=>page.waitForFunction(m=>tour.state.mode===m,m);
  const button=page.locator('#radio-button'),panel=page.locator('#radio-panel');
  const power=page.locator('#radio-power'),files=page.locator('#radio-files');
  const music=page.locator('#radio-audio');
  const queue=page.locator('#radio-queue'),rows=page.locator('#radio-tracks li');
  const playing=async name=>{
    await page.waitForFunction(name=>{
      const a=document.querySelector('#radio-audio');
      return !a.paused&&a.currentTime>0&&document.querySelector('#radio-title').textContent===name
    },name);
    assert.equal(await power.getAttribute('aria-pressed'),'true');
    assert.match(await music.evaluate(a=>a.currentSrc),/^blob:/)
  };
  const paused=()=>page.waitForFunction(()=>document.querySelector('#radio-audio').paused);
  async function dismount(k){
    await key(k);await mode('walk');await paused();
    await button.waitFor({state:'hidden'});
    assert(await panel.isHidden())
  }

  await page.goto(url.href);
  await page.click('#play');
  await page.waitForFunction(()=>window.tour?.view()==='game');
  await checkBackend();
  await mode('moto');await button.waitFor();
  await key('t');assert(await panel.isHidden(),'T belongs to the microphone');
  await key('8');await panel.waitFor();
  assert.equal(await power.getAttribute('aria-pressed'),'false');
  assert.equal(await music.getAttribute('src'),null);
  assert.equal(await panel.locator('[data-preset]').count(),0);
  assert(await queue.isHidden());
  await files.setInputFiles('public/sound/grove.mp3');await playing('grove');
  const original=await music.evaluate(a=>a.currentSrc);
  await files.setInputFiles(['public/sound/luff.mp3','public/sound/lake.mp3']);
  assert.equal(await music.evaluate(a=>a.currentSrc),original,'appending interrupted the song');
  await queue.click();
  assert.equal(await rows.count(),3);
  await rows.nth(2).locator('button').first().click();await playing('lake');
  await rows.nth(2).locator('button').last().click();await playing('grove');
  assert.equal(await rows.count(),2);
  await queue.click();
  await page.click('#radio-next');await playing('luff');
  await page.click('#radio-back');await playing('grove');
  await music.evaluate(a=>{a.currentTime=a.duration-.15});
  await playing('luff');
  await page.click('#radio-next');await playing('grove');
  await queue.click();await page.click('#radio-clear');await paused();
  assert(await queue.isHidden());

  // A queue of broken songs must end without retrying forever.
  const broken=name=>({name,mimeType:'audio/mpeg',buffer:Buffer.from('bad track')});
  await files.setInputFiles({name:'playlist.m3u',mimeType:'audio/x-mpegurl',buffer:Buffer.from('#EXTM3U')});
  assert.equal(await music.getAttribute('src'),null);
  await files.setInputFiles([broken('bad1.mp3'),broken('bad2.mp3')]);
  await page.waitForFunction(()=>document.querySelector('#radio-power').getAttribute('aria-pressed')==='false');
  await paused();
  assert.equal(await music.getAttribute('src'),null);
  await queue.click();await page.click('#radio-clear');
  // Crossing a bad file in either direction still reaches the next good song.
  await files.setInputFiles('public/sound/lake.mp3');await playing('lake');
  await files.setInputFiles(broken('broken.mp3'));
  await files.setInputFiles('public/sound/grove.mp3');
  await key(']');await playing('grove');
  await key('[');await playing('lake');
  assert(await panel.isVisible());

  // Mount the local chat view without joining a room or sending any messages.
  await page.evaluate(async()=>{
    const {WorldChat}=tour.WorldChat?tour:await import('/src/world-chat.js');
    const chat=tour.friends.chat=new WorldChat({public:true,status:'live',seat:2,peers:new Map([[3,{}],[4,{}]])});
    chat.receive({from:3,chat:'Meet by the Terrace?',name:'Mei'});
    chat.receive({from:4,chat:'Cruising down Langdon right now!',name:'Sam'})
  });
  const checkChatLayout=async(width,height,chatOpen)=>{
    await page.setViewportSize({width,height});
    const issues=await page.evaluate(chatOpen=>{
      const box=s=>{
        const el=document.querySelector(s);
        if(!el||el.hidden)return null;
        const st=getComputedStyle(el);
        if(st.display==='none'||st.visibility==='hidden')return null;
        const r=el.getBoundingClientRect();
        return r.width&&r.height?r:null
      };
      const clash=(a,b)=>a&&b&&a.left+.5<b.right&&a.right>b.left+.5&&a.top+.5<b.bottom&&a.bottom>b.top+.5;
      const inView=(r,name)=>r&&(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)?[name+' clipped']:[];
      const problems=[];
      const radio=box('#radio-button');
      if(!radio)return ['radio button hidden'];
      problems.push(...inView(radio,'radio'));
      const chatSel=chatOpen?'#world-chat':'#chat-preview';
      const chat=box(chatSel);
      if(!chat)problems.push(chatSel+' hidden');
      else{
        problems.push(...inView(chat,chatSel));
        if(clash(radio,chat))problems.push('radio overlaps '+chatSel);
        for(const s of ['#map-thumb','#stick','#hud .modes'])if(clash(chat,box(s)))problems.push(chatSel+' overlaps '+s)
      }
      for(const s of ['#map-thumb','#stick','#hud .modes'])if(clash(radio,box(s)))problems.push('radio overlaps '+s);
      return problems
    },chatOpen);
    assert.deepEqual(issues,[],`${width}x${height} chatOpen=${chatOpen}: ${issues.join(', ')}`)
  };
  await key('/');await panel.waitFor({state:'hidden'});
  await page.keyboard.type('t8[]');assert.equal(await page.inputValue('#world-message'),'t8[]');
  assert(await button.isVisible(),'opening world chat hid the radio button');await playing('lake');
  for(const [w,h] of [[1440,900],[1280,720],[1080,680],[390,844],[844,390],[667,375],[568,320]]){
    await checkChatLayout(w,h,true)
  }
  await page.setViewportSize({width:1080,height:680});
  // Clicking the radio button while world chat is open cleanly swaps to the tuner.
  await button.click();await panel.waitFor();
  assert(await page.locator('#world-chat').isHidden(),'opening radio did not close world chat');
  for(const [w,h] of [[1440,900],[1080,680],[390,844],[844,390],[568,320]]){
    await key('8');await panel.waitFor({state:'hidden'});
    await checkChatLayout(w,h,false);
    await key('8');await panel.waitFor()
  }
  await page.setViewportSize({width:1080,height:680});
  await key('/');await panel.waitFor({state:'hidden'});
  assert(await button.isVisible());
  await key('Escape');
  await page.evaluate(()=>{tour.friends.chat.dispose();tour.friends.chat=null});
  await button.waitFor();
  await key(']');await playing('grove');
  assert(await panel.isHidden(),'changing tracks reopened the radio');
  await key('[');await playing('lake');
  await key('8');

  // Returning focus from the slider must leave the horn and movement keys usable.
  await page.locator('#radio-volume').click();
  await page.evaluate(()=>{tour.game.moto.horn=()=>{window.heardHorn=true}});
  await key('r');assert(await page.evaluate(()=>window.heardHorn));
  await page.keyboard.down('w');
  await page.waitForFunction(()=>tour.state.speed>0);
  await page.keyboard.up('w');
  await key('Escape');await panel.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>tour.view()),'game');
  const sound=page.locator('#tools [data-do=sound]');
  await sound.click();await paused();
  await sound.click();await playing('lake');
  await key('Escape');await paused();
  await key('Escape');await playing('lake');
  await dismount('1');

  // Stand beside an actual parked car and take it through the ordinary Enter action.
  await page.evaluate(()=>{
    const {life:{street},player,world,cars}=tour.game;
    for(const o of street.parkedCars(tour.state.x,tour.state.z,500))for(const side of [1.6,-1.6]){
      const x=o.x+Math.cos(o.a)*side,z=o.z+Math.sin(o.a)*side;
      if(world.collide(x,z,.4))continue;
      player.relocate({x,z,yaw:0,pitch:0});
      if(cars.find()?.kind==='parked')return
    }
    throw Error('No parked car found')
  });
  await page.waitForSelector('#car-near:visible');
  await key('Enter');await mode('car');await playing('lake');
  await dismount('Enter');

  // A pedestrian still hears the truck. Inside, only one tune should play at a time.
  await page.evaluate(()=>{
    const {x,z}=tour.game.hotdog.pose;
    tour.player.relocate({x:x+1.5,z,yaw:0,pitch:0})
  });
  await page.waitForSelector('#hotdog-near:visible');
  await page.waitForFunction(()=>!!tour.audio.hotdog.source);
  await key('Enter');await mode('hotdog');await playing('lake');
  await page.waitForFunction(()=>!tour.audio.hotdog.source);
  await page.setViewportSize({width:390,height:844});
  const stick=await page.locator('#stick').boundingBox();
  const radio=await button.boundingBox();
  assert(radio.y+radio.height<=stick.y,'radio covers the touch joystick');
  await button.tap();await panel.waitFor();
  await power.tap();await paused();
  await page.waitForFunction(()=>!!tour.audio.hotdog.source);
  await power.tap();await playing('lake');
  await dismount('Enter');
  await page.waitForFunction(()=>!!tour.audio.hotdog.source);
  assert.deepEqual(errors,[]);
  await page.addInitScript({content:embedded});
  await page.reload();
  await page.click('#play');await button.waitFor();await key('8');
  assert.equal(await page.textContent('#radio-title'),'Lake </script>');
  assert.equal(await music.getAttribute('src'),null);
  await power.click();
  await page.waitForFunction(()=>document.querySelector('#radio-audio').currentTime>0);
  assert(await music.evaluate(a=>a.currentSrc.startsWith('data:audio/')));
  assert.deepEqual(errors,[]);
  await checkBackend();
  console.log('Vehicle radio passed on motorcycle, parked car and hot dog truck.')
}finally{await browser.close()}
