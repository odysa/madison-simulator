// Run on a dev server. Auto quality must help the slowest computers, leave the
// picture alone after a few stalls, and know renderers without a graphics chip.
import {chromium} from 'playwright';
import {testURL} from './screen.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  await page.routeWebSocket(u=>u.protocol==='ws:',()=>{});
  await page.route(u=>u.pathname==='/src/main.js',r=>r.fulfill({contentType:'application/javascript',body:''}));
  await page.goto(testURL('webgl2'));
  const {scale,stalls,software}=await page.evaluate(async()=>{
    const {Runtime}=await import('/src/runtime.js');
    const run=(count,time,start=5)=>{
      const game={settings:{quality:'auto'},frame:start,time:12,average:0,scale:1,q:1,handling:0,camera:{},
        canvas:{},renderer:{setSize(){}}};
      let low=1;
      for(let i=0;i<count;i++){
        const dt=time(i);
        game.time+=dt;game.frame++;
        Runtime.prototype.size.call(game,dt,false,false,false);
        low=Math.min(low,game.scale)
      }
      return +low.toFixed(2)
    };
    const scale={fast:run(640,()=>.016),busy:run(200,()=>.12),slow:run(200,()=>.25),slowest:run(200,()=>.48),
      uneven:run(400,i=>i%2?.3:.016)};
    // One to three stalls may fall anywhere between two checks of the average,
    // on any computer that Auto would otherwise leave alone.
    const stalls={};
    for(const count of [1,2,3]){
      stalls[count]=0;
      for(const pace of [.0167,.02,.025,.029,.0305])for(const stall of [.1,.19,.3,.48])
        for(let phase=0;phase<32;phase++)
          if(run(420,i=>i>=200&&i<200+count?stall:pace,5+phase)<1)stalls[count]++
    }
    const software=[],read=WebGL2RenderingContext.prototype.getParameter;
    for(const name of ['ANGLE (Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0)',
      'ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
      'llvmpipe (LLVM 19.1.7, 256 bits)',
      'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'Adreno (TM) 650','Apple GPU']){
      WebGL2RenderingContext.prototype.getParameter=function(key){return key===37446?name:read.call(this,key)};
      const game=new Runtime(document.createElement('canvas'),{},{quality:'auto'},{},()=>{});
      software.push([game.software,game.q]);game.renderer.dispose();game.renderer.forceContextLoss()
    }
    return {scale,stalls,software}
  });
  assert.deepEqual(scale,{fast:1,busy:.61,slow:.61,slowest:.61,uneven:.61});
  assert.deepEqual(stalls,{1:0,2:0,3:0},'A few stalls lowered the picture');
  assert.deepEqual(software,[...Array(4).fill([true,0]),...Array(3).fill([false,1])]);
  console.log('Auto quality steps down at 8, 4 and 2 frames a second, ignores up to three stalls and knows software renderers by name.')
}finally{await browser.close()}
