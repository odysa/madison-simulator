// Run with Node 22+, CHROME and URL pointing to Vite backed by a local Go world.
// Playwright forces page visibility. Drive a fresh Chrome profile directly to
// exercise actual tab switches, without overriding document.hidden.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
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
 const {evaluate,run}=game;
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
 for(const renderer of ['webgpu','webgl2']){
   await game.show();
   await run('Page.navigate',{url:new URL('?renderer='+renderer+'&mode=moto&start=terrace&rt=off&quality=balanced',base).href});
   await delay(800);
   await until('document.querySelector("#play-online")?.disabled===false');
   assert(await evaluate(`import('/src/world.js').then(m=>['localhost','127.0.0.1'].includes(new URL(m.worldEndpoint(location)).hostname))`));
   await click('#play-online');
   await click('[data-do="join-world"]');
   await until('window.tour?.friends?.room?.status==="live"');
   assert.equal(await evaluate('tour.game.canvas.dataset.backend'),renderer==='webgpu'?'native':'webgl2');
   // Exercise the explicit opt-out independently of local radio.
   await evaluate('tour.friends.voice.setBackgroundVoice(false)');
   await press('t','KeyT',84);
   await until('tour.friends.voice.micTrack?.enabled');
   await click('#radio-button');
   const {root}=await run('DOM.getDocument');
   const {nodeId}=await run('DOM.querySelector',{nodeId:root.nodeId,selector:'#radio-files'});
   await run('DOM.setFileInputFiles',{nodeId,files:[fileURLToPath(new URL('../public/sound/lake.mp3',import.meta.url))]});
   await until('tour.audio.radioPlaying');
   await until('document.querySelector("#radio-broadcast").disabled===false');
   await evaluate('document.querySelector("#radio-broadcast").click()');
   await until('tour.friends.voice.canBroadcastRadio()');
   await evaluate('document.querySelector("#radio-close").click()');
   await evaluate(`(()=>{
     const a=tour.audio;
     const meter=a.ctx.createAnalyser();
     a.mix.connect(meter);
     const samples=new Float32Array(meter.fftSize);
     window.probe=()=>{
       meter.getFloatTimeDomainData(samples);
       const radio=document.querySelector('#radio-audio'),v=tour.friends.voice;
       return {hidden:document.hidden,zone:a.zone,frame:tour.game.frame,
         rms:Math.sqrt(samples.reduce((s,x)=>s+x*x,0)/samples.length),
         elapsed:a.ctx.currentTime,media:radio.currentTime,paused:radio.paused,
         mic:v.micTrack?.enabled,tx:v.canTransmit(),pa:v.canBroadcastRadio()}
     }
   })()`);
   const read=()=>evaluate('probe()');
   const switchTab=async muted=>{
     await other.show();
     await delay(500);
     const a=await read();
     await delay(1500);
     const b=await read();
     console.log(renderer,{muted,mediaSeconds:b.media-a.media,contextSeconds:b.elapsed-a.elapsed,
       rms:b.rms,frames:b.frame-a.frame,mic:b.mic,pa:b.pa});
     assert(a.hidden&&b.hidden);
     assert(!b.mic&&!b.tx&&!b.pa);
     assert.equal(a.frame,b.frame);
     if(muted)assert(b.paused&&b.rms<1e-6);
     else assert(!b.paused&&b.media-a.media>1&&b.elapsed-a.elapsed>1&&b.rms>1e-5);
     await game.show();
     await delay(1400);
     const back=await read();
     assert(!back.hidden);
     if(muted)assert(back.paused&&!back.mic&&!back.pa);
     else assert(!back.paused&&back.media>=b.media&&back.mic&&back.frame>b.frame)
   };
   await switchTab(false);
   await click('#tools [data-do=sound]');
   await switchTab(true);
   await click('#tools [data-do=sound]');
   await until('tour.audio.radioPlaying');
   await press('9','Digit9',57);
   await until('document.querySelector("#panel[open][data-name=phone]")!==null');
   const phone=await read();
   await delay(900);
   const next=await read();
   assert(next.rms>1e-5&&next.media>phone.media+.5&&!next.pa&&next.frame===phone.frame);
   await evaluate('document.querySelector(".cell-apps [data-phone=dashboard]").click()');
   await until('document.querySelector("#panel-title").textContent.includes("Canvas")');
   await other.show();
   await delay(1200);
   const canvas=await read();
   assert(canvas.hidden&&canvas.rms>1e-5&&canvas.media>next.media+.7&&!canvas.mic&&!canvas.pa);
   await game.show();
   await press('9','Digit9',57);
   await until('tour.view()==="game"');
   await evaluate('document.querySelector("#radio-power").click()');
   await press('m','KeyM',77);
   await until('tour.view()==="map"');
   await other.show();
   await delay(1400);
   const map=await read();
   assert(map.hidden&&map.paused&&map.rms>1e-6&&!map.mic&&!map.pa);
   console.log(renderer,{canvasRms:canvas.rms,ambientOnlyRms:map.rms});
   await game.show();
   await press('m','KeyM',77);
   await until('tour.view()==="game"');
   await evaluate('document.querySelector("#radio-power").click()');
   await until('tour.audio.radioPlaying');
   await press('Escape','Escape',27);
   await until('tour.audio.zone==="pause"');
   assert((await read()).paused)
 }
 socket.close()
}finally{
 chrome.kill();
 await closed;
 rmSync(profile,{recursive:true,force:true})
}
