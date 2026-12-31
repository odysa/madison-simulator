// Protocol-only. Exercise independent browser contexts before loading the
// GPU scene. Run against npm run dev:rooms. Use ROOM_URL only with a
// controlled endpoint that permits the page's origin.
import assert from 'node:assert/strict';
import {chromium,firefox} from 'playwright';
import {roomCode} from '../src/room-wire.js';

const url=new URL(process.env.URL||'http://127.0.0.1:5218/');
const endpoint=process.env.ROOM_URL||undefined;
const browser=process.env.BROWSER==='firefox'?await firefox.launch():await chromium.launch({
  executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']
});
const pages=[],errors=[];
const direct=process.env.DIRECT==='1';
const code=roomCode();
async function join(direct,mode,x,secret=code){
  const page=await browser.newPage();
  pages.push(page);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('409'))errors.push(m.text())});
  await page.route(url.href,r=>r.fulfill({contentType:'text/html',body:'<main>Room network</main>'}));
  await page.goto(url.href);
  await page.evaluate(async data=>{
    const {FriendRoom}=await import('/src/friend-room.js');
    const {mode,x,direct,code,endpoint}=data;
    const state=window.state={x,z:12.5,yaw:0,foot:.9,mode};
    const player=window.player={forward:0,side:0};
    const r=window.room=new FriendRoom({endpoint,code,direct,read:()=>({state,player}),iceServers:[]});
    r.start()
  },{code:secret,direct,mode,x,endpoint});
  return page
}
async function wait(p,fn,arg,timeout=+process.env.WAIT||19000){
  try{await p.waitForFunction(fn,arg,{timeout})}
  catch(e){
    for(const p of pages)console.log(await p.evaluate(()=>({status:room.status,attempts:room.attempts,
      slots:room.peers.size,active:room.fast,links:[...room.connections.values()].map(l=>[l.pc?.connectionState,l.pc?.iceConnectionState,l.pc?.signalingState,l.generation,l.open,l.pc?.iceGatheringState,(l.pc?.localDescription?.sdp.match(/a=candidate:/g)||[]).length,(l.pc?.remoteDescription?.sdp.match(/a=candidate:/g)||[]).length])})));
    throw e
  }
}
try{
  const a=await join(direct,'walk',5);
  await wait(a,()=>room.status==='live');
  const b=await join(direct,'bike',8);
  for(const p of [a,b])await wait(p,fast=>fast?room.fast===1:room.peers.size===1,direct);
  const t=performance.now();
  await a.evaluate(()=>{player.forward=5;state.x=8.25;state.mode='recumbent';room.wave()});
  await wait(b,fast=>[...room.peers.values()].some(p=>{
    const s=p.motion.samples.at(-1);
    return s.fast===fast&&s.mode==='recumbent'&&s.greeting===1&&s.x===8.25
  }),direct);
  console.log((direct?'WebRTC data channel':'Room server')+' delivered position, mode and wave in '+Math.ceil(performance.now()-t)+' ms including browser polling');
  const c=await join(false,'kayak',15);
  await wait(c,()=>room.peers.size===2);
  await b.evaluate(()=>{state.z=-107;state.mode='sail';room.wave()});
  await wait(c,()=>[...room.peers.values()].some(p=>p.motion.samples.at(-1)?.mode==='sail'));
  const d=await join(false,'walk',19);
  await wait(d,()=>room.peers.size===3);
  const e=await join(false,'walk',21);
  await wait(e,()=>room.status==='full');
  const f=await join(false,'bike',2,roomCode());
  await wait(f,()=>room.status==='live');
  assert.equal(await f.evaluate(()=>room.peers.size),0);
  await c.context().setOffline(true);
  await wait(c,()=>room.status==='reconnecting');
  await c.context().setOffline(false);
  await wait(c,()=>room.status==='live'&&room.peers.size===3);
  await b.evaluate(()=>room.leave());
  await wait(c,()=>room.peers.size===2);
  assert.equal(await b.evaluate(()=>room.connections.size+room.peers.size),0);
  console.log('HTTPS fallback, four seats, room full, isolated second room, reconnect and leave passed');
  assert.deepEqual(errors.filter(x=>!x.includes('ERR_INTERNET_DISCONNECTED')),[])
}finally{
  await Promise.allSettled(pages.map(p=>p.evaluate(()=>window.room?.leave())));
  await browser.close()
}
