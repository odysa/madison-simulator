// The same lakeside breakfast on the desktop and a small touch display.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
const tag=process.env.TAG||'breakfast-',phone=process.env.MOBILE==='1';
url.search='?start=terrace&sit=1&quality='+(process.env.QUALITY||'performance')+'&light='+(process.env.LIGHT||'morning');
process.env.URL=url.href;
const {page,browser,shot,errors,key}=await launch(Number(process.env.WIDTH)||(phone?390:1030),Number(process.env.HEIGHT)||(phone?844:630),phone);
const ready=fn=>page.waitForFunction(fn,null,{timeout:98000});
const hit=q=>phone?page.locator(q).first().tap():page.locator(q).first().click();
try{
  page.setDefaultTimeout(67000);
  await ready(()=>window.tour);
  await hit('#play');
  await ready(()=>tour.view()==='game'&&tour.player.chair);
  assert.equal(await page.evaluate(()=>tour.game.outdoorChairs.seats.indexOf(tour.player.chair.at)),12);
  await shot(tag+'lake');
  const order='colectivo/latte';
  await page.evaluate(order=>{
    const {game,player,counters,indoors}=tour;
    if(game.world.collide(player.chair.returnTo.x,player.chair.returnTo.z,.34))throw Error('Blocked seat');
    if(indoors.seatButton.hidden)throw Error('Hidden');
    counters.bag.bag.set(order,1)
  },order);
  await key('i');await hit('[data-product="'+order+'"] [data-buy=use]');
  await ready(()=>tour.game.snack?.rig.life>.72);
  await page.evaluate(()=>tour.game.snack.ready);
  await shot(tag+'latte');
  if(phone)await hit('[data-do=taste]');else await key('Space');
  await ready(()=>!tour.game.snack.busy);
  assert.equal(await page.evaluate(k=>tour.counters.bag.left(k),order),2);
  assert.equal(await page.evaluate(()=>tour.game.renderer.getContext().getError()),0);
  if(phone)await hit('#chair');else await key('x');
  await ready(()=>!tour.player.chair);
  assert(await page.evaluate(()=>tour.game.snack.active&&!tour.game.world.collide(tour.state.x,tour.state.z,.22)));
  await page.evaluate(()=>{tour.state.yaw=346.73;tour.indoors.update()});
  await hit('#chair');
  await ready(()=>tour.player.chair);
  await key('3');
  await ready(()=>!tour.player.chair&&tour.state.mode==='recumbent'&&!tour.game.snack.active);
  assert(await page.evaluate(()=>!tour.game.world.collide(tour.state.x,tour.state.z,.33)));
  await key('1');
  await page.evaluate(()=>{tour.state.yaw=346.73;tour.indoors.update()});
  await hit('#chair');
  await ready(()=>tour.player.chair);
  await key('j');
  await ready(()=>!tour.player.chair&&tour.game.fishing.busy);
  assert.deepEqual(errors,[]);
  console.log('Seat, in-hand latte, stand, recumbent and fishing passed.')
}finally{await browser.close()}
