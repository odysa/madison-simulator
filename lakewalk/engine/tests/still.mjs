// Render with the same subpixel sampling that the hardware-accelerated
// photo button uses. For tests, exercise all four positions on software too.
import {launch} from './screen.mjs';
import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
const {browser,page,errors}=await launch(+process.env.WIDTH||1024,+process.env.HEIGHT||600);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:80000});
  for(const raw of process.argv.length>2?process.argv.slice(2):['terrace']){
    const shot=await page.evaluate(async ({raw,quality})=>{
      const {game:g,settings,atlas}=tour;
      const [id,...args]=raw.split(','),[x,z,yaw,pitch,zoom=1]=args.map(Number);
      const place=args.length?{x,z,yaw,pitch}:atlas.pins.find(p=>p.place.id===id)?.place;
      if(!place)throw new Error(id);
      settings.quality=quality;g.apply();g.player.relocate(place);
      g.render(0,{force:true,photo:true,zoom});
      if(g.rays.enabled&&!await g.rays.ready())throw new Error('No acceleration structure');
      const {renderer:r,camera:cam,scene:world,optics}=g;
      const initial=cam.projectionMatrix.clone();
      optics.photograph(world,cam,g.time);
      const data=g.canvas.toDataURL('image/jpeg',.987);
      return {data,id,restore:initial.equals(cam.projectionMatrix),frames:optics.temporal.frames,gl:r.getContext().getError()}
    },{raw,quality:process.env.Q||'2'});
    const {id,data,...rest}=shot;console.log(id,rest,data.length);
    assert.deepEqual(rest,{restore:true,frames:0,gl:0});
    writeFileSync((process.env.OUT||'../scratch')+'/'+(process.env.TAG||'still-')+id+'.jpg',Buffer.from(data.split(',')[1],'base64'))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}

