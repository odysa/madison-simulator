// Isolate sorting on real campus draw lists. Use the WebGL scene for
// the source meshes and the WebGPU traversal for both sides. No GPU draws.
import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
import {open,serve} from './paired.mjs';
import {addCpuTimes} from './trace.mjs';

const servers={},heads={},rounds=+(process.env.ROUNDS||51),units=+(process.env.UNITS||80);
const quality=process.env.QUALITY||'high';
if(![rounds,units].every(n=>Number.isSafeInteger(n)&&n>0)||!['high','balanced'].includes(quality))throw Error('Invalid settings');
let browser;
try{
  await serve(servers,heads);
  browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
    args:['--disable-dev-shm-usage','--disable-background-networking','--disable-background-timer-throttling','--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:480,height:270}}),errors=[];
  const coords=await open(page,servers.pr,'webgl2',quality,errors,'pr');
  await browser.startTracing(page,{categories:['blink.user_timing']});
  const scenarios=await page.evaluate(async({coords,rounds,units})=>{
    const {nativeKernels,pavement}=await import('/src/walk-bridge.js');
    const {drawLists}=await import('/src/native-renderer.js');
    const {drawOrder}=await import('/src/draw-kernel.js');
    const {ordered,mark}=await import('/devtool/wasm/timing.mjs');
    const T=await import('/node_modules/three/build/three.module.js');
    await pavement().ready;
    const wasm=nativeKernels('draw');
    if(!wasm?.draw_sort)throw Error('Rebuild client kernels');
    const {game:g,state}=window.tour,scene=g.scene,cam=g.camera;
    g.light.updateShadow=()=>{};g.weather.reflect=()=>{};g.optics.render=()=>{};
    for(const k of ['bike','recumbent','moto','snack','kayak','fishing'])if(g[k])g[k].render=()=>{};
    const matrix=new T.Matrix4(),center=new T.Vector3(),frustum=new T.Frustum(),scenarios=[];
    const front=(a,b)=>a.order-b.order||a.z-b.z,back=(a,b)=>a.order-b.order||b.z-a.z;
    for(const place of coords){
      g.relocate(place);
      const queues=[];
      for(let i=0;i<8;i++){
        state.yaw=place.yaw+45*i;g.render(0,{force:true});
        cam.updateMatrixWorld();scene.updateMatrixWorld();
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
        const {opaque,alpha}=drawLists(g,scene,cam,frustum,center,false,true);
        queues.push({opaque,alpha})
      }
      const id='draw-'+place.id,samples={js:[],wasm:[]};
      let native=0;
      const test={...wasm,draw_sort(...args){native++;return wasm.draw_sort(...args)}};
      const counts=queues.map(({opaque,alpha})=>{
        for(const list of [opaque,alpha]){
          const expected=list.slice().sort(list===alpha?back:front);
          const actual=drawOrder(list.slice(),list===alpha,test);
          if(actual.length!==expected.length||actual.some((o,i)=>o!==expected[i]))throw Error('Order mismatch '+id)
        }
        return [opaque.length,alpha.length]
      });
      if(!native||native!==counts.flat().filter(n=>n>=128&&n<=32768).length)throw Error('Unexpected draw sort fallback '+id);
      // A list is consumed once per scene. Refill it from the unsorted
      // snapshot before timing. Do not benchmark an already sorted array.
      for(let i=-8;i<rounds;i++)for(const key of ordered(['js','wasm'],i+8)){
        const batch=Array.from({length:units},(_,j)=>{
          const q=queues[j%queues.length];
          return {opaque:q.opaque.slice(),alpha:q.alpha.slice()}
        });
        if(i>=0)mark('start',id,key,i);
        const start=performance.now();
        if(key==='js')for(const {opaque,alpha} of batch){
          opaque.sort(front);alpha.sort(back)
        }else for(const {opaque,alpha} of batch){
          drawOrder(opaque,false,wasm);drawOrder(alpha,true,wasm)
        }
        const time=performance.now()-start;
        if(i>=0){mark('end',id,key,i);samples[key].push(time/units)}
      }
      scenarios.push({id,counts,native,units,samples})
    }
    return scenarios
  },{coords,rounds,units});
  const report={scenarios,head:heads.pr,quality,rounds,chromium:browser.version()};
  addCpuTimes(report,JSON.parse((await browser.stopTracing()).toString()));
  if(errors.length)throw Error(errors.join('\n'));
  if(process.env.OUT)writeFileSync(process.env.OUT,JSON.stringify(report));
  for(const s of scenarios){
    const {js,wasm}=s.threadCpu.stats;
    console.log(s.id,s.native,js.p50.toFixed(4),wasm.p50.toFixed(4),(100*(wasm.p50/js.p50-1)).toFixed(1)+'%')
  }
}finally{await browser?.close();for(const s of Object.values(servers))await s.close()}
