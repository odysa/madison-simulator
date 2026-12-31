// Vite + real WebGL. Exercise the two hands and the same bag all the
// way from Open Book Café to a fishing spot on the Terrace.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
import {atChair} from './indoor-seats.mjs';
const {URL:base,WIDTH,HEIGHT,TAG,MOBILE,QUALITY}=process.env;
const phone=MOBILE==='1',tag=TAG||'break-';
const url=new URL(base||'http://127.0.0.1:5374/');
url.searchParams.set('quality',QUALITY||'performance');
url.searchParams.set('start','open-book');
url.searchParams.set('rt','off');
url.searchParams.set('inside','college');
process.env.URL=url.href;
const {browser,page,errors,key,shot}=await launch(Number(WIDTH)||(phone?390:1024),Number(HEIGHT)||(phone?844:600),phone);
const ready=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:108000});
const hit=q=>phone?page.locator(q).first().tap():page.locator(q).first().click();
const buy=(op,item)=>hit((item?'[data-product="'+item+'"] ':'#market ')+'[data-buy="'+op+'"]');
const saved=id=>page.evaluate(id=>JSON.parse(localStorage.getItem('mendota.v1')).pocket.opened[id],id);
const loaded=async id=>{
  await ready(id=>tour.view()==='game'&&tour.game.snack?.key===id&&!tour.counters.open&&
    !document.getElementById('serving').hidden,id);
  await page.evaluate(()=>tour.game.snack.ready);
  await ready(()=>tour.game.snack.rig.life>.5);
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>tour.game.renderer.getContext().getError()),0)
};
const carry=async id=>{await key('i');await buy('use',id);await loaded(id)};
const cup='open-book/cider',coffee='open-book/coffee';
const kept='brats/tenders';
try{
  page.setDefaultTimeout(95000);
  await ready(()=>window.tour);
  await hit('#play');
  await ready(()=>tour.view()==='game'&&tour.game.interior?.id===2);
  assert.equal(await page.evaluate(()=>!!tour.game.snack),false);
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource')
    .filter(r=>r.name.includes('/art/snack/')).length),0);
  await page.evaluate(()=>{
    const {player:p,game:g,counters:c}=tour;
    p.enter(g.interior,g.interior.counters[0]);g.force=true;c.update()
  });
  await hit('.market-visit');await buy('more',cup);await buy('more',coffee);
  await buy('pay');await buy('bag');await buy('use',cup);await loaded(cup);
  await shot(tag+'counter');
  // At the window a long press, an extra pointer and key auto-repeat all
  // land on the same animation. Only the first action should count.
  await atChair(page,110);
  await hit('#chair');
  await ready(()=>tour.player.chair&&tour.game.snack.rig.life>.65);
  await shot(tag+'seat');
  await page.evaluate(()=>{
    const button=document.querySelector('[data-do=taste]');
    button.click();button.click();
    tour.game.canvas.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,code:'Space',repeat:true}));
    tour.game.canvas.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,code:'Space'}))
  });
  assert.equal(await saved(cup),2);
  await ready(()=>!tour.game.snack.busy);
  assert.equal(await saved(cup),2);
  await carry(coffee);
  if(phone)await hit('[data-do=taste]');else await key('Space');
  assert.equal(await saved(coffee),2);
  await key('p');
  await ready(()=>tour.view()==='photo');
  const frozen=await page.evaluate(()=>tour.game.snack.rig.age);
  await shot(tag+'photo');
  assert.equal(await page.evaluate(()=>tour.game.snack.rig.age),frozen);
  await key('Escape');await ready(()=>tour.view()==='game');
  await carry(cup);
  assert.equal(await page.evaluate(()=>tour.game.snack.rig.remaining),2);
  await hit('#chair');await ready(()=>!tour.player.chair);
  if(phone)await hit('[data-do=pack]');else await key('k');
  assert.equal(await page.evaluate(()=>tour.game.snack.active),false);
  assert.equal(await saved(cup),2);
  assert.equal(await saved(coffee),2);
  // Use a second legitimate purchase to bring lunch to the lakeside.
  await page.evaluate(async key=>{
    const {PRODUCTS}=await import('/src/dining.js');
    const {bag,persist}=tour.counters;
    if(bag.purchase(new Map([[key,1]]),PRODUCTS.get(key).site)!=='ok')throw Error('Lunch');
    persist()
  },kept);
  await carry(kept);
  await page.evaluate(()=>tour.travel(tour.atlas.directory.resolve('steps'),'walk'));
  await ready(()=>tour.view()==='game'&&!tour.game.interior&&tour.game.snack?.active);
  await shot(tag+'lakeside');
  if(phone)await hit('[data-do=taste]');else await key('Space');
  assert.equal(await saved(kept),3);
  await key('j');
  await ready(()=>tour.game.fishing.active&&!tour.game.snack.active&&document.getElementById('serving').hidden);
  await key('j');await ready(()=>!tour.game.fishing.busy);
  await carry(kept);
  assert.equal(await page.evaluate(()=>tour.game.snack.rig.remaining),3);
  await key('2');
  await ready(()=>tour.state.mode==='bike'&&!tour.game.snack.active);
  await key('i');await buy('use',cup);
  await ready(()=>document.querySelector('.market-status')?.textContent.includes('Walk'));
  await key('Escape');await key('1');
  await ready(()=>tour.state.mode==='walk');
  await carry(kept);
  assert.equal(await saved(kept),3);
  assert.equal(await saved(cup),2);assert.equal(await saved(coffee),2);
  await hit('[data-do=pack]');
  assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>tour.game.renderer.getContext().getError()),0);
  console.log('Hot cider, coffee, seat, photo freeze, input repeat, shore, fishing, cycling and restored lunch passed.')
}finally{await browser.close()}
