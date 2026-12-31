// Exercise mode selection with real in-browser fetches and failed downloads.
import {chromium} from 'playwright';
import {serve} from './live.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';

const {server,url}=await serve();
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
    args:['--disable-dev-shm-usage','--disable-gpu','--disable-background-networking']});
  const page=await browser.newPage();
  const loaded=[],results=[];
  let unavailable=[];
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==url)return route.abort();
    if(u.pathname.endsWith('.wasm')){
      const key=u.pathname.split('/').at(-1).split('.')[0];
      loaded.push(key);
      if(unavailable.includes(key))return route.fulfill({status:404,body:'No module'});
    }
    return route.continue();
  });
  await page.goto(url+'/devtool/wasm/',{waitUntil:'load',timeout:90000});
  await page.waitForFunction(()=>!!window.runExperiment);
  assert.deepEqual(loaded,[]);
  for(const [mode,fail,expected,requests] of [
    ['',[],'js',[]],['off',[],'js',[]],['bogus',[],'js',[]],
    ['auto',[],'simd',['simd']],['scalar',[],'scalar',['scalar']],
    ['simd',['simd'],'js',['simd']],['auto',['simd'],'scalar',['simd','scalar']],
    ['auto',['simd','scalar'],'js',['simd','scalar']],
    ['bvh',[],'simd',['simd']],['bvh',['simd'],'scalar',['simd','scalar']],
    ['bvh',['simd','scalar'],'js',['simd','scalar']],['off',[],'js',[]]
  ]){
    loaded.length=0;
    unavailable=fail;
    const actual=await page.evaluate(async m=>{
      const {configure}=await import('/devtool/wasm/session.mjs');
      await configure(m?'?wasm='+m:'');
      const lab=globalThis.wasmLab;
      if(lab&&m==='bvh'&&(!lab.workerOnly||lab.terrain||lab.paint))throw Error('Expected Worker only');
      if(lab&&m!=='bvh'&&(!lab.terrain||!lab.paint))throw Error('Main-thread kernels missing');
      return lab?.kind||'js';
    },mode);
    assert.equal(actual,expected);
    assert.deepEqual(loaded,requests);
    results.push({mode,fail,actual,requests:[...loaded]});
  }
  mkdirSync(new URL('results/',import.meta.url),{recursive:true});
  writeFileSync(new URL('results/fallback.json',import.meta.url),JSON.stringify(results,null,2)+'\n');
  console.log(results.length+' module selection checks passed');
}finally{
  await browser?.close();
  await server.close();
}
