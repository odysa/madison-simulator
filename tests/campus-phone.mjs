// Exercise the actual dialog, not a mock course or a real campus login.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'});
try{
  for(const [width,height] of [[1280,800],[375,667],[640,320]]){
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<800});
    page.setDefaultTimeout(20000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const hit=selector=>page.locator(selector).click();
    const press=id=>hit('[data-phone="'+id+'"]');
    const check=async name=>{
      const screen=page.locator('[data-screen="'+name+'"].handset');
      await screen.waitFor();
      await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.target.id==='panel').map(a=>a.finished)));
      assert(await screen.evaluate(el=>[el,el.querySelector('.cell-body')].every(e=>e.scrollWidth<=e.clientWidth+1)));
      if(process.env.OUT)await page.locator('#panel').screenshot({path:process.env.OUT+'/phone-'+name+width+'.jpg'})
    };
    const open=async()=>{
      await hit('#title [data-do=activities]');
      await hit('[data-do=canvas-course]');
      await check('dashboard');
      await hit('.cell-card')
    };
    await page.goto(process.env.URL||'http://127.0.0.1:5174/');
    await open();
    await press('enroll');
    await check("course");
    for(const tab of ['calendar','notifications','inbox','todo']){
      await hit('.cell-foot [data-phone="'+tab+'"]');
      await check(tab)
    }
    await hit('.cell-foot [data-phone=dashboard]');
    await hit('.cell-card');
    await page.getByRole('button',{name:'Modules',exact:true}).click();
    await hit('.cell-row');
    await check('quiz');
    assert(await page.locator('[data-phone=next]').isDisabled());
    const answer=async i=>{
      await page.locator('.cell-choice').nth(i).click();
      await press('next')
    };
    await answer(1);
    await page.locator('.cell-choice').nth(2).click();
    await page.keyboard.press('Escape');
    await page.reload();
    await open();
    await press('quiz');
    assert.match(await page.locator('.cell-meta').textContent(),/Question 2/);
    assert.equal(await page.locator('.cell-choice').nth(2).getAttribute('aria-pressed'),'true');
    for(const i of [0,2,1,0,0])await answer(i);
    await check('result');
    assert.match(await page.locator('.cell-score').textContent(),/5 \/ 6/);
    assert.equal(await page.locator('.handset article').count(),6);
    await press('retry');
    for(const i of [1,0,2,1,0,2])await answer(i);
    assert.match(await page.locator('.cell-score').textContent(),/6 \/ 6/);
    await hit(".cell-bar");
    await check('home');
    await page.keyboard.press('9');
    await page.locator('#panel').waitFor({state:'hidden'});
    assert.deepEqual(errors,[]);
    await page.close();
    console.log('Canvas passed',width,height)
  }
}finally{await browser.close()}
