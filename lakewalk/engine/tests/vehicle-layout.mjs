// Make sure every travel mode and the primary action remain reachable
// on small and wide screens. Separate the two states from world loading.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {existsSync,mkdirSync} from 'node:fs';
import {MODES} from '../src/room-wire.js';
const url=process.env.URL||process.env.GAME_URL||'http://127.0.0.1:5174/';
const errors=[],out=process.env.OUT||'../scratch';
const browser=await chromium.launch({
  executablePath:process.env.CHROME||process.env.CHROME_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--no-sandbox','--disable-dev-shm-usage']
});
try{
  // A fresh page resets pinch zoom on emulated mobile. Keep the layout
  // test independent of the background 3D loading task.
  const mobile=process.env.MOBILE!=='0';
  const context=await browser.newContext({isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  context.on('weberror',e=>errors.push(e.error()));
  await context.addInitScript(()=>{window.requestIdleCallback=()=>0});
  const bad=[];
  const take=!!process.env.CAPTURE;
  if(take)mkdirSync(out,{recursive:true});
  const sizes=[[1366,768],[1440,900],[872,621],[812,1120],[390,844],[375,667],[320,568],
    [360,740],[430,932],[844,390],[740,360],[667,375],[568,320]];
  for(const [w,h] of sizes){
    const target=await context.newPage();
    await target.setViewportSize({width:w,height:h});
    await target.goto(url);
    await target.waitForSelector('#where svg');
    await target.evaluate(()=>document.fonts.ready);
    for(const mode of ['title','hud']){
      const report=await target.evaluate(({mode,w,h,modes})=>{
        const hud=document.querySelector('#hud'),title=document.querySelector('#title');
        const play=mode==='hud';
        hud.hidden=!play;title.hidden=play;
        hud.classList.add('bike');
        document.body.classList.toggle('playing',play);
        document.querySelector('#speed').hidden=false;
        const bounds=s=>document.querySelector(s)?.getBoundingClientRect();
        const controls=bounds('#'+mode+' .modes'),problems=[];
        if(Math.abs(w-visualViewport.width)>.5||Math.abs(h-visualViewport.height)>.5)problems.push('unexpected scale '+[visualViewport.width,visualViewport.height,innerWidth,innerHeight].join('/'));
        function check(box,what){
          if(!box||box.width===0||box.height===0)return;
          if(box.left<-.25||box.right>innerWidth+.25||box.top<-.25||box.bottom>innerHeight+.25)problems.push(what+' clipped');
        }
        function overlap(a,b){
          return a&&b&&a.width>0&&b.width>0&&a.left+.1<b.right&&a.right>b.left+.1&&a.bottom>b.top+.1&&a.top+.1<b.bottom
        }
        check(controls,'modes');
        const buttons=[...document.querySelectorAll('#'+mode+' .modes button')];
        const actions=buttons.map(b=>b.dataset.do);
        if(actions.join('/')!==modes.join('/'))problems.push('travel controls '+actions.join('/'));
        const widths=[];
        for(const b of buttons){
          const q=b.getBoundingClientRect();
          if(!q.width||!q.height||q.left<controls.left||q.right>controls.right||b.scrollWidth>b.clientWidth+1)problems.push(b.dataset.do+' overflows');
          widths.push(Math.round(q.width))
        }
        if(play){
          for(const k of ['#speed','#stick','.shortcuts'])if(overlap(controls,bounds(k)))problems.push('overlap '+k);
        }else{
          for(const k of ['#play','#where','#title h1']){
            const r=bounds(k);check(r,k);if(overlap(controls,r))problems.push('overlap '+k)
          }
          const menu=bounds('#title .menu');
          check(menu,'menu');
          if(menu&&((controls.left<menu.left-.5)||(controls.right>menu.right+.5)))problems.push('outside title menu');
          if(Math.abs(bounds('#play').width-controls.width)>2)problems.push('misaligned');
        }
        return {width:Math.round(controls.width),widths,problems}
      },{mode,w,h,modes:MODES});
      if(report.problems.length)bad.push([w,h,mode,report.width,report.widths.join(),report.problems.join(', ')]);
      if(take&&[1366,390,320,568,844].includes(w)){
        const name=(process.env.TAG||'vehicle-')+mode+'-'+w;
        await target.screenshot({path:out+'/'+name+'.jpg',quality:95})
      }
    }
    await target.close()
  }
  console.log(JSON.stringify(bad));
  assert.deepEqual(bad,[]);
  assert.deepEqual(errors,[]);
  console.log(sizes.length+' viewport sizes passed')
}finally{await browser.close()}
