import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {campusGames} from '../src/activities.js';

// Run against npm run build:gpu with a local VITE_WORLD_URL and Go server.
// Use SOLO=1 for a build without multiplayer, GAMES='' for public chat and Prop Hunt.
const root=new URL(process.env.URL||'http://127.0.0.1:5847/');
const out=process.env.OUT||'test-results/webgpu-play';
mkdirSync(out,{recursive:true});
const games=process.env.GAMES?.split(',').filter(Boolean)??campusGames.map(g=>g.id);
const local=u=>['localhost','127.0.0.1','[::1]'].includes(u.hostname);
assert(local(root),'Use a local test build');
// Use PEER=webgl to exercise a mixed room, or RENDERER=webgl to run
// the full reference path. Confirm the actual device after each game.
const backend=process.env.RENDERER||'webgpu',peer=process.env.PEER||backend;
for(const name of [backend,peer])assert(['webgl','webgpu'].includes(name));
const software=process.env.SOFTWARE==='1';
root.search=new URLSearchParams({benchmark:1,start:'bascom',mode:'walk',quality:'auto'});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding',
    ...software?['--enable-features=Vulkan','--use-vulkan=swiftshader','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]]});
const errors=[];
const wait=(page,fn,arg)=>page.waitForFunction(fn,arg,{polling:200});
const click=(page,q)=>page.locator(q).first().click();
const trigger=async(page,q)=>{
  // SwiftShader may take seconds to paint two stable frames. Use native
  // button activation for the menu steps, real pointer clicks for the shot.
  await page.waitForSelector(q,{state:'visible'});
  await page.locator(q).first().evaluate(button=>button.click())
};
async function verifyBackend(page,requested){
  const actual=await page.evaluate(async()=>{
    const r=tour.game.renderer;
    if(r.backend?.isWebGPUBackend){
      await r.backend.device.queue.onSubmittedWorkDone();
      return 'webgpu'
    }
    if(r.isWebGLRenderer){r.getContext().finish();return 'webgl'}
    return 'unsupported'
  });
  assert.equal(actual,requested,'Unexpected renderer fallback')
}
async function start(name,online,renderer=backend){
  const page=await browser.newPage({viewport:{width:640,height:360}});
  page.setDefaultTimeout(software?420000:240000);
  await page.route(u=>!local(u)&&/^https?:/.test(u.protocol),r=>r.abort());
  await page.routeWebSocket(u=>!local(u),socket=>socket.close());
  page.on('pageerror',e=>{errors.push(e.message);console.error(name,e.stack?.slice(0,500))});
  page.on('console',m=>{
    if(m.type()==='error')errors.push(m.text());
    if(['error','warning'].includes(m.type()))console.log(name,m.text().slice(0,320))
  });
  const url=new URL(root);
  url.searchParams.set('renderer',renderer);
  await page.goto(url.href);
  await page.waitForSelector('#where svg');
  if(online){
    await click(page,'#play-online');
    await page.fill('#player-name',name);
    await click(page,'[data-do=join-world]')
  }else await click(page,'#play');
  console.log(name,'loading');
  await wait(page,()=>window.tour?.view()==='game'&&document.querySelector('#loading').hidden);
  await verifyBackend(page,renderer);
  console.log(name,'ready',renderer);
  return page
}
try{
  const online=process.env.SOLO!=='1';
  const [a,b]=await Promise.all(online?[start('Maple',true),start('Oak',true,peer)]:[start('Maple',false)]);
  if(online){
    await Promise.all([a,b].map(p=>wait(p,()=>tour.friends.room?.status==='live'&&tour.friends.room.peers.size===1)));
    await Promise.all([[a,'Oak'],[b,'Maple']].map(([p,name])=>
      wait(p,name=>[...tour.friends.room.peers.values()][0]?.name===name,name)));
    console.log('Two peers connected and names synchronized');
    for(const [from,to,body] of [[a,b,'hello oak'],[b,a,'hello maple']]){
      await from.keyboard.press('Slash');
      await from.fill('#world-message',body);
      await from.press('#world-message','Enter');
      await wait(to,s=>document.querySelector('#world-chat-log').textContent.includes(s),body)
    }
    console.log('Bidirectional chat delivered');
    for(const p of [a,b]){
      if(await p.locator('#world-message').evaluate(input=>document.activeElement===input))await p.keyboard.press('Escape');
      await wait(p,()=>tour.view()==='game')
    }
    for(const [from,to] of [[a,b],[b,a]]){
      const greeting=()=>[...tour.friends.room.peers.values()][0]?.motion.samples.at(-1)?.greeting;
      await wait(to,()=>[...tour.friends.room.peers.values()][0]?.motion.samples.length>0);
      const before=await to.evaluate(greeting);
      assert(Number.isInteger(before));
      await from.evaluate(()=>tour.friends.gestures.play('wave'));
      await wait(to,last=>[...tour.friends.room.peers.values()][0]?.motion.samples.at(-1)?.greeting===(last+1)%256,before)
    }
    console.log('Bidirectional avatar greetings synchronized');
    try{
      await hunt(a,b)
    }catch(e){
      console.error('Prop Hunt',e.message);
      errors.push(e.message)
    }
    await Promise.all([verifyBackend(a,backend),verifyBackend(b,peer)]);
    await b.close();
    await a.screenshot({path:out+'/campus.png'});
    await wait(a,()=>tour.friends.room?.peers.size===0)
  }
  if(games.length)await exercise(a);
  assert.deepEqual(errors,[])
}finally{await browser.close()}

async function exercise(page){
  const inputs={bowling:['bowling','bowl'],fieldgoal:['fg','kick'],bags:['bags','toss'],pool:['pool','shoot']};
  for(const id of games){
    const spec=campusGames.find(g=>g.id===id);
    assert(spec,id);
    console.log('Launching',id);
    await page.keyboard.press('Digit6');
    await trigger(page,'[data-outing="'+id+'"]');
    if(inputs[id]){
      const [prefix,verb]=inputs[id];
      await wait(page,id=>tour.view()===id,id);
      const button='[data-'+prefix+'='+verb+']';
      await click(page,button);
      await wait(page,button=>{
        const el=document.querySelector(button);
        const phase=el?.closest('[data-phase]')?.dataset.phase;
        return el?.disabled||!!el?.closest('[hidden]')||!!phase&&phase!=='ready'
      },button)
    }else if(spec.hunt){
      await wait(page,()=>tour.view()==='pause'&&!!tour.flock.hunt);
      await click(page,'#panel .primary[data-do=dismiss]');
      await wait(page,()=>tour.view()==='game')
    }else if(spec.cast){
      await wait(page,()=>tour.view()==='game'&&tour.game.fishing.busy&&!!tour.game.fishing.line.trip.stop);
      await click(page,'#fishing-action');
      await wait(page,()=>tour.game.fishing.line.casts>0)
    }else{
      await wait(page,race=>tour.view()==='game'&&tour.state.mode==='sail'&&tour.game.regatta?.course.id===race,spec.race);
      await page.keyboard.press('w');
      await wait(page,()=>tour.game.regatta.elapsed>0)
    }
    await verifyBackend(page,backend);
    await page.screenshot({path:out+'/'+id+'.png'});
    console.log('Rendered',id);
    if(inputs[id]){
      await trigger(page,'[data-'+inputs[id][0]+'=leave]:visible');
      await wait(page,()=>tour.view()==='game')
    }
  }
}

async function hunt(a,b){
  const pages=[a,b];
  const button='#prop-hunt button:first-of-type';
  await Promise.all(pages.map(p=>wait(p,()=>tour.friends.room.hunt?.phase==='idle')));
  // The compact HUD hides the games pill below 380 CSS pixels. The
  // existing Games shortcut also opens the activity list in that layout.
  await a.keyboard.press('Digit6');
  await trigger(a,'[data-do=start-prop-hunt]');
  console.log('Prop Hunt round requested');
  await wait(b,q=>document.querySelector(q)?.textContent==='Join',button);
  await trigger(b,button);
  console.log('Prop Hunt invite accepted');
  const stage=phase=>Promise.all(pages.map(p=>p.waitForFunction(phase=>tour.friends.room.hunt?.phase===phase,phase,{timeout:45000,polling:150})));
  await stage('hide');
  console.log('Prop Hunt assigned roles');
  const roles=await Promise.all(pages.map(p=>p.evaluate(()=>{
    const r=tour.friends.room;
    return r.hunt.players[r.id]
  })));
  const seeker=roles.indexOf(0);
  assert(seeker>=0&&roles[1-seeker]>0);
  const prop=pages[1-seeker];
  await wait(prop,q=>document.querySelector(q)?.textContent==='Change prop',button);
  await trigger(prop,button);
  await wait(prop,prev=>{
    const r=tour.friends.room,role=r.hunt.players[r.id];
    return role>0&&role!==prev
  },roles[1-seeker]);
  await stage('seek');
  await wait(pages[seeker],q=>document.querySelector(q)?.textContent==='Tag',button);
  await trigger(pages[seeker],button);
  await stage('over');
  for(const p of pages)assert.equal(await p.evaluate(()=>tour.friends.room.hunt.winner),'seeker');
  console.log('Prop Hunt joined, changed disguise, tagged, synchronized winner')
}
