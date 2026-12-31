// Exercise the two lighting sets through the controls without the QA API.
import {launch} from './screen.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {PLACES} from '../src/places.js';
const mobile=process.env.MOBILE==='1';
const request=mobile?'morning':'afternoon',other=mobile?'afternoon':'morning';
const base=new URL(process.env.URL||'http://127.0.0.1:5174/');
const startAt=mobile?'steps':'lakeshore';
process.env.URL=new URL('?start='+startAt+'&mode=walk&season=fall&weather=clear&light='+request,base).href;
const {browser,page,start,errors,shot,click}=await launch(mobile?390:900,mobile?706:533,mobile);
const prefix='illum-'+(mobile?'mobile':'desktop')+'-';
const check=async phase=>{
  const select=page.locator('#sunlight');
  await select.waitFor({state:'visible'});
  assert.equal(await select.inputValue(),phase);
  const bounds=await page.locator('#panel').evaluate(e=>[e.clientWidth,e.scrollWidth]);
  assert.ok(bounds[1]<=bounds[0]+1);
  assert.equal(await page.locator('#sunlight-status').textContent(),'')
};
const afterFrame=async()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
try{
  await click('#tools [data-do=options]');await check(request);
  await shot(prefix+'settings');
  await click('#panel .primary[data-do=close]');
  await start();
  if(process.env.PRODUCTION)assert.equal(await page.evaluate(()=>typeof window.tour),'undefined');
  const area=await page.locator('#area').textContent();
  const expected=PLACES.find(p=>p.id===startAt);
  assert.ok(area===expected.name||area===expected.area,'Unexpected location '+area);
  await shot(prefix+request);
  for(const phase of [other,request]){
    await click('#tools [data-do=pause]');
    await click('#panel [data-do=options]');
    await check(phase===other?request:other);
    await page.selectOption('#sunlight',phase);
    await page.waitForFunction(()=>!document.querySelector('#sunlight')?.disabled,null,{timeout:60000});
    await check(phase);
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('mendota.v1')).afternoon),phase==='afternoon');
    await click('#panel .primary[data-do=close]');
    await click('#panel [data-do=resume]');
    await afterFrame();
    assert.equal(await page.locator('#area').textContent(),area);
    await shot(prefix+(phase===other?phase:'returned'));
  }
  await click('#tools [data-do=pause]');
  // Check the composited framebuffer itself. A UI label can change before
  // a throttled game frame has been presented to a software browser.
  const photos=[request,other,'returned'].map(phase=>{
    const file=(process.env.OUT||'../scratch')+'/'+prefix+phase+'.jpg';
    return 'data:image/jpeg;base64,'+readFileSync(file).toString('base64')
  });
  const [change,restore]=await page.evaluate(async photos=>{
    const c=document.createElement('canvas');
    c.width=128;c.height=96;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    const frames=await Promise.all(photos.map(async src=>{
      const i=new Image();i.src=src;await i.decode();
      ctx.drawImage(i,0,0,128,96);
      return ctx.getImageData(17,19,94,58).data
    }));
    const diff=(p,q)=>p.reduce((sum,v,i)=>sum+(i%4!==3?Math.abs(v-q[i]):0),0)/(p.length*.75);
    return [diff(frames[0],frames[1]),diff(frames[0],frames[2])]
  },photos);
  console.log({change,restore});
  assert.ok(change>8,'The new sunlight did not reach the visible window');
  assert.ok(restore<change*.53,'Returning to the starting light did not restore the view');
  await page.goto(base.href,{waitUntil:'load',timeout:75000});
  await click('#tools [data-do=options]');await check(request);
  await page.goto(new URL('?light='+other,base).href,{waitUntil:'load',timeout:75000});
  await click('#tools [data-do=options]');await check(other);
  assert.deepEqual(errors,[]);
  console.log('Verified sunlight preference, URL override and round trip for',startAt);
}finally{await browser.close()}
