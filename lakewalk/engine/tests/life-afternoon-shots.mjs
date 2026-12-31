// Use a dev server and the live runtime, including the final optics pass.
// URL=http://127.0.0.1:5192/?light=morning node tests/life-afternoon-shots.mjs
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {launch} from './screen.mjs';
const folder=resolve(process.env.OUT||'../scratch');
const {browser,page,errors}=await launch(Number(process.env.WIDTH)||720,Number(process.env.HEIGHT)||414);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:65000});
  const cases=process.argv.slice(2);
  if(!cases.length)cases.push('guests,39,5.69,244,-12,0','coach,-4.36,402.2,123,-4,1');
  for(const view of cases){
    const [name,...args]=view.split(',');
    assert.match(name,/^[a-z0-9_-]+$/);
    for(const late of [false,true]){
      const output=await page.evaluate(async({args,late,q})=>{
        const {game:g,state,settings}=tour,{people,traffic,street}=g.life;
        const [x,z,yaw,pitch,ride]=args;
        if(!late){
          settings.quality=q;
          state.mode=ride?'bike':'walk';
          g.relocate({x,z,yaw,pitch})
        }
        const sunlight=g.light.sun;
        await g.setAfternoon(late);
        g.render(0,{force:true});
        const active=[...people.active.values()].filter(a=>a.mesh.visible);
        const meshes=[street.surface,g.bike.bars.material,people.shadows.tables.mesh.material,
          ...active.map(a=>a.mesh.material)];
        const vehicles=traffic.group.visible?traffic.flow.units.filter(v=>v.mesh?.visible):[];
        for(const v of vehicles)meshes.push(...v.mesh.material);
        return {shared:meshes.every(m=>m.uniforms.sun.value===sunlight),late:g.light.afternoon,
          people:active.length,traffic:vehicles.length,riding:state.mode==='bike',
          draw:people.shadows.g.drawRange.count,sun:g.light.sun.toArray(),
          gl:g.renderer.getContext().getError(),
          image:g.canvas.toDataURL('image/jpeg',.97).split(',')[1]}
      },{args:args.map(Number),late,q:process.env.Q||'0'});
      const {image,...info}=output;
      console.log(name,JSON.stringify(info));
      assert.ok(image.length>14000);assert.ok(output.shared);
      assert.equal(output.late,late);assert.equal(output.gl,0);
      assert.equal(output.draw,(late?360:54)*output.people);
      writeFileSync(resolve(folder,'life-sun-'+name+'-'+Number(late)+'.jpg'),Buffer.from(image,'base64'));
      assert.deepEqual(errors,[])
    }
  }
}finally{
  await browser.close()
}
