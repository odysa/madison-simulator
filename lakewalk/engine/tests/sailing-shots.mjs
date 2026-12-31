// A repeatable set of in-engine portfolio views and rig inspections.
// Usage: URL=http://localhost:5174 OUT=shots node tests/sailing-shots.mjs reach helm pair
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const url=new URL(process.env.URL||'http://127.0.0.1:5174/');
url.searchParams.set('mode','sail');
if(!url.searchParams.has('quality'))url.searchParams.set('quality','balanced');
if(!url.searchParams.has('rt'))url.searchParams.set('rt','off');
process.env.URL=url.href;
const out=process.env.OUT||'../scratch',prefix=process.env.TAG||'sail-';
const {launch}=await import('./screen.mjs');
const {browser,page,errors}=await launch(Number(process.env.WIDTH||1366),Number(process.env.HEIGHT||804));
const presets={
  terrace:{x:47.465,z:-1.326,yaw:11.138,look:0,pitch:-9,run:0},
  reach:{x:-12,z:-60,yaw:204,azimuth:151,pitch:-10,orbit:-8,chase:true,zoom:1.046},
  beam:{x:26,z:-62,yaw:230,azimuth:169,pitch:-9,orbit:-6,chase:true,zoom:1.064},
  helm:{x:29,z:-67,yaw:169,azimuth:174,pitch:-12},
  well:{x:36,z:-85,yaw:11,look:39,pitch:-42,zoom:1},
  sheet:{x:36,z:-85,yaw:11,look:74,pitch:-79,zoom:1},
  tiller:{x:36,z:-85,yaw:11,look:111,pitch:-78,zoom:1.08},
  tack:{x:-17,z:-63,yaw:211,azimuth:159,pitch:-19,chase:true,tack:true},
  aloft:{x:29,z:-70,yaw:191,look:-60,pitch:28},
  landing:{x:72,z:-42,yaw:218,azimuth:196,pitch:-10,orbit:-7,chase:true,zoom:1.023,late:true},
  crew:{x:36,z:-85,yaw:11,azimuth:150,pitch:-20,orbit:-7,chase:true,zoom:2.21,late:true},
  skipper:{x:36,z:-85,yaw:24,azimuth:181,pitch:-10,orbit:2,chase:true,zoom:5.85,late:true},
  return:{x:36,z:-85,yaw:230,azimuth:158,pitch:-19,orbit:-6,chase:true,zoom:2.21,late:true},
  pair:{x:31,z:-81,yaw:205,azimuth:160,pitch:-6,chase:true,pair:true,late:true},
  sweep:{x:-6,z:-72,yaw:217,azimuth:147,pitch:-10,orbit:-8,chase:true,zoom:1.095,late:true},
  evening:{x:108,z:-59,yaw:205,azimuth:197,pitch:-10,late:true}
};
const selected=process.argv.length>2?process.argv.slice(2):Object.keys(presets);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:120000});
  await page.evaluate(async()=>{
    const {updateSailing}=await import('/src/sailing-scene.js');
    const {SailingBoat}=await import('/src/sailing-boat.js');
    const {game:g,player:p,state}=tour;
    g.relocate({x:30,z:-65,yaw:172,pitch:-7});
    p.camera(g.camera,false);
    g.lake.update(g.time,g.camera);updateSailing(g,false);
    window.companion=new SailingBoat(g.scene,g.light,{visitor:'m06',remote:true})
  });
  for(const key of selected){
    assert(presets[key],'Unknown shot '+key);
    const sample=await page.evaluate(async view=>{
      const {game:g,player:p,state,settings}=tour;
      if(g.light.afternoon!==!!view.late){
        settings.afternoon=state.afternoon=!!view.late;
        await g.setAfternoon(!!view.late)
      }
      const stage=({state,player:p,game:g},view,afterTick=()=>{})=>{
        const {x,z,yaw,pitch,chase=false,tack=false,azimuth,look=0,run=8.21}=view;
        const sail=p.sail;
        const h=yaw*Math.PI/180;
        const start={x:x-2.04*run*Math.sin(h),z:z+2.04*run*Math.cos(h),yaw,pitch:-9};
        g.time=sail.time=13.41;g.relocate(start);
        const diversion=Math.hypot(state.x-start.x,state.z-start.z);
        if(chase!==sail.chase)sail.camera();
        if(run)sail.go();
        const step=dt=>{p.tick(dt);g.time+=dt;afterTick()};
        for(let i=0;i<run;i+=.08)step(Math.min(.08,run-i));
        if(tack){
         sail.tack();
         for(let i=0;i<150&&Math.abs(sail.crew)>.045;i++)step(.025)
        }
        if(view.orbit!=null){state.pitch=view.orbit;sail.lens(view.zoom)}
        state.pitch=pitch;
        sail.look=azimuth==null?look:azimuth-state.yaw-(sail.chase?sail.chaseSide*32:0);
        return {x:state.x,z:state.z,yaw:state.yaw,cam:sail.viewYaw,speed:state.speed,diversion,depth:sail.depth,...sail.pose()}
       };
      const wake=g.weather.wake;
      g.sailWake.reset(wake);
      const pose=stage(tour,view,()=>g.sailWake.update(wake,state,g.time));
      const friend=window.companion;
      if(view.pair){
        friend.sync({x:state.x-5.2,z:state.z+3.84,yaw:state.yaw-10,speed:state.speed-.31},
          p.sail.pose(),g.time+.35,{distance:11})
      }else friend.root.visible=false;
      const t=performance.now(),zoom=view.zoom||1;
      g.render(0,{force:true,zoom});
      if(g.rays.enabled){
        if(!await g.rays.ready())throw Error('Unable to prepare ray acceleration');
        g.render(0,{force:true,zoom})
      }
      const image=g.canvas.toDataURL('image/jpeg',.966).split(',')[1];
      const error=g.renderer.getContext().getError();
      return {image,pose,error,ms:performance.now()-t,mirror:g.weather.waterUniforms.hasMirror.value,
        calls:g.renderer.info.render.calls,triangles:g.renderer.info.render.triangles}
    },presets[key]);
    const {image,pose,error,ms,mirror,calls,triangles}=sample;
    writeFileSync(out+'/'+prefix+key+'.jpg',Buffer.from(image,'base64'));
    assert(Math.abs(pose.diversion)<.1,'Unexpected relocation at '+key);
    assert(image.length>10000&&error===0&&pose.depth>0);
    console.log(key,Math.round(ms)+' ms',calls+' draws',triangles+' triangles',
      'mirror '+mirror,[pose.x,pose.z,pose.yaw,pose.speed].map(n=>+n.toFixed(2)));
    if(errors.length)throw Error(errors.join('\n'))
  }
  await page.evaluate(()=>window.companion.dispose())
}finally{await browser.close()}
