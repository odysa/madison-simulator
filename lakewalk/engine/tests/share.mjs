// Exercise the public entry points without using the development API.
// Pass URL=http://127.0.0.1:3000/ to check a production build.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
import {PLACES} from '../src/places.js';
const base=process.env.URL||'http://127.0.0.1:5174/';
const location=(id,mode)=>new URL('?start='+id+'&mode='+mode,base).href;
process.env.URL=location('unknown','untrusted');
const {browser,page,start,errors,key,shot}=await launch(886,531);
const check=async (name,mode)=>{
  await page.waitForSelector('#where svg');
  const chosen=await page.locator('#origin').textContent();
  assert.equal(chosen,name);
  for(const type of ['walk','bike','recumbent','kayak']){
    const values=await page.locator('[data-do="'+type+'"]').evaluateAll(items=>items.map(e=>e.getAttribute('aria-pressed')));
    assert.deepEqual(values,[String(type===mode),String(type===mode)])
  }
  console.log('Entry',chosen,mode)
};
try{
  await check(PLACES[0].name,'walk');
  await page.goto(new URL('?quality=high',base).href,{waitUntil:'load'});
  await page.waitForSelector('#where svg');
  await page.locator('#tools [data-do=options]').click();
  assert.equal(await page.locator('#quality').inputValue(),'2');
  await key('Escape');
  await page.locator('#title [data-do=bike]').click();
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('mendota.v1')).quality),'auto');
  await page.goto(new URL('?quality=auto',base).href,{waitUntil:'load'});
  await page.waitForSelector('#where svg');
  await page.locator('#tools [data-do=options]').click();
  assert.equal(await page.locator('#quality').inputValue(),'auto');
  await key('Escape');
  for(const [id,mode] of [['lakeshore','bike'],['capitol','walk']]){
    await page.goto(location(id,mode),{waitUntil:'load',timeout:75000});
    await check(PLACES.find(p=>p.id===id).name,mode);
    await page.evaluate(()=>{
      // Exercise the allow/deny paths in this throw-away browser context.
      Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
        writeText:async text=>{if(window.denyWrite)throw Error('denied');window.copied=text}
      }})
    });
    await start();
    if(process.env.PRODUCTION)assert.equal(await page.evaluate(()=>typeof window.tour),'undefined');
    assert.equal(await page.locator('#speed').isVisible(),mode==='bike');
    await key('m');await page.waitForSelector('.atlas-overlay:visible');
    await page.locator('.atlas-entry[data-place="'+id+'"]').click();
    const copy=page.locator('[data-action="link"]');
    const url='https://odysa.github.io/madison-simulator/?start='+id+'&mode='+mode+'&light=morning';
    await copy.click();
    await page.waitForFunction(expected=>window.copied===expected,url,{timeout:10000});
    await shot('shared-'+id);
    await page.evaluate(()=>{window.denyWrite=true});
    await copy.click();
    const manual=page.locator('.atlas-url');
    await manual.waitFor({state:'visible'});
    assert.equal(await manual.inputValue(),url);
    assert.equal(await manual.evaluate(e=>e.selectionEnd-e.selectionStart),url.length);
    await page.locator('[data-action="dismiss"]').click();
    await key('m');
    await page.waitForSelector('#hud:visible');
    if(id==='lakeshore'){
      await key('1');
      await page.waitForSelector('#speed[hidden]',{state:'attached'});
      await key('b');
      await page.waitForSelector('#speed:visible')
    }else{
      await key('p');
      await page.waitForSelector('#photo:visible');
      await page.locator('#zoom').evaluate(e=>{
        e.value='8';e.dispatchEvent(new Event('input',{bubbles:true}))
      });
      await page.waitForFunction(()=>document.querySelector('#camera-bar output').textContent==='8.0×');
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      if(!process.env.PRODUCTION){
        await page.waitForFunction(()=>window.tour?.game.camera.fov<10,null,{timeout:15000});
        const fov=await page.evaluate(()=>tour.game.camera.fov);
        console.log('8x vertical field of view',fov)
      }
      await shot('telephoto');
      await key('p');
      await page.waitForSelector('#hud:visible');
      assert.equal(await page.locator('#zoom').inputValue(),'1')
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
