// Two real player sessions. Run on the room-enabled dev server with WebGL 2.
// Use DRAW_LIMIT=1 to cap idle repainting between steps on software GL.
// PIERS=summer starts the host on the seasonal swim pier instead.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {invitation} from '../src/room-meet.js';
const seating=process.env.TERRACE==='1';
const afloat=process.env.AFLOAT==='1',indoors=!!process.env.INSIDE||process.env.INDOORS==='1',fishing=process.env.ANGLING==='1';
const standard=!afloat&&!indoors&&!seating&&!fishing;
const swimPier=standard&&process.env.PIERS==='summer';
const base=process.env.URL||'http://127.0.0.1:5227/';
const out=process.env.OUT||'../scratch',tag=process.env.TAG||'players-';
mkdirSync(out,{recursive:true});
const chromiumPath=process.env.CHROME||'/usr/bin/chromium';
const browser=await chromium.launch({executablePath:chromiumPath,
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
const errors=[],requests=[];
const start=Date.now(),log=(...a)=>console.log(Math.round((Date.now()-start)/1000)+'s',...a);
const shot=(page,name)=>page.screenshot({path:out+'/'+tag+name+'.jpg',quality:94,timeout:85000,
  mask:[page.locator('.room-share span,#friend-link:visible')]});
const tap=(page,s)=>page.locator(s).first().click({timeout:125000});
const wait=(page,fn,arg)=>page.waitForFunction(fn,arg,{timeout:120000,polling:145});
const peers=(page,n)=>wait(page,n=>tour.friends.room?.status==='live'&&tour.friends.room.peers.size===n,n);
async function enter(link,phone){
  const page=await browser.newPage({viewport:phone?{width:390,height:812}:{width:965,height:583},
    hasTouch:phone,isMobile:phone,deviceScaleFactor:1});
  page.setDefaultTimeout(125000);
  page.on('console',m=>{
    if(indoors&&m.type()==='warning'&&m.text().includes('GL_'))log(m.text().slice(0,320));
    if(m.type()==='error'){errors.push(m.text());console.error('console',m.text().slice(0,490))}
  });
  page.on('pageerror',e=>{console.error('Game error',e.message);errors.push(e.message)});
  page.on('request',r=>{
    if(!r.url().includes('/api/lakeside/'))return;
    requests.push(phone);
    if(new URL(r.url()).search||r.headers().referer)errors.push('Room request included query or referrer')
  });
  await page.routeWebSocket(u=>u.protocol==='ws:'&&u.hostname==='127.0.0.1',()=>{});
  const url=new URL(link);
  url.searchParams.set('quality','performance');url.searchParams.set('rt','off');url.searchParams.set('renderer','webgl2');
  if(indoors){
    url.searchParams.set('mode','walk');
    url.searchParams.set('start',process.env.INSIDE==='college'?'open-book':process.env.INSIDE==='redgym'?'uw-343':'rathskeller');
    if(!phone)url.searchParams.set('inside',process.env.INSIDE||'union')
  }
  if(seating&&!phone){
    url.searchParams.set('start','terrace');
    url.searchParams.set('mode','walk');
    url.searchParams.set('sit','1')
  }
  if(afloat){url.searchParams.set('mode','sail');url.searchParams.set('start','terrace');url.searchParams.set('light','afternoon')}
  if(fishing){url.searchParams.set('mode','walk');url.searchParams.set('start','mendota')}
  if(phone)await page.addInitScript(summerPiers=>{
    localStorage.setItem('mendota.v1',JSON.stringify({
      summerPiers,mode:'bike',origin:'library',afternoon:true,sound:false
    }))
  },url.searchParams.get('piers')!=='summer');
  else{
    // Observe the exact string produced by the host's button. Use a local
    // clipboard for the link and the visible manual-copy field for the code.
    await page.addInitScript(summer=>{
      Object.defineProperty(navigator,'clipboard',{value:{async writeText(text){
        if(!text.includes('#room='))throw Error('Use the manual copy field');
        window.copiedLink=text
      }}});
      localStorage.setItem('mendota.v1',JSON.stringify({summerPiers:summer,sound:false}))
    },swimPier);
    if(swimPier){url.searchParams.set('start','steps');url.searchParams.set('mode','walk')}
  }
  await page.goto(url.href);
  await wait(page,()=>window.tour||document.querySelector('#panel[data-name=error]'));
  await page.evaluate(slow=>{
    if(!window.tour)throw Error(document.querySelector('#panel').textContent);
    if(slow==='afloat'){
      // The helm test drives the real physics clock at chosen intervals,
      // while two independent browsers exchange samples in real time.
      const raf=requestAnimationFrame.bind(window);
      window.requestAnimationFrame=cb=>cb.name==='update'?-1:raf(cb);
      return
    }
    if(!slow)return;
    const {game}=tour;
    const draw=game.render.bind(game);
    game.render=(dt,opt)=>{
      if(dt===0||opt?.force||game.force||!game.ready)draw(dt,opt)
    }
  },afloat||indoors||fishing||seating?'afloat':process.env.DRAW_LIMIT==='1');
  await tap(page,'#play');
  await wait(page,()=>!document.querySelector('#hud').hidden&&document.querySelector('#loading').hidden);
  log('Ready',phone?'touch':'desktop');
  return page
}
async function render(page,name){
  const report=await page.evaluate(()=>{
    const {game:g,friends:f,state:s}=tour;
    g.render(0);
    const gl=g.renderer.getContext(),peer=[...f.room.peers.values()][0];
    const p=peer.motion.read(performance.now());
    const record=f.company?.records.get(peer.id);
    const pixels=g.canvas.toDataURL('image/jpeg',.966).split(',')[1];
    return {name:peer.name,mode:p.mode,d:Math.hypot(s.x-p.x,s.z-p.z),
      label:document.querySelector('.friend-label')?.textContent,visible:record?.actor.mesh.visible,
      model:record?.actor.source?.id,count:g.renderer.info.render.calls,pixels,gl:gl.getError()}
  });
  const {pixels,...r}=report;
  writeFileSync(out+'/'+tag+name+'.jpg',Buffer.from(pixels,'base64'));
  log(name,r);
  assert.equal(r.gl,0);
  assert(r.model&&r.visible&&r.count>25&&r.d>.8);
  return r
}
try{
  const a=await enter(base,false);
  if(swimPier)assert(await a.evaluate(async()=>{
    const {swim}=await import('/src/waterfront.js');
    const [x,z]=swim.point(0,32),{game,state}=tour;
    game.place({x,z,yaw:2,pitch:-9});
    return game.world.summerPiers&&game.world.deck(state.x,state.z)===swim.level
  }));
  assert.equal(requests.length,0);
  await a.keyboard.press('v');
  await a.waitForSelector('#friends [data-room="create"]');
  await shot(a,'new');
  assert.equal(await a.isChecked('#friends [name="direct"]'),false);
  await tap(a,'[data-room="create"]');await peers(a,0);
  const code=await a.evaluate(()=>tour.friends.room.code);
  await tap(a,'[data-room="copy-link"]');
  await wait(a,()=>!!window.copiedLink);
  const href=await a.evaluate(()=>window.copiedLink);
  const link=new URL(href);
  assert(link.hash==='#room='+code);
  assert.deepEqual([...link.searchParams.keys()],['start','mode','light','piers']);
  const summer=await a.evaluate(()=>tour.game.world.summerPiers);
  assert.equal(link.searchParams.get('piers'),summer?'summer':'fall');
  await tap(a,'[data-room="copy-code"]');
  await a.waitForSelector('#friend-link:visible');
  const manualCode=await a.inputValue('#friend-link');
  assert(invitation(manualCode)===code);
  const b=await enter(href,true);
  await b.waitForSelector('[data-room="join"]');
  assert.equal(await b.evaluate(()=>!!tour.friends.room),false);
  assert(!requests.includes(true),'Guest contacted the room before consent');
  await peers(a,0);
  await shot(b,'consent');
  // A fragment-only navigation while this dialog is open must not post
  // either code. Restore the invitation for the real join below.
  assert(await b.evaluate(async()=>{
    const f=tour.friends,{href}=location,{invite,start}=f;
    let attempted=false;
    try{
      f.start=()=>{attempted=true};
      history.replaceState(history.state,'',location.pathname+location.search+'#changed');
      await f.action('join');
      return !attempted&&!f.invite&&!!document.querySelector('#room-code')
    }finally{
      history.replaceState(history.state,'',href);
      f.invite=invite;f.start=start;f.mount()
    }
  }));
  await tap(b,'[data-room="join"]');
  await Promise.all([peers(a,1),peers(b,1)]);
  const joined=new URL(b.url());
  assert.equal(joined.hash,'');
  assert.deepEqual([...joined.searchParams.keys()],['quality','rt','renderer'],'A reload should use the guest’s own scene');
  assert.equal(await b.evaluate(()=>tour.game.world.summerPiers),summer);
  assert.equal(await b.evaluate(()=>JSON.parse(localStorage.getItem('mendota.v1')).summerPiers),!summer);
  await shot(a,'members');await shot(b,'list');
  await tap(b,'[data-room="meet"]');
  await wait(b,()=>tour.view()==='game'&&document.querySelector('#loading').hidden);
  await wait(a,()=>{const s=tour.state,p=[...tour.friends.room.peers.values()][0]?.motion.read(performance.now());
    return p&&(p.interior||Math.hypot(s.x-p.x,s.z-p.z)>2)});
  if(swimPier)assert(await b.evaluate(()=>{
    const {state,game}=tour;
    return game.world.deck(state.x,state.z)>.9&&!game.world.collide(state.x,state.z,.52)
  }));
  await tap(a,'.room-resume');
  if(seating){
    const {testSeats}=await import('./terrace-friends.mjs');
    await testSeats({a,b,wait,log,out,tag})
  }else if(indoors){
    const {testMeeting}=await import('./indoor-friends.mjs');
    await testMeeting({a,b,wait,log,out,tag})
  }else if(fishing){
    const {testFishing}=await import('./fishing-friends.mjs');
    await testFishing({a,b,wait,log,out,tag})
  }else if(afloat){
    const {testBoats}=await import('./two-boats.mjs');
    await testBoats({a,b,wait,log,out,tag})
  }else{
    assert.equal((await render(b,'friend')).name,'Cardinal');
    await shot(b,'touch');
    await a.keyboard.press('y');
    await wait(b,()=>[...tour.friends.room.peers.values()][0].motion.samples.at(-1).greeting===1);
    const greeting=await render(b,'hello');
    assert.match(greeting.label,/Waving/);
    await a.keyboard.press('3');
    await wait(b,()=>[...tour.friends.room.peers.values()][0].motion.read(performance.now()).mode==='recumbent');
    assert.equal((await render(b,'recumbent')).mode,'recumbent');
    await a.keyboard.press('2');
    await wait(b,()=>[...tour.friends.room.peers.values()][0].motion.read(performance.now()).mode==='bike');
    assert.equal((await render(b,'bike')).mode,'bike');
  }
  await tap(b,'#tools [data-do="friends"]');
  await tap(b,'[data-room="leave"]');
  await peers(a,0);
  assert.equal(await a.locator('.friend-label').count(),0);
  assert.equal(await b.evaluate(()=>tour.friends.company),null);
  if(standard){
    for(const text of [href,manualCode]){
      await tap(b,'#tools [data-do="friends"]');
      await b.locator('#room-code').fill(text);
      await tap(b,'#friend-code button');
      await Promise.all([peers(a,1),peers(b,1)]);
      await tap(b,'[data-room="leave"]');await peers(a,0)
    }
    const prefs=await b.evaluate(()=>{
      const {summerPiers,origin,mode,afternoon}=JSON.parse(localStorage.getItem('mendota.v1'));
      return [summerPiers,origin,mode,afternoon]
    });
    assert.deepEqual(prefs,[!summer,'library','bike',true]);
    log('Pasted invite link and room code rejoined. Guest defaults retained.')
  }
  await a.keyboard.press('v');
  await tap(a,'[data-room="leave"]');
  assert.equal(await a.evaluate(()=>tour.friends.company),null);
  assert.deepEqual(errors,[]);
  if(seating)log('Terrace introduction, occupied seats, simultaneous sit, wave and standing passed.');
  else if(indoors)log('Invitation, interior meeting, wave and return passed.');
  else if(fishing)log('Consent, pier and kayak casting, visible lure, stowing and leaving passed.');
  else if(afloat)log('Consent, two boats, five rig channels and leaving passed.');
  else log('No network calls before consent. Invitation, one mobile guest, meeting, wave, riding and leaving passed.')
}finally{await browser.close()}
