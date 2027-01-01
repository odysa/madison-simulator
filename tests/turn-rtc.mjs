// Run against Vite. Exercise two dialogs, real simulations and a real local
// RTC link. Stub only the GPU views so both players can run on a CI runner.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'});
try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.routeWebSocket('**/*',()=>{});
  await page.route('**/*',route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    if(request.resourceType()==='document')return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'});
    const view={'/src/pool-view.js':'PoolView','/src/bags-view.js':'BagsView','/src/bowling-view.js':'BowlingView'}[path];
    if(view)return route.fulfill({contentType:'text/javascript',body:
      'export class '+view+'{renderer={};height=500;width=390;ceiling=0;resize(){}render(){}dispose(){}project(){return {x:1,y:1}}}'});
    return route.continue()
  });
  await page.goto(process.env.URL||'http://127.0.0.1:5174/');
  const loopback=process.argv.includes('--loopback');
  await page.evaluate(async loopback=>{
    const {RoomLink}=await import('/src/room-link.js');
    const {activities}=await import('/src/activity-registry.js');
    const {stateKey}=await import('/src/turn-match.js');
    const ids=['a'.repeat(24),'b'.repeat(24)];
    const rooms=ids.map((id,i)=>({id,direct:true,status:'live',peers:new Map([[ids[1-i],{name:'Friend'}]])}));
    const links=ids.map((id,i)=>new RoomLink({remote:ids[1-i],iceServers:[],
      send:([,gen,type,sdp])=>links[1-i].handle([id,gen,type,sdp],i===1),
      turns:packet=>rooms[i].onTurns?.(ids[1-i],packet)
    }));
    rooms.forEach((r,i)=>r.connections=new Map([[ids[1-i],links[i]]]));
    async function wait(fn){
      const deadline=performance.now()+15000;
      while(!fn()){
        if(performance.now()>deadline)throw Error('Timeout '+fn+' '+JSON.stringify(links.map(l=>[l.pc?.connectionState,l.pc?.iceGatheringState,l.pc?.signalingState,l.channel?.readyState])));
        await new Promise(r=>setTimeout(r,50))
      }
    }
    if(loopback){
      links.forEach((link,i)=>link.accept(link.pc,{
        label:'poses-v1',readyState:'open',bufferedAmount:0,close(){},
        send:data=>queueMicrotask(()=>links[1-i].channel.onmessage({data}))
      }))
    }else{
      await links[0].start(1);
      await wait(()=>links.every(l=>l.open))
    }
    for(const [game,menu,action] of [['pool','racks','shoot'],['bags','mode','toss'],['bowling','menu','bowl']]){
      const Session=await activities[game].load();
      const [host,guest]=rooms.map(room=>new Session({room:()=>room,game:{},audio:{enabled:false},leave(){}}));
      const choice=(s,label)=>[...s.root.querySelectorAll('.turn-menu button')].find(b=>b.textContent===label);
      host.open();
      host.btn(menu).click();
      choice(host,'Host a match').click();
      guest.open();
      guest.btn(menu).click();
      await wait(()=>choice(guest,'Play with Friend'));
      choice(guest,'Play with Friend').click();
      await wait(()=>host.match.ready&&!host.btn(action).disabled);
      if(!guest.btn(action).disabled)throw Error('Guest can open '+game);
      host.btn(action).click();
      await wait(()=>guest.match.log.length===1);
      await wait(()=>guest.match.synced&&!guest.match.error);
      if(stateKey(host.sim)!==stateKey(guest.sim))throw Error('Mismatched '+game);
      if(game==='bags'){
        await wait(()=>!guest.btn(action).disabled);
        guest.btn(action).click();
        await wait(()=>host.match.log.length===2&&guest.match.log.length===2)
      }
      host.close();guest.close();
      if(rooms.some(r=>r.onTurns))throw Error('Room handler leaked')
    }
    links.forEach(l=>l.close())
  },loopback);
  assert.deepEqual(errors,[]);
  console.log('Pool, cornhole and bowling synchronized over',loopback?'loopback':'WebRTC')
}finally{await browser.close()}
