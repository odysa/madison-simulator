// Run after standalone and Pages builds. Set PERF_BUILD for a compiled perf build.
// Set FILM_RENDER=1 on a machine with WebGPU and WebGL 2 for live canvas checks.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {preview} from 'vite';
import {readFileSync,globSync} from 'node:fs';
import {resolve} from 'node:path';

const browser=await chromium.launch({...(process.env.CHROME?{executablePath:process.env.CHROME}:{channel:'chrome'}),
  args:['--enable-unsafe-webgpu']});
try{
  for(const dir of ['dist','dist-pages',process.env.PERF_BUILD].filter(Boolean)){
    const perf=dir===process.env.PERF_BUILD;
    const assets=resolve(dir,'assets');
    const files=globSync('**/*.js',{cwd:assets});
    assert(files.length);
    assert.equal(files.some(f=>/Performance tracker|OTLP endpoint/.test(readFileSync(resolve(assets,f),'utf8'))),perf);
    const server=await preview({configFile:false,build:{outDir:dir},preview:{host:'127.0.0.1',port:16874},logLevel:'error'});
    const base=server.resolvedUrls.local[0];
    try{
      for(const phone of [false,true]){
        const page=await browser.newPage(phone?{viewport:{width:390,height:844},isMobile:true,hasTouch:true}:{viewport:{width:1280,height:720}});
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        if(phone)await page.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{get:()=>2}));
        const quality=page.locator('#quality');
        const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('mendota.v1')));
        async function open(args,expected){
          if(args===null)await page.reload({waitUntil:'domcontentloaded'});
          else await page.goto(base+args,{waitUntil:'domcontentloaded'});
          await page.locator('#tools [data-do=options]').click();
          assert.equal(await quality.locator('option[value=film]').count(),1);
          assert.equal(await quality.inputValue(),expected);
          assert.equal(await page.locator('#panel [data-do=perf]').count(),Number(perf))
        }
        await open('','auto');
        await quality.selectOption('film');
        const prefs=await saved();
        assert.equal(prefs.quality,'film');
        assert(!('film' in prefs)&&!('filmHeight' in prefs));
        await open(null,'film');
        await open('?quality=high&perf=1','2');
        assert.equal((await saved()).quality,'film');
        await open('','film');
        await quality.selectOption('1');
        await open(null,'1');
        await open('?quality=film&filmHeight=1080&perf=1','film');
        assert.equal((await saved()).quality,'1');
        if(process.env.FILM_RENDER==='1')for(const renderer of ['webgpu','webgl2']){
          await page.goto(base+'?quality=high&filmHeight=1080&rt=off&renderer='+renderer);
          await page.click('#play');
          await page.waitForSelector('#hud:visible',{timeout:90000});
          const canvas=()=>page.locator('#game').evaluate(c=>[c.width,c.height,c.getContext('webgpu')?'webgpu':'webgl2']);
          await page.click('#tools [data-do=pause]');
          await page.click('#panel [data-do=options]');
          const before=await canvas();
          assert.equal(before[2],renderer);
          await quality.selectOption('film');
          await page.waitForTimeout(800);
          const film=await canvas();
          console.log(dir,phone?'phone':'desktop',before,film);
          assert.deepEqual(film,phone?before:[1920,1080,renderer]);
          await quality.selectOption('2');
          await page.waitForTimeout(800);
          assert.deepEqual(await canvas(),before)
        }
        assert.deepEqual(errors,[]);
        await page.close()
      }
      console.log(dir,'Film availability, saved preference, URL override, phone and profiling checks passed')
    }finally{await server.close()}
  }
}finally{await browser.close()}
