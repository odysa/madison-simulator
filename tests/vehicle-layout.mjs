// Make sure every travel mode and the primary action remain reachable
// on small and wide screens. Separate the two states from world loading.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {existsSync,mkdirSync} from 'node:fs';
import {MODES} from '../src/room-wire.js';
import {BIKES} from '../src/motorcycle-garage.js';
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
    [360,740],[430,932],[844,390],[812,375],[740,360],[667,375],[568,320]];
  for(const [w,h] of sizes){
    const target=await context.newPage();
    await target.setViewportSize({width:w,height:h});
    await target.goto(url);
    await target.waitForSelector('#where svg');
    await target.evaluate(async()=>{
      await document.fonts.ready;
      // The game adds the round map after loading.
      const map=document.createElement('canvas');
      map.className='atlas-mini';document.querySelector('#map-thumb').prepend(map)
    });
    for(const mode of ['title','hud']){
      const report=await target.evaluate(async({mode,w,h,modes})=>{
        const hud=document.querySelector('#hud'),title=document.querySelector('#title');
        const play=mode==='hud';
        hud.hidden=!play;title.hidden=play;
        hud.classList.add('bike');
        // The motorcycle has the widest speed readout. It shows the posted limit as well.
        const {RidePanel}=await import('/src/ride-panel.js');
        const phone=matchMedia('(pointer:coarse)').matches;
        if(!document.querySelector('#limit'))window.rides=new RidePanel({hud,player:{state:{mode:'moto'}},touch:phone});
        document.body.classList.toggle('playing',play);
        document.querySelector('#speed').hidden=false;
        const bounds=s=>document.querySelector(s)?.getBoundingClientRect();
        let controls=bounds('#'+mode+' .modes');const problems=[];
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
          // The readout of a bicycle, then the wider one of the motorcycle, which stays for the rest.
          // A car shows the limit too.
          for(const vehicle of ['bicycle','car','motorcycle']){
            const moto=vehicle==='motorcycle',car=vehicle==='car';
            hud.classList.toggle('moto',moto);hud.classList.toggle('driving',car);document.querySelector('#limit').hidden=!moto&&!car;
            controls=bounds('#hud .modes');check(controls,'modes of a '+vehicle);
            const speed=bounds('#speed');check(speed,'speed of a '+vehicle);
            for(const k of ['#speed','#stick','.shortcuts'])if(overlap(controls,bounds(k)))problems.push('overlap '+k+' of a '+vehicle);
            for(const k of ['#stick','.shortcuts','#map-thumb'])if(overlap(speed,bounds(k)))problems.push('speed over '+k+' of a '+vehicle)
          }
          // The switch to the view from outside is there on every motorcycle.
          const out=bounds('#view-button');check(out,'view button');if(!out.width)problems.push('no view button');
          for(const k of ['#speed','#stick','.shortcuts','.modes','#tools','#map-thumb'])if(overlap(out,bounds('#hud '+k)))problems.push('view button over '+k);
          // The gauges of a motorcycle stand in the middle. A phone held sideways keeps them free.
          if(matchMedia('(pointer:coarse)').matches&&w>=780&&h<=450&&controls.left<w/2+30)problems.push('buttons over the gauges');
          // Six buttons take no more room than five did, so whatever stands beside them stays where it was.
          if(w>850&&h>570&&controls.width>Math.min(513.5,Math.max(462.5,.39*w+.5)))problems.push('wider than five buttons');
          // The drone has rules of its own for these buttons.
          for(const flying of [true,false]){
            hud.classList.toggle('flying',flying);
            for(const b of document.querySelectorAll('.shortcuts button'))
              if(b.scrollWidth>b.clientWidth+1)problems.push((b.id||b.dataset.do)+' label spills'+(flying?' in flight':''))
          }
          // An empty stretch below the map would catch drags meant for the view.
          const map=document.querySelector('#map-thumb');
          const filled=[...map.children].reduce((sum,el)=>sum+el.getBoundingClientRect().height,0);
          if(map.offsetHeight>filled+2)problems.push('stretched map');
          const strip=bounds('#compass'),ribbon=document.querySelector('#ribbon');
          if(strip.width)for(const yaw of [0,359]){
            ribbon.style.transform='translateX('+(-2.4*yaw)+'px)';
            const [first,last]=[ribbon.firstElementChild,ribbon.lastElementChild].map(b=>b.getBoundingClientRect());
            if(first.left>strip.left+18||last.right<strip.right-18)problems.push('blank compass at '+yaw)
          }
          // Long names stay clear of the compass and of the route bar.
          const nav=document.querySelector('#nav'),area=document.querySelector('#area'),text=document.createRange();
          document.querySelector('#nav-info').textContent='Materials Science and Engineering Building · 1.3 km';
          nav.hidden=false;
          for(const name of ['Howard Temin Lakeshore Path','Campus Drive Pedestrian & Bicycle Path']){
            area.textContent=name;text.selectNodeContents(area);
            for(const {left,right,top,bottom,width} of text.getClientRects()){
              if(strip.width&&right>strip.left+12)problems.push('compass under '+name);
              if(overlap({left,right,top,bottom:bottom-2,width},bounds('#nav')))problems.push('route bar over '+name)
            }
          }
          // Messages to a rider stand high, just below the route bar.
          const toast=document.querySelector('#toast');
          toast.textContent='Follow can’t ride the motorcycle yet · The arrow shows the way';
          toast.style.transition='none';toast.classList.add('visible');
          for(const k of ['#nav','#map-thumb','.modes'])if(overlap(bounds('#toast'),bounds('#hud '+k)))problems.push('message over '+k);
          // How to ride stands right below them, clear of everything a thumb needs. It comes with a street.
          toast.textContent='Motorcycle · West Washington Avenue, 199 m away';
          const help=document.querySelector('#ride-help');rides.teach(1);help.style.transition='none';
          const parts=[...help.children].filter(q=>q.offsetWidth),row=bounds('#ride-help');check(row,'how to ride');if(!row.width||getComputedStyle(help).opacity!=='1')problems.push('nothing on how to ride');
          if(parts.some(q=>{const r=q.getBoundingClientRect();return r.left<row.left||r.right>row.right||r.bottom>row.bottom}))problems.push('how to ride spills');
          for(const k of ['#nav','#map-thumb','.modes','#stick','#speed','#tools','.shortcuts','#view-button'])if(overlap(row,bounds('#hud '+k)))problems.push('how to ride over '+k);
          if(overlap(row,bounds('#toast')))problems.push('how to ride over the message');
          rides.teach(0);if(help.classList.contains('visible'))problems.push('how to ride stays');
          toast.classList.remove('visible');
          nav.hidden=true;area.textContent='Memorial Union Terrace';
        }else{
          for(const k of ['#play','#play-online','#where','#title h1']){
            const r=bounds(k);check(r,k);if(overlap(controls,r))problems.push('overlap '+k)
          }
          const menu=bounds('#title .menu');
          check(menu,'menu');
          if(menu&&((controls.left<menu.left-.5)||(controls.right>menu.right+.5)))problems.push('outside title menu');
          const last=bounds('#play-online').width?bounds('#play-online'):bounds('#play');
          if(Math.abs(bounds('#play').left-controls.left)>2||Math.abs(last.right-controls.right)>2)problems.push('misaligned');
        }
        return {width:Math.round(controls.width),widths,problems}
      },{mode,w,h,modes:[...MODES,'moto']});
      if(report.problems.length)bad.push([w,h,mode,report.width,report.widths.join(),report.problems.join(', ')]);
      if(take&&[1366,390,320,568,844].includes(w)){
        const name=(process.env.TAG||'vehicle-')+mode+'-'+w;
        await target.screenshot({path:out+'/'+name+'.jpg',quality:95})
      }
    }
    await target.close()
  }
  // How to ride stays for three seconds on screen, whenever someone gets on. A picture that takes long
  // counts for little, a pause does not count, and it goes at once with the rider. A drone hides it.
  {
    const target=await context.newPage();await target.goto(url);await target.waitForSelector('#where svg');
    const seen=await target.evaluate(async()=>{
      const {RidePanel}=await import('/src/ride-panel.js'),hud=document.querySelector('#hud'),real=performance.now;let now=1000;
      const state={mode:'moto'},ride={limit:25,leave(){}},player={state,ride,driving:{}},panel=new RidePanel({hud,player,toast(){},view:()=>'game',mode(){}});
      const on=()=>panel.help.classList.contains('visible'),mount=()=>{ride.news=true;ride.spot={street:{name:'Test'},distance:1};panel.update(false)};
      const stay=step=>{mount();let t=0;while(on()&&t<60000){now+=step;t+=step;panel.update(false)}return t};
      performance.now=()=>now;
      try{
        const times=[stay(20),stay(20),stay(1000)];
        mount();now+=60000;panel.update(false);const paused=on();
        panel.leave();const left=on();
        hud.hidden=false;hud.classList.add('moto');mount();const shown=!!panel.help.offsetWidth;hud.classList.add('flying');const flying=!!panel.help.offsetWidth;hud.classList.remove('flying');
        ride.spot=null;ride.news=true;panel.update(false);
        return {times,paused,left,shown,flying,nowhere:on()}
      }finally{performance.now=real}
    });
    assert.deepEqual(seen,{times:[3000,3000,12000],paused:true,left:false,shown:true,flying:false,nowhere:false});
    await target.close()
  }
  // Moto twice opens the list of motorcycles. It stays inside the window, and every row can be
  // tapped, after scrolling where the window is low.
  for(const [w,h] of [[1280,720],[812,375],[375,812],[320,568]]){
    const target=await context.newPage();
    await target.setViewportSize({width:w,height:h});await target.goto(new URL('?mode=walk',url).href);await target.waitForSelector('#where svg');
    await target.evaluate(()=>document.fonts.ready);
    for(let n=0;n<2;n++)await target.locator('#title [data-do=moto]').click();
    await target.waitForSelector('#panel[data-name=bikes][open]');
    await target.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getComputedTiming().iterations<9).map(a=>a.finished)));
    const problems=await target.evaluate(count=>{
      const panel=document.querySelector('#panel'),box=panel.getBoundingClientRect(),problems=[];
      if(box.left<0||box.top<0||box.right>innerWidth||box.bottom>innerHeight)problems.push('panel clipped');
      if(panel.scrollWidth>panel.clientWidth+1)problems.push('panel scrolls sideways');
      const rows=[...panel.querySelectorAll('[data-bike]')];
      if(rows.length!==count)problems.push(rows.length+' motorcycles');
      for(const b of [...rows,panel.querySelector('.panel-x')]){
        b.scrollIntoView({block:'nearest'});
        const q=b.getBoundingClientRect(),name=b.dataset.bike??'close';
        if(b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1)problems.push(name+' overflows');
        if(q.height<40&&name!=='close')problems.push(name+' too low for a finger');
        for(const t of [.1,.5,.9])if(!b.contains(document.elementFromPoint(q.left+q.width*t,q.top+q.height/2)))problems.push(name+' out of reach')
      }
      return problems
    },BIKES.length);
    if(problems.length)bad.push([w,h,'bikes',problems.join(', ')]);
    if(take)await target.screenshot({path:out+'/'+(process.env.TAG||'vehicle-')+'bikes-'+w+'.jpg',quality:95});
    // The pause menu names the motorcycle in use. The name stays in one piece where a line has room for it.
    const torn=await target.evaluate(async bikes=>{
      const {page}=await import('/src/interface.js'),panel=document.querySelector('#panel'),inner=panel.querySelector('.panel-inner'),torn=[];
      panel.dataset.name='pause';
      for(const bike of bikes){
        inner.innerHTML=page('pause',{settings:{bike},moto:true})[1];
        const row=inner.querySelector('[data-do=bikes]'),name=row.querySelector('span span');
        if(row.scrollWidth>row.clientWidth+1||innerWidth>=375&&name.offsetHeight>1.6*parseFloat(getComputedStyle(name).fontSize))torn.push(name.textContent)
      }
      return torn
    },BIKES.map(b=>b.id));
    if(torn.length)bad.push([w,h,'pause',torn.join(', ')]);
    await target.close()
  }
  console.log(JSON.stringify(bad));
  assert.deepEqual(bad,[]);
  assert.deepEqual(errors,[]);
  console.log(sizes.length+' viewport sizes passed')
}finally{await browser.close()}
