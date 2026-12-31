// Compare the actual worker, the no-worker path and a failed worker.
// The WebGL canvas isn't needed. Every layer will be compared byte for byte.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--disable-gpu','--disable-dev-shm-usage']});
try{
  for(const [compact,highClose] of [[true,false],[true,true],[false,false]]){
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/src/main.js*',r=>r.fulfill({contentType:'text/javascript',body:''}));
    await page.routeWebSocket(()=>true,()=>{});
    await page.goto(process.env.URL||'http://127.0.0.1:5174/');
    await page.evaluate(async()=>{
      const url=await import('/src/texture-worker.js?worker&url');
      window.workerPath=url.default;
      window.lights=await import('/src/light.js');
    });
    const steps=compact?['worker','sync','error','staged','local','retry']:['sync','worker','staged'];
    const sample=async mode=>page.evaluate(async({compact,mode,highClose})=>{
      const light=window.lights;
      const t=performance.now(),delays=[];
      let last=t;
      const interval=setInterval(()=>{
        const now=performance.now();delays.push(now-last);last=now
      },10);
      let failed;
      if(mode==='error'||mode==='retry'){
        failed=URL.createObjectURL(new Blob(['self.onmessage=()=>self.postMessage({error:"test"})'],{type:'text/javascript'}))
      }
      const staged=['staged','local','retry'].includes(mode);
      const source=mode==='worker'||mode==='staged'?workerPath:failed;
      const p=await light.loadPalette(compact,compact,source,staged,highClose);
      if(staged){
        if(p.userData.closeTex||p.userData.reliefMap)throw Error('Unexpected full surface texture');
        const details=await light.loadDetails(compact,source,highClose);
        Object.assign(p.userData,details)
      }
      const done=performance.now();
      await new Promise(resolve=>setTimeout(resolve,25));
      clearInterval(interval);
      if(failed)URL.revokeObjectURL(failed);
      const {reliefMap,closeTex,threaded}=p.userData;
      const layers=[p,reliefMap,closeTex].map(o=>o.image);
      const digest=[];
      for(const {data} of layers){
        const h=await crypto.subtle.digest('SHA-256',data);
        digest.push(Array.from(new Uint8Array(h),k=>k.toString(16).padStart(2,'0')).join(''))
      }
      return {ms:Math.round(done-t),worst:Math.round(Math.max(0,...delays)),
        dims:layers.map(o=>[o.width,o.height,o.depth]),threaded:!!threaded,digest}
    },{mode,compact,highClose});
    const samples=[];
    for(const mode of steps){
      const result=await sample(mode);
      console.log({compact,highClose,mode,ms:result.ms,worst:result.worst,fingerprints:result.digest.map(d=>d.slice(0,10))});
      const size=compact?256:512,close=highClose?768:size*2;
      assert.deepEqual(result.dims,[[size,size,76],[size,size,24],[close,close,8]]);
      assert.equal(result.threaded,mode==='worker'||mode==='staged');
      if(samples.length)assert.deepEqual(result.digest,samples[0].digest);
      samples.push(result)
    }
    assert.deepEqual(errors,[]);
    await page.close()
  }
}finally{await browser.close()}
