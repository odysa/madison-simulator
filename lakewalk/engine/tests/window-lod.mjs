// Keep the projected size fixed to isolate room and lighting LOD from
// perspective, fog and the contrast changes caused by resampling thin bars.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
const {browser,page,errors}=await launch(240,160,true);
try{
  await page.waitForFunction(()=>window.tour?.game?.ready,null,{timeout:210000});
  const rows=await page.evaluate(async()=>{
    const T=await import('/scripts/three.mjs');
    const {facadeMaterial}=await import('/src/landmark-surfaces.js');
    const {distantFacade}=await import('/src/landmark-distance.js');
    const {game:g}=tour,r=g.renderer,u=g.light.u;
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,960);
    const target=new T.WebGLRenderTarget(64,64);
    const near=facadeMaterial(g.light,g.world);
    const far=distantFacade(g.light,true,near.uniforms.letterMask.value);
    const geo=new T.PlaneGeometry(2,2);
    const prop=(name,values)=>geo.setAttribute(name,new T.Float32BufferAttribute(values,values.length/4));
    prop('tile',Array(4).fill(-1));prop('tint',Array(12).fill(1));
    const pane=new T.Mesh(geo,near);pane.position.set(32,13,165);scene.add(pane);
    const out=[];
    let reference;
    u.twilight.value=1;u.highQuality.value=2;u.haze.value=0;u.shadeOn.value=0;
    r.setRenderTarget(target);
    for(const [mat,d,seed,quality=2] of [[near,40,.85],[near,62,.85],[near,103,.85],
      [far,103,.85],[far,330,.85],[far,590,.85],[far,740,.85],[far,330,.2],
      [near,10,.85],[near,28,.85],[near,48,.85],[near,86,.85],[near,10,.2],[near,10,.85,1]]){
      u.highQuality.value=quality;
      prop('opening',[0,1,seed,.25,1,1,seed,.25,0,0,seed,.25,1,0,seed,.25]);
      cam.position.copy(pane.position);cam.position.z+=d;
      pane.material=mat;
      r.render(scene,cam);
      const pixels=new Uint8Array(64*64*4);
      r.readRenderTargetPixels(target,0,0,64,64,pixels);
      if(d===10&&seed===.85){
        if(quality===2)reference=pixels;
        else{
          // The close office must differ spatially from the old parallax
          // view even though the integrated brightness should stay similar.
          let changed=0;
          for(let i=0;i<pixels.length;i+=4)if(Math.abs(pixels[i]-reference[i])>20)changed++;
          if(changed<410)throw Error('Close office failed to replace parallax');
        }
      }
      const channels=[0,0,0];
      for(let i=0;i<pixels.length;i+=4)for(let c=0;c<3;c++)channels[c]+=pixels[i+c]/4096;
      out.push(channels.map(x=>Math.round(x)));
    }
    u.highQuality.value=2;
    r.setRenderTarget(null);target.dispose();geo.dispose();
    if(r.getContext().getError())throw Error('WebGL error while rendering window LOD');
    return out
  });
  console.log('Near, static, distant, fade and unoccupied RGB',rows);
  const reds=rows.map(x=>x[0]);
  assert(reds.slice(0,5).every(v=>v>65),'A lit office went dark');
  assert(Math.abs(reds[2]-reds[3])<20,'Geometry LOD changed window lighting');
  assert(Math.abs(reds[3]-reds[4])<6,'Room card drifted');
  assert(reds[4]>reds[5]&&reds[5]>reds[6],'Expected distance fade');
  assert(reds[7]<35,'Unoccupied room lit');
  assert(reds.slice(8,12).every(v=>v>65),'Close furniture or intermediate LOD lost the lamp');
  assert(reds[12]<35,'Close geometry lit an empty room');
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
