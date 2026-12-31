import {launch} from './screen.mjs';
import {writeFileSync} from 'node:fs';
const {browser,page,errors}=await launch(Number(process.env.WIDTH||1080),Number(process.env.HEIGHT||640));
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:30000});
  for(const raw of process.argv.slice(2)){
    const x=await page.evaluate(async ({raw,q,mode,frames})=>{
      const [id,...nums]=raw.split(','),{game:g,atlas,settings,state}=tour;
      settings.quality=q;state.mode=mode;
      let p=atlas.pins.find(x=>x.place.id===id)?.place;
      if(nums.length){let [x,z,yaw,pitch]=nums.map(Number);p={x,z,yaw,pitch}}
      if(!p)throw new Error('Unknown campus view '+id);
      let t=performance.now();g.place(p);
      if(g.rays.enabled){
        if(!await g.rays.ready())throw new Error('No acceleration structure');
        g.render(0);
      }
      for(let k=1;k<frames;k++)g.render(0);
      const jpeg=g.canvas.toDataURL('image/jpeg',.96);
      console.log(id,Math.round(performance.now()-t),g.canvas.width,JSON.stringify(g.renderer.info.render));
      return jpeg
    },{raw,q:process.env.Q||'1',mode:process.env.MODE||'walk',frames:Number(process.env.FRAMES||1)});
    const id=raw.split(',')[0];
    writeFileSync((process.env.OUT||'../scratch')+'/'+(process.env.TAG||'gallery-')+id+'.jpg',Buffer.from(x.split(',')[1],'base64'));
  }
  if(errors.length)process.exitCode=1;
}finally{await browser.close()}
