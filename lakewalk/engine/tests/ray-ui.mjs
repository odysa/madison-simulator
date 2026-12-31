// Check settings and the real field worker without relying on window.tour.
// Run on the dev server or on a static production build.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
const mobile=process.env.MOBILE==='1';
const link=new URL(process.env.URL||'http://127.0.0.1:5174/');
for(const [k,v] of Object.entries({rt:'on',quality:'balanced',start:'terrace'}))link.searchParams.set(k,v);
process.env.URL=link.href;
const {page,browser,errors,key}=await launch(mobile?390:760,mobile?714:456,mobile);
const click=s=>{
  const control=page.locator(s).first();
  return mobile?control.tap({timeout:90000}):control.click({timeout:90000})
};
const rayWorker=w=>/ray-worker/.test(w.url());
const store=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('mendota.v1')||'{}'));
const prefs=async(rays,quality)=>{
  const got=await store();
  assert.equal(got.rays,rays);assert.equal(got.quality,quality)
};
const check=async(rays,quality)=>{
  await page.waitForSelector('#rays:visible');
  assert.equal(await page.inputValue('#rays'),rays);
  assert.equal(await page.inputValue('#quality'),quality)
};
const open=async()=>{
  if(mobile)await click('#tools [data-do=pause]');else await key('Escape');
  await click('#panel [data-do=options]')
};
const close=async()=>{
  await click('#panel .primary[data-do=close]');
  await click('#panel [data-do=resume]');
  await page.waitForSelector('#panel',{state:'hidden'})
};
try{
  page.setDefaultTimeout(120000);
  await page.evaluate(()=>localStorage.setItem('mendota.v1',JSON.stringify({rays:'off',quality:'0'})));
  await page.reload();await page.waitForSelector('#where svg');
  await click('#tools [data-do=options]');
  await check('on','1');
  // Persist another preference. Link-specific quality overrides stay local.
  await click('#panel [data-do=motion]');await prefs('off','0');
  await click('#panel .primary[data-do=close]');
  const start=page.waitForEvent('worker',rayWorker);
  await page.click('#play');const w=await start;
  await page.waitForSelector('#hud:visible');
  const old=w.waitForEvent('close',{timeout:130000});
  await open();await check('on','1');
  const automatic=await page.locator('#rays option[value=auto]').textContent();
  assert.match(automatic,/Auto · (On|Off)/);
  console.log('Active geometry worker',w.url().split('/').pop(),automatic);
  await page.selectOption('#rays','off');
  await close();await old;
  assert(!page.workers().some(rayWorker));
  await open();
  await page.selectOption('#quality','0');
  assert.equal(await page.locator('#rays option[value=auto]').textContent(),'Auto · Off');
  await page.selectOption('#rays','on');await prefs('on','0');
  const next=page.waitForEvent('worker',rayWorker);
  await close();
  const second=await next;
  assert.notEqual(w,second);
  const end=second.waitForEvent('close',{timeout:130000});
  await open();await page.selectOption('#rays','auto');await prefs('auto','0');
  await close();await end;
  if(!mobile)await key('Escape');
  assert.deepEqual(errors,[]);
  console.log(mobile?'Mobile':'Desktop','settings, direct link, persistence, automatic mode, worker startup and release passed')
}finally{await browser.close()}
