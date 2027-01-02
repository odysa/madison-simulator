// Dedicated local Go server and VITE_WORLD_URL. One game, one lightweight teammate.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
const base=process.env.URL||'http://127.0.0.1:5173/';
const out=process.env.OUT;
if(out)mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist']});
try{
  for(const backend of ['webgpu','webgl2'])for(const mobile of [false,true]){
    const page=await browser.newPage(mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:720}});
    page.setDefaultTimeout(35000);
    const errors=[];
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
    const shot=async name=>{
      if(out)await page.screenshot({path:out+'/'+backend+'-'+(mobile?'phone':'desktop')+'-'+name+'.jpg',quality:86})
    };
    await page.routeWebSocket(u=>u.pathname!=='/api/world/v1',()=>{});
    await page.goto(base+'?renderer='+backend+'&mode=moto&start=terrace&rt=off&quality=balanced&season=fall&light=morning');
    await page.click('#play-online');
    await page.click('[data-do="join-world"]');
    await page.waitForFunction(()=>window.tour?.friends?.room?.status==='live',null,{timeout:115000});
    await page.evaluate(async mobile=>{
      const {game,settings}=tour;
      const {conditions}=await import('/src/climate.js');
      Object.assign(settings,mobile?{time:'night',season:'winter',weather:'fog'}:{time:'morning',season:'fall',weather:'clear'});
      await game.setOutlook(conditions(settings));
      await game.arrive({x:-50,z:270,yaw:352,pitch:-8,mode:'moto'},()=>{});
      const {World,worldEndpoint}=await import('/src/world.js');
      window.mateData={state:{x:-44,z:252,foot:1,yaw:180,mode:'walk'},player:{forward:0,side:0}};
      window.mate=new World({endpoint:worldEndpoint(location),read:()=>mateData,change:()=>{}});
      mate.onTeamEvent=ev=>{if(ev.teamEvent==='invite')mate.respondTeamInvite(ev.from,true)};
      mate.start()
    },mobile);
    assert.equal(await page.evaluate(()=>tour.game.canvas.dataset.backend),backend==='webgpu'?'native':'webgl2');
    await page.waitForFunction(()=>mate.status==='live'&&tour.friends.room.peers.has(mate.id));
    const teamUp=async()=>{
      assert(await page.evaluate(()=>tour.friends.room.sendTeamInvite(mate.id)));
      await page.waitForFunction(()=>tour.friends.teamPins?.length===1&&document.querySelector('#team-bearings span'))
    };
    await teamUp();
    console.log(backend,mobile,'near');
    await shot('near');
    await page.evaluate(()=>{tour.friends.voice.setMode('off');mateData.state.z=-65});
    await page.waitForFunction(()=>!tour.friends.room.peers.size&&tour.friends.teamPins[0]?.z===-65);
    await page.waitForTimeout(2800);
    await shot('far');
    await page.click('#map-thumb');
    const pin=page.locator('.atlas-site.teammate:visible');
    await pin.waitFor();
    const before=await pin.boundingBox();
    await shot('map');
    await page.evaluate(()=>{mateData.state.x=215;mateData.state.z=225});
    await page.waitForFunction(()=>tour.friends.teamPins[0]?.x===215);
    await page.waitForTimeout(300);
    const after=await pin.boundingBox();
    assert(after&&before&&Math.hypot(after.x-before.x,after.y-before.y)>5);
    await shot('moved');
    await page.evaluate(()=>mate.leaveTeam());
    await pin.waitFor({state:'hidden'});
    await page.keyboard.press('Escape');
    await page.waitForSelector('#team-bearings span',{state:'detached'});
    await page.waitForTimeout(1600);
    await teamUp();
    await page.evaluate(()=>mate.leave());
    await page.waitForSelector('#team-bearings span',{state:'detached'});
    assert.deepEqual(errors,[]);
    await page.close();
    console.log(backend,mobile,'far, live map, leave and disconnect passed')
  }
}finally{await browser.close()}
