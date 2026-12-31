// Compare shop geometry and shader variants between live Vite builds.
import {launch} from './screen.mjs';
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
const images={
  frances:[331.65,460.1,91,8],
  slices:[340.88,458.24,80,5],
  tables:[335.041,567.82,117,7],
  corner:[334.05,555.23,137,9],
  booth:[344,574.41,311,-2],
  mural:[339,464,89,5],
  ians:[343,458.94,70,9],
  dottys:[341.4,464.22,101,9],
  gritty:[350,547.58,162,9],
  wy:[332.4,556.4,136,10],
  patio:[324.66,572,91,6],
  henry:[786.61,217,47,7],
  globe:[793.17,212.24,47,6],
  street:[342,240.8,222,6],
  brats:[324.89,232,181,9],
  canes:[364.1,233.5,178,9],
  west:[378,236,255,6],
  terrace:[40,30,180,12],
  mall:[205,244,95,6],
  higher:[418,182,219,-19,44]
};
const out=process.env.OUT||'../scratch',tag=process.env.TAG||'state-';
const {page,browser,errors}=await launch(+process.env.WIDTH||976,+process.env.HEIGHT||580);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:95000});
  const names=process.argv.slice(2);
  for(const item of names.length?names:['brats','canes','west','higher']){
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
      await Promise.all([maps?.tavernMap.value.userData.loading,maps?.kitchenMap.value.userData.loading,maps?.galleyMap.value.userData.loading]);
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
