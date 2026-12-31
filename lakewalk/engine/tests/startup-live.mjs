// Start indoors, disable the network for the first exit, then try
// again. Do not abandon a seated player or leak a second exterior scene.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
import {atChair} from './indoor-seats.mjs';
const {URL:base,INSIDE,MOBILE,TAG}=process.env;
const site=INSIDE||'college',phone=MOBILE==='1',tag=TAG||'startup-';
const url=new URL(base||'http://127.0.0.1:5174/');
url.searchParams.set('inside',site);
url.searchParams.set('start',site==='college'?'open-book':site==='union'?'rathskeller':'uw-343');
url.searchParams.set('quality','performance');
url.searchParams.set('rt','off');
process.env.URL=url.href;
const {browser,page,errors,start,key,shot}=await launch(...(phone?[390,844,true]:[876,508,false]));
const wait=fn=>page.waitForFunction(fn,null,{timeout:120000});
const outside=()=>tour.view()==='game'&&!tour.game.interior&&tour.game.outdoors;
const inside=()=>tour.view()==='game'&&!!tour.game.interior&&tour.player.chair&&!tour.game.outdoors;
const hit=sel=>phone?page.locator(sel).first().tap():page.locator(sel).first().click();
const read=()=>page.evaluate(()=>{
  const {state:s,player:p,game:g}=tour;
  return [s.x,s.z,s.foot,s.yaw,p.eye,g.interior?.id,g.scene.children.length,
    g.light.u.closeTex.value?.isTexture||false,g.renderer.getContext().getError()]
});
try{
  await wait(()=>window.tour);
  await start();
  await wait(()=>tour.game.interior&&!tour.game.outdoors&&tour.view()==='game');
  await atChair(page,site==='college'?110:site==='union'?125:9);
  await hit('#chair');await wait(inside);
  await shot(tag+'seated');
  const before=await read();
  assert.equal(before.at(-1),0);
  assert.deepEqual(errors,[]);
  const lost=[];
  // Emulate failed texture requests only. Keep room messages and Vite
  // itself available, as a second confirmation that exit is independent.
  await page.route(u=>/\/art\/(?:compact\/)?close\.webp$/.test(u.pathname),r=>{
    lost.push(r.request().url());return r.abort('internetdisconnected')
  });
  await hit('#door');
  await wait(()=>tour.view()==='game'&&document.getElementById('toast').textContent.includes('outside again'));
  assert.equal(lost.length,3);
  await wait(inside);
  assert.deepEqual(await read(),before);
  assert(await page.evaluate(()=>!tour.game.districts&&!tour.game.lakeData));
  console.log('Still seated after failed download',JSON.stringify(before));
  await shot(tag+'recover');
  await page.unrouteAll({behavior:'wait'});
  assert.deepEqual(errors.filter(e=>!String(e).includes('ERR_INTERNET_DISCONNECTED')),[]);
  errors.length=0;
  await key('x');await wait(()=>!tour.player.chair);
  await hit('#door');await wait(outside);
  await wait(()=>document.getElementById('loading').hidden);
  const after=await read();
  assert.equal(after.at(-1),0);
  assert.equal(after.at(-2),true);
  assert.deepEqual(errors,[]);
  await shot(tag+'returned');
  assert(await page.evaluate(()=>tour.game.stream.active.size>0&&tour.game.weather.water.parent===tour.game.scene));
  console.log('Recovered all assets and completed the first outdoor frame',JSON.stringify(after))
}finally{await browser.close()}
