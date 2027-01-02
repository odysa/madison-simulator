// Run after npm run build. Isolate the cold HTTP/1.1 queue from GPU noise.
// Only measures network completion, not scene readiness or frames per second.
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {sheets} from '../src/atlas-pixels.js';

const survey=['campus','height','backdrop','light'].map(name=>'world/'+name+'.gz');
const visitors=['world/visitors.gz?v=fall2','art/visitors.bin?v=fall2',
  ...['f14','m04','m16'].map(name=>'art/hero-avatars/'+name+'-low.glb?v=hero4')];
const materials=[...sheets.slice(0,6),'daylight',...sheets.slice(6).map(s=>'compact/'+s),
  'treeline','woods','woodland'].map(name=>'art/'+name+'.webp').concat('art/woodland.gz');
const data=new Map([...survey,...visitors,...materials].map(key=>['/'+key,readFileSync('dist/'+key.split('?')[0])]));
const requests=[];
const server=createServer((req,res)=>{
  if(req.url==='/')return res.end('<!doctype html><link rel="icon" href="data:,">');
  const bytes=data.get(req.url);
  if(!bytes){res.writeHead(404).end();return}
  requests.push(req.url);
  res.writeHead(200,{'Cache-Control':'no-store','Content-Length':bytes.length});
  res.end(bytes)
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'});
  for(const order of ['visitors-first','survey-first','survey-first','visitors-first']){
    const page=await browser.newPage();
    const cdp=await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:4000000,uploadThroughput:1000000});
    await page.goto('http://127.0.0.1:'+server.address().port);
    requests.length=0;
    const stats=await page.evaluate(async({survey,visitors,materials,order})=>{
      const start=performance.now(),done={};
      async function group(name,urls){
        await Promise.all(urls.map(async url=>(await fetch('./'+url)).arrayBuffer()));
        done[name]=Math.round(performance.now()-start)
      }
      const first=order==='survey-first'?group('survey',survey):group('visitors',visitors);
      const second=order==='survey-first'?group('visitors',visitors):group('survey',survey);
      await Promise.all([first,second,group('materials',materials)]);
      return done
    },{survey,visitors,materials,order});
    assert.deepEqual(requests.slice().sort(),[...data.keys()].sort());
    console.log(order,stats,requests.length,'requests');
    await page.close()
  }
}finally{
  await browser?.close();
  server.close()
}
