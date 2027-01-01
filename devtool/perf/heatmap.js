// Campus Map frame-drop heatmap overlay (visible ONLY when Performance HUD is on).
// Aggregates saved logs from devtool/perf/logs/ via GET /__madverse_perf/logs
// plus live spikes from the current session.

// 256-entry thermal RGBA palette: transparent -> amber -> orange -> crimson -> hot yellow-white
function buildPalette(){
  const lut=new Uint8ClampedArray(256*4);
  const stops=[
    [0.00, 245, 158,  11,   0],
    [0.18, 245, 158,  11, 105],
    [0.45, 249, 115,  22, 165],
    [0.72, 239,  68,  68, 205],
    [0.92, 225,  29,  72, 230],
    [1.00, 254, 240, 138, 242],
  ];
  for(let i=0;i<256;i++){
    const t=i/255;
    let s0=stops[0],s1=stops[stops.length-1];
    for(let j=0;j<stops.length-1;j++){
      if(t>=stops[j][0]&&t<=stops[j+1][0]){s0=stops[j];s1=stops[j+1];break}
    }
    const span=Math.max(1e-5,s1[0]-s0[0]);
    const f=(t-s0[0])/span;
    lut[i*4+0]=Math.round(s0[1]+(s1[1]-s0[1])*f);
    lut[i*4+1]=Math.round(s0[2]+(s1[2]-s0[2])*f);
    lut[i*4+2]=Math.round(s0[3]+(s1[3]-s0[3])*f);
    lut[i*4+3]=Math.round(s0[4]+(s1[4]-s0[4])*f);
  }
  return lut;
}

let palette;

export class PerfHeatmap{
  constructor(probe,atlas){
    this.probe=probe;
    this.atlas=atlas;
    this.enabled=true; // user can temporarily toggle off inside map legend
    this.diskPoints=[];
    this.diskSessions=0;
    this.diskFiles=new Set();
    this.lastFetch=0;
    this.fetching=false;
    this.fetchFailed=false;
    this.offscreen=null;
    this.legend=null;

    // Re-paint map when HUD visibility changes
    probe.onHudVisibility=visible=>{
      if(visible&&!atlas.el.hidden)this.refresh(true);
      this.syncLegend();
      this.atlas?.request();
    };
  }

  get active(){
    return this.probe.hudVisible&&this.enabled;
  }

  onMapOpen(){
    if(this.probe.hudVisible)this.refresh(true);
    this.syncLegend();
  }
  onMapClose(){
    if(this.legend)this.legend.hidden=true;
  }

  refresh(force=false){
    if(import.meta.env&&!(import.meta.env.DEV||import.meta.env.MODE==='perf'))return;
    if(this.fetching||this.fetchFailed)return;
    const now=performance.now();
    if(!force&&now-this.lastFetch<4000)return;
    if(typeof fetch!=='function'||typeof location==='undefined'||!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))return;
    this.fetching=true;
    this.lastFetch=now;
    fetch('/__madverse_perf/logs',{cache:'no-store'})
      .then(res=>{
        if(!res.ok)throw new Error('HTTP '+res.status);
        return res.json();
      })
      .then(data=>{
        if(Array.isArray(data?.points)){
          this.diskPoints=data.points;
          this.diskSessions=data.sessions||0;
          this.diskFiles=new Set(data.files||[]);
          this.syncLegend();
          this.atlas?.request();
        }
      })
      .catch(()=>{this.fetchFailed=true})
      .finally(()=>{this.fetching=false});
  }

  mergedPoints(){
    // Combine saved logs from other sessions + live spikes from current session
    const curFile=this.probe.sessionFile;
    const pts=this.diskPoints.filter(p=>p.file!==curFile);
    let liveCount=0;
    for(const sp of this.probe.sessionSpikes){
      const loc=sp.location;
      if(!loc||!Number.isFinite(loc.x)||!Number.isFinite(loc.z)||loc.interior)continue;
      pts.push({
        file:curFile,x:loc.x,z:loc.z,
        dtMs:sp.dtMs||0,tag:sp.tag||'gpu',title:sp.title||sp.tag,
        area:loc.area||'Campus',count:sp.count||1,
      });
      liveCount++;
    }
    // Also include recent live HUD spikes (if not yet persisted to sessionSpikes)
    if(!liveCount){
      for(const sp of this.probe.spikes){
        if(sp.indoor||!sp.pos||sp.pos.length<3)continue;
        pts.push({
          file:curFile,x:sp.pos[0],z:sp.pos[2],
          dtMs:sp.dt||0,tag:sp.tag||'gpu',title:sp.title||sp.tag,
          area:'Live',count:1,
        });
      }
    }
    const sessions=this.diskSessions+(this.diskFiles.has(curFile)?0:(liveCount>0?1:0));
    return {pts,sessions};
  }

  ensureLegend(){
    if(this.legend||!this.atlas?.el)return;
    const host=this.atlas.el.querySelector('.atlas-stage')||this.atlas.el;
    const el=document.createElement('div');
    el.id='perf-map-legend';
    el.style.cssText=`
      position:absolute;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);
      z-index:8;display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:999px;
      background:rgba(15,17,22,.84);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
      border:1px solid rgba(255,255,255,.16);color:#f4f6fa;
      font:600 11px/1.2 -apple-system,BlinkMacSystemFont,'SF Pro Text',system-ui,sans-serif;
      box-shadow:0 6px 20px rgba(0,0,0,.35);pointer-events:auto;white-space:nowrap;
    `;
    el.innerHTML=`
      <span style="display:inline-block;width:36px;height:6px;border-radius:99px;background:linear-gradient(90deg,#f59e0b,#f97316,#ef4444,#fde047)"></span>
      <span data-k="label">Frame-drop heatmap</span>
      <button type="button" data-act="toggle" style="height:20px;padding:0 7px;border-radius:5px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#f4f6fa;font:600 10px/1 system-ui;cursor:pointer">Hide</button>
    `;
    for(const ev of ['pointerdown','mousedown','click','wheel']){
      el.addEventListener(ev,e=>e.stopPropagation());
    }
    el.querySelector('[data-act="toggle"]').addEventListener('click',()=>{
      this.enabled=!this.enabled;
      this.syncLegend();
      this.atlas?.request();
    });
    host.append(el);
    this.legend=el;
  }

  syncLegend(){
    const mapOpen=this.atlas?.el&&!this.atlas.el.hidden;
    if(!this.probe.hudVisible||!mapOpen){
      if(this.legend)this.legend.hidden=true;
      return;
    }
    this.ensureLegend();
    if(!this.legend)return;
    this.legend.hidden=false;
    const {pts,sessions}=this.mergedPoints();
    const totalEvents=pts.reduce((s,p)=>s+(p.count||1),0);
    const lbl=this.legend.querySelector('[data-k="label"]');
    const btn=this.legend.querySelector('[data-act="toggle"]');
    lbl.textContent=totalEvents
      ?`Frame-drop heatmap · ${totalEvents} drop${totalEvents>1?'s':''}${sessions?` (${sessions} log${sessions>1?'s':''})`:' (live)'}`
      :'Frame-drop heatmap · no drops yet';
    btn.textContent=this.enabled?'Hide':'Show';
  }

  draw(ctx,pos,k,w,h){
    if(!this.active)return;
    this.refresh(false);
    const {pts}=this.mergedPoints();
    if(!pts.length)return;

    // 1. Render smooth thermal intensity field on a half-res offscreen canvas
    const scale=.5;
    this.offscreen??=document.createElement('canvas');
    const ow=Math.max(1,Math.round(w*scale)),oh=Math.max(1,Math.round(h*scale));
    if(this.offscreen.width!==ow||this.offscreen.height!==oh){
      this.offscreen.width=ow;this.offscreen.height=oh;
    }
    const g=this.offscreen.getContext('2d',{willReadFrequently:true});
    if(!g)return;
    g.clearRect(0,0,ow,oh);

    const radius=Math.max(14,Math.min(48,32*k))*scale;
    const visiblePts=[];
    for(const p of pts){
      const sx=pos.x+p.x*k,sy=pos.y+p.z*k;
      if(sx<-80||sy<-80||sx>w+80||sy>h+80)continue;
      visiblePts.push({sx,sy,p});
      const ox=sx*scale,oy=sy*scale;
      // Weight by severity (40ms -> 0.35, 90ms+ -> 0.95) and burst count
      const sev=Math.max(.22,Math.min(.95,(p.dtMs-18)/75));
      const mult=Math.min(2.2,1+Math.log2(Math.max(1,p.count||1))*.45);
      const alpha=Math.min(.92,sev*mult*.55);
      const grad=g.createRadialGradient(ox,oy,0,ox,oy,radius);
      grad.addColorStop(0,`rgba(0,0,0,${alpha.toFixed(3)})`);
      grad.addColorStop(.55,`rgba(0,0,0,${(alpha*.42).toFixed(3)})`);
      grad.addColorStop(1,'rgba(0,0,0,0)');
      g.fillStyle=grad;
      g.beginPath();g.arc(ox,oy,radius,0,Math.PI*2);g.fill();
    }
    if(!visiblePts.length)return;

    // Colorize alpha channel using the thermal palette
    const img=g.getImageData(0,0,ow,oh);
    const d=img.data;
    palette??=buildPalette();
    for(let i=0;i<d.length;i+=4){
      const a=d[i+3];
      if(!a)continue;
      const idx=a*4;
      d[i]=palette[idx];
      d[i+1]=palette[idx+1];
      d[i+2]=palette[idx+2];
      d[i+3]=palette[idx+3];
    }
    g.putImageData(img,0,0);

    ctx.save();
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(this.offscreen,0,0,w,h);

    // 2. Draw crisp clustered hotspot callout pills (non-overlapping)
    const clusters=[];
    const clusterR=72;
    for(const item of visiblePts){
      let found=null;
      for(const c of clusters){
        const dx=item.sx-c.x,dy=item.sy-c.y;
        if(dx*dx+dy*dy<=clusterR*clusterR){found=c;break}
      }
      if(found){
        const cnt=item.p.count||1;
        found.sumX+=item.sx*cnt;found.sumY+=item.sy*cnt;found.n+=cnt;
        found.x=found.sumX/found.n;found.y=found.sumY/found.n;
        if(item.p.dtMs>found.maxDt){found.maxDt=item.p.dtMs;found.topTag=item.p.title||item.p.tag}
      }else{
        const cnt=item.p.count||1;
        clusters.push({
          x:item.sx,y:item.sy,sumX:item.sx*cnt,sumY:item.sy*cnt,
          n:cnt,maxDt:item.p.dtMs,topTag:item.p.title||item.p.tag
        });
      }
    }
    clusters.sort((a,b)=>b.maxDt-a.maxDt);

    ctx.font='700 10px "SF Mono",ui-monospace,Menlo,monospace';
    ctx.textBaseline='middle';
    ctx.textAlign='center';
    const placed=[];
    for(const c of clusters.slice(0,10)){
      const text=`${Math.round(c.maxDt)}ms · ${c.n}×`;
      const tw=ctx.measureText(text).width+11;
      const bh=17;
      // Place slightly below the hotspot center to reduce overlap with landmark pins
      const bx=c.x-tw/2,by=c.y+12;
      if(placed.some(([x0,y0,x1,y1])=>bx<x1+4&&bx+tw>x0-4&&by<y1+4&&by+bh>y0-4))continue;
      placed.push([bx,by,bx+tw,by+bh]);
      ctx.fillStyle='rgba(15,17,22,.86)';
      ctx.strokeStyle=c.maxDt>=70?'#fb7185':'#fbbf24';
      ctx.lineWidth=1.2;
      ctx.beginPath();
      ctx.roundRect(bx,by,tw,bh,8.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle='#fff7ed';
      ctx.fillText(text,c.x,by+bh/2+.5);
    }
    ctx.restore();
  }
}
