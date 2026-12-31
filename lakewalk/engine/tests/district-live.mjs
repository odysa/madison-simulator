// Exercise real Vite worker URLs from the moving camera. Compare exactly
// the same stream requests with and without the geometry queue. Benchmark
// CPU work independently of rasterization and deliberate waits for replies.
import {launch} from './screen.mjs';
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
const {page,browser,errors}=await launch(752,422);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:100000});
  const result=await page.evaluate(async({count,q})=>{
    const {game:g,settings}=window.tour;
    settings.quality=String(q);
    g.apply();
    const s=g.stream,l=g.light,queue=s.queue;
    if(!queue?.worker)throw Error('No geometry worker on this device');
    const cam=g.camera.clone(),flush=async()=>new Promise(resolve=>setTimeout(resolve,0));
    const reports=[];
    // Start with one untimed trip through the loading code.
    for(const threaded of [true,false,true]){
      s.clear();s.queue=threaded?queue:null;
      const cpu=[],frame=[],submitted=[],stall=[],blocks=[];
      const tick=async(i,dir,prefill)=>{
        const x=45-i*16,z=28-.205*i*16;
        cam.position.set(x,g.world.floor(x,z)+1.7,z);
        cam.rotation.set(-.06,-(dir===1?281:101)*Math.PI/180,0,'YXZ');
        cam.updateMatrixWorld();
        const initial=performance.now();
        let spent=0;
        do{
          const begin=performance.now();
          s.step(x,z,false,cam);
          const time=performance.now()-begin;
          if(!prefill)frame.push(time);
          spent+=time;
          if(s.jobs.length){
            if(threaded&&queue.busy&&s.jobs.every(j=>queue.todo.has(j)&&!queue.ready.has(j)))await queue.completion;
            else await flush()
          }
          if(performance.now()-initial>30000)throw Error('Job queue failed to drain')
        }while(s.jobs.length);
        if(!prefill){
          cpu.push(spent);stall.push(performance.now()-initial);
          submitted.push([...s.active.keys()].sort().join(','));
          let triangles=0;
          for(const {node} of s.active.values())node?.traverse(o=>{
            if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3
          });
          blocks.push(Math.round(triangles))
        }
      };
      await tick(0,1,true);
      const warm=reports.length===0,last=queue.finished;
      const n=warm?2:count;
      for(let i=1;i<=n;i++)await tick(i,1,false);
      for(let i=n-1;i>=0;i--)await tick(i,-1,false);
      const stats=items=>{
        const v=items.slice().sort((a,b)=>a-b);
        return [v.reduce((a,b)=>a+b),v[Math.floor(v.length*.95)],v.at(-1)].map(t=>+t.toFixed(1))
      };
      reports.push({threaded,frames:frame.length,moves:cpu.length,cpu:stats(cpu),frame:stats(frame),
        drain:stats(stall),workerTasks:queue.finished-last,blocks,submitted})
    }
    const [,a,b]=reports;
    if(a.submitted.join('')!==b.submitted.join(''))throw Error('Stream order changed');
    if(a.blocks.join()!==b.blocks.join())throw Error('Triangle counts changed');
    return [a,b].map(({submitted,...r})=>r)
  },{count:+process.env.CELLS||19,q:+process.env.Q||1});
  for(const {blocks,...report} of result)console.log(report);
  assert(result[1].workerTasks>0);
  assert.deepEqual(errors,[]);
  writeFileSync((process.env.OUT||'../scratch')+'/'+(process.env.TAG||'live-')+'district.json',JSON.stringify(result,null,2));
}finally{await browser.close()}
