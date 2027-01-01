import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
const base=process.env.OUT||'../scratch';
const bin=process.env.CHROME||'/usr/bin/chromium';
// A check must not depend on the network or on the sky over Madison today.
const FAIR={weather_code:0,cloud_cover:0,temperature_2m:50,snow_depth:0,visibility:24000};
export const fairWeather=page=>page.route('https://api.open-meteo.com/**',route=>route.fulfill({json:{current:FAIR}}));
// Renderer-specific probes retain the start point, worker flags and any
// benchmark options passed through URL. Other checks use normal selection.
export function testURL(renderer){
  const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
  if(renderer)url.searchParams.set('renderer',renderer);
  return url.href
}
export async function launch(width=1280,height=760,mobile=false,renderer){
  const browser=await chromium.launch({executablePath:bin,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
  // Keep screenshots stable if the Vite source files change mid-test.
  await page.routeWebSocket(u=>u.protocol==='ws:'&&(u.hostname==='127.0.0.1'||u.hostname==='localhost'),()=>{});
  await fairWeather(page);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e);console.error('PAGE ERROR',e)});
  page.on('console',m=>{
    if(m.type()==='error'){errors.push(m.text());console.error('Error',m.text().slice(0,1400))}
    else if(!m.text().includes('blocked')&&!m.text().includes('[vite]'))console.log(m.text().slice(0,400))
  });
  page.on('response',r=>{if(!r.ok()&&r.status()>=400)console.log(r.status(),r.url().slice(0,280))});
  await page.goto(testURL(renderer),{waitUntil:'load',timeout:60000});
  await page.waitForSelector('#where svg');
  await page.evaluate(()=>document.fonts.ready);
  mkdirSync(base,{recursive:true});
  const shot=async name=>{await page.screenshot({path:base+'/'+name+'.jpg',quality:95,timeout:60000});console.log(name)};
  const click=s=>page.locator(s).first().click({timeout:18000});
  const key=s=>page.keyboard.press(s);
  const start=async ()=>{
    const t=performance.now();
    await click('#play');await page.waitForSelector('#hud:visible',{timeout:90000});
    console.log('Start in ms',Math.round(performance.now()-t));
  };
  return {browser,page,errors,shot,click,key,start}
}
