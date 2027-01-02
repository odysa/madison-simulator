// Use a dedicated Go server and Vite with VITE_WORLD_URL set (see README).
// One full WebGL game and up to 100 lightweight clients in another browser context.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const url=new URL(process.env.URL||'http://127.0.0.1:5173/');
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']});
try{
  const game=await browser.newPage({viewport:{width:800,height:540}});
  const other=await browser.newPage();
  const errors=[],sockets=[];
  const connected=()=>sockets.filter(ws=>!ws.isClosed());
  for(const p of [game,other]){
    p.setDefaultTimeout(90000);
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    p.on('websocket',ws=>{if(new URL(ws.url()).pathname==='/api/world/v1')sockets.push(ws)})
  }
  await game.goto(new URL('?quality=performance&rt=off&start=terrace&mode=walk',url).href);
  const chatButton=game.locator('[data-do="chat"]');
  const confirm=game.locator('#panel[open][data-name="online"] [data-do="join-world"]');
  await game.waitForSelector('#play-online:enabled');
  assert.equal((await game.locator('#play').textContent()).trim(),'Play solo');
  assert.equal((await game.locator('#play-online').textContent()).trim(),'Play online');
  await game.click('#play-online');
  await confirm.waitFor();
  await game.keyboard.press('Escape');
  await confirm.waitFor({state:'hidden'});
  await game.waitForSelector('#title:not([hidden])');
  assert.equal(sockets.length,0);
  await game.click('#play-online');
  await confirm.waitFor();
  assert.equal(sockets.length,0);
  await confirm.click();
  await game.waitForSelector('#hud:not([hidden])');
  await game.waitForFunction(()=>tour.friends.room?.public&&tour.friends.room.status==='live');
  assert.equal(await game.evaluate(()=>tour.view()),'game');
  assert.equal(await game.locator('#panel[open]').count(),0);
  assert.equal(connected().length,1);
  // A reconnect should replace the first session, including on a slow first draw.
  const firstID=await game.evaluate(()=>{
    const room=tour.friends.room;
    room.socket.close();
    return room.id
  });
  await game.waitForFunction(id=>{
    const room=tour.friends.room;
    return room.status==='live'&&room.id!==id&&room.online===1
  },firstID);
  assert.equal(connected().length,1);
  await chatButton.waitFor();
  await game.keyboard.press('v');
  await game.waitForSelector('#panel[open][data-name="friends"] .room-size b');
  assert.equal(await game.locator('.room-size b').textContent(),'1 online');
  await game.keyboard.press('Escape');
  await game.waitForFunction(()=>tour.view()==='game');
  await game.keyboard.press('Escape');
  await Promise.all([
    connected()[0].waitForEvent('close'),
    game.click('#panel[open][data-name="pause"] [data-do="home"]')
  ]);
  assert.equal(connected().length,0);
  const attempts=sockets.length;
  console.log('Title confirmation, cancel, online launch, roster and disconnect on return to title passed');
  // A fragment-only private link can arrive after the title has prepared Friends.
  const code='23456789ABCDEFGH';
  for(const [hash,want] of [['#room='+code,code],['#places',null],['#room=bad',null],
    ['#room='+code+'&room='+code,null],['#room='+code,code],['',null]]){
    await game.evaluate(hash=>new Promise(resolve=>{
      addEventListener('hashchange',()=>resolve(),{once:true});
      location.hash=hash
    }),hash);
    assert.equal(await game.evaluate(()=>tour.friends.invite),want);
    assert.equal(await game.locator('#play-online').isHidden(),!!want)
  }
  // Reuse the loaded game to check that solo play does not rejoin the world.
  await game.click('#play');
  await game.waitForSelector('#hud:not([hidden])');
  assert.equal(await chatButton.isVisible(),false);
  await game.keyboard.press('v');
  await game.waitForSelector('[data-room="world"]');
  assert.equal(sockets.length,attempts);
  await game.click('[data-room="world"]');
  await game.waitForFunction(()=>tour.friends.room.status==='live');
  assert.equal(connected().length,1);
  assert.equal(await game.locator('.room-size b').textContent(),'1 online');
  assert.equal(await game.locator('#friend-link,[name="direct"]').count(),0);
  const state=await game.evaluate(()=>{
    const {x,z,foot,yaw}=tour.state;
    return {x,z,foot,yaw,mode:'walk'}
  });
  await other.goto(new URL('src/world.js',url).href);
  await other.evaluate(async state=>{
    const {World,worldEndpoint}=await import('/src/world.js');
    window.data={state:{...state,x:state.x+3},player:{forward:0,side:0}};
    window.room=new World({endpoint:worldEndpoint(location),read:()=>data,change:()=>{}});
    room.start()
  },state);
  await other.waitForFunction(()=>room.peers.size===1);
  await game.waitForFunction(()=>document.querySelector('.room-size small').textContent==='1 nearby');
  assert.equal(await game.locator('[data-room="meet"]').count(),0);
  await game.click('[data-room="wave"]');
  await other.waitForFunction(()=>[...room.peers.values()][0]?.motion.samples.at(-1).greeting===1);
  await game.waitForFunction(()=>tour.friends.company?.records.size===1);
  await other.evaluate(()=>{data.state.mode='bike';room.wave()});
  await game.waitForFunction(()=>[...tour.friends.records.values()][0]?.greeting===1&&
    [...tour.friends.company.records.values()][0]?.mode==='bike');
  console.log('Explicit join, nearby avatar, waves and bike rendering passed');
  await other.evaluate(()=>data.state.x+=220);
  await game.waitForFunction(()=>!tour.friends.records.size&&!tour.friends.company.records.size);
  // The total and the roster include people outside the avatar bubble,
  // even with one in another building. Distant rows only offer Team up.
  await other.evaluate(async()=>{
    const {World}=await import('/src/world.js');
    const input={...data,state:{...data.state},interior:1,profile:{name:'Rowan',character:'m17'}};
    window.indoor=new World({endpoint:room.endpoint,read:()=>input,change:()=>{}});
    indoor.onTeamEvent=e=>{if(e.teamEvent==='invite')window.inviter=e.from};
    indoor.start()
  });
  await game.waitForFunction(()=>document.querySelector('#tools [data-do=friends] span').textContent==='3');
  await game.keyboard.press('v');
  await game.waitForFunction(()=>document.querySelector('.room-size small')?.textContent==='0 nearby'&&
    document.querySelectorAll('#friend-roster [data-online]').length===2&&
    document.querySelector('#friend-roster').textContent.includes('Rowan'));
  assert.equal(await game.locator('.room-size b').textContent(),'3 online');
  assert.equal(await game.locator('#friend-roster li').count(),3);
  assert.equal(await game.locator('#friend-roster button').count(),2);
  await game.getByRole('button',{name:'Invite Rowan to team'}).click();
  await other.waitForFunction(()=>window.inviter);
  await game.getByRole('button',{name:'Team invite sent to Rowan'}).waitFor();
  assert.equal(await game.evaluate(()=>tour.friends.records.size),0);
  await other.evaluate(()=>indoor.leave());
  await game.waitForFunction(()=>document.querySelector('#tools [data-do=friends] span').textContent==='2'&&
    document.querySelectorAll('#friend-roster li').length===2&&!document.querySelector('#friend-roster').textContent.includes('Rowan'));
  await game.click('.room-resume');
  // Public chat reaches players beyond the 185 m avatar range.
  await other.waitForFunction(()=>room.online===2&&!room.peers.size);
  const remote=await other.evaluate(()=>{
    window.chats=[];
    room.onChat=packet=>chats.push(packet);
    return room.seat
  });
  const local=await game.evaluate(()=>tour.friends.room.seat);
  await chatButton.waitFor();
  await game.keyboard.press('/');
  const message=game.locator('#world-message');
  await game.waitForSelector('#world-message:focus');
  await game.keyboard.down('w');
  assert.equal(await game.evaluate(()=>tour.player.keys.has('KeyW')),false);
  await game.keyboard.up('w');
  await game.keyboard.type('pmvb');
  assert.equal(await message.inputValue(),'wpmvb');
  assert.equal(await game.evaluate(()=>tour.state.mode),'walk');
  assert.equal(await game.locator('#panel[open]').count(),0);
  assert.equal(await game.evaluate(()=>tour.view()),'game');
  // Chat owns letters and IME candidate selection. Driving still receives
  // arrows, including releases, while the input has keyboard focus.
  assert.deepEqual(await game.evaluate(()=>{
    const {state,player}=tour,mode=state.mode;
    const key=(type,isComposing=false)=>document.activeElement.dispatchEvent(
      new KeyboardEvent(type,{code:'ArrowLeft',bubbles:true,cancelable:true,isComposing}));
    try{
      state.mode='hotdog';
      key('keydown',true);
      const composing=player.keys.has('ArrowLeft');
      key('keydown');
      const steering=player.keys.has('ArrowLeft');
      key('keyup');
      return [composing,steering,player.keys.has('ArrowLeft')]
    }finally{state.mode=mode}
  }),[false,true,false]);
  const hello='你好，湖边见！',reply='<em>马上到！</em>';
  await message.fill(hello);
  await game.keyboard.press('Enter');
  await other.waitForFunction(()=>chats.length===1);
  assert.deepEqual(await other.evaluate(()=>chats[0]),{from:local,chat:hello});
  assert.equal(await other.evaluate(text=>room.chat(text),reply),true);
  await other.waitForFunction(()=>chats.length===2);
  assert.deepEqual(await other.evaluate(()=>chats[1]),{from:remote,chat:reply});
  const lines=game.locator('#world-chat-log li:has(bdi)');
  await lines.nth(1).waitFor();
  assert.deepEqual(await lines.locator('bdi').allTextContents(),[hello,reply]);
  assert.equal(await lines.locator('em').count(),0);
  assert.match(await lines.nth(1).locator('strong').textContent(),new RegExp('\\b'+remote+'\\b'));
  await game.keyboard.press('Escape');
  await message.waitFor({state:'hidden'});
  assert.equal(await game.evaluate(()=>tour.view()),'game');
  assert.equal(await game.locator('#panel[open]').count(),0);
  console.log('Public chat across campus, sender IDs, literal text and keyboard controls passed');
  await other.evaluate(()=>data.state.x-=220);
  await game.waitForFunction(()=>tour.friends.records.size===1);
  await other.evaluate(()=>data.interior=1);
  await game.waitForFunction(()=>!tour.friends.records.size);
  await other.evaluate(()=>data.interior=0);
  await game.waitForFunction(()=>tour.friends.records.size===1);
  const previous=await other.evaluate(()=>{room.socket.close();return room.id});
  await other.waitForFunction(id=>room.id&&room.id!==id&&room.peers.size===1,previous);
  // Keep the original bike and arrange 18 more walkers around the camera.
  await other.evaluate(async center=>{
    const {World}=await import('/src/world.js');
    window.walkers=(count,radius)=>Array.from({length:count},(_,i)=>{
      const angle=2*i*Math.PI/count;
      const state={...center,x:center.x+radius*Math.cos(angle),z:center.z+radius*Math.sin(angle)};
      const client=new World({endpoint:room.endpoint,read:()=>({state,player:data.player}),change:()=>{}});
      client.start();
      return client
    });
    window.crowd=walkers(18,7)
  },state);
  await other.waitForFunction(()=>[room,...crowd].every(c=>c.online===20&&c.peers.size===19));
  await game.waitForFunction(()=>{
    const {room,company}=tour.friends;
    return room.online===20&&room.peers.size===19&&company.records.size===19&&
      [...company.records.values()].every(r=>r.actor.mesh.visible)
  });
  const sender=await other.evaluate(()=>{crowd[0].wave();return crowd[0].id});
  await other.waitForFunction(id=>[room,...crowd.slice(1)].every(c=>
    c.peers.get(id)?.motion.samples.at(-1).greeting===1),sender);
  await game.waitForFunction(id=>tour.friends.records.get(id)?.greeting===1,sender);
  console.log('Verified 19 peers per player, 19 visible WebGL avatars and wave delivery to all peers');
  await game.keyboard.press('v');
  await game.waitForFunction(()=>document.querySelector('.room-size small')?.textContent==='19 nearby');
  assert.equal(await game.locator('#friend-roster li').count(),20);
  await game.click('.room-resume');
  // A single Chromium process queues concurrent handshakes. Join one ring
  // at a time so queued sockets don't hit the initial connection timeout.
  for(const radius of [16,22,28]){
    await other.evaluate(r=>{crowd.push(...walkers(27,r))},radius);
    await other.waitForFunction(()=>crowd.every(c=>c.status==='live'))
  }
  await game.waitForFunction(()=>{
    const {room,company}=tour.friends;
    return room.online===101&&room.peers.size===100&&company.records.size===100&&
      [...company.records.values()].every(r=>r.actor.mesh.visible)
  });
  await game.keyboard.press('v');
  await game.waitForFunction(()=>document.querySelector('.room-size small')?.textContent==='100 nearby');
  assert.equal(await game.locator('#friend-roster li').count(),101);
  console.log('Full 100-player snapshot rendered and roster populated');
  await game.click('[data-room="leave"]');
  assert.equal(await chatButton.isVisible(),false);
  await other.evaluate(()=>crowd.forEach(c=>c.leave()));
  await other.waitForFunction(()=>room.online===1&&!room.peers.size);
  await other.evaluate(()=>room.leave());
  assert.equal(await game.locator('.friend-label').count(),0);
  console.log('Range, re-entry, reconnect and Go offline passed');

  // Health can succeed while the reverse proxy rejects the socket.
  await game.keyboard.press('Escape');
  await game.click('#panel[open][data-name="pause"] [data-do="home"]');
  await game.goto(new URL('?quality=performance&rt=off&start=lakeview-lounge&inside=union&mode=walk',url).href);
  await game.waitForSelector('#play-online:enabled');
  await game.routeWebSocket(u=>u.pathname==='/api/world/v1',ws=>ws.close({code:1011}));
  await game.click('#play-online');
  await confirm.click();
  await game.waitForSelector('#play-online:disabled');
  assert.equal(await game.locator('#online-status').textContent(),'Not available');
  assert.equal(await game.locator('#play').isEnabled(),true);
  assert.equal(await chatButton.isVisible(),false);
  assert.equal(await game.evaluate(()=>tour.friends.room),null);
  await game.click('#play');
  await game.waitForSelector('#hud:not([hidden])');
  // The outside entrance and inside room share a label. Verify the room itself.
  assert.equal(await game.evaluate(()=>tour.game.interior?.areaAt(tour.state.x,tour.state.z)),'Lakeview Lounge');
  assert.deepEqual(errors,[]);
  console.log('Failed WebSocket returns to the title and Play solo keeps the direct link')
}finally{await browser.close()}
