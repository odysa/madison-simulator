// Exercise all card and journal states without constructing a WebGL renderer.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url=process.env.URL||'http://127.0.0.1:5174/';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--disable-webgl','--disable-gpu']});
const sizes=[[320,568],[360,780],[375,667],[390,844],[425,990],[480,840],[540,790],[631,840],[653,990],[680,980],[780,1160],[812,1120],[1280,800],[1580,920],[992,618],[820,651],[751,571],[665,558],[1024,600],[470,360],[480,320],[568,320],[575,414],[740,360],[812,375],[844,390],[940,424],[1030,520]];
let count=0;
const errors=[];
try{
  for(const touch of [true,false]){
    const ctx=await browser.newContext({hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
    ctx.on('weberror',event=>errors.push(event.error().message));
    await ctx.addInitScript(()=>{window.requestIdleCallback=()=>0});
    const page=await ctx.newPage();
    await page.routeWebSocket(u=>u.hostname==='localhost'||u.hostname==='127.0.0.1',()=>{});
    // Shared routes preserve a cycle and fall back to walking for watercraft.
    const start=new URL(url);
    start.search='?start=bascom&hunt=flamingos&mode='+(touch?'recumbent':'sail');
    await page.goto(start.href);
    await page.waitForSelector('#where svg');
    assert.equal(await page.getAttribute('#title [data-do="'+(touch?'recumbent':'walk')+'"]','aria-pressed'),'true');
    if(touch)await page.locator('#title [data-do=walk]').click();
    await page.evaluate(async touch=>{
      const {FlockSession}=await import('/src/flamingo-session.js');
      const {FlamingoHunt}=await import('/src/flamingo-hunt.js');
      const {FLAMINGOS}=await import('/src/flamingo-trail.js');
      const {showPage}=await import('/src/interface.js');
      const {WorldChat}=await import('/src/world-chat.js');
      const get=q=>document.querySelector(q);
      await document.fonts.ready;
      const hud=get('#hud');
      hud.hidden=false;get('#title').hidden=true;
      hud.insertAdjacentHTML('beforeend','<div id="door-actions"><button id="door" hidden>Enter Red Gym</button></div>');
      document.body.classList.add('playing');
      get('#speed').hidden=true;get('#visited').textContent='12 / 17 visited';
      const mini=document.createElement('canvas');mini.className='atlas-mini';get('#map-thumb').prepend(mini);
      get('[data-do=options]').hidden=true;get('[data-do=pause]').hidden=false;
      get('#area').textContent='Bascom Hill';
      get('#clock').textContent='12:46 PM in Madison · cloudy, 28°F';
      get('#tools [data-do=friends]').hidden=false;
      const state={mode:'walk',x:0,z:0};
      const hunt=new FlamingoHunt(true);
      const session=new FlockSession({game:{state,player:{},fishing:{}},hud,isTouch:touch});
      session.model={rows:{length:336}};
      session.hunt=hunt;
      const chat=new WorldChat({status:'live',seat:1,peers:new Map()});
      window.journal=n=>{
        // Include the public chat controls and a full preview on a walk.
        for(let i=2;i<=4;i++)chat.receive({from:i,chat:'See you on Bascom Hill!'});
        hunt.found=new Set(FLAMINGOS.slice(0,n).map(b=>b.id));
        hunt.revealed=n===2;
        state.x=n===4?hunt.current.x:0;
        state.z=n===4?hunt.current.z:0;
        session.update();
        return ()=>showPage('flock',{flock:session})
      };
      window.route=()=>{
        state.target={bird:'abe'};
        session.toggle(false);
        get('#nav-info').textContent='Flamingo · 335 m';
        state.target=null
      }
    },touch);
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height});
      const bad=await page.evaluate(async()=>{
        const found=[],get=q=>document.querySelector(q),box=q=>get(q).getBoundingClientRect();
        const overlap=(a,b)=>a.width&&b.width&&a.height&&b.height&&
          a.left<b.right-.2&&a.right>b.left+.2&&a.bottom>b.top+.2&&a.top<b.bottom-.2;
        await new Promise(done=>requestAnimationFrame(done));
        for(const n of [0,2,4,7,8]){
          const open=n===8?window.route():window.journal(n);
          const b=get(n===8?'#nav':'#flock-status'),r=b.getBoundingClientRect();
          if(r.left<0||r.right>innerWidth+.2||b.scrollWidth>b.clientWidth+1)found.push(n+' clipped card');
          const actions=n===8?b.querySelectorAll('button:not([hidden])'):[b];
          for(const control of actions){
            const a=control.getBoundingClientRect();
            if(document.elementFromPoint(a.x+a.width*.5,a.y+a.height*.5)?.closest('button')!==control)
              found.push(n+' unavailable '+control.dataset.do)
          }
          for(const q of ['#map-thumb','#compass','#stick','#tools','.location','.shortcuts','.modes',
            '#run-button','#jump-button','#gesture-button','#games-button','#chat-preview'])
            if(overlap(r,box(q)))found.push(n+' overlaps '+q);
          // At a Terrace chair or campus doorway the public preview can
          // move to the top row, alongside the map and clue card.
          if(n===2||n===8){
            get('#door').hidden=false;
            for(const q of ['#door','#jump-button','#run-button','#chat-preview','#map-thumb'])
              if(overlap(b.getBoundingClientRect(),box(q)))found.push(n+' near door overlaps '+q);
            get('#door').hidden=true
          }
          if(!open)continue;
          open();
          const panel=get('#panel');
          // Open the hint before checking its route action. Chromium can
          // report stale rectangles for closed disclosure contents.
          for(const section of panel.querySelectorAll('details'))section.open=true;
          if(panel.scrollWidth>panel.clientWidth+1)found.push(n+' clipped journal');
          for(const button of panel.querySelectorAll('button')){
            if(!button.getClientRects().length)continue;
            button.scrollIntoView({block:'center'});
            const a=button.getBoundingClientRect();
            if(button.scrollWidth>button.clientWidth+1)found.push(n+' clipped '+button.dataset.do);
            if(document.elementFromPoint(a.x+a.width*.5,a.y+a.height*.5)?.closest('button')!==button)
              found.push(n+' inaccessible '+button.dataset.do)
          }
          panel.close()
        }
        return found
      });
      if(bad.length)errors.push([width,height,touch,bad]);
      count+=5
    }
    await ctx.close()
  }
  console.log(JSON.stringify({count,errors}));
  assert.deepEqual(errors,[])
}finally{await browser.close()}
