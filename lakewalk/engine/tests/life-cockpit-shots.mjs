// URL=http://127.0.0.1:5193/ OUT=../grove-qa node tests/life-cockpit-shots.mjs
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {launch} from './screen.mjs';
const out=resolve(process.env.OUT||'../grove-qa');
process.env.OUT=out;
const touch=process.env.TOUCH==='1';
const cases=[
  ['lakeshore',1160,684,-697,-100.7,289,-6,6.52,0,0,0],
  ['turn',944,542,-697,-100.7,289,-8,8.9,-.82,1,0],
  ['portrait',393,852,-697,-100.7,289,-5,5.67,.24,0,0],
  ['coach',1024,598,-4.36,402.2,123,-4,0,0,0,1],
  ['lake',1120,675,41.15,30.75,359,-8,0,0,0,1]
];
const {browser,page,errors}=await launch(cases[0][1],cases[0][2],touch);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:65000});
  for(const [name,width,height,...args] of cases){
    if(process.argv.length>2&&!process.argv.includes(name))continue;
    await page.setViewportSize({width,height});
    const res=await page.evaluate(async args=>{
      const {game:g,state,settings,player:p}=tour;
      const [x,z,yaw,pitch,speed,turn,brake,late]=args;
      settings.quality='0';settings.reduce=false;state.mode='bike';
      if(g.light.afternoon!==!!late)await g.setAfternoon(!!late);
      g.relocate({x,z,yaw,pitch});
      Object.assign(p,{speed,turn,bob:Math.min(speed,1),distance:3.17});
      if(brake)p.keys.add('Space');
      const mesh=g.bike.bars;
      let draws=0;mesh.onAfterRender=()=>draws++;
      g.bike.lastYaw=null;
      g.render(.29,{force:true});
      const image=g.canvas.toDataURL('image/jpeg',.979).split(',')[1];
      const profile={
        compact:g.compact,
        width:g.canvas.width,height:g.canvas.height,triangles:mesh.geometry.index.count/3,
        gl:g.renderer.getContext().getError(),draws,
        steering:mesh.material.uniforms.steering.value,braking:mesh.material.uniforms.braking.value,
        cloth:mesh.material.uniforms.swatch.value.image.width,
        shared:mesh.material.uniforms.sun.value===g.light.sun
      };
      g.bike.render(g.renderer,g.camera,p,0,true,false);
      profile.photoDraws=draws-profile.draws;
      mesh.onAfterRender=()=>{};
      return {image,profile}
    },args);
    console.log(name,res.profile);
    assert.equal(res.profile.gl,0);assert.equal(res.profile.draws,1);
    assert.equal(res.profile.photoDraws,0);assert.equal(res.profile.cloth,128);
    assert.equal(res.profile.width,width);assert.equal(res.profile.height,height);
    assert.ok(res.profile.shared&&res.profile.triangles<20000);
    if(name==='turn')assert.ok(res.profile.braking>.95&&res.profile.steering>0);
    assert.ok(res.image.length>17000);
    if(touch)assert.ok(res.profile.compact);
    writeFileSync(resolve(out,'handlebars-'+(touch?'touch-':'')+name+'.jpg'),Buffer.from(res.image,'base64'));
    assert.deepEqual(errors,[])
  }
}finally{
  await browser.close()
}
