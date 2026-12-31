// Public room integration test. Two separate browser contexts. The code
// exists only during this test. Invitations and player IDs stay out of logs.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
import {cleanCode,CODE} from '../src/room-wire.js';
const home=process.env.PAGES_URL||'https://odysa.github.io/madison-simulator/';
const companion=process.env.WORKER_URL||'https://autumn-in-madison.sapphirewombat7.chatgpt.site/';
const output=process.env.OUT,indoor=process.env.INSIDE||'',angling=!indoor&&process.env.ANGLING==='1';
if(output)mkdirSync(output,{recursive:true});
const start=Date.now(),log=(...v)=>console.log(Math.round((Date.now()-start)/1000)+'s',...v);
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:[
  '--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
const errors=[],seats=[],stats=[];
const room=key=>'[data-room="'+key+'"]';
const hit=(p,q)=>p.locator(q).first().click();
const ready=(p,q)=>p.locator(q).first().waitFor({state:'visible'});
const show=p=>p.waitForFunction(()=>!document.querySelector('#hud').hidden&&
  !document.querySelector('#panel').open&&document.querySelector('#loading').hidden);
const members=(p,n)=>p.waitForFunction(n=>document.querySelector('.room-size b')?.textContent.startsWith(n+' of 4'),n);
async function capture(p,key){
  if(output)await p.screenshot({path:output+'/'+key+'.jpg',quality:94})
}
async function open(host,code){
  const phone=!!code;
  const p=await browser.newPage({viewport:phone?{width:375,height:768}:{width:880,height:504},
    hasTouch:phone,isMobile:phone,deviceScaleFactor:1});
  p.setDefaultTimeout(125000);
  p.on('pageerror',e=>{log('Page error',e.name,e.message.slice(0,120));errors.push('page')});
  p.on('console',m=>{if(m.type()==='error'){
    log('console',m.text().replace(/https?:[^ ]+/g,'…').slice(0,214));errors.push('console')
  }});
  let updates=0;
  p.lineOut=false;
  p.on('request',r=>{if(r.url().includes('/api/lakeside/'))updates++});
  p.on('response',r=>{
    if(r.url().includes('/api/lakeside/')){
      stats.push(r.status());
      if(phone&&(!p.sawGesture||angling&&!p.lineOut)&&r.status()===200)r.json().then(({members})=>{
        if(angling&&members?.some(([, , ,s])=>s[12]===2&&Math.hypot(s[13],s[14])>700))p.lineOut=true;
        if(!p.sawGesture&&members?.some(row=>row[3][9])){p.sawGesture=true;log('Guest received wave packet')}
      }).catch(()=>{})
    }
    if(r.status()>=400)log('HTTP',r.status(),new URL(r.url()).pathname)
  });
  const url=new URL(host);
  url.searchParams.set('quality','performance');
  url.searchParams.set('rt','off');
  url.searchParams.set('start',angling?'mendota':'terrace');
  if(angling){
    url.searchParams.set('light','afternoon');
    url.searchParams.set('mode','walk');
    if(!phone)url.searchParams.set('fish','1')
  }
  if(indoor&&!phone){
    url.searchParams.set('mode','walk');
    url.searchParams.set('inside',indoor)
  }
  if(code)url.hash='room='+code;
  const response=await p.goto(url.href,{waitUntil:'domcontentloaded'});
  assert(response.ok());
  await hit(p,'#play');
  await ready(p,phone?room('join'):'#hud');
  const bytes=await p.evaluate(()=>performance.getEntriesByType('resource').reduce((sum,entry)=>sum+entry.transferSize,0));
  log(phone?'Guest ready':'Host ready',url.hostname,await p.locator('script[src*="index-"]').first().getAttribute('src'),Math.round(bytes/1024)+' KiB transferred');
  if(indoor){
    const bytes=await p.evaluate(()=>performance.getEntriesByType('resource')
      .filter(r=>/\/inside\/|\/assets\/(rathskeller|college-visit|redgym)-/.test(new URL(r.name).pathname))
      .reduce((total,r)=>total+r.transferSize,0));
    if(phone)assert.equal(bytes,0,'The outdoor guest downloaded the room before going inside');
    else await ready(p,'#hud.inside');
    log('Interior resources before Meet',Math.round(bytes/1024),'KiB')
  }
  assert.equal(updates,0);
  assert.equal(await p.evaluate(()=>!!window.tour),false);
  if(!phone){await p.keyboard.press('v');await ready(p,room('create'))}
  assert.equal(await p.locator('#friends [name="direct"]').isChecked(),false);
  await hit(p,room(phone?'join':'create'));
  seats.push(p);
  await members(p,phone?2:1);
  return p
}
async function leave(p){
  if(!await p.locator(room('leave')).isVisible())await hit(p,'[data-do="friends"]');
  await hit(p,room('leave'));
  await show(p);
  seats.splice(seats.indexOf(p),1)
}
try{
  const a=await open(home);
  const code=cleanCode(await a.locator('.room-share span').textContent());
  assert(CODE.test(code));
  log('One host');
  const b=await open(companion,code);
  await members(a,2);
  assert(!new URL(b.url()).hash);
  log('Two members joined');
  await hit(b,room('meet'));
  await show(b);
  await ready(b,'.friend-label');
  assert.match(await b.locator('.friend-label').textContent(),/Cardinal/);
  log('Guest meets host');
  if(indoor)await ready(b,'#hud.inside #door');
  await capture(b,'phone-meet');
  if(angling){
    await hit(a,'.room-resume');await show(a);
    await ready(a,'#fishing-hud[data-phase="ready"]');
    await capture(a,'tackle');
    await a.keyboard.press('Space',{delay:295});
    await ready(a,'#fishing-hud[data-phase="retrieve"]');
    for(let i=0;i<70&&!b.lineOut;i++)await b.waitForTimeout(165);
    assert(b.lineOut,'cast distance sent to guest');
    log('Guest received the cast from the pier');
    await capture(b,'friend-fishing');
    await a.keyboard.press('j');await a.locator('#fishing-hud').waitFor({state:'hidden'});
    await a.keyboard.press('v');await ready(a,'.room-resume')
  }
  await hit(b,'#map-thumb');
  await ready(b,'button[data-peer]');
  await hit(a,'.room-resume');
  await show(a);
  await a.keyboard.press('m');
  await ready(a,'button[data-peer]');
  log('Both have friend pins');
  await capture(a,'map');
  await hit(a,'button[data-peer]');
  await show(a);
  await ready(a,'.friend-label');
  assert.match(await a.locator('.friend-label').textContent(),/Blue Jay/);
  await capture(a,'map-meet');
  log('Host meets guest by pin');
  await a.keyboard.press('v');
  await members(a,2);log('Host roster ready');
  await b.locator('button[data-peer]').first().tap();
  await show(b);
  await ready(b,'.friend-label');
  // A software renderer can spend longer than a full gesture on one
  // readback. Observe each live text change instead of polling a frame.
  await b.evaluate(()=>{
    const label=document.querySelector('.friend-label');
    const watch=new MutationObserver(()=>{
      if(!label.hidden&&label.textContent.includes('Waving')){
        window.sawWave=true;watch.disconnect()
      }
    });
    watch.observe(label,{subtree:true,childList:true,characterData:true,attributes:true})
  });
  log('Guest in position for the gesture');
  await hit(a,room('wave'));
  log('Sent wave');
  await b.waitForFunction(()=>window.sawWave,null,{timeout:27000});
  log('Guest sees wave');
  if(indoor){
    await hit(a,'#door');await show(a);await ready(a,'#hud:not(.inside)');
    await b.locator('.friend-label').waitFor({state:'hidden'});
    log('The indoor guest cannot see through the walls')
  }
  await hit(a,'[data-do="friends"]');await members(a,2);
  await leave(b);await members(a,1);
  await leave(a);
  log('Both left, service responses',stats.length,'errors',errors.length);
  assert.deepEqual(errors,[]);
  assert(stats.length>=6&&stats.every(n=>n===200||n===204))
}catch(error){
  for(const [i,p] of seats.entries()){
    const details=await p.evaluate(()=>({
      modal:document.querySelector('#panel')?.dataset.name,
      open:document.querySelector('#panel')?.open,
      progress:!document.querySelector('#loading')?.hidden,
      status:document.querySelector('.room-status')?.textContent,
      member:document.querySelector('#friend-roster li:last-child small')?.textContent,
      label:document.querySelector('.friend-label')?.textContent,
      hidden:document.querySelector('.friend-label')?.hidden,
      connected:document.querySelector('[data-do="friends"]')?.getAttribute('aria-label')
    })).catch(()=>null);
    log('Player',i,details)
  }
  throw error
}finally{
  for(const p of [...seats].reverse()){
    p.setDefaultTimeout(5000);
    await leave(p).catch(()=>{});
  }
  await browser.close()
}
