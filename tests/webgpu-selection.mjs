// Verify runtime selection using the actual emitted HTML, including fallback
// from a present GPU API which cannot supply an adapter.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader']});
try{
  for(const mode of ['default','webgl','missing','denied']){
    const page=await browser.newPage();
    const scripts=[],errors=[];
    page.on('request',r=>{
      const name=new URL(r.url()).pathname.match(/\/assets\/(index|campus)-[\w-]+\.js$/);
      if(name)scripts.push(name[1])
    });
    page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(mode=>{
      if(mode==='missing')Object.defineProperty(navigator,'gpu',{value:undefined});
      if(mode==='denied')Object.defineProperty(navigator,'gpu',{value:{requestAdapter:async()=>null}})
    },mode);
    const url=new URL(process.env.URL||'http://127.0.0.1:5792/');
    url.searchParams.set('start','bascom');
    if(mode!=='default')url.searchParams.set('renderer',mode==='webgl'?'webgl':'webgpu');
    await page.goto(url.href);
    await page.waitForSelector('#where svg');
    if(mode==='denied'){
      await page.click('#play');
      await page.waitForURL(u=>u.searchParams.get('renderer')==='webgl');
      await page.waitForSelector('#where svg')
    }
    assert.equal(new URL(page.url()).searchParams.get('start'),'bascom');
    assert.deepEqual(errors,[]);
    assert.deepEqual(scripts,mode==='denied'?['campus','index']:['index']);
    await page.close();
    console.log(mode,scripts)
  }
}finally{await browser.close()}
