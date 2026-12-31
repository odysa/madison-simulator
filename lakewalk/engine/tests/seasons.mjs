import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
const {browser,click,key,shot,start,errors,page}=await launch(960,600);
try{
  page.setDefaultTimeout(35000);
  await click('#where');await click('[data-start=steps]');
  await start();
  await page.waitForFunction(()=>document.getElementById('area').textContent==='Lakeside Steps');
  await shot('october-steps');
  for(const active of [true,false]){
    await key('Escape');await click('#panel [data-do=options]');
    const btn=page.locator('[data-do=piers]');
    assert.equal(await btn.getAttribute('aria-checked'),String(!active));
    await btn.click();
    await page.waitForFunction(show=>JSON.parse(localStorage.getItem('mendota.v1')).summerPiers===show,active);
    await click('#panel [data-do=close]');await click('#panel [data-do=resume]');
    await key('m');
    await click('[data-place=mendota]');await click('[data-action=travel]');
    await page.waitForSelector('#hud:visible');
    await page.waitForFunction(()=>document.getElementById('area').textContent==='Lake Mendota');
    await shot(active?'august-docks':'october-docks');
    await key('m');await click('[data-place=steps]');await click('[data-action=route]');
    await page.waitForSelector('#nav:visible');
    assert.match(await page.locator('#nav-info').textContent(),/Lakeside Steps.*\d+ m/);
    await click('#nav [data-do=clear]');
  }
  assert.equal(errors.length,0,errors.map(String).join('\n'));
  console.log('Both configurations travelled, rendered and routed successfully.');
}finally{await browser.close()}
