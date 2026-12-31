// Only used by the optional side-by-side build. Never export game state
// or device information outside the same-origin comparison window.
import {rideFrame,rideStart} from '../../src/ride-preview.js';
export async function captureRide(game,settings){
  const g=game,gl=g.renderer.getContext();
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
  const host=window.parent;
  if(host===window||host.location.origin!==location.origin||!host.receiveRide)return;
  try{
    Object.assign(settings,{reduce:true,clock:'fixed',weather:'clear',bloom:true,lampGI:true});
    g.time=48;g.state.mode='recumbent';
    await g.arrive(rideStart,()=>{});
    const fps=12,count=host.quickCheck?2:15*fps;
    const canvas=document.createElement('canvas');
    canvas.width=480;canvas.height=540;
    const ctx=canvas.getContext('2d',{alpha:false});
    const tag=g.software?'SwiftShader / CPU':gpu||'Renderer undisclosed';
    for(let i=0;i<count;i++){
      await new Promise(requestAnimationFrame);
      rideFrame(g.player,15*i/(count-1));
      g.time=48+(i-1)/fps;
      g.render(1/fps);
      if(gl.isContextLost()||gl.getError())throw Error('WebGL draw failed');
      ctx.drawImage(g.canvas,0,0,480,540);
      const jpg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.92));
      if(!jpg)throw Error('Frame unavailable');
      await host.receiveRide({i,count,jpg,tag,width:g.canvas.width,height:g.canvas.height});
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    host.rideComplete()
  }catch(e){host.rideFailed(e.message)}
}
