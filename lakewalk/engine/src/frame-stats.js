// Optional, local-only instrumentation. Do not force GPU synchronization
// to time a frame: measure the intervals between actual rendered frames.
const mib=1024*1024;
export function graphicsEstimate(game){
  const {light,optics:o,lampAtlas:a}=game;
  const arrays=['palette','closeTex','reliefMap'].reduce((total,key)=>{
    const image=light.u[key]?.value?.image;
    return total+(image?.data?.byteLength||image?.width*image?.height*image?.depth*4||0)*4/3
  },0);
  const pixels=t=>t?t.width*t.height:0;
  const post=pixels(o.image)*(4+(o.wide?8:4))*(1+(o.samples||0))+
    pixels(o.low)*(o.local?8:4)+(o.wide?8:4)*pixels(o.bloom)+
    (o.temporal.buffers||[]).reduce((sum,b)=>sum+4*pixels(b),0);
  // DEPTH_COMPONENT24 (typically 4 bytes) plus one R8 / RG8 attachment.
  const local=game.native?a.side*a.side*a.count*6*4:pixels(a.target)*5;
  const sun=pixels(light.target)*(game.native?4:5);
  return {arrays:arrays/mib,post:post/mib,local:local/mib,sun:sun/mib}
}

// Freeze two disjoint active-play windows for comparisons on real hardware.
// Weight the frame straddling a boundary by its overlap with the window.
export class RideStats{
  constructor(){this.reset()}
  reset(){this.elapsed=0;this.frames=[0,0];this.peak=[0,0]}
  sample(ms){
    if(ms<=0||this.elapsed>=15000)return;
    for(let i=0;i<2;i++){
      const a=10000*i;
      const overlap=Math.min(this.elapsed+ms,a+5000)-Math.max(this.elapsed,a);
      if(overlap<=0)continue;
      this.frames[i]+=overlap/ms;
      this.peak[i]=Math.max(this.peak[i],ms)
    }
    this.elapsed+=ms
  }
  fps(i){
    return this.elapsed+.0001>=10000*i+5000?(this.frames[i]/5).toFixed(1):'…'
  }
}

export function frameStats(hud){
  const box=document.createElement('output');
  box.style.cssText='position:absolute;right:var(--edge);top:38%;padding:6px 9px;border-radius:8px;background:#120e0ad9;color:#fff;font:11px/1.45 monospace;white-space:pre;pointer-events:none';
  hud.append(box);
  const times=[],ride=new RideStats();
  let last=-Infinity,rendererName;
  return (game,ms,now)=>{
    if(ms<=0){times.length=0;ride.reset();last=-Infinity;return}
    ride.sample(ms);
    times.push(ms);
    if(times.length>180)times.shift();
    if(now-last<700||!times.length)return;
    last=now;
    const sorted=times.slice().sort((a,b)=>a-b);
    const rate=1000*times.length/times.reduce((a,b)=>a+b,0);
    const percentile=n=>sorted[Math.ceil(n*times.length)-1].toFixed(1);
    const {width,height}=game.canvas,{calls,triangles}=game.renderer.info.render;
    const m=graphicsEstimate(game);
    if(!rendererName){
      const gl=game.renderer.getContext?.(),ext=gl?.getExtension('WEBGL_debug_renderer_info');
      const driver=game.native?'WebGPU · '+(game.native.adapter?.description||'Native'):ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
      rendererName=game.software?'CPU / software':driver?driver.replace(/^ANGLE \(/,'').slice(0,33):'Renderer undisclosed';
      box.title=driver||rendererName;
    }
    const hybrid=game.native||game.optics.gpu?.presenting;
    const native=game.native;
    const additional=[];
    if(native){
      const sample=native.timer?.latest;
      if(sample){
        const {passes:p,cpu,readback}=sample;
        const ms=n=>(n??0).toFixed(2);
        additional.push('Encode '+ms(cpu)+' · readback '+ms(readback)+' ms',
          'GPU scene '+ms(p.scene)+' · post '+ms(p.post),
          'Shadow '+ms((p.sun||0)+(p.lamp||0))+' · mirror '+ms(p.reflection),
          'FX '+ms((p.cockpit||0)+(p.weather||0))+' · clusters '+ms(p.cluster))
      }else additional.push('GPU timing n/a');
      additional.push(
        'Meshes '+(native.cache.bytes/mib).toFixed(1)+' MiB · '+native.shadowPasses+' atlas passes')
    }
    box.textContent=[
      rendererName,
      width+'×'+height+(game.optics.wide?' 16F ':' 8b ')+rate.toFixed(1)+' fps',
      'Scene '+game.optics.image?.width+'×'+game.optics.image?.height,
      '0–5s / 10–15s  '+ride.fps(0)+' / '+ride.fps(1)+' fps',
      'Peak '+ride.peak.map(x=>x.toFixed(1)).join(' / ')+' ms',
      hybrid?'WebGPU · '+game.optics.clusters.count+' emitters':'Clusters '+game.optics.clusters.count+' lights · '+game.optics.clusters.max+' max',
      hybrid?'Light masks 16×12×12':'Light pairs culled '+game.optics.clusters.rejected+' / '+game.optics.clusters.candidates,
      ...additional,
      'Sun maps drawn '+game.light.shadowDraws+' / 4',
      'Over 20 ms   '+(100*times.filter(t=>t>20).length/times.length).toFixed(1)+'%',
      'P50/P95 '+percentile(.5)+'/'+percentile(.95)+' ms',
      calls+' draws  '+Math.round(triangles/1000)+'k tris',
      'Core maps ~'+m.arrays.toFixed(1)+' MiB',
      'Main + FX ~'+m.post.toFixed(1)+' MiB',
      'Shadows ~'+(m.sun+m.local).toFixed(1)+' MiB'
    ].join('\n')
  }
}

// Count completed game draws in a short wall-clock window. The title,
// paused frames and transitions between screens must not skew the result.
export function fpsMeter(hud){
  const meter=document.createElement('span');
  meter.className='fps-meter';
  const probe=['webgpu','native','hybrid','webgl'].includes(new URLSearchParams(globalThis.location?.search).get('renderer'));
  meter.textContent='— FPS';
  meter.setAttribute('aria-label','Rendered frames per second');
  hud.append(meter);
  let frames=0,elapsed=0;
  return ms=>{
    if(ms<=0){frames=elapsed=0;meter.textContent='— FPS';return}
    frames++;elapsed+=ms;
    if(elapsed<750)return;
    const rate=1000*frames/elapsed;
    meter.textContent=(rate<1?'<1':rate.toFixed(rate<10?1:0))+' FPS';
    if(probe||document.getElementById?.('game')?.dataset?.backend==='native'){
      const world=document.getElementById('gpu-world');
      meter.textContent+=document.getElementById('game')?.dataset?.backend==='native'?' · WebGPU':world&&!world.hidden?' · GPU hybrid':' · WebGL 2'
    }
    frames=elapsed=0;
  }
}
