// Compare the initial view to a full stream at the same instant.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
const mobile=process.env.MOBILE==='1';
const {browser,page,errors}=await launch(...(mobile?[378,686,true]:[848,468,false]));
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:60000});
  const places=process.argv.slice(2);
  for(const where of places.length?places:['terrace','lakeshore','library','bascom']){
    const info=await page.evaluate(async where=>{
      const {game:g,atlas,state,settings}=tour;
      settings.quality='auto';
      const p=atlas.pins.find(a=>a.place.id===where).place;
      const s=g.stream,gl=g.renderer.getContext(),progress=[];
      const t=performance.now();
      await g.arrive(p,k=>progress.push(k));
      const t1=performance.now();
      const copy=()=>{
        const bytes=new Uint8Array(g.canvas.width*g.canvas.height*4);
        gl.readPixels(0,0,g.canvas.width,g.canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
        return bytes
      };
      const firstShown=copy(),before=s.active.size,backlog=s.jobs.length;
      const t2=performance.now(),minDist=Math.min(...s.jobs.map(j=>j.d));
      // Some software-renderer facades select a distance material at
      // the end of their first draw. Compare the same LOD both times.
      g.optics.temporal.reset();
      g.optics.render(g.scene,g.camera,g.time,g.q);
      const first=copy();
      s.step(state.x,state.z,true,g.camera);
      g.optics.temporal.reset();
      g.optics.render(g.scene,g.camera,g.time,g.q);
      const last=copy();
      let changed=0,dev=0,switched=0;
      for(let i=0;i<last.length;i+=4){
        const error=Math.max(...[0,1,2].map(k=>Math.abs(first[i+k]-last[i+k])));
        if(error>9)changed++;
        if(Math.abs(firstShown[i+1]-first[i+1])>9)switched++;
        dev+=error
      }
      let registered=0;
      for(const [id,entry] of s.active)if(entry.forest){
        registered+=Number(entry.forest.tiles.has(id));
        if(!entry.forest.node?.parent)throw Error('Orphan canopy '+id)
      }
      const indexCount=Array.from(s.forests.values()).reduce((n,a)=>n+a.tiles.size,0);
      const palette=g.light.u.palette.value.image.width,close=g.light.u.closeTex.value.image.width;
      return {where,progress:progress.length,order:progress.every((n,i)=>n>=(progress[i-1]||0))&&progress.at(-1)===1,
        before,backlog,minDist,compact:g.compact,highClose:g.highClose,palette,close,indexCount,registered,
        residual:s.jobs.length,loadMs:Math.round(t1-t),readMs:Math.round(t2-t1),
        switched:switched*4/last.length,changed:changed*4/last.length,deviation:dev*4/last.length,gl:gl.getError()}
    },where);
    console.log(JSON.stringify(info));
    assert.equal(info.residual,0);
    assert.equal(info.order,true);
    assert.equal(info.registered,info.indexCount);
    assert.equal(info.gl,0);
    assert.equal(info.compact,mobile);
    assert.equal(info.palette,mobile?256:512);
    assert.equal(info.close,mobile?(info.highClose?768:512):1024);
    assert.ok(!info.backlog||info.minDist>=158);
    assert.ok(info.changed<.004,'Deferred chunks changed the view');
    assert.ok(info.deviation<.27,'Visible difference after streaming')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
