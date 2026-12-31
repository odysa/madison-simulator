import {launch} from './screen.mjs';
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
const out=process.env.OUT||'../scratch';
const {browser,page,errors}=await launch(+(process.env.WIDTH||1024),+(process.env.HEIGHT||610));
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:60000});
  for(const name of process.argv.slice(2)){
    let original;
    for(const zoom of [1,8,3,1]){
      const {data,stats}=await page.evaluate(({name,zoom,q})=>{
        const {game:g,settings,state,atlas}=tour;
        const t=performance.now(),s=g.stream;
        if(window.subject!==name){
          window.subject=name;
          settings.quality=q;
          g.relocate(atlas.pins.find(x=>x.place.id===name).place)
        }
        g.render(0,{force:true,photo:true,zoom});
        const data=g.canvas.toDataURL('image/jpeg',.976);
        const detail={};
        for(const [tag,e] of s.active){
          const key=tag[0]+e.lod;
          detail[key]=(detail[key]||0)+1
        }
        return {data,stats:{
          fov:g.camera.fov,renderMs:Math.round(performance.now()-t),
          level:s.level,jobs:s.jobs.length,calls:g.renderer.info.render.calls,
          triangles:g.renderer.info.render.triangles,detail,
          gl:g.renderer.getContext().getError(),pending:s.dirtyForests.size
        }}
      },{name,zoom,q:process.env.Q||'1'});
      console.log(name,zoom,JSON.stringify(stats));
      assert.equal(stats.gl,0);assert.equal(stats.jobs,0);assert.equal(stats.pending,0);
      if(zoom===8)assert.ok(stats.fov<11&&stats.level===3&&stats.detail.t1>original.t1);
      if(zoom===1){
        if(original)assert.deepEqual(stats.detail,original);
        original=stats.detail
      }
      writeFileSync(out+'/lens-'+(process.env.Q||1)+'-'+name+'-'+zoom+'.jpg',Buffer.from(data.split(',')[1],'base64'))
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
