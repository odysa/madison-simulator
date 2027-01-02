// Run with Node 22+, CHROME and URL pointing to Vite backed by a local Go world.
// Playwright forces page visibility. Drive a fresh Chrome profile directly to
// exercise actual tab switches, without overriding document.hidden.
import assert from 'node:assert/strict';

import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const base=new URL(process.env.URL||'http://127.0.0.1:5173/');
assert(['localhost','127.0.0.1'].includes(base.hostname));
const profile=mkdtempSync(join(tmpdir(),'madverse-audio-'));
const chrome=spawn(process.env.CHROME||'/usr/bin/chromium',[
 '--headless=new','--mute-audio','--remote-debugging-port=0','--user-data-dir='+profile,
 '--no-first-run','--no-default-browser-check','--enable-unsafe-webgpu','--ignore-gpu-blocklist',
 '--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','about:blank'
],{stdio:'ignore'});
const closed=new Promise(resolve=>chrome.once('close',resolve));
chrome.on('error',e=>console.error(e.message));
try{
 let endpoint;
 for(let i=0;i<100&&!endpoint;i++){
   await delay(100);
   try{const [port,path]=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n');endpoint='ws://127.0.0.1:'+port+path}catch{}
 }
 const socket=new WebSocket(endpoint);
 await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject});
 let serial=0;
 const calls=new Map();
 socket.onmessage=({data})=>{
   const {id,result,error}=JSON.parse(data);
   if(!id)return;
   const {resolve,reject}=calls.get(id);
   calls.delete(id);
   if(error)reject(Error(error.message));else resolve(result)
 };
 const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
   const id=++serial;
   calls.set(id,{resolve,reject});
   socket.send(JSON.stringify({method,params,sessionId,id}))
 });
 const tab=async()=>{
   const {targetId}=await send('Target.createTarget',{url:'about:blank'});
   const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
   const run=(method,params)=>send(method,params,sessionId);
   const evaluate=async expression=>{
     const {result,exceptionDetails}=await run('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
     if(exceptionDetails)throw Error(exceptionDetails.exception?.description||exceptionDetails.text);
     return result.value
   };
   return {run,evaluate,show:()=>run('Page.bringToFront')}
 };
 const game=await tab(),other=await tab();
 let {evaluate,run}=game;
 const until=async expression=>{
   const start=Date.now();
   while(!await evaluate(expression)){
     assert(Date.now()-start<90000,'Timed out waiting for '+expression);
     await delay(120)
   }
 };
 const click=async selector=>{
   const el='document.querySelector('+JSON.stringify(selector)+')';
   await until(el+'?.getClientRects().length>0');
   const [x,y]=await evaluate('(()=>{const r='+el+'.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()');
   for(const type of ['mousePressed','mouseReleased'])await run('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
 };
 const press=async(key,code,windowsVirtualKeyCode)=>{
   for(const type of ['keyDown','keyUp'])await run('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode})
 };
 const out=process.env.SHOTS;
 if(out)mkdirSync(out,{recursive:true});
 const select=async target=>{
   ({evaluate,run}=target);
   await target.show();
   await until('!document.hidden')
 };
 for(const renderer of (process.env.RENDERER?[process.env.RENDERER]:['webgpu','webgl2'])){
   const shot=async name=>{
     if(!out)return;
     await delay(350);
     const {data}=await run('Page.captureScreenshot',{format:'jpeg',quality:86});
     writeFileSync(join(out,renderer+'-'+name+'.jpg'),Buffer.from(data,'base64'))
   };
   for(const target of [game,other]){
     const mobile=target===other;
     await select(target);
     const width=mobile?390:1280,height=mobile?844:720;
     await run('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1});
     await run('Page.navigate',{url:new URL('?renderer='+renderer+'&mode=walk&start=terrace&rt=off&quality=balanced',base).href});
     await delay(700);
     await until('document.querySelector("#play-online")?.disabled===false');
     assert(await evaluate(`import('/src/world.js').then(m=>['localhost','127.0.0.1'].includes(new URL(m.worldEndpoint(location)).hostname))`));
     await click('#play-online');
     await click('[data-do="join-world"]');
     await until('window.tour?.friends?.room?.status==="live"');
     assert.equal(await evaluate('tour.game.canvas.dataset.backend'),renderer==='webgpu'?'native':'webgl2');
     assert(await evaluate('tour.friends.room.voiceGuard && tour.friends.voice.backgroundVoice && !tour.friends.voice.micTrack'));
     await evaluate(`(()=>{
       const v=tour.friends.voice,m=v.mixer;
       const meter=m.ctx.createAnalyser();
       meter.fftSize=8192;
       m.master.connect(meter);
       const samples=new Float32Array(meter.fftSize);
       window.check=()=>{
         meter.getFloatTimeDomainData(samples);
         return {hidden:document.hidden,frame:tour.game.frame,mic:v.canTransmit(),
           received:[...m.peers.values()].map(p=>p.lastSeq),
           level:Math.max(...samples.map(Math.abs)),pa:v.canBroadcastRadio()}
       }
     })()`);
     await press('t','KeyT',84);
     await until('tour.friends.voice.micTrack?.enabled');
     console.log(renderer,mobile?'phone':'desktop','joined');
     await press('v','KeyV',86);
     await until('document.querySelector("#panel[open] [data-do=background-voice]")');
     await evaluate('document.querySelector("[data-do=background-voice]").scrollIntoView({block:"center"})');
     await shot((mobile?'phone':'desktop')+'-friends');
     await press('Escape','Escape',27);
     await until('tour.view()==="game"');
   }
   async function verify(target,away){
     const start=await target.evaluate('check()');
     let peak=0,end;
     for(let n=0;n<24;n++){
       await delay(150);
       end=await target.evaluate('check()');
       peak=Math.max(peak,end.level);
       if(n>8&&peak>.001&&end.received[0]>=0&&start.received[0]!==end.received[0])break
     }
     console.log(renderer,{start,end,peak});
     assert.equal(end.hidden,away);
     assert(end.mic&&!end.pa&&peak>.001&&end.received[0]>=0&&start.received[0]!==end.received[0]);
     if(away)assert.equal(end.frame,start.frame)
   }
   await delay(500);
   await Promise.all([verify(game,true),verify(other,false)]);
   await select(game);
   await delay(500);
   await Promise.all([verify(game,false),verify(other,true)]);
   await click('#tools [data-do=pause]');
   await click('#panel [data-do=options]');
   await until('document.querySelector("#panel[open] [data-do=background-voice]")');
   await evaluate('document.querySelector("[data-do=background-voice]").scrollIntoView({block:"center"})');
   await delay(300);
   await click('[data-do=background-voice]');
   assert(await evaluate('!tour.friends.voice.backgroundVoice && JSON.parse(localStorage.getItem("mendota.v1")).backgroundVoice===false'));
   await shot('desktop-settings');
   await select(other);
   await delay(500);
   assert(await game.evaluate('document.hidden&&!tour.friends.voice.micTrack.enabled&&tour.friends.voice.mixer.muted'));
   assert.equal(await game.evaluate('tour.friends.voice.setMode("open")'),false);
   await select(game);
   await delay(300);
   await click('[data-do=background-voice]');
   await press('Escape','Escape',27);
   await evaluate('tour.friends.voice.setMode("listen")');
   await select(other);
   await delay(500);
   assert(await game.evaluate('!tour.friends.voice.micTrack.enabled&&!tour.friends.voice.canTransmit()'));
   await press('v','KeyV',86);
   await until('document.querySelector("#panel[open] [data-do=background-voice]")');
   await delay(350);
   await click('[data-do=background-voice]');
   assert(await evaluate('!tour.friends.voice.backgroundVoice'));
   await shot('phone-disabled');
   await click('[data-do=background-voice]');
   assert(await evaluate('tour.friends.voice.backgroundVoice'));
   await press('Escape','Escape',27);
   await until('tour.view()==="game"');
   assert(await evaluate('tour.friends.voice.sendTeamInvite([...tour.friends.room.peers.keys()][0])'));
   await select(game);
   await until('!!tour.friends.voice.currentInvite');
   assert(await evaluate('tour.friends.voice.acceptInvite()'));
   await until('tour.friends.voice.inTeam');
   assert(await evaluate('tour.friends.voice.setMode("open")'));
   await select(other);
   await until('tour.friends.voice.inTeam');
   assert(await evaluate('!tour.friends.voice.micOpen'));
   await press('t','KeyT',84);
   await until('tour.friends.voice.micTrack?.enabled');
   await delay(650);
   await Promise.all([verify(game,true),verify(other,false)]);
   assert(await evaluate('tour.friends.voice.leaveTeam()'));
   await until('!tour.friends.voice.inTeam');
   await select(game);
   await until('!tour.friends.voice.inTeam');
   assert(await evaluate('!tour.friends.voice.micTrack&&!tour.friends.voice.canTransmit()'));
   await game.evaluate('tour.friends.voice.setMode("off")');
   assert(await game.evaluate('!tour.friends.voice.micTrack&&tour.friends.voice.mixer.muted'));
   console.log(renderer,'private voice and team exit passed');
   for(const target of [game,other])await target.run('Page.navigate',{url:'about:blank'});
 }
 socket.close()
}finally{
 chrome.kill();
 await closed;
 rmSync(profile,{recursive:true,force:true})
}
