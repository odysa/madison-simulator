// Run with a Vite dev server. FAST=1 uses real navigation and a dummy
// renderer so the responsive ordering flow can run on a CPU-only builder.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {VENUES} from '../src/dining.js';
const origin=process.env.URL||'http://127.0.0.1:5174/';
const out=process.env.OUT,fast=process.env.FAST==='1';
if(out)mkdirSync(out,{recursive:true});
const cpu=`
import {readCampus} from '/src/geo.js';
import {Player} from '/src/player.js';
import {Terrace} from '/src/terrace.js';
import {Street} from '/src/street.js';
export class Runtime{
  constructor(canvas,state,settings,audio,toast){Object.assign(this,{canvas,state,settings,audio,toast})}
  async prepare(){
    const world=this.world=await readCampus();
    const scene={add(){}},light={solid:{},u:{}};
    new Terrace(scene,world,light);new Street(scene,world,light);
    this.player=new Player(world,this.state,this.audio,this.toast);
    this.audio.world=world;this.ready=true;
    this.optics={temporal:{reset(){}},rays:{reset(){}}};
    return this
  }
  async arrive(place){this.player.relocate(place)}
  render(dt){
    if(this.snack?.active&&!this.snack.rig.tick(dt,false))this.snack.clear()
  }
}`;
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:[
  '--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const errors=[];
async function play(device,width,height,touch){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch,isMobile:touch});
  page.on('pageerror',e=>{console.error('page error',e);errors.push(e.message)});
  page.on('console',e=>{if(e.type()==='error'){console.error(e.text().slice(0,264));errors.push(e.text().slice(0,140))}});
  await page.routeWebSocket(u=>u.protocol==='ws:',()=>{});
  if(fast)await page.route(u=>u.pathname==='/src/runtime.js',r=>r.fulfill({contentType:'application/javascript',body:cpu}));
  page.setDefaultTimeout(fast?18000:126000);
  const load=new URL(origin);
  load.searchParams.set('quality','performance');
  load.searchParams.set('rt','off');
  load.searchParams.set('start','brats');
  const click=async sel=>{const b=page.locator(sel).first();if(touch)await b.tap();else await b.click()};
  const buy=(op,key)=>click((key?'[data-product="'+key+'"] ':'#market ')+'[data-buy="'+op+'"]');
  const wait=q=>page.locator(q).first().waitFor({state:'visible'});
  const balance=()=>page.evaluate(()=>tour.counters.bag.balance);
  const stock=key=>page.evaluate(key=>tour.counters.bag.bag.get(key)||0,key);
  const taste=async(key,count)=>{
    await wait('#serving');
    for(let i=count;i>0;i--){
      assert.equal(await page.evaluate(key=>tour.counters.bag.left(key),key),i);
      assert.equal(await page.locator('#serving .amount .full').count(),i);
      if(touch||i%2)await click('[data-do="taste"]');
      else await page.keyboard.press('Space');
      await page.waitForFunction(k=>tour.counters.bag.left(k)>=0&&!tour.game.snack.busy,key);
      if(i>1)await wait('#serving [aria-disabled="false"]')
    }
    await page.waitForSelector('#serving',{state:'hidden'})
  };
  const shot=async name=>{
    if(out)await page.screenshot({path:out+'/'+device+'-'+name+'.jpg',quality:94,timeout:90000})
  };
  const fits=async()=>{
    const overflow=await page.evaluate(()=>{
      const market=document.querySelector('#market');
      if(!market)return ['no market'];
      return [market,...market.querySelectorAll('.market-pay,.market-head,.market-list,.market-near,.market-text,.market-side,.market-scroll')]
        .filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+3).map(el=>[el.className,el.clientWidth,el.scrollWidth])
    });
    assert.deepEqual(overflow,[],device+' horizontal overflow '+JSON.stringify(overflow));
    const title=page.locator('#market h3');
    assert(await title.isVisible());
    const dialog=page.locator('#panel');
    await dialog.evaluate(el=>Promise.all(el.getAnimations().map(anim=>anim.finished)));
    const rect=await dialog.boundingBox();
    assert(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=width+1&&rect.y+rect.height<=height+1);
  };
  try{
    await page.goto(load.href,{waitUntil:'domcontentloaded'});
    await click('#play');await wait('#hud .market-visit');
    await click('.market-visit');await wait('#market .market-list');await fits();
    const start=await balance();
    await buy('more','brats/tenders');await buy('more','brats/tourist');
    await fits();await shot('order');
    await buy('pay');await wait('.market-status:not(:empty)');
    assert.equal(await balance(),start);assert.equal(await stock('brats/tourist'),0);
    await click('[data-adult]');await buy('pay');await wait('.market-ticket');
    await fits();await shot('receipt');
    assert.equal(await balance(),start-3800);
    await buy('bag');await fits();await buy('use','brats/tenders');
    await wait('#serving');
    assert.equal(await stock('brats/tenders'),1);
    if(fast)await page.evaluate(()=>tour.settings.reduce=true);
    await shot('in-hand');
    await taste('brats/tenders',4);
    assert.equal(await stock('brats/tenders'),0);assert.equal(await stock('brats/tourist'),1);
    await page.keyboard.press('o');await buy('bag');await shot('bag');await buy('allowance');
    assert.equal(await balance(),6500);
    await buy('browse');await fits();await shot('list');
    if(fast){
      for(const site of VENUES){
        await page.evaluate(id=>{
          const {counters:c,atlas}=tour;
          c.show(atlas.directory.resolve(id))
        },site.id);
        await fits()
      }
    }
    await click('#panel .panel-x');
    await click('#map-thumb');
    if(await page.locator('[data-action=list]').isVisible())await click('[data-action=list]');
    await page.locator('.atlas-input input').fill('fried chicken');
    await click('.atlas-results [data-destination=canes]');
    await click('[data-action=extra]');await wait('#market .market-list');
    await fits();await shot('preview');
    assert.equal(await page.locator('[data-buy=more]').count(),0);
    await buy('route');await wait('#nav');
    assert.equal(await page.evaluate(()=>tour.state.target?.id),'canes');
    await page.keyboard.press('o');await buy('browse');
    await click('[data-buy=visit][data-id=canes]');await buy('travel');
    await page.waitForFunction(()=>tour.view()==='game'&&tour.counters.here?.id==='canes');
    await click('.market-visit');await fits();await shot('chicken');
    await buy('more','canes/box');await buy('pay');await wait('.market-ticket');
    assert.equal(await stock('canes/box'),1);
    if(fast){
      await page.reload();await click('#play');await wait('#hud .market-visit');
      await page.keyboard.press('o');await buy('bag');
      assert.equal(await stock('canes/box'),1);assert.equal(await stock('brats/tourist'),1);
      await buy('use','brats/tourist');await wait('.market-confirm');
      await click('[data-adult]');await buy('confirm');
      await wait('#serving');await click('[data-do=taste]');
      await page.waitForFunction(()=>tour.counters.bag.left('brats/tourist')===3);
      await click('[data-do=pack]');
      await page.reload();await click('#play');await wait('#hud .market-visit');
      await page.keyboard.press('i');await wait('#market');
      await buy('use','brats/tourist');await wait('.market-confirm');
      await click('[data-adult]');await buy('confirm');
      await taste('brats/tourist',3);
      assert.equal(await stock('brats/tourist'),0)
    }
    console.log(device,'ordering, beer confirmation, inventory, map, route and shop travel passed')
  }catch(e){
    await shot('failed').catch(()=>{});
    console.log(await page.evaluate(()=>({title:document.querySelector('#panel-title')?.textContent,
      why:document.querySelector('.problem')?.textContent,view:window.tour?.view(),menu:window.tour?.counters.tab,
      here:window.tour?.counters.here?.id})));
    throw e
  }finally{await page.close()}
}
try{
  const viewports=[['desktop',1220,798,false],['phone',390,844,true],['small',332,610,true],['wide',650,360,true],['mini',356,316,true],['compact',492,338,true]];
  for(const viewport of viewports)if(!(process.env.DEVICE||process.env.ONLY)||(process.env.DEVICE||process.env.ONLY).split(',').includes(viewport[0]))await play(...viewport);
  assert.deepEqual(errors,[])
}finally{await browser.close()}
