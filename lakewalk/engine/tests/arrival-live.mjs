// Vite + Chromium. Reverse the camera before there has been a background
// frame. Compare that view to the settled scene at the same instant.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const env=process.env,mobile=env.MOBILE==='1',out=env.OUT||'../scratch';
const {page,browser,errors}=await launch(+env.WIDTH||(mobile?390:782),+env.HEIGHT||(mobile?720:440),mobile);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  const list=process.argv.slice(2);
  for(const item of list.length?list:['terrace','library','lakeshore','uw-376@178','uw-521@175']){
    const [name,bearing]=item.split('@');
    const result=await page.evaluate(async({name,q,angle})=>{
      const {game:g,state:s,settings}=tour;
      const {resolveDestination}=await import('/src/destinations.js');
      const p=resolveDestination(name);
      if(!p)throw Error('Unknown viewpoint '+name);
      s.mode='walk';settings.quality=q;
      const world=g.stream,gl=g.renderer.getContext();
      world.clear();
      const cost={},build=world.build;
      world.build=function(job){
        const start=performance.now();
        try{return build.call(this,job)}
        finally{const k=job.kind+job.lod;cost[k]=(cost[k]||0)+performance.now()-start}
      };
      function times(){
        const ms={};for(const key in cost){ms[key]=Math.round(cost[key]);delete cost[key]}
        return ms
      }
      const t=performance.now();
      await g.arrive(p);
      const arrival=Math.round(performance.now()-t);
      const counts=()=>['b','g','t'].map(k=>world.jobs.filter(j=>j.kind===k).length);
      const before=counts(),primeMs=times();
      s.yaw=(s.yaw+angle)%360;s.pitch=2;
      g.optics.temporal.reset();g.optics.rays.reset();
      g.render(0);
      const read=()=>{
        const bytes=new Uint8Array(g.canvas.width*g.canvas.height*4);
        gl.readPixels(0,0,g.canvas.width,g.canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        return bytes
      };
      const first=read(),initial=g.canvas.toDataURL('image/jpeg',.96),pending=counts();
      const turnMs=times();
      // Load all remaining buildings without filling in terrain or
      // trees to isolate the architectural contribution.
      const extra=world.jobs.filter(j=>j.kind!=='b');
      world.jobs=world.jobs.filter(j=>j.kind==='b');
      world.step(s.x,s.z,true,g.camera);
      const draw=()=>{
        g.optics.temporal.reset();g.optics.rays.reset();
        g.optics.render(g.scene,g.camera,g.time,g.q)
      };
      draw();
      const walls=read();
      world.jobs=extra;
      world.step(s.x,s.z,true,g.camera);
      draw();
      const complete=read(),settled=g.canvas.toDataURL('image/jpeg',.96);
      function compare(bytes){
        let count=0,sum=0;
        for(let i=0;i<bytes.length;i+=4){
          const delta=Math.max(Math.abs(bytes[i]-first[i]),Math.abs(bytes[i+1]-first[i+1]),Math.abs(bytes[i+2]-first[i+2]));
          count+=delta>9?1:0;sum+=delta
        }
        return {changed:count*4/bytes.length,delta:sum*4/bytes.length}
      }
      const active=[...world.active].filter(([k])=>k[0]==='b').length;
      world.build=build;
      return {name,arrival,before,pending,active,primeMs,turnMs,remainingMs:times(),buildings:compare(walls),full:compare(complete),initial,settled,error:gl.getError()}
    },{name,q:env.Q||'0',angle:Number(bearing||env.ANGLE||180)});
    const {initial,settled,...facts}=result;
    console.log(facts);
    for(const [stage,img] of Object.entries({initial,settled}))
      writeFileSync(out+'/'+(env.TAG||'turn-')+name+'-'+stage+'.jpg',Buffer.from(img.split(',')[1],'base64'));
    assert.equal(result.error,0);assert(result.active>0);
    if(!env.BASELINE){
      assert.equal(result.before[0],0,'Missing buildings on arrival');
      assert.equal(result.pending[0],0,'Missing buildings after the turn');
      assert(result.buildings.changed<.003&&result.buildings.delta<.25,'Missing architecture on first turn')
    }
    assert.deepEqual(errors,[])
  }
}finally{await browser.close()}
