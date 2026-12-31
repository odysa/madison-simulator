// Run with URL='http://127.0.0.1:5174/?rt=off&quality=high'.
// Keep wind, traffic, solar time and camera fixed. Render real game layers
// through the same temporal history instead of comparing cached screenshots.
import assert from 'node:assert/strict';
import {launch} from './screen.mjs';
const {browser,page,errors}=await launch(408,312,true);
try{
  await page.waitForFunction(()=>window.tour,null,{timeout:270000});
  const stats=await page.evaluate(async()=>{
    const {game:g,settings,atlas}=tour;
    Object.assign(settings,{reduce:false,clock:'manual',hour:9,weather:'clear'});
    g.time=12;g.weatherTime=undefined;g.climate=null;g.optics.temporal.reset();
    g.life.traffic.flow?.reset(12);
    await g.arrive({...atlas.pins[0].place,x:-480,z:536.5,yaw:89,pitch:2},()=>{});
    const gl=g.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    let previous,sum=0,large=0,n=0;
    const draw=()=>{
      g.optics.render(g.scene,g.camera,g.time,2);
      const b=new Uint8Array(w*h*4);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);
      if(gl.getError()||gl.isContextLost())throw Error('WebGL draw failed');
      return b
    };
    for(let i=0;i<29;i++){
      const b=draw();
      if(i>=21){
        for(let j=4*w*Math.ceil(h*.28);j<4*w*Math.floor(h*.77);j+=4){
          const d=(Math.abs(previous[j]-b[j])+Math.abs(previous[j+1]-b[j+1])+Math.abs(previous[j+2]-b[j+2]))/3;
          sum+=d;n++;large+=d>8
        }
      }
      previous=b
    }
    const stopped=g.optics.u.jitter.value.length();
    g.camera.rotateY(.02);g.camera.updateMatrixWorld(true);
    const moved=draw();
    return {mean:sum/n,large:large/n,stopped,resumed:g.optics.u.jitter.value.length(),
      changed:moved.some((v,i)=>Math.abs(v-previous[i])>32)}
  });
  console.log(stats);
  assert.equal(stats.stopped,0);
  assert(stats.resumed>0&&stats.changed);
  assert(stats.mean<.24&&stats.large<.001);
  assert.deepEqual(errors,[])
}finally{await browser.close()}
