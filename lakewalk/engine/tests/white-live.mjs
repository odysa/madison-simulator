// Helen C. White Hall exterior. Fixed angles for comparison.
import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const images={
  entry:[-104.435,41.04,1.071,1],
  alt:[-103.131,42.832,346,0],
  flight:[-112.72,55.02,8,16],
  rail:[-113.396,52.507,78,0,15.492],
  court:[-104.58,51,1,8],
  drive:[-94.9,69.9,322,10],
  turn:[-102.6,62.33,346,4],
  east:[-75.8,73.91,345,22],
  side:[-49.8,64.7,324,20],
  lake:[-110,-65.57,177.4,13.2,3.9],
  over:[-72,88.1,323,-24.3,35],
  stack:[-132.58,82.3,0,14],
  west:[-177.1,76,41,19.4]
};
const out=process.env.OUT||'../scratch',tag=process.env.TAG||'state-';
const {page,browser,errors}=await launch(+process.env.WIDTH||976,+process.env.HEIGHT||580);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:95000});
  const names=process.argv.slice(2);
  for(const item of names.length?names:['entry','court','drive','lake']){
    const [view,quality=process.env.Q||'1']=item.split(',');
    const report=await page.evaluate(async ({pose,quality})=>{
      const {game:g,settings,player}=tour,[x,z,yaw,pitch,h]=pose;
      settings.quality=quality;g.apply();
      player.relocate({x,z,yaw,pitch});
      if(h)player.eye=h;
      g.render(0,{force:true,photo:true});
      const gl=g.renderer.getContext();
      if(g.rays?.enabled)await g.rays.ready();
      const maps=g.light.counterMaps;
      await Promise.all([maps?.tavernMap.value.userData.loading,maps?.kitchenMap.value.userData.loading,maps?.galleyMap.value.userData.loading,maps?.libraryMap.value.userData.loading]);
      const data=new Uint8Array(4);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,data);
      const start=performance.now();
      g.render(0,{photo:true});
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,data);
      const {calls,triangles}=g.renderer.info.render;
      return {calls,triangles,x:g.camera.position.x,z:g.camera.position.z,ms:Math.round(performance.now()-start),
        pixels:g.canvas.toDataURL('image/jpeg',.964).split(',')[1],gl:gl.getError()}
    },{pose:images[view],quality});
    const {pixels,...stats}=report;
    console.log(view,quality,stats);
    assert.equal(stats.gl,0);assert.deepEqual(errors,[]);
    assert(stats.triangles>10000&&pixels.length>30000);
    writeFileSync(out+'/'+tag+view+quality+'.jpg',Buffer.from(pixels,'base64'))
  }
}finally{await browser.close()}
