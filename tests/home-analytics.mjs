// Build with VITE_PUBLIC_POSTHOG_PROJECT_TOKEN=phc_local_test and both
// VITE_PUBLIC_POSTHOG_HOST and VITE_WORLD_URL set to http://127.0.0.1:5841.
// Run vite preview --host 127.0.0.1 --port 5841, then node tests/home-analytics.mjs.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const origin='http://127.0.0.1:5841';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:640,height:420}});
  const events=[];
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname==='/healthz')return route.fulfill({status:204});
    if(req.method()==='POST'){
      const body=req.postData();
      const payload=JSON.parse(body);
      events.push(...(payload.batch??[payload]));
      console.log(events.map(e=>e.event));
      return route.fulfill({json:{status:1}})
    }
    if(/^\/assets\/index-.*\.js$/.test(url.pathname)){
      const response=await route.fetch();
      // Accept automation, and inspect individual uncompressed SDK requests.
      const body=(await response.text()).replace('capture_pageview:!0,',
        'opt_out_useragent_filter:true,disable_compression:true,request_batching:false,capture_pageview:!0,');
      return route.fulfill({response,body})
    }
    return route.continue()
  });
  const waitFor=async count=>{
    for(let i=0;i<200&&events.length<count;i++)await page.waitForTimeout(100);
    assert.equal(events.length,count)
  };
  page.on('pageerror',e=>console.error(e.message.slice(0,120)));
  await page.goto(origin+'/index.html?inside=union&start=rathskeller&private=secret123#secret456');
  await waitFor(1);
  await page.reload();
  await waitFor(2);
  await page.click('#play-online');
  await waitFor(3);
  await page.keyboard.press('Escape');
  await page.click('#play');
  await waitFor(4);
  await page.waitForSelector('#hud',{timeout:90000});
  await waitFor(5);
  assert.deepEqual(events.map(e=>[e.event,e.properties.mode]),[
    ['$pageview',undefined],['$pageview',undefined],['play_clicked','online'],
    ['play_clicked','solo'],['game_entered','solo']
  ]);
  assert.equal(events[0].properties.$current_url,origin+'/');
  assert.ok(events[0].properties.distinct_id);
  assert.equal(new Set(events.map(e=>e.properties.distinct_id)).size,1);
  assert.doesNotMatch(JSON.stringify(events),/secret123|secret456/);
  await page.addInitScript(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));
  await page.reload();
  await page.click('#play-online');
  await page.waitForTimeout(1000);
  assert.equal(events.length,5);
  console.log('Home analytics passed')
}finally{await browser.close()}
