// URL=http://127.0.0.1:5174/ [MOBILE=1] node tests/bags-live.mjs
// Launch through the same link and controls that a visitor uses.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
for(const [k,v] of Object.entries({bags:'1',quality:process.env.QUALITY||'performance',rt:process.env.RT||'off'}))url.searchParams.set(k,v);
process.env.URL=url.href;
const mobile=!!process.env.MOBILE,tag=mobile?'bags-phone':'bags-desktop';
const {page,browser,shot,key,errors}=await launch(...(mobile?[390,844,true]:[890,545,false]));
page.setDefaultTimeout(240000);
const press=async name=>{
  const el=page.locator('#bags [data-bags="'+name+'"]:visible').last();
  if(mobile)await el.tap();else await el.click()
};
try{
  // Hold the first import through arrival so a preload failure and a failed
  // launch cannot accidentally exercise two different requests.
  if(process.env.BAGS_LOAD_FAILURE)await page.evaluate(async()=>{
    const {activities}=await import('/projects/madison/code/runtime/gameplay/activities/activity-registry.js');
    const load=activities.bags.load;
    activities.bags.load=()=>new Promise((_,reject)=>{
      window.failBags=()=>{
        activities.bags.load=load;
        reject(Error('Cornhole chunk unavailable'))
      }
    })
  });
  if(mobile)await page.tap('#play');else await page.click('#play');
  const onCourt=()=>page.waitForFunction(()=>window.tour?.view()==='bags'&&tour.game.bags?.ready&&tour.game.bags.view.half>0);
  const outside=()=>page.waitForFunction(()=>tour.view()==='game'&&tour.game.bagsCourt.group&&
    !document.querySelector('#bags')&&document.querySelector('#bags-near').offsetWidth);
  const inspect=()=>page.evaluate(()=>{
    const {game,state}=tour;
    if(game.renderer.getContext().getError())throw Error('WebGL error');
    return [state.x,state.z,state.yaw,state.pitch,state.foot,document.querySelectorAll('canvas').length]
  });
  if(process.env.BAGS_LOAD_FAILURE){
    await page.waitForFunction(()=>window.failBags&&window.tour?.view()==='loading'&&
      tour.game.bagsCourt.paused&&document.querySelector('#loading strong').textContent==='Cornhole');
    await page.evaluate(()=>window.failBags());
    await outside();
    assert(await page.evaluate(()=>!tour.game.bagsCourt.paused&&document.querySelector('#loading').hidden));
    await page.click('#bags-near')
  }
  await onCourt();
  const began=await inspect();
  assert(await page.evaluate(()=>tour.game.bagsCourt.paused&&!tour.game.bagsCourt.group));
  await shot(tag+'-ready');
  const lens=await page.evaluate(()=>{
    const {view}=tour.game.bags;
    const p=view.project(0,.9906),hit=view.pick(p.x,p.y,true);
    return {p,hit}
  });
  assert(Math.hypot(lens.hit.x,lens.hit.p-.9906)<1e-7);
  await press('help');
  await page.waitForSelector('#bags .bag-shade:visible');
  if(mobile)await press('resume');else await key('Escape');
  await press('lob');
  if(mobile)await page.touchscreen.tap(lens.p.x,lens.p.y);
  else{
    await page.mouse.move(lens.p.x+29,lens.p.y);
    await page.mouse.down();
    await page.mouse.move(lens.p.x-28,lens.p.y+24,{steps:3});
    await page.mouse.up();
    assert(await page.evaluate(()=>tour.game.bags.target.x<-.037&&tour.game.bags.target.p<.93));
    await key('c');await key('ArrowRight');await key('ArrowLeft');
    await key('Shift+ArrowDown');await key('Shift+ArrowUp')
  }
  assert(await page.evaluate(()=>tour.game.bags.target.loft&&Math.abs(tour.game.bags.target.x)<.012));
  if(mobile)await press('toss');else await key('Space');
  await page.waitForFunction(()=>tour.game.bags.sim.bags.length===1);
  await press('help');
  const when=await page.evaluate(()=>tour.game.bags.sim.bags.at(-1).time);
  await page.waitForTimeout(180);
  assert.equal(await page.evaluate(()=>tour.game.bags.sim.bags.at(-1).time),when);
  await press('resume');
  await page.waitForFunction(()=>tour.game.bags.ready&&tour.game.bags.sim.bags.length===2);
  assert.equal(await page.evaluate(()=>tour.game.bags.sim.bags[0].phase),'hole');
  await shot(tag+'-turn');
  await press('mode');await press('pair');
  await press('slide');await press('toss');
  await page.waitForFunction(()=>tour.game.bags.ready&&tour.game.bags.sim.turn===1);
  // Leave a two-player round without losing whose turn it is.
  if(mobile)await press('leave');else await key('Escape');
  await outside();
  assert.deepEqual(await inspect(),began);
  await shot(tag+'-walk');
  assert(await page.evaluate(()=>{
    const {bagsCourt:c,bags:b}=tour.game;
    return !c.paused&&c.group.children.length===3&&c.group.children.every(m=>m.count===2)&&!b.root&&!b.view
  }));
  if(mobile)await page.tap('#bags-near');else await key('Enter');
  await onCourt();
  assert(await page.evaluate(()=>tour.game.bags.sim.turn===1&&tour.game.bags.sim.mode==='pair'&&!tour.game.bagsCourt.group));
  await press('mode');await press('solo');
  for(let i=0;i<4;i++){
    await press('toss');
    await page.waitForFunction(()=>tour.game.bags.ready||tour.game.bags.panel==='result')
  }
  const result=await page.evaluate(()=>[tour.game.bags.sim.points[0],Number(localStorage.getItem('madverse.bags.solo'))]);
  assert(result[0]>=1&&result[1]===result[0]);
  await shot(tag+'-result');
  await press('solo');
  assert(await page.evaluate(()=>tour.game.bags.ready&&!tour.game.bags.sim.bags.length));
  await press('leave');
  await outside();
  assert.deepEqual(await inspect(),began);
  if(!mobile){
    await key('p');
    await page.waitForFunction(()=>tour.view()==='photo'&&tour.game.bagsCourt.group);
    await key('Escape');
    await outside();
    await key('u');
    await page.waitForFunction(()=>tour.game.drone.flying&&document.querySelector('#bags-near').hidden);
    await key('u');
    if(await page.evaluate(()=>!!tour.game.drone.homing))await key('u');
    await outside();
    assert.deepEqual(await inspect(),began)
  }
  await page.click('[data-do=pause]');
  await page.click('[data-do=home]');
  await page.waitForFunction(()=>tour.view()==='title');
  assert(await page.evaluate(()=>!tour.game.bagsCourt.group&&!tour.game.bags));
  assert.equal(errors.length,0);
  console.log(tag,'Deep link, controls, CPU, two players, walk-up, replay, scores, campus and shared GL context passed')
}finally{await browser.close()}
