// Smoke test the deployed room service from the two live game origins.
// Use only with a controlled test room and always release both seats.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {roomCode,sessionToken,sample,ROOM_PATH} from '../src/room-wire.js';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--disable-dev-shm-usage']});
const origins=[process.env.PAGES_URL||'https://odysa.github.io/madison-simulator/',
  process.env.WORKER_URL||'https://autumn-in-madison.sapphirewombat7.chatgpt.site/'];
const endpoint=new URL(ROOM_PATH,origins[1]).href;
const code=roomCode(),clients=[];
async function send(client,data){
  const {page,token}=client;
  const result=await page.evaluate(async ({endpoint,body})=>{
    const start=performance.now();
    const response=await fetch(endpoint,{method:'POST',body:JSON.stringify(body),cache:'no-store',
      credentials:'omit',referrerPolicy:'no-referrer'});
    return {status:response.status,body:response.status===200?await response.json():null,
      ms:Math.round(performance.now()-start)}
  },{endpoint,body:{code,token,...data}});
  console.log(result.status,result.ms+' ms',result.body?.members?.length||0,'seats');
  if(data.leave)assert.equal(result.status,204);
  else assert.equal(result.status,200);
  return result.body
}
try{
  for(const base of origins){
    const page=await browser.newPage();
    page.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,165))});
    // Load the actual published HTML with its headers. This test only
    // needs the browser's origin and request behavior, no GL or assets.
    await page.route('**/*',route=>{
      const req=route.request();
      if(req.resourceType()==='document'||req.url()===endpoint)return route.continue();
      return route.fulfill({status:200,contentType:req.resourceType()==='script'?'text/javascript':'text/css',body:''})
    });
    const response=await page.goto(base);
    assert(response.ok());assert.equal(new URL(page.url()).origin,new URL(base).origin);
    clients.push({page,token:sessionToken()})
  }
  const [a,b]=clients;
  const frame=(seq,mode,x,wave=0)=>sample(seq,{x,z:30,foot:4.26,yaw:199,mode},{forward:2,side:0},0,wave,false,false);
  const a1=await send(a,{frame:frame(1,'walk',40)});
  assert.equal(a1.members.length,1);
  const b1=await send(b,{frame:frame(1,'bike',45)});
  assert.equal(b1.members.length,2);
  assert.equal(b1.members.find(m=>m[0]===a1.peer)?.[3]?.[1],4000);
  await new Promise(resolve=>setTimeout(resolve,165));
  const a2=await send(a,{frame:frame(2,'recumbent',41,1)});
  assert.equal(a2.members.find(m=>m[0]===b1.peer)?.[3]?.[5],1);
  const b2=await send(b,{frame:frame(2,'bike',46)});
  assert.equal(b2.members.find(m=>m[0]===a1.peer)?.[3]?.[9],1);
  await send(b,{leave:true});clients.pop();
  const a3=await send(a,{frame:frame(3,'walk',42)});
  assert.equal(a3.members.length,1);
  console.log('Two hosted origins exchanged live positions, modes and a wave.')
}finally{
  for(const c of clients)await send(c,{leave:true}).catch(e=>console.error(e.message.slice(0,155)));
  await browser.close()
}
