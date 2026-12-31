// Run against a dev server. Isolate map-click races from the WebGL clock.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'});
try{
  const page=await browser.newPage();
  await page.routeWebSocket(u=>u.protocol==='ws:',()=>{});
  await page.route(u=>u.pathname==='/src/main.js',route=>route.fulfill({contentType:'application/javascript',body:''}));
  await page.goto(process.env.URL||'http://127.0.0.1:5174');
  const result=await page.evaluate(async()=>{
    const {Friends}=await import('/src/room-ui.js');
    const {invitation}=await import('/src/room-meet.js');
    const {identities}=await import('/src/friend-room.js');
    let trips=0,fetches=0;
    const state={x:1,z:0,yaw:88,mode:'walk'},peer={id:'a',seat:1,age:12500,
      ...identities[1],motion:{read:()=>({...state,x:5,y:2}),samples:[]}};
    const world={minX:-60,maxX:60,minZ:-60,maxZ:60,floor:()=>2,collide:()=>false};
    const ui=new Friends({game:{world},read:()=>({state}),atlas:{},view:()=> 'pause',
      travel:d=>{if(!d.name.includes('Blue Jay'))throw Error('Missing friend');trips++}});
    ui.room={status:'live',seat:0,id:'host',code:'23456789ABCDEFGH',
      schedule:()=>fetches++,peers:new Map([[peer.id,peer]])};
    ui.panel.innerHTML='<div id="friends"></div>';
    ui.panel.dataset.name='friends';ui.panel.show();ui.endpoint='local';ui.mount();
    ui.records.set('a',{label:document.createElement('span')});
    await ui.meet('a');
    ui.changed(ui.room);
    const pending=[!!ui.waiting,trips,fetches];
    peer.age=90;ui.changed(ui.room);ui.changed(ui.room);
    const arrived=[!!ui.waiting,trips];
    peer.age=14000;await ui.meet('a');
    ui.panel.close();peer.age=0;ui.changed(ui.room);
    const dismissed=[!!ui.waiting,trips];
    ui.panel.show();ui.mount();ui.room.status='reconnecting';await ui.meet('a');
    ui.waiting.until=0;ui.room.status='live';ui.changed(ui.room);
    const expired=[!!ui.waiting,trips];
    await ui.meet('a');
    // Only consume the original invitation. A reload must restore the
    // guest's own defaults and keep unrelated URL fields intact.
    const keep='?quality=performance&label=Great%20Hall&rt=off';
    const scene=keep+'&start=bascom&%6dode=walk&light=morning';
    const link=scene+'&piers=summer';
    const code='#room=23456789ABCDEFGH';
    for(const [initial,want,later] of [
      [link+code,keep],[scene+code,keep],
      [scene,scene],[link+'#room=bad',link+'#room=bad'],
      [link+code+'&room=bad',link+code+'&room=bad'],
      [link+code,scene+'#places',scene+'#places'],
      [scene,link+code,link+code]
    ]){
      history.replaceState({check:1},'',initial);
      ui.invite=invitation(location.hash);
      if(later)history.replaceState(history.state,'',later);
      ui.clearInvite();
      if(location.search+location.hash!==want||history.state?.check!==1)throw Error('Incorrect invitation cleanup')
    }
    return {pending,arrived,dismissed,expired,trips}
  });
  assert.deepEqual(result,{pending:[true,0,1],arrived:[false,1],dismissed:[false,1],expired:[false,1],trips:2});
  console.log('Delayed meetings, dismissal and expiry passed. Only consumed invitations reset scene fields.');
}finally{await browser.close()}
