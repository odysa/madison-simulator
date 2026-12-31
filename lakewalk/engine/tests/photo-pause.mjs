import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
const mobile=process.env.MOBILE==='1';
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
url.search='?start=lakeshore&quality=performance&mode=walk&light=afternoon';
process.env.URL=url.href;
const {browser,page,click,key,start,shot,errors}=await launch(...(mobile?[364,655,true]:[786,451,false]));
try{
  page.setDefaultTimeout(60000);
  await page.waitForFunction(()=>window.tour);
  await start();
  if(mobile)await click('#hud [data-do=photo]');else await key('p');
  await page.waitForSelector('#photo:visible');
  const snapshot=()=>page.evaluate(async()=>{
    for(let i=0;i<5;i++)await new Promise(resolve=>requestAnimationFrame(resolve));
    const {state:s,game:g}=tour;
    return {view:tour.view(),t:g.time,draw:g.frame,wait:g.stream.jobs.length,
      x:s.x,z:s.z,yaw:s.yaw,w:g.canvas.width,h:g.canvas.height,gl:g.renderer.getContext().getError()}
  });
  await page.waitForFunction(()=>tour.game.stream.jobs.length===0);
  const a=await snapshot();
  const b=await snapshot();
  assert.deepEqual(b,a);assert.equal(a.gl,0);
  assert.equal(a.view,'photo');
  const {width:w,height:h}=page.viewportSize();
  if(mobile)await page.touchscreen.tap(Math.round(w*.62),Math.round(h*.49));
  else await page.mouse.click(Math.round(w*.62),Math.round(h*.49));
  await page.waitForSelector('#focus-marker:visible');
  await page.waitForFunction(before=>tour.game.frame>before,b.draw);
  if(!mobile){
    await page.mouse.move(w*.61,h*.48);await page.mouse.down();
    await page.mouse.move(w*.70,h*.44);await page.mouse.up()
  }
  const c=await snapshot();
  assert.equal(c.t,b.t);assert(c.draw>b.draw);
  if(!mobile)assert(Math.abs(c.yaw-b.yaw)>4);
  await page.setViewportSize({width:w+56,height:h+14});
  await page.waitForFunction(width=>tour.game.canvas.width!==width,c.w);
  const d=await snapshot();
  assert.equal(d.gl,0);assert.equal(d.t,a.t);assert.notEqual(d.w,a.w);
  await shot('frozen-'+(mobile?'phone':'desktop'));
  if(mobile)await click('#photo [data-do=photo]');else await key('Escape');
  await page.waitForFunction(t=>tour.game.time>t,a.t);
  assert.equal(await page.evaluate(()=>tour.view()),'game');
  assert.deepEqual(errors,[]);
  console.log('Photograph held and resumed',mobile,{a,b,c,d})
}finally{await browser.close()}
