// Uses the actual menus and shared pin registry. Keep graphics idle here.
// tests/activities-live.mjs covers the transitions in a running game.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync} from 'node:fs';
import {activityList} from '../src/activities.js';
import {resolveDestination} from '../src/destinations.js';
import {findSite} from '../src/indoor-sites.js';
import {VENUES} from '../src/dining.js';
import {MODES} from '../src/room-wire.js';

const out=process.env.OUT;
if(out)mkdirSync(out,{recursive:true});
assert.equal(new Set(activityList.map(a=>a.id)).size,activityList.length);
for(const a of activityList){
  const pin=resolveDestination(a.start,VENUES);
  assert(pin&&MODES.includes(a.mode||'walk'));
  if(a.counter)assert(VENUES.includes(pin));
  if(a.inside)assert(findSite(a.inside));
  assert(existsSync('public/art/activities/'+a.id+'.webp'))
}
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'});
const errors=[],url=process.env.URL||'http://127.0.0.1:5174/';
const sizes=[[1440,900],[1366,768],[991,650],[882,820],[780,615],[660,610],[568,320],[493,304],[844,390],[740,360],[320,568],[360,740],[390,844],[428,926],[488,550],[481,589]];
let taps=0;
try{
  for(const touch of [false,true]){
    const context=await browser.newContext({hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
    await context.addInitScript(()=>{window.requestIdleCallback=()=>0});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(String(e)));
    await page.routeWebSocket(u=>u.protocol==='ws:',()=>{});
    const images=[];
    page.on('request',r=>{if(r.url().includes('/art/activities/'))images.push(r.url())});
    await page.goto(url);
    await page.waitForSelector('#where svg');
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(images.length,0);
    const hit=q=>touch?page.locator(q).tap():page.locator(q).click();
    const shot=(name,w)=>out&&page.screenshot({path:out+'/'+name+'-'+w+'.jpg',quality:93});
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      const menu='#title [data-do=activities]';
      const available=await page.evaluate(selector=>{
        const els=[...document.querySelectorAll('#title .links button,#play,#title .modes,#where,.weather')];
        const rects=els.map(b=>b.getBoundingClientRect()).filter(p=>p.width);
        const button=document.querySelector(selector);
        if(!button.offsetWidth)return 'Unavailable';
        for(let i=0;i<rects.length;i++){
          const a=rects[i];
          if(a.left<0||a.top<0||a.right>innerWidth+.2||a.bottom>innerHeight+.2)return 'Clipped '+i;
          for(const b of rects.slice(i+1))if(b.x<a.right&&a.x<b.right&&b.y<a.bottom&&a.y<b.bottom)return 'Overlap '+i;
        }
      },menu);
      if(available){errors.push([touch,width,height,available]);continue}
      if(touch&&[1440,390,320,568,481,493].includes(width))await shot('start',width);
      await hit(menu);
      await page.waitForSelector('#panel[data-name=activities] .outing');
      const count=await page.locator('[data-outing]').count();
      assert.equal(count,activityList.length);
      await page.evaluate(async()=>{
        const panel=document.getElementById('panel');
        await Promise.all(panel.getAnimations().map(a=>a.finished));
        await Promise.all([...panel.querySelectorAll('img')].map(img=>{img.loading='eager';return img.decode()}));
      });
      if(touch&&[1440,390,320,568,481,493].includes(width))await shot('cards',width);
      const issues=await page.evaluate(()=>{
        const list=[],panel=document.getElementById('panel');
        if(panel.scrollWidth>panel.clientWidth+1)list.push('horizontal overflow');
        for(const b of panel.querySelectorAll('[data-outing]')){
          b.scrollIntoView({block:'center'});
          const r=b.getBoundingClientRect(),at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          if(at?.closest('button')!==b||r.height<48||b.scrollWidth>b.clientWidth+1)list.push(b.dataset.outing)
        }
        return list
      });
      if(issues.length)errors.push([touch,width,height,issues]);
      await page.keyboard.press('Escape');
      await page.locator('#panel').waitFor({state:'hidden'});
      taps+=count
    }
    await hit('#where');
    await hit('[data-start=steps]');
    assert.equal(await page.locator('#origin').innerText(),'Lakeside Steps');
    await context.close()
  }
  console.log(sizes.length*2,'layouts',taps,'activity targets checked.');
  assert.deepEqual(errors,[])
}finally{await browser.close()}
