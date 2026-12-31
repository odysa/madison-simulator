// Runs the full interface on dev and production. URL and MOBILE=0/1
// select one server or device. No developer-only instrumentation required.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';

async function journey(mobile){
  const {browser,page,key,errors}=await launch(...(mobile?[366,675,true]:[860,528,false]));
  const label=(mobile?'touch':'desktop')+' '+page.url();
  page.setDefaultTimeout(25000);
  const l=s=>page.locator(s);
  const tap=async s=>{
    const target=l(s);
    await target.waitFor({state:'visible'});
    const point=await target.evaluate(a=>{
      a.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      const b=a.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
      return a.contains(document.elementFromPoint(x,y))?[x,y]:null;
    });
    if(point)return mobile?page.touchscreen.tap(...point):page.mouse.click(...point);
    return mobile?target.tap():target.click();
  };
  const show=s=>l(s).waitFor({state:'visible'});
  const hide=s=>l(s).waitFor({state:'hidden'});
  const press=async(s,v)=>assert.equal(await l(s).getAttribute('aria-pressed'),String(v),s);
  const nav='#nav [data-do=follow]';
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('mendota.v1')));
  async function map(id,what){
    if(mobile)await tap('#map-thumb');else await key('m');
    await show('.atlas-overlay');
    if(await l('.atlas-places').isVisible())await tap('.atlas-places');
    await tap('[data-place="'+id+'"]');
    await tap('[data-action="'+what+'"]');
    await hide('.atlas-overlay');
    await hide('#loading');
  }
  try {
    assert.equal(await l('#origin').textContent(),'Memorial Union Terrace');
    await tap('#play');
    await page.waitForSelector('#hud:visible',{timeout:50000});
    await hide('#loading');
    assert.equal(await l('#area').textContent(),'Memorial Union Terrace');
    await press('#hud [data-do=walk]',true);
    await map('bascom','travel');
    await page.waitForFunction(()=>document.querySelector('#area').textContent==='Bascom Hill');
    assert((await stored()).visited.includes('bascom'));
    console.log(label,'travelled');
    await map('carillon','route');
    await show('#nav');
    const start=await l('#nav-info').textContent();
    assert.match(start,/Carillon Tower.*\d+ m/);
    const meters=Number(start.match(/(\d+) m/)[1]);
    if(mobile)await tap(nav);else await key('g');
    await press(nav,true);
    await page.waitForFunction(n=>Number(document.querySelector('#nav-info').textContent.match(/(\d+) m/)?.[1])<n,meters);
    if(mobile)await tap('#hud [data-do=bike]');else await key('b');
    await press('#hud [data-do=bike]',true);
    await press(nav,true);
    await show('#speed');
    await page.waitForFunction(()=>Number(document.querySelector('#speed b').textContent)>0.1);
    if(mobile)await tap(nav);else await key('g');
    await press(nav,false);
    await tap('#nav [data-do=clear]');
    await hide('#nav');
    await page.waitForFunction(()=>Number(document.querySelector('#speed b').textContent)===0);
    console.log(label,'followed, changed mode and stopped');
    const moving=()=>page.waitForFunction(()=>Number(document.querySelector('#speed b').textContent)>0.2);
    if(mobile){
      await show('#stick');
      const box=await l('#stick').boundingBox();
      const cdp=await page.context().newCDPSession(page);
      const point={x:box.x+box.width/2,y:box.y+box.height/2};
      const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
      await send('touchStart',[point]);
      await send('touchMove',[{x:point.x,y:point.y-box.height*.4}]);
      await moving();
      assert.notEqual(await l('#stick div').evaluate(a=>a.style.transform),'');
      await send('touchEnd',[]);
      await page.waitForFunction(()=>!document.querySelector('#stick div').style.transform);
      await cdp.detach();
    }else{
      await page.keyboard.down('w');await moving();await page.keyboard.up('w');
    }
    console.log(label,'moved manually');
    await tap('#hud [data-do=walk]');
    await press('#hud [data-do=walk]',true);
    await hide('#speed');
    if(mobile)await tap('#tools [data-do=pause]');else await key('Escape');
    await show('#panel [data-do=resume]');
    await tap('#panel [data-do=options]');
    await l('#quality').selectOption('0');
    const toggle='#panel [data-do=motion]';
    const previous=await l(toggle).getAttribute('aria-checked');
    await tap(toggle);
    assert.notEqual(await l(toggle).getAttribute('aria-checked'),previous);
    const prefs=await stored();
    assert.equal(prefs.quality,'0');assert.equal(prefs.reduce,previous==='false');
    await tap('#panel .primary[data-do=close]');
    await tap('#panel [data-do=resume]');
    await hide('#panel');
    console.log(label,'manual movement, pause and settings');
    if(mobile)await tap('#hud [data-do=photo]');else await key('p');
    await show('#photo');
    await hide('#hud');
    const aperture='#focus-button',mark='#focus-marker';
    await press(aperture,false);
    await hide(mark);
    if(mobile)await tap(aperture);else await key('l');
    await press(aperture,true);await show(mark);
    const {width:vw,height:vh}=page.viewportSize();
    const focus=[Math.round(vw*.61),Math.round(vh*.434)];
    if(mobile)await page.touchscreen.tap(...focus);else await page.mouse.click(...focus);
    await page.waitForFunction(([x,y])=>{
      const m=document.querySelector('#focus-marker').getBoundingClientRect();
      return Math.abs(m.x+m.width/2-x)<2&&Math.abs(m.y+m.height/2-y)<2
    },focus);
    await tap(aperture);
    await press(aperture,false);await hide(mark);
    await page.locator('#zoom').evaluate(e=>{
      e.value='3.5';e.dispatchEvent(new Event('input',{bubbles:true}))
    });
    if(mobile)await page.touchscreen.tap(...focus);else await page.mouse.click(...focus);
    await press(aperture,true);
    assert.equal(await page.locator('#camera-bar output').textContent(),'3.5×');
    if(process.env.OUT)await page.screenshot({path:process.env.OUT+'/controls-'+(mobile?'mobile':'desktop')+'.jpg',quality:93,timeout:60000});
    const [download]=await Promise.all([
      page.waitForEvent('download',{timeout:120000}),
      tap('#photo [data-do=save]')
    ]);
    assert.match(download.suggestedFilename(),/^Madverse-.+\.png$/);
    const parts=[];
    for await(const buf of await download.createReadStream())parts.push(buf);
    const png=Buffer.concat(parts);
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert(png.length>25000);
    const image=await page.evaluate(async data=>{
      const bytes=Uint8Array.from(atob(data),k=>k.charCodeAt(0));
      const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
      const c=document.createElement('canvas');c.width=64;c.height=48;
      const ctx=c.getContext('2d');ctx.drawImage(bitmap,0,0,64,48);
      const p=ctx.getImageData(0,0,64,48).data;
      let lo=255,hi=0;
      const colors=new Set();
      for(let i=0;i<p.length;i+=4)if(p[i+3]>220){
        lo=Math.min(lo,p[i]);hi=Math.max(hi,p[i]);colors.add((p[i]<<8)+p[i+1]);
      }
      return {width:bitmap.width,height:bitmap.height,colors:colors.size,range:hi-lo};
    },png.toString('base64'));
    assert(image.width>=page.viewportSize().width&&image.height>=page.viewportSize().height);
    assert(image.colors>100&&image.range>65,'blank photo '+JSON.stringify(image));
    if(mobile)await tap('#photo [data-do=photo]');else await key('Escape');
    await show('#hud');
    await press(aperture,false);await hide(mark);
    assert.deepEqual(errors,[]);
    console.log(label,'PASS',image);
  }catch(error){
    console.error(label,error,await page.evaluate(()=>({
      area:document.querySelector('#area').textContent,
      nav:document.querySelector('#nav').textContent.trim(),
      speed:document.querySelector('#speed b').textContent,
      overlay:!!document.querySelector('.atlas-overlay:not([hidden])'),
      popup:document.querySelector('dialog[open]')?.textContent.trim()
    })));
    throw error;
  }finally{await browser.close()}
}

const servers=process.env.URL?[process.env.URL]:['http://127.0.0.1:5174/','http://127.0.0.1:3000/'];
for(const url of servers){
  process.env.URL=url;
  const devices=process.env.MOBILE===undefined?[false,true]:[process.env.MOBILE==='1'];
  const result=await Promise.allSettled(devices.map(journey));
  for(const item of result)if(item.status==='rejected')throw item.reason;
}
