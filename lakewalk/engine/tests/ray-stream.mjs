import {launch} from './screen.mjs';
import assert from 'node:assert/strict';
const {browser,page,errors}=await launch(720,405);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:90000});
  const stats=await page.evaluate(async()=>{
    const {game:g,settings,atlas}=tour;
    const check=(value,message)=>{if(!value)throw new Error(message)};
    settings.quality='2';settings.rays='on';
    // Isolate worker performance from the browser GPU.
    g.light.updateShadow=()=>{};g.weather.reflect=()=>{};
    g.optics.render=()=>{};g.bike.render=()=>{};
    const data=[];
    const place=id=>g.place(atlas.pins.find(p=>p.place.id===id).place);
    for(const id of ['terrace','redgym','lakeshore','bascom','avenue','steps']){
      place(id);
      check(await g.rays.ready(),'no field');
      const {generation,count,histogram,textureBytes}=g.rays.stats;
      check(count>2300&&count<=86000,'invalid mesh count');
      check(textureBytes<10*1024*1024,'excessive memory');
      check(g.rays.center.distanceTo(g.camera.position)<.1,'outdated geometry');
      check(Object.keys(histogram).length>=2,'missing rays');
      g.render(0);g.render(0);
      check(g.rays.stats.generation===generation&&!g.rays.busy,'static camera should reuse its field');
      data.push({id,...g.rays.stats});
    }
    const {x,z,yaw,pitch}=atlas.pins.find(p=>p.place.id==='steps').place;
    g.place({x:x+9,z,yaw,pitch});await g.rays.ready();
    data.push({id:'near',...g.rays.stats});
    place('redgym');place('lakeshore');place('terrace');
    await g.rays.ready();
    check(g.rays.center.distanceTo(g.camera.position)<.1,'stale jobs visible');
    settings.rays='off';g.render(0);
    check(!g.rays.worker&&!g.rays.active&&!g.light.u.rayAtlas.value,'worker or texture leaked');
    settings.rays='on';settings.quality='0';place('lakeshore');
    check(await g.rays.ready()&&g.rays.stats.count<=24000,'performance mode');
    data.push({id:'low',...g.rays.stats});
    return data;
  });
  console.log(JSON.stringify(stats,null,1));
  assert.equal(errors.length,0)
}finally{await browser.close()}
