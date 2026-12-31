// Run against npm run build:gpu + npm run preview. These are synchronized
// single-frame latencies, not vsync FPS or GPU timestamps.
import {chromium} from 'playwright';
import {writeFileSync,mkdirSync,existsSync} from 'node:fs';
import assert from 'node:assert/strict';
const env=process.env;
const url=env.URL||'http://127.0.0.1:5694/';
const out=env.OUT||'test-results/terrace';
mkdirSync(out,{recursive:true});
const width=Number(env.WIDTH||640),height=Number(env.HEIGHT||360),samples=Number(env.SAMPLES||12);
assert(Number.isSafeInteger(samples)&&samples>=0&&samples<=300);
const software=env.SOFTWARE==='1';
for(const label of (env.LOOKS||'original,autumn').split(',')){
  const [look,off]=label.split('-');
  assert(['original','autumn'].includes(look));
  assert(!off||['ez','pbr','ao','grade'].includes(off));
  assert.equal(label,off?look+'-'+off:look);
  const browser=await chromium.launch({executablePath:env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
    args:software?['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]});
  try{
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))});
    page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,600))});
    const target=new URL('gpu.html',url);
    target.search=new URLSearchParams({renderer:'webgpu',capture:'',look,samples});
    const matrix=env.MATRIX==='1';
    if(matrix){
      assert.equal(label,'autumn');
      target.searchParams.set('matrix','1')
    }
    if(off)target.searchParams.set(off,'0');
    await page.goto(target.href);
    await page.waitForFunction(()=>window.__madverseRenderer?.ready||!location.pathname.endsWith('/gpu.html'),null,{timeout:600000});
    const {capture,...state}=await page.evaluate(()=>window.__madverseRenderer);
    assert.deepEqual(errors,[]);
    assert.equal(state.active,'webgpu');
    assert.equal(state.look,look);
    for(const key of ['ez','pbr','ao','grade'])assert.equal(state.features[key],look==='autumn'&&key!==off);
    assert.equal(state.ezTrees,state.features.ez?state.grove:0);
    assert(state.district.done&&state.treeCount>0);
    if(matrix)assert.equal(state.matrix.length,5*samples);
    else assert.equal(state.timings.length,samples);
    const stats=key=>{
      if(!state.timings.length)return null;
      const sorted=state.timings.map(frame=>frame[key]).sort((a,b)=>a-b);
      const mean=sorted.reduce((a,b)=>a+b)/samples;
      return {mean,p50:sorted[Math.ceil(samples*.5)-1],p95:sorted[Math.ceil(samples*.95)-1],
        p99:sorted[Math.ceil(samples*.99)-1],over50:sorted.filter(t=>t>50).length}
    };
    const latency=stats('latency'),submission=stats('submission');
    const result={...state,width,height,browser:browser.version(),softwareRequested:software,latency,submission,
      serialFramesPerSecond:latency?1000/latency.mean:null};
    console.log(label,result.adapter,latency,submission);
    writeFileSync(out+'/'+label+'.json',JSON.stringify(result,null,2)+'\n');
    writeFileSync(out+'/'+label+'.png',Buffer.from(capture.split(',')[1],'base64'))
  }finally{await browser.close()}
}
