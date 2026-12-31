// Capture the real Vite game and its postprocessing, with a repeatable sky.
// Arguments are name,x,z,yaw,pitch,quality,zoom,summerPiers,checkCapitol,foot.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {launch} from './screen.mjs';
const folder=process.env.OUT||'../scratch/horizon';
mkdirSync(folder,{recursive:true});
const [tag='live',...shots]=process.argv.slice(2);
if(!shots.length)shots.push('north,147.8,-36.8,355,-6,0','steps,45.2,2.49,299,-13,1',
  'picnic,-1242,-1420,101,-5,1','cap,-1242,-1420,123.51,0,2,3,0,1',
  'gym,-49.3,125.2,180,-4,1','swim,58,-33.4,190,-14,1,1,1');
const {page,browser,start,errors}=await launch(+(process.env.WIDTH||960),+(process.env.HEIGHT||540),process.env.MOBILE==='1');
try{
  await start();
  // Pause the frame loop. Exercise the exact runtime, without the HUD.
  await page.keyboard.press('Escape');
  for(const shot of shots){
    const [name,...values]=shot.split(',');
    const stats=await page.evaluate(([x,z,yaw,pitch,quality=1,zoom=1,summer=0,probe=0,foot])=>{
      const {game,settings,player}=tour;
      settings.quality=String(quality);
      if(Boolean(summer)!==game.world.summerPiers)game.setPiers(Boolean(summer));
      game.time=12;
      game.place({x,z,yaw,pitch,foot});
      if(probe){
        const center=o=>o.geometry?.boundingSphere?.center;
        const capitol=game.scene.children.find(o=>center(o)&&Math.abs(center(o).x-1290)<5&&Math.abs(center(o).z-256)<5);
        console.log('Capitol '+(capitol?.visible?'visible':'missing')+' '+capitol?.material.uniforms.haze?.value);
        if(!capitol?.visible||capitol.material.uniforms.haze.value>.00024)throw Error('Capitol lost in near fog');
      }
      const t=performance.now();
      game.render(0,{force:true,photo:true,zoom});
      const info=game.renderer.info.render;
      const ms=performance.now()-t;
      const canvas=game.renderer.domElement;
      const jpg=canvas.toDataURL('image/jpeg',.964).split(',')[1];
      const small=document.createElement('canvas');small.width=160;small.height=90;
      const ctx=small.getContext('2d');
      ctx.drawImage(canvas,0,0,160,90);
      const rgb=ctx.getImageData(0,0,160,90).data;
      let clipped=0;
      for(let i=0;i<rgb.length;i+=4)if(Math.min(rgb[i],rgb[i+1],rgb[i+2])>=250)clipped++;
      return {jpg,clippedPct:+(clipped/144).toFixed(2),ms:ms.toFixed(1),calls:info.calls,triangles:info.triangles,eye:player.eye.toFixed(2),
        mirror:game.weather.waterUniforms.hasMirror.value};
    },values.map(Number));
    const {jpg,...report}=stats;
    assert.match(name,/^[A-Za-z0-9_-]+$/);
    assert.match(tag,/^[A-Za-z0-9_-]+$/);
    assert(jpg.length>9000,'blank camera '+name);
    assert.equal(errors.length,0);
    assert(report.calls>5&&report.triangles>40000);
    const [x,z,yaw,pitch,q=1]=values.map(Number);
    if(q===0||x===-49.3&&z===125.2&&yaw===180)assert.equal(report.mirror,0);
    if(q>0&&x===45.2&&z===2.49&&pitch<0)assert(report.mirror>.75);
    writeFileSync(folder+'/'+tag+'-'+name+'.jpg',Buffer.from(jpg,'base64'));
    console.log(name,report);
  }
}finally{
  await browser.close();
}
