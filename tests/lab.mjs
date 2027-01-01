// npm run build && npm run build:lab && CHROME=/path/to/chromium npm run test:lab
import {chromium} from 'playwright';
import {preview,createServer} from 'vite';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {instrumentNative} from '../devtool/lab/native.mjs';
import {instrument} from '../devtool/lab/webgl.js';
import {views} from '../devtool/lab/panel.js';
import {fairWeather} from './screen.mjs';

export async function compile(browser){
  const page=await browser.newPage();
  await page.route('http://localhost/',r=>r.fulfill({contentType:'text/html',body:'<html></html>'}));
  await page.goto('http://localhost/');
  const vite=await createServer({mode:'lab',server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}});
  const module=name=>vite.ssrLoadModule('/src/native-'+name+'.js');
  let shaders;
  try{
    const {frameWGSL,sceneWGSL,shadowWGSL,backdrop}=await module('shader');
    const {skyWGSL}=await module('sky');
    const {surfaceWGSL}=await module('surface');
    const {detailsWGSL}=await module('details');
    const {lakeWGSL}=await module('water');
    const sky=readFileSync('src/native-sky.js','utf8');
    const post=instrumentNative('native-sky.js',sky).split('const postWGSL=\x60')[1].split('\x60')[0];
    const diagnostic='diagnostic(off, derivative_uniformity);\n';
    shaders={
      surface:diagnostic+frameWGSL+sceneWGSL+surfaceWGSL+detailsWGSL,
      sky:frameWGSL+skyWGSL+backdrop,
      lake:diagnostic+frameWGSL+shadowWGSL+skyWGSL+lakeWGSL,
      post
    };
  }finally{await vite.close()}
  const result=await page.evaluate(async shaders=>{
    const adapter=await navigator.gpu?.requestAdapter();
    if(!adapter)return {missing:['No WebGPU adapter']};
    const device=await adapter.requestDevice();
    const errors={};
    for(const [label,code] of Object.entries(shaders)){
      const module=device.createShaderModule({label,code});
      const {messages}=await module.getCompilationInfo();
      const failures=messages.filter(m=>m.type==='error').map(m=>[m.lineNum,m.message,code.split('\n')[m.lineNum-1]]);
      if(failures.length)errors[label]=failures;
    }
    device.destroy();
    return errors
  },shaders);
  console.log('WGSL pass errors',JSON.stringify(result));
  await page.close();
  assert.deepEqual(result,{})
}

// The GL hook sees several different, dynamically composed scene shaders.
// A refactor of a shared material must not silently drop its measurements.
for(const [module,markers] of [
  ['leaf-optics',['lmMaterial(albedo,n,rough,open*open','lmSignal=sheen']],
  ['building-glazing',['field*field*shade*shade*(1.-paint.a)','lmSignal=vec3(1.-bar*.973)']],
  ['enamel',['vec3 extra=mix(sky*','lmSignal=highlight*highlight']],
  ['building-masonry',['lmTPM(vP,p*scale*']],
  ['ground',['lmTPM(vP,texels*size)']],
  ['surface',['lmMaterial(albedo,n,r,cavity']],
  ['weather',['lmPlanar=usable*hasMirror','lmSignal=whitecaps*whitecaps']]
]){
  const material=readFileSync('src/'+module+'.js','utf8');
  const shader=instrument('uniform vec3 sun;float lowSun(){return 0.;}void main(){gl_FragColor=vec4(1.);}'+material);
  for(const marker of markers)assert(shader.includes(marker),module+' lost '+marker);
}
const channels=backend=>views.filter(row=>!row[4]||row[4]===backend).map(row=>row[1]);
assert.deepEqual(views.map(row=>row[1]).sort((a,b)=>a-b),Array.from({length:67},(_,i)=>i));
assert.equal(channels('gl').length,62);
assert.equal(channels('gpu').length,56);

const output=process.env.LAB_DIST||'dist-lab';
function auditBuild(){
  assert(!existsSync('dist/lighting-lab.html'));
  const scripts=dir=>readdirSync(dir+'/assets').filter(name=>/\.(js|css)$/.test(name))
    .map(name=>readFileSync(dir+'/assets/'+name,'utf8')).join('');
  const release=scripts('dist'),lab=scripts(output);
  assert(release.length>1e6&&lab.length>1e6);
  for(const marker of ['__lightLab','madison-inspector','lmView','labMode()','lab-startup','labPost','madison-frame-']){
    assert(!release.includes(marker),'Production leak: '+marker);
    assert(lab.includes(marker),'Missing diagnostic: '+marker);
  }
  assert.equal(readFileSync(output+'/lighting-lab.html','utf8'),readFileSync(output+'/index.html','utf8'));
  console.log('Clean production build. WebGL 62 views, WebGPU 56 views.')
}

async function smoke(browser,backend){
  const server=await preview({mode:'lab',build:{outDir:output},preview:{host:'127.0.0.1',port:0}});
  const page=await browser.newPage({viewport:{width:670,height:400},hasTouch:process.env.COMPACT==='1'});
  if(process.env.COMPACT==='1')await page.addInitScript(()=>{
    Object.defineProperty(navigator,'deviceMemory',{value:4})
  });
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  page.on('console',m=>{
    if(m.type()==='error'||/GL_INVALID|Shader Error/.test(m.text())){
      errors.push(m.text().slice(0,1100));console.error(errors.at(-1))
    }
  });
  await fairWeather(page);
  try{
    const ultra=process.env.RESOLUTION==='4k';
    const url=server.resolvedUrls.local[0]+'lighting-lab.html?renderer='+backend+(ultra?'&resolution=4k':'');
    await page.goto(url,{waitUntil:'load',timeout:90000});
    assert.equal(await page.evaluate(()=>madison.points),1199);
    await page.click('#play');
    await page.waitForSelector('#hud:visible',{timeout:225000});
    const active=await page.evaluate(()=>[madison.here().backend,__lightLab.available]);
    assert.equal(active[0],backend==='webgpu'?'WebGPU':'WebGL 2');
    assert.deepEqual(active[1],channels(backend==='webgpu'?'gpu':'gl'));
    await page.keyboard.press('Alt+KeyJ');
    assert(await page.locator('#madison-inspector #command').isVisible());
    await page.keyboard.press('Alt+KeyJ');
    assert(!await page.locator('#madison-inspector #command').isVisible());
    if(backend==='webgl2'){
      assert(await page.evaluate(()=>!__lightLab.game.perf),
        'A fresh lab session should leave the profiler detached until Shift+P');
      assert(await page.evaluate(()=>!document.querySelector('#madison-inspector').shadowRoot.activeElement));
      await page.keyboard.press('Shift+KeyP');
      await page.waitForSelector('#perf-hud:visible');
      assert(await page.evaluate(()=>__lightLab.game.perf.active));
      await page.keyboard.press('Shift+KeyP');
      await page.keyboard.press('Shift+KeyP');
      assert(!await page.evaluate(()=>__lightLab.game.perf.active));
    }
    await page.keyboard.press('Alt+KeyF');
    assert(await page.evaluate(()=>madison.here().frozen));
    const stats=await page.evaluate(()=>madison.stats());
    assert.deepEqual(stats.renderTarget,stats.resolution);
    if(ultra)assert.deepEqual(stats.renderTarget,[3840,2160]);
    assert.equal(stats.resolutionLock,ultra?'4k':'auto');
    // Exercise resizing without forcing the default software CI runner to
    // allocate a 4K HDR render target. RESOLUTION=4k runs the GPU test above.
    const size=await page.evaluate(()=>{
      const lab=globalThis.__lightLab;
      const previous=lab.resolutionLock;
      const sizes=[];
      const mock={camera:{},settings:{quality:'auto'},canvas:{width:750,height:450},
        renderer:{setSize:(w,h)=>sizes.push([w,h])}};
      try{
        lab.resolutionLock='4k';
        lab.game.size.call(mock,.033,false,false,true);
        mock.settings.quality='0';
        lab.game.size.call(mock,.050,true,true,false);
        for(const k of ['5k','6k']){
          lab.resolutionLock=k;
          lab.game.size.call(mock,.033,false,false,true);
        }
        return sizes;
      }finally{lab.resolutionLock=previous}
    });
    assert.deepEqual(size,[[3840,2160],[3840,2160],[5120,2880],[6144,3456]]);
    console.log('Startup and shortcuts passed',active[0],stats.renderTarget);
    const ids=process.env.ALL_VIEWS?active[1]:[11,12,43,49,62,64,65,66].filter(id=>active[1].includes(id));
    const signals=[];
    for(const id of ids){
      // Capture in the same task, before compositing clears the back buffer.
      const signal=await page.evaluate(id=>{
        const source=__lightLab.game.canvas;
        const probe=document.createElement('canvas');
        probe.width=96;probe.height=56;
        const ctx=probe.getContext('2d');
        madison.view(id);
        ctx.drawImage(source,0,0,96,56);
        const pixels=ctx.getImageData(0,0,96,56).data;
        let sum=0;
        for(let i=0;i<pixels.length;i+=4)sum+=pixels[i]+pixels[i+1]+pixels[i+2];
        return sum
      },id);
      signals.push([id,signal]);
    }
    console.log('Channel sums',signals);
    assert(new Set(signals.map(pair=>pair[1])).size>=4);
    assert(signals.filter(([id])=>[11,12,49,64,65,66].includes(id)).every(([,sum])=>sum>0));
    // A long-distance jump streams a second district. Finish pending frame
    // work before each transition, including on the software test renderer.
    const weather=await page.evaluate(async()=>{
      madison.view(0);
      await new Promise(requestAnimationFrame);
      const baseline=__lightLab.game.outlook;
      await madison.command('rain');
      const rain=__lightLab.game.outlook.falling;
      await madison.command('reset');
      const restored=__lightLab.game.outlook===baseline;
      return {rain,restored}
    });
    console.log('Weather',weather);
    assert.equal(weather.rain,'rain');
    assert(weather.restored);
    const sample=await page.evaluate(async()=>{
      await new Promise(requestAnimationFrame);
      const jump=await madison.go('r18c21/W',{view:62,freeze:true});
      await new Promise(requestAnimationFrame);
      madison.step();
      const stats=madison.stats();
      madison.view(0);madison.freeze(false);
      return {jump,stats}
    });
    console.log('Jump, single frame',sample);
    assert(sample.jump.frozen);
    assert.equal(sample.jump.view,62);
    assert.equal(sample.jump.yaw,270);
    assert.deepEqual(errors,[])
  }finally{
    await page.close();
    await server.close()
  }
}

auditBuild();
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
    '--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist','--enable-unsafe-webgpu','--use-angle=swiftshader']});
try{
  await compile(browser);
  if(!process.argv.includes('--shaders'))await smoke(browser,process.env.RENDERER||'webgl2')
}finally{await browser.close()}
