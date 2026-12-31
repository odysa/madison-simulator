// Compare forward-scattering intensity in memory. Leave the source shader intact.
import {launch} from './screen.mjs';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const out=process.env.OUT||'../scratch';
const {page,browser,start,errors}=await launch(860,486);
try{
  await start();await page.keyboard.press('Escape');
  await page.evaluate(()=>{
    const {game,settings}=tour;
    settings.quality='0';game.time=12;game.place({x:147.8,z:-36.8,yaw:125,pitch:37});
    window.source=game.optics.final.fragmentShader;
  });
  for(const [name,i,j] of [['current',-1,-1],['less',.005,.009],['raw',0,0]]){
    const result=await page.evaluate(([a,b])=>{
      const {game}=tour;
      const shader=game.optics.final;
      shader.fragmentShader=a<0?window.source:window.source.replace(/\.\d+\*exp\(-d\*[\d.]+\)\+\.\d+\*exp\(-d\*[\d.]+\)/,a.toFixed(4)+'*exp(-d*3.42)+'+b.toFixed(4)+'*exp(-d*11.7)');
      if(a>=0&&shader.fragmentShader===window.source)throw Error('Could not locate the forward scatter coefficients');
      shader.needsUpdate=true;
      game.optics.render(game.scene,game.camera,12,0);
      const canvas=game.renderer.domElement;
      const jpeg=canvas.toDataURL('image/jpeg',.957).split(',')[1];
      const small=document.createElement('canvas');small.width=160;small.height=90;
      const ctx=small.getContext('2d');
      ctx.drawImage(canvas,0,0,160,90);
      const rgb=ctx.getImageData(0,0,160,90).data;
      let clipped=0;
      for(let i=0;i<rgb.length;i+=4)if(Math.min(rgb[i],rgb[i+1],rgb[i+2])>=250)clipped++;
      return {jpeg,pct:(clipped/144).toFixed(2)};
    },[i,j]);
    console.log(name,result.pct);
    writeFileSync(out+'/sun-'+name+'.jpg',Buffer.from(result.jpeg,'base64'));
    assert.equal(errors.length,0);
    assert(Number(result.pct)<10,'Overexposed sky at 125° azimuth, 37° altitude');
  }
}finally{await browser.close()}
