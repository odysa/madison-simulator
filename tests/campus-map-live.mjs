// Two game clients against one dedicated Go server and Vite with VITE_WORLD_URL.
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';

const base=process.env.URL||'http://127.0.0.1:5173/',out=process.env.OUT;
if(out)mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
try{
  for(const backend of ['webgpu','webgl2']){
    const desktop=await browser.newPage({viewport:{width:1280,height:800}});
    const phone=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    const errors=[];
    const shot=async(page,name)=>{
      if(!out)return;
      await page.waitForTimeout(450);
      await page.screenshot({path:out+'/'+backend+'-'+(page===phone?'phone':'desktop')+'-'+name+'.jpg',quality:90})
    };
    for(const page of [desktop,phone]){
      page.setDefaultTimeout(30000);
      page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
      await page.routeWebSocket(u=>u.pathname!=='/api/world/v1',()=>{});
      await page.addInitScript(mobile=>localStorage.setItem('mendota.v1',JSON.stringify({
        nickname:mobile?'Rowan':'Morgan',time:mobile?'night':'morning',timePicked:true,
        season:mobile?'winter':'fall',weather:mobile?'fog':'clear'
      })),page===phone);
      await page.goto(base+'?renderer='+backend+'&mode=walk&start=terrace&rt=off&quality=balanced');
      await page.click('#play-online');
      await page.click('[data-do="join-world"]');
      await page.waitForFunction(()=>window.tour?.friends?.room?.status==='live',null,{timeout:120000});
      assert.equal(await page.evaluate(()=>tour.game.canvas.dataset.backend),backend==='webgpu'?'native':'webgl2')
    }
    await phone.evaluate(async()=>{
      const {conditions}=await import('/src/climate.js');
      Object.assign(tour.settings,{time:'night',season:'winter',weather:'fog'});
      await tour.game.setOutlook(conditions(tour.settings));
      await tour.game.arrive({x:-50,z:270,yaw:352,pitch:-8,mode:'moto'},()=>{})
    });
    await desktop.waitForFunction(()=>[...tour.friends.room.campusPositions.values()][0]?.z===270);
    for(const page of [desktop,phone]){
      const other=page===phone?'Morgan':'Rowan';
      await page.waitForFunction(name=>{
        const {room,teamPins}=tour.friends;
        return room.online===2&&!room.peers.size&&room.roster?.size===2&&
          [...room.roster.values()].includes(name)&&room.campusPositions.size===1&&!teamPins.length
      },other);
      assert.equal(await page.locator('#team-bearings span').count(),0);
      await page.click('#map-thumb');
      const pin=page.locator('.atlas-site.peer:not(.teammate):visible');
      await pin.waitFor();
      assert.equal(await pin.getAttribute('title'),other);
      await shot(page,'map');
      await pin.click();
      const invite=page.getByRole('button',{name:'Invite '+other+' to team'});
      await invite.waitFor();
      assert.equal(await page.locator('.room-size small').textContent(),'0 nearby');
      assert.equal(await page.locator('#friend-roster button').count(),1);
      await shot(page,'list');
      if(page===phone)await page.click('.room-resume')
    }
    await desktop.click('[data-online] [data-room=team-invite]');
    await desktop.click('.room-resume');
    await phone.waitForSelector('[data-team-invite=accept]');
    await shot(phone,'invite');
    await phone.click('[data-team-invite=accept]');
    for(const page of [desktop,phone]){
      await page.waitForSelector('#team-bearings span');
      await page.click('#map-thumb');
      await page.waitForSelector('.atlas-site.teammate:visible');
      assert.equal(await page.locator('.atlas-site.peer:visible').count(),1);
      await shot(page,'team');
      await page.keyboard.press('Escape')
    }
    await phone.keyboard.press('v');
    await phone.click('[data-voice-action=leave-team]');
    await phone.click('.room-resume');
    await desktop.waitForSelector('#team-bearings span',{state:'detached'});
    await desktop.click('#map-thumb');
    await desktop.waitForSelector('.atlas-site.peer:not(.teammate):visible');
    await desktop.keyboard.press('Escape');
    await desktop.waitForTimeout(1600);
    await desktop.keyboard.press('v');
    await desktop.click('[data-online] [data-room=team-invite]');
    await phone.waitForSelector('[data-team-invite=accept]');
    await desktop.close();
    await phone.waitForFunction(()=>tour.friends.room.online===1&&!tour.friends.room.campusPositions.size&&
      !tour.friends.voice.pendingInvites.length&&tour.friends.room.roster.size===1);
    await phone.waitForSelector('[data-team-invite=accept]',{state:'hidden'});
    await phone.close();
    assert.deepEqual(errors,[]);
    console.log(backend,'desktop and phone public map, invite, team, leave and disconnect passed')
  }
}finally{await browser.close()}
