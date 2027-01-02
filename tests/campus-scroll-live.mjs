// Dedicated Go + Vite with VITE_WORLD_URL. Use trusted Chrome wheel and touch events.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdirSync} from 'node:fs';
const base=process.env.URL||'http://127.0.0.1:5173/',out=process.env.OUT;
if(out)mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
try{
  const crowd=await browser.newPage();
  await crowd.goto(new URL('src/world.js',base).href);
  await crowd.evaluate(async()=>{
    const {World,worldEndpoint}=await import('/src/world.js');
    window.clients=[];
    window.add=()=>{
      const i=clients.length+1;
      const data={state:{x:-500-(i%10)*210,z:Math.floor(i/10)*210,foot:1,yaw:0,mode:'walk'},player:{forward:0,side:0},
        profile:{name:'Visitor '+i,character:'m17'}};
      const client=new World({endpoint:worldEndpoint(location),read:()=>data,change:()=>{}});
      client.onTeamEvent=e=>{if(e.teamEvent==='invite'){window.receiver=i;client.respondTeamInvite(e.from,false)}};
      clients.push({client,data});
      client.start()
    };
    for(let i=0;i<26;i++)add()
  });
  await crowd.waitForFunction(()=>clients.every(c=>c.client.status==='live'));
  await crowd.evaluate(()=>{for(let i=0;i<26;i++)add()});
  await crowd.waitForFunction(()=>clients.every(c=>c.client.online===52));
  for(const backend of ['webgpu','webgl2'])for(const mobile of [false,true]){
    const page=await browser.newPage(mobile?{viewport:{width:360,height:740},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:800}});
    const cdp=await page.context().newCDPSession(page);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'?renderer='+backend+'&mode=walk&start=terrace&rt=off&quality=balanced');
    await page.click('#play-online');
    await page.click('[data-do="join-world"]');
    await page.waitForFunction(()=>window.tour?.friends?.room?.roster?.size===53,null,{timeout:120000});
    assert.equal(await page.evaluate(()=>tour.game.canvas.dataset.backend),backend==='webgpu'?'native':'webgl2');
    const scroll=async(x,y,dy)=>{
      if(!mobile){
        await page.mouse.move(x,y);
        await page.mouse.wheel(0,dy)
      }else{
        const touch=(type,t)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:y-dy*t}]});
        await touch('touchStart',0);
        for(let i=1;i<=6;i++){
          await touch('touchMove',i/6);
          await page.waitForTimeout(12)
        }
        await touch('touchEnd',1)
      }
      await page.waitForTimeout(205)
    };
    for(const layout of mobile?['portrait','landscape']:['desktop']){
      if(layout==='landscape')await page.setViewportSize({width:740,height:360});
      const label=backend+'-'+layout;
      await page.click('#tools [data-do=friends]');
      const list=page.locator('#friend-roster');
      await page.waitForFunction(()=>document.querySelectorAll('#friend-roster li').length===53);
      await page.waitForTimeout(350);
      const pose=()=>page.evaluate(()=>{const {x,z,yaw,pitch}=tour.state;return [x,z,yaw,pitch]});
      const before=await pose();
      const panel=await page.locator('#panel').boundingBox();
      for(let i=0;i<8;i++){
        const b=await list.boundingBox();
        if(b.y+b.height<=panel.y+panel.height&&b.y>=panel.y)break;
        await scroll(panel.x+14,panel.y+panel.height*.84,panel.height*.62)
      }
      const box=await list.boundingBox();
      assert(box.y>=panel.y&&box.y+box.height<=panel.y+panel.height,label+' list outside panel');
      const metrics=()=>list.evaluate(el=>[el.scrollTop,el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth]);
      const last=await list.locator('li:last-child strong').textContent();
      for(let i=0;i<50;i++){
        const [top,max]=await metrics();
        if(top>=max-1)break;
        await scroll(box.x+box.width*.38,box.y+box.height*.89,mobile?box.height*.8:540)
      }
      const [top,max,overflow]=await metrics();
      console.log(label,last,top,max,overflow);
      assert(top>=max-1&&max>2000&&overflow===0);
      const pin=list.locator('li:last-child [data-room="team-invite"]');
      const target=await pin.boundingBox();
      assert(target.y>=box.y&&target.y+target.height<=box.y+box.height+1);
      await crowd.evaluate(name=>{
        window.receiver=0;
        clients[0].data.state.x-=10;
        clients[0].data.profile={...clients[0].data.profile,name}
      },label);
      await page.waitForFunction(name=>[...tour.friends.room.roster.values()].includes(name),label);
      await page.waitForTimeout(350);
      console.log('refreshed',await metrics());
      assert(Math.abs((await metrics())[0]-top)<2,'refresh moved the list');
      assert.deepEqual(await pose(),before);
      if(out)await page.screenshot({path:out+'/'+label+'.jpg',quality:90});
      const x=target.x+target.width/2,y=target.y+target.height/2;
      if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
      await crowd.waitForFunction(name=>'Visitor '+window.receiver===name,last);
      assert(Math.abs((await metrics())[0]-top)<2,'inviting moved the list');
      // Roster updates arrive separately from movement. A player leaving
      // above the visible rows must not send the list back to the top.
      await crowd.evaluate(()=>{
        const departing=clients.find((c,i)=>i>0&&c.client.status==='live');
        departing.client.leave()
      });
      await page.waitForFunction(()=>tour.friends.room.roster.size===52);
      await page.waitForTimeout(200);
      const [after,limit]=await metrics();
      assert(after>=limit-1&&limit>2000,label+' lost scroll on departure '+after+'/'+limit);
      assert.equal(await list.locator('li:last-child strong').textContent(),last);
      await crowd.evaluate(()=>add());
      await page.waitForFunction(()=>tour.friends.room.roster.size===53);
      await page.waitForTimeout(300);
      assert(Math.abs((await metrics())[0]-after)<2,label+' lost scroll on arrival');
      assert.deepEqual(await pose(),before);
      console.log(label,'last invite, movement, departure and arrival passed');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(1600)
    }
    assert.deepEqual(errors,[]);
    await page.close()
  }
}finally{await browser.close()}
