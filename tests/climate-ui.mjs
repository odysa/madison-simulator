// Season, weather, time of day, defaults and the HUD quick-switcher.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
const base=new URL(process.env.URL||'http://127.0.0.1:5174/');
process.env.URL=new URL('?start=terrace&mode=walk&quality=performance&rt=off&season=winter&weather=snow&light=night',base).href;
const IDS=['season','weather','sunlight'];
async function verify(mobile){
  const {browser,page,start,errors,shot,click}=await launch(mobile?390:1000,mobile?760:620,mobile);
  let online=true,meteoRequests=0;
  // The check never depends on today's sky or on the network.
  await page.route('https://api.open-meteo.com/**',route=>{
    meteoRequests++;
    return online?route.fulfill({json:{current:
      {weather_code:61,cloud_cover:100,temperature_2m:41,snow_depth:0,visibility:8000}}}):route.abort()
  });
  const values=()=>page.evaluate(ids=>ids.map(id=>document.getElementById(id).value),IDS);
  const pick=async(id,value)=>{
    await page.selectOption('#'+id,value);
    await page.waitForFunction(id=>!document.getElementById(id).disabled,id,{timeout:60000});
    assert.equal(await page.locator('#sunlight-status').textContent(),'')
  };
  const pickHud=async(field,value)=>{
    const pill=page.locator(`#climate-popover [data-climate-field="${field}"][data-climate-value="${value}"]`);
    await pill.click();
    await page.waitForFunction(([f,v])=>{
      const b=document.querySelector(`#climate-popover [data-climate-field="${f}"][data-climate-value="${v}"]`);
      return b&&!b.disabled&&b.getAttribute('aria-pressed')==='true'
    },[field,value],{timeout:60000})
  };
  const clock=()=>page.locator('#clock').textContent();
  const checkSky=async expected=>{
    assert.equal(await page.locator('#clock-toggle').getAttribute('data-sky'),expected);
    assert.equal(await page.locator('#clock-toggle .sky-sun svg').isVisible(),expected==='sun');
    assert.equal(await page.locator('#clock-toggle .sky-moon svg').isVisible(),expected==='moon')
  };
  const saved=()=>page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('mendota.v1'));return [s.season,s.weather,s.time]});
  const settings=async()=>{await click('#tools [data-do=pause]');await click('#panel [data-do=options]')};
  const clockClear=()=>page.evaluate(()=>{
    const a=document.querySelector('#clock-toggle').getBoundingClientRect();
    return ['#map-thumb','#tools','#nav'].filter(id=>{
      const el=document.querySelector(id);
      if(!el||el.hidden)return false;
      const b=el.getBoundingClientRect();
      return b.width&&b.height&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom
    })
  });
  try{
    await start();
    assert.equal(await clock(),'Night · Winter · Snow');
    await checkSky('moon');
    assert.equal(await page.locator('#climate-popover').isVisible(),false);
    // The sun/moon button is visibly a pill at rest and sits clear of the map, tools, and nav.
    const pillStyle=await page.locator('#clock-toggle').evaluate(el=>{
      const s=getComputedStyle(el);
      return {bg:s.backgroundColor,border:s.borderTopColor}
    });
    assert.notEqual(pillStyle.bg,'rgba(0, 0, 0, 0)');
    assert.notEqual(pillStyle.border,'rgba(0, 0, 0, 0)');
    // The HUD menu button shows the Settings gear icon (matching Settings, stroked, not filled).
    const gearIcon=await page.evaluate(()=>{
      const pause=document.querySelector('#tools [data-do=pause] svg');
      const options=document.querySelector('#tools [data-do=options] svg');
      return {same:pause.innerHTML===options.innerHTML,fill:getComputedStyle(pause).fill}
    });
    assert.equal(gearIcon.same,true);
    assert.equal(gearIcon.fill,'none');
    assert.deepEqual(await clockClear(),[]);
    await shot('climate-winter-night');
    // Desktop hover opens the quick-switcher, bridges cleanly into the popover, and closes on leave.
    if(!mobile){
      await page.locator('#clock-toggle').hover();
      await page.locator('#climate-popover').waitFor({state:'visible'});
      await page.locator('#climate-popover').hover();
      await page.waitForTimeout(220);
      assert.equal(await page.locator('#climate-popover').isVisible(),true,'Hover bridge keeps popover open');
      await page.mouse.move(700,400);
      await page.locator('#climate-popover').waitFor({state:'hidden'})
    }
    // Click/tap pins the popover open and fits cleanly inside the viewport.
    await click('#clock-toggle');
    await page.locator('#climate-popover').waitFor({state:'visible'});
    const popRect=await page.locator('#climate-popover').evaluate(el=>{
      const r=el.getBoundingClientRect();
      return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,w:innerWidth,h:innerHeight,sw:el.scrollWidth,cw:el.clientWidth}
    });
    assert.ok(popRect.left>=0&&popRect.right<=popRect.w+.5&&popRect.top>=0&&popRect.bottom<=popRect.h+.5&&popRect.sw<=popRect.cw+1,
      'Popover clipped: '+JSON.stringify(popRect));
    // Switch time, weather and season directly from the HUD popover.
    await pickHud('time','sunset');
    await pickHud('weather','auto');
    await pickHud('season','spring');
    await page.waitForFunction(()=>document.querySelector('#hud-climate-note').textContent.includes('rain, 41°F'),null,{timeout:20000});
    assert.deepEqual(await saved(),['spring','auto','sunset']);
    assert.equal(await clock(),'Sunset · Spring · rain, 41°F');
    await checkSky('sun');
    // Escape closes the popover without opening the Pause dialog.
    await page.keyboard.press('Escape');
    await page.locator('#climate-popover').waitFor({state:'hidden'});
    assert.equal(await page.locator('#panel[open]').count(),0);
    // Settings stays synced with changes made from the HUD popover, and keeps Auto first.
    await settings();
    assert.deepEqual(await values(),['spring','auto','sunset']);
    const firstOptions=await page.evaluate(ids=>ids.map(id=>document.getElementById(id).options[0].value),IDS);
    assert.deepEqual(firstOptions,['auto','auto','auto']);
    const bounds=await page.locator('#panel').evaluate(e=>[e.clientWidth,e.scrollWidth]);
    assert.ok(bounds[1]<=bounds[0]+1,'Settings scroll sideways');
    await pick('season','summer');await pick('weather','clear');await pick('sunlight','noon');
    assert.equal(await clock(),'Noon · Summer · Clear');
    await checkSky('sun');
    await click('#panel .primary[data-do=close]');await click('#panel [data-do=resume]');
    // Popover pills reflect changes made in Settings, and outside click dismisses it.
    await click('#clock-toggle');
    await page.locator('#climate-popover').waitFor({state:'visible'});
    const pressed=await page.evaluate(()=>['season','weather','time'].map(f=>
      document.querySelector(`#climate-popover [data-climate-field="${f}"][aria-pressed="true"]`)?.dataset.climateValue));
    assert.deepEqual(pressed,['summer','clear','noon']);
    await page.mouse.click(mobile?340:700,mobile?500:400);
    await page.locator('#climate-popover').waitFor({state:'hidden'});
    await shot('climate-summer-noon');
    assert.deepEqual(errors,[]);
    // A first visit defaults to Fall, Clear and Auto time without calling Open-Meteo.
    meteoRequests=0;
    await page.evaluate(()=>localStorage.clear());
    await page.goto(new URL('?start=terrace&mode=walk&quality=performance&rt=off',base).href,{waitUntil:'load',timeout:60000});
    await page.waitForSelector('#where svg');
    await click('#tools [data-do=options]');
    assert.deepEqual(await values(),['fall','clear','auto']);
    assert.equal(meteoRequests,0,'Default visit should not request live weather');
    await click('#panel .primary[data-do=close]');
    await start();
    assert.match(await clock(),/^\d{1,2}:\d\d [AP]M · Fall · Clear$/);
    assert.deepEqual(await clockClear(),[]);
    assert.equal(meteoRequests,0,'Playing default Fall + Clear should not request live weather');
    await settings();
    await pick('season','summer');await pick('sunlight','noon');
    // Saved choices return, and a lost connection says so without a failure.
    online=false;
    await page.goto(new URL('?weather=auto',base).href,{waitUntil:'load',timeout:60000});
    await page.waitForSelector('#where svg');
    await click('#tools [data-do=options]');
    assert.deepEqual(await values(),['summer','auto','noon']);
    await page.waitForFunction(()=>document.querySelector('#climate-note').textContent.includes('isn’t available'),null,{timeout:20000});
    console.log('Verified defaults, quick-switcher, sync and clock',mobile?'on a phone':'on a desktop')
  }finally{await browser.close()}
}
for(const mobile of [false,true])await verify(mobile);
