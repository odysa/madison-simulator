// Run with the Vite development server. This test mounts the real helm
// panel without creating a WebGL context or waiting for scene setup.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';

const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
url.searchParams.set('mode','sail');
const bin=process.env.CHROME||'/usr/bin/chromium';
const browser=await chromium.launch({executablePath:bin,args:['--no-sandbox','--disable-dev-shm-usage']});
const out=process.env.OUT||'../scratch',screens=!!process.env.CAPTURE;
if(screens)mkdirSync(out,{recursive:true});
const sizes=[[1366,768],[1440,900],[1101,760],[991,661],[872,621],[751,571],[812,1120],
  [390,844],[375,667],[320,568],[360,740],[430,932],[844,390],[740,360],[667,375],[568,320],
  [786,768],[466,548],[412,915],[540,720],[915,412],[1024,600],[340,667],[365,710],[370,812],[420,870],[480,370],[512,330],[665,330],[666,330],[755,335],
  [751,500],[812,375],[900,500],[932,430],[950,480],[990,500]];
const bad=[],errors=[],race=process.env.RACE==='1';
try{
  for(const touch of [false,true]){
    const context=await browser.newContext({isMobile:touch,hasTouch:touch,deviceScaleFactor:1});
    context.on('weberror',e=>errors.push(e.error().message));
    await context.addInitScript(()=>{window.requestIdleCallback=()=>0});
    const page=await context.newPage();
    await page.routeWebSocket(u=>u.hostname==='localhost'||u.hostname==='127.0.0.1',()=>{});
    await page.goto(url.href,{timeout:60000});await page.waitForSelector('#where svg');
    await page.evaluate(async race=>{
      await document.fonts.ready;
      const {SailingPanel}=await import('/src/sailing-panel.js');
      const {Player}=await import('/src/player.js');
      const get=q=>document.querySelector(q);
      const hud=get('#hud');
      const world={collideWater:()=>true,findLand:()=>({x:1,z:2})};
      const state={mode:'sail',x:0,z:0,yaw:40,pitch:-9,speed:4.1};
      const player=new Player(world,state,null,()=>{});
      const panel=new SailingPanel({hud,player,guide:{active:false},game:{},active:()=>true,
        activity(){},focus(){},dock(){}});
      const rig=player.sail;
      rig.go();rig.air.trueAngle=.726;rig.sounding.depth=.76;rig.sounding.extension=.427;
      if(!hud.classList.contains('sail'))throw Error('sail mode link');
      hud.hidden=false;get('#title').hidden=true;
      document.body.classList.add('playing');
      get('#nav').hidden=false;
      get('#nav-info').textContent='Shore near Memorial Union Terrace · 1.3 km';
      get('#speed').hidden=true;get('#visited').textContent='12 / 17 visited';
      const mini=document.createElement('canvas');mini.className='atlas-mini';get('#map-thumb').prepend(mini);
      get('[data-do=options]').hidden=true;get('[data-do=pause]').hidden=false;
      panel.update();await document.fonts.ready;
      window.helm=panel;
      if(race){
        const {RegattaSession}=await import('/src/regatta-session.js');
        const {COURSES,Regatta}=await import('/src/regatta.js');
        const timing=window.timing=new RegattaSession({game:{player,state},hud});
        timing.run=new Regatta(COURSES[0]);
        get('#nav').classList.add('racing');
        timing.button.hidden=false;
        get('#area').textContent='Lake Mendota';
        get('#clock').textContent='12:46 PM in Madison · cloudy, 28°F';
        get('#tools [data-do=friends]').hidden=false;
        timing.update()
      }
    },race);
    // Resize the same panel. A stale layout on projection changes matters
    // for mobile rotation and when returning from a photograph.
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      const problems=await page.evaluate(async({width,height})=>{
        const issues=[],get=q=>document.querySelector(q);
        const panel=window.helm,rig=panel.player.sail;
        panel.update();await document.fonts.ready;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        if(Math.abs(visualViewport.width-width)>.5||Math.abs(visualViewport.height-height)>.5)
          issues.push('unexpected viewport '+visualViewport.width+' × '+visualViewport.height);
        const box=q=>get(q).getBoundingClientRect();
        const overlaps=(a,b)=>a.width>0&&b.width>0&&a.height>0&&b.height>0&&
          a.left+.2<b.right&&a.right>b.left+.2&&a.bottom>b.top+.2&&a.top+.2<b.bottom;
        const controls=['#sail-panel','#hud .modes','.shortcuts','#stick','#map-thumb','#nav','#tools'];
        for(let i=0;i<controls.length;i++){
          const key=controls[i],a=box(key);
          if(!i&&a.width<135)issues.push('missing helm');
          if(a.width&&(a.x<-.2||a.y<-.2||a.right>innerWidth+.2||a.bottom>innerHeight+.2))issues.push(key+' clipped');
          for(let j=i+1;j<controls.length;j++){
            if((i<2||i===2&&j===3)&&overlaps(a,box(controls[j])))issues.push(key+' overlaps '+controls[j])
          }
        }
        if(window.timing){
          const {button,run}=timing;
          let last;
          for(const kind of ['ready','racing','missed','finished']){
            run.elapsed=kind==='ready'?0:kind==='racing'?71.3:627.39;
            timing.game.player.sail.engaged=kind!=='ready';
            run.finished=kind==='finished';
            run.started=kind!=='ready';
            run.z=kind==='missed'?-200:run.course.start.z;
            timing.update();
            const b=box('#nav'),r=box('#race-status');
            if(last&&Math.abs(r.width-last)>1)issues.push('timer shifts '+last+'/'+r.width);
            last=r.width;
            if(b.width+1<button.scrollWidth||r.left<b.left||r.right>b.right||
              document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)?.closest('button')!==button)
              issues.push(kind+' status clips '+[b.width,button.scrollWidth].join('/'));
            for(const sel of ['#map-thumb','#tools','#stick','#sail-panel','.location','#compass','#drone-button'])
              if(overlaps(b,box(sel)))issues.push(kind+' status overlaps '+sel)
          }
        }
        // The bar of a plain route, also where a race status was just shown.
        // On an upright phone a long name still reaches the drone button.
        if(height<=500&&width>height){
          const racing=get('#nav').classList.replace('racing','route'),status=get('#race-status');
          if(racing)status.hidden=true;
          for(const sel of ['#drone-button','#sail-panel','#map-thumb','#tools'])
            if(!box(sel).width||overlaps(box('#nav'),box(sel)))issues.push('route bar meets '+sel);
          if(racing){get('#nav').classList.replace('route','racing');status.hidden=false}
        }
        const frame=box('#sail-panel');
        for(const el of document.querySelectorAll('#sail-panel button,#sail-panel input,#sail-point,#sail-depth,#wind-reading')){
          const r=el.getBoundingClientRect(),id=el.dataset.sail||el.id;
          if(r.left<frame.left+.5||r.right>frame.right-.5||r.height<8||el.clientWidth+1<el.scrollWidth)
            issues.push(id+' clipped '+[r.width,el.scrollWidth].join('/'));
          if(el.tagName==='BUTTON'){
            const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
            if(top?.closest('button')!==el)issues.push(id+' cannot be pressed')
          }
        }
        const dock=box('[data-sail=dock]');
        for(const label of ['#sail-speed','#sail-point','#sail-depth','#wind-reading'])
          if(overlaps(dock,box(label)))issues.push(label+' touches Dock');
        // Range and assist must work when using the compact controls.
        const slider=get('#sail-sheet');
        slider.value='43';slider.dispatchEvent(new Event('input'));
        if(rig.auto||Math.abs(rig.sheet*180/Math.PI-43)>.001)issues.push('manual trim');
        get('[data-sail=auto]').click();
        if(!rig.auto)issues.push('auto trim');
        return issues
      },{width,height});
      if(problems.length)bad.push({touch,width,height,problems});
      if(screens&&(problems.length||[1366,390,568].includes(width))){
        const tag=(touch?'touch':'mouse')+'-'+width;
        await page.screenshot({path:out+'/sail-layout-'+tag+'.jpg',quality:90})
      }
    }
    await context.close()
  }
}finally{await browser.close()}
console.log(JSON.stringify({viewports:2*sizes.length,bad,errors}));
assert.deepEqual(errors,[]);assert.deepEqual(bad,[]);
