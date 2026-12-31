// Input and timer responsiveness while actual frames are being drawn.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
const {page,browser,errors}=await launch(+process.env.WIDTH||852,+process.env.HEIGHT||480,process.env.MOBILE==='1');
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:94000});
  const report=await page.evaluate(async({enable,seconds})=>{
    const {game:g,settings}=tour;
    if(!enable)g.frames=null;
    const ran=[],ticks=[],start=performance.now();
    const timer=setInterval(()=>ticks.push(performance.now()),50);
    await tour.travel(tour.atlas.pins[0].place);
    const arrived=performance.now(),before=g.frame;
    function count(now){ran.push(now);if(now<arrived+seconds*1000)requestAnimationFrame(count)}
    requestAnimationFrame(count);
    await new Promise(r=>setTimeout(r,seconds*1000));
    clearInterval(timer);
    const end=performance.now();
    const gaps=[arrived,...ticks.filter(t=>t>arrived),end].map((x,i,a)=>i?x-a[i-1]:0).sort((a,b)=>a-b);
    const result={enabled:!!g.frames,software:g.software,arrive:Math.round(arrived-start),elapsed:Math.round(end-arrived),
      frames:g.frame-before,ticks:gaps.length-2,rAF:ran.length,skipped:g.frames?.skipped||0,
      worst:Math.round(gaps.at(-1)),p95:Math.round(gaps[Math.floor(.95*gaps.length)])};
    document.querySelector('button[data-do="friends"]').click();
    return result
  },{enable:process.env.QUEUE!=='1',seconds:+process.env.SECONDS_TO_TEST||18});
  console.log(JSON.stringify(report));
  assert(report.frames>=1);assert.deepEqual(errors,[]);
}finally{await browser.close()}
