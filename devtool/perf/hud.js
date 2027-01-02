import {filmFPS,filmMs} from '../../src/film.js';
import {HISTORY,PASS_DEFS,CPU_DEFS,fmtMs,fmtCount,fmtBytes,buildBackendSwitchUrl} from './probe.js';

// Human-facing Apple Metal Performance HUD–styled overlay backed by PerfProbe.
// Clean default view (FPS, graph, 4 plain-English budget meters, recent stutters),
// with on-demand Inspect and Details drawers for deeper engineering drill-down.
export class PerfHUD{
  constructor(probe){
    this.probe=probe;
    this.mode='off'; // 'off' | 'full' | 'compact'
    this.root=null;
    this.els=null;
    this.lastUiUpdate=0;
    this.inspectOpen=false;
    this.detailsOpen=false;
    this.statusTimer=0;
    probe.attachHud(this);
  }
  cycle(){
    const next=this.mode==='off'?'full':this.mode==='full'?'compact':'off';
    this.setMode(next);
  }
  setMode(mode){
    if(mode===this.mode)return;
    this.mode=mode;
    this.probe.setHudVisible(mode!=='off');
    if(mode==='off'){
      if(this.root)this.root.hidden=true;
      return;
    }
    this.ensureDom();
    this.root.hidden=false;
    this.root.classList.toggle('compact',mode==='compact');
    if(this.els.modeBtn)this.els.modeBtn.textContent=mode==='compact'?'Full':'Mini';
    this.lastUiUpdate=0;
    this.updateText(performance.now());
  }
  ensureDom(){
    if(this.root)return;
    const el=document.createElement('aside');
    el.id='perf-hud';
    el.setAttribute('aria-label','Performance HUD');
    el.innerHTML=`
      <div class="ph-head">
        <div class="ph-head-top">
          <div class="ph-head-id">
            <button type="button" class="ph-btn ph-backend" data-act="backend"></button>
            <div class="ph-gpu" data-k="gpu"></div>
          </div>
          <div class="ph-head-btns">
            <button type="button" class="ph-btn" data-act="mode" title="Switch Compact/Full">Mini</button>
            <button type="button" class="ph-btn" data-act="close" title="Hide (Shift+P)">×</button>
          </div>
        </div>
        <div class="ph-meta" data-k="meta"></div>
      </div>

      <div class="ph-hero">
        <div class="ph-fps-wrap">
          <div class="ph-fps-row">
            <span class="ph-fps ph-mono" data-k="fps">--</span>
            <span class="ph-fps-unit">FPS</span>
          </div>
          <div class="ph-ms-row ph-mono" data-k="ms">-- ms</div>
          <div class="ph-ms-sub ph-mono" data-k="p95">worst -- ms</div>
        </div>
        <div class="ph-graph-box">
          <canvas class="ph-graph" width="212" height="48"></canvas>
        </div>
      </div>

      <div class="ph-badge-row">
        <span class="ph-badge" data-k="badge">Warming up…</span>
        <span class="ph-hint-key ph-mono">Shift+P</span>
      </div>

      <div class="ph-body">
        <div class="ph-meters">
          <div class="ph-meter">
            <div class="ph-meter-top">
              <span class="ph-meter-name">GPU Render</span>
              <span class="ph-meter-val ph-mono" data-k="mGpu">--</span>
            </div>
            <div class="ph-track"><i data-k="bGpu" style="width:0%;background:#38bdf8"></i></div>
          </div>
          <div class="ph-meter">
            <div class="ph-meter-top">
              <span class="ph-meter-name">Game CPU</span>
              <span class="ph-meter-val ph-mono" data-k="mCpu">--</span>
            </div>
            <div class="ph-track"><i data-k="bCpu" style="width:0%;background:#34d399"></i></div>
          </div>
          <div class="ph-meter">
            <div class="ph-meter-top">
              <span class="ph-meter-name">Tick &amp; Latency</span>
              <span class="ph-meter-val ph-mono" data-k="mTick">--</span>
            </div>
            <div class="ph-track"><i data-k="bTick" style="width:0%;background:#60a5fa"></i></div>
          </div>
          <div class="ph-meter">
            <div class="ph-meter-top">
              <span class="ph-meter-name">Shaders &amp; Uploads</span>
              <span class="ph-meter-val ph-mono" data-k="mUp">--</span>
            </div>
            <div class="ph-track"><i data-k="bUp" style="width:0%;background:#e879f9"></i></div>
          </div>
          <div class="ph-meter">
            <div class="ph-meter-top">
              <span class="ph-meter-name">Scene Complexity</span>
              <span class="ph-meter-val ph-mono" data-k="mScene">--</span>
            </div>
            <div class="ph-track"><i data-k="bScene" style="width:0%;background:#fbbf24"></i></div>
          </div>
        </div>

        <div class="ph-section">
          <div class="ph-sec-head">
            <span data-k="spikeTitle">Recent Glitches &amp; Stutters</span>
            <button type="button" class="ph-btn" data-act="clear">Clear</button>
          </div>
          <div class="ph-spikes" data-k="spikes"><span class="ph-dim">No events recorded</span></div>
        </div>

        <div class="ph-drawer" data-k="inspect" hidden></div>

        <div class="ph-drawer" data-k="details" hidden>
          <div class="ph-sec-head">
            <span data-k="gpuTitle">Passes</span>
            <span class="ph-sec-val ph-mono" data-k="gpuTotal">--</span>
          </div>
          <div class="ph-grid">${PASS_DEFS.map(p=>`
            <div class="ph-kv">
              <span class="ph-k"><span class="ph-dot" style="background:${p.color}"></span>${p.label}</span>
              <span class="ph-v ph-mono" data-p="${p.id}">--</span>
            </div>`).join('')}
          </div>
          <div class="ph-sec-head" style="margin-top:6px">
            <span>CPU Breakdown</span>
            <span class="ph-sec-val ph-mono" data-k="cpuTotal">--</span>
          </div>
          <div class="ph-grid">${CPU_DEFS.map(p=>`
            <div class="ph-kv">
              <span class="ph-k"><span class="ph-dot" style="background:${p.color}"></span>${p.label}</span>
              <span class="ph-v ph-mono" data-c="${p.id}">--</span>
            </div>`).join('')}
          </div>
          <div class="ph-rows" style="margin-top:6px">
            <div class="ph-kv"><span class="ph-k">Loaded map tiles</span><span class="ph-v ph-mono" data-k="stream">--</span></div>
            <div class="ph-kv"><span class="ph-k">Ray-tracing BVH</span><span class="ph-v ph-mono" data-k="bvh">--</span></div>
            <div class="ph-kv"><span class="ph-k">Shaders compiled</span><span class="ph-v ph-mono" data-k="shaders">--</span></div>
            <div class="ph-kv"><span class="ph-k">GPU memory</span><span class="ph-v ph-mono" data-k="mem">--</span></div>
          </div>
        </div>
      </div>

      <div class="ph-foot">
        <div class="ph-foot-left">
          <button type="button" class="ph-btn" data-act="inspect" aria-pressed="false" title="Inspect heaviest visible objects">Inspect</button>
          <button type="button" class="ph-btn" data-act="details" aria-pressed="false">Details</button>
          <button type="button" class="ph-btn" data-act="record" aria-pressed="false" title="Record Chrome Trace / Perfetto profile">Record</button>
          <button type="button" class="ph-btn" data-act="copy" title="Copy performance snapshot JSON">JSON</button>
          <button type="button" class="ph-btn" data-act="otel" title="Copy OpenTelemetry OTLP JSON">OTel</button>
        </div>
        <span class="ph-status" data-k="status"></span>
      </div>
    `;
    for(const ev of ['pointerdown','mousedown','wheel','click','dblclick','touchstart']){
      el.addEventListener(ev,e=>e.stopPropagation());
    }
    const head=el.querySelector('.ph-head');
    head.addEventListener('pointerdown',e=>{
      if(e.target.closest('button'))return;
      const rect=el.getBoundingClientRect();
      const ox=e.clientX-rect.left,oy=e.clientY-rect.top;
      const move=ev=>{
        const x=Math.max(8,Math.min(innerWidth-rect.width-8,ev.clientX-ox));
        const y=Math.max(8,Math.min(innerHeight-48,ev.clientY-oy));
        el.style.left=x+'px';el.style.top=y+'px';el.style.right='auto';
      };
      const up=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up)};
      window.addEventListener('pointermove',move);
      window.addEventListener('pointerup',up);
    });
    el.addEventListener('click',e=>{
      const btn=e.target.closest('button[data-act]');
      if(!btn)return;
      const act=btn.dataset.act;
      if(act==='backend')this.switchBackend();
      else if(act==='mode')this.setMode(this.mode==='compact'?'full':'compact');
      else if(act==='close')this.setMode('off');
      else if(act==='clear')this.probe.clearSpikes();
      else if(act==='inspect')this.toggleInspect();
      else if(act==='details')this.toggleDetails();
      else if(act==='record')this.toggleRecord();
      else if(act==='copy')this.copyJson();
      else if(act==='otel')this.copyOtel();
    });
    document.body.append(el);
    const q=k=>el.querySelector(`[data-k="${k}"]`);
    this.root=el;
    this.els={
      body:el.querySelector('.ph-body'),
      gpu:q('gpu'),meta:q('meta'),fps:q('fps'),ms:q('ms'),p95:q('p95'),
      badge:q('badge'),
      mGpu:q('mGpu'),bGpu:q('bGpu'),mCpu:q('mCpu'),bCpu:q('bCpu'),
      mTick:q('mTick'),bTick:q('bTick'),
      mUp:q('mUp'),bUp:q('bUp'),mScene:q('mScene'),bScene:q('bScene'),
      spikeTitle:q('spikeTitle'),spikes:q('spikes'),inspect:q('inspect'),details:q('details'),
      gpuTitle:q('gpuTitle'),gpuTotal:q('gpuTotal'),cpuTotal:q('cpuTotal'),
      stream:q('stream'),bvh:q('bvh'),shaders:q('shaders'),mem:q('mem'),
      status:q('status'),
      graph:el.querySelector('.ph-graph'),
      backendBtn:el.querySelector('[data-act="backend"]'),
      modeBtn:el.querySelector('[data-act="mode"]'),
      inspectBtn:el.querySelector('[data-act="inspect"]'),
      detailsBtn:el.querySelector('[data-act="details"]'),
      recordBtn:el.querySelector('[data-act="record"]'),
      otelBtn:el.querySelector('[data-act="otel"]'),
      passVal:Object.fromEntries(PASS_DEFS.map(p=>[p.id,el.querySelector(`[data-p="${p.id}"]`)])),
      cpuVal:Object.fromEntries(CPU_DEFS.map(p=>[p.id,el.querySelector(`[data-c="${p.id}"]`)])),
    };
    this.syncBackendUi();
  }

  syncBackendUi(){
    if(!this.els)return;
    const p=this.probe;
    const isWebGpu=p.backend==='webgpu';
    const rawLabel=p.gpuLabel||'';
    const gpuName=rawLabel
      .replace(/^WebGPU\s*·\s*/i,'')
      .replace(/^WebGL\s*2?\s*(?:GPU)?\s*·?\s*/i,'')
      .trim();
    this.els.gpu.textContent=gpuName&&gpuName.toLowerCase()!=='webgpu'?gpuName:'';
    const btn=this.els.backendBtn;
    if(!btn)return;
    const canSwitch=isWebGpu||(typeof navigator!=='undefined'&&!!navigator.gpu);
    btn.dataset.backend=p.backend;
    btn.disabled=!canSwitch;
    if(isWebGpu){
      btn.textContent='WebGPU ⇄';
      btn.title='Switch to WebGL 2 (reloads with ?renderer=webgl2)';
      btn.setAttribute('aria-label','Backend: WebGPU. Switch to WebGL 2');
    }else if(canSwitch){
      btn.textContent='WebGL 2 ⇄';
      btn.title='Switch to WebGPU (reloads with ?renderer=webgpu)';
      btn.setAttribute('aria-label','Backend: WebGL 2. Switch to WebGPU');
    }else{
      btn.textContent='WebGL 2';
      btn.title='WebGPU unavailable in this browser';
      btn.setAttribute('aria-label','Backend: WebGL 2. WebGPU unavailable');
    }
  }

  switchBackend(){
    const current=this.probe.backend;
    if(current==='webgl2'&&(typeof navigator==='undefined'||!navigator.gpu))return;
    location.assign(buildBackendSwitchUrl(location.href,current));
  }

  onFrame(now){
    if(this.mode==='off'||!this.els)return;
    this.drawGraph();
    if(now-this.lastUiUpdate>=220){
      this.lastUiUpdate=now;
      this.updateText(now);
    }
  }
  onSpikesChanged(now){
    if(this.mode==='full'&&this.els)this.renderSpikes(now);
  }

  drawGraph(){
    const canvas=this.els?.graph;
    const p=this.probe;
    if(!canvas)return;
    const dpr=Math.min(devicePixelRatio||1,2);
    const w=canvas.clientWidth||212,h=canvas.clientHeight||48;
    const W=Math.round(w*dpr),H=Math.round(h*dpr);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    const g=canvas.getContext('2d');
    g.setTransform(dpr,0,0,dpr,0,0);
    g.clearRect(0,0,w,h);

    const maxMs=50;
    const yFor=ms=>h-Math.min(1,ms/maxMs)*(h-4)-2;

    // 16.7ms (60fps) and 33.3ms (30fps) dashed budget lines
    g.save();
    g.setLineDash([2,3]);
    g.lineWidth=1;
    g.strokeStyle='rgba(74,222,128,.3)';
    const y16=Math.round(yFor(16.67))+.5;
    g.beginPath();g.moveTo(0,y16);g.lineTo(w,y16);g.stroke();
    g.strokeStyle='rgba(251,191,36,.28)';
    const y33=Math.round(yFor(33.33))+.5;
    g.beginPath();g.moveTo(0,y33);g.lineTo(w,y33);g.stroke();
    g.restore();

    if(!p.count)return;
    const step=w/(HISTORY-1);
    const start=(p.head-p.count+HISTORY)%HISTORY;

    // Highlight stutter columns directly behind the trace so glitches pop visually
    for(let i=0;i<p.count;i++){
      const rec=p.history[(start+i)%HISTORY];
      if(rec.tag==='ok')continue;
      const x=(HISTORY-p.count+i)*step;
      const col=rec.tag==='shader'?'rgba(232,121,249,.45)'
        :rec.tag==='upload'||rec.tag==='raybvh'?'rgba(192,132,252,.45)'
        :rec.tag==='stream'||rec.tag==='shadow'?'rgba(251,191,36,.42)'
        :'rgba(248,113,113,.42)';
      g.fillStyle=col;
      g.fillRect(x-1,yFor(rec.dt),2.4,h-yFor(rec.dt));
    }

    // Frame interval line + fill
    g.beginPath();
    for(let i=0;i<p.count;i++){
      const rec=p.history[(start+i)%HISTORY];
      const x=(HISTORY-p.count+i)*step;
      const y=yFor(rec.dt);
      if(i===0)g.moveTo(x,y);else g.lineTo(x,y);
    }
    const lastX=(HISTORY-1)*step;
    const firstX=(HISTORY-p.count)*step;
    g.strokeStyle='#38bdf8';
    g.lineWidth=1.4;
    g.stroke();
    g.lineTo(lastX,h);g.lineTo(firstX,h);g.closePath();
    g.fillStyle='rgba(56,189,248,.13)';
    g.fill();

    // GPU time line (when available) or CPU line
    g.beginPath();
    let started=false;
    for(let i=0;i<p.count;i++){
      const rec=p.history[(start+i)%HISTORY];
      const v=p.hasGpuSample?rec.gpuTotal:rec.cpuTotal;
      if(v==null)continue;
      const x=(HISTORY-p.count+i)*step;
      const y=yFor(v);
      if(!started){g.moveTo(x,y);started=true}else g.lineTo(x,y);
    }
    g.strokeStyle=p.hasGpuSample?'rgba(192,132,252,.9)':'rgba(52,211,153,.8)';
    g.lineWidth=1.15;
    g.stroke();
  }

  updateText(now){
    const p=this.probe,rt=p.runtime,els=this.els;
    if(!els)return;
    this.syncBackendUi();
    const pacing=p.pacingStats();
    const film=rt.settings?.film;
    const fps=Math.round(pacing.fps);
    els.fps.textContent=pacing.count?(pacing.fps<1?'<1':String(fps)):'--';
    els.fps.className='ph-fps ph-mono'+(fps<30?' bad':!film&&fps<50?' warn':'');
    els.ms.textContent=`${fmtMs(pacing.avg)} ms / frame`;
    els.p95.textContent=`p95 ${fmtMs(pacing.p95)} · worst ${fmtMs(pacing.max)} ms`;

    const qNames=['Performance','Balanced','High'];
    const qName=qNames[rt.q]??String(rt.q);
    const meta=[
      `${rt.canvas.width}×${rt.canvas.height}`,
      film?`Film · ${filmFPS} FPS target · ${filmMs.toFixed(2)} ms budget`:qName,
      film&&(rt.compact||rt.software)?'Limited to High':null,
      film?`${rt.optics.samples||1}× · ${rt.optics.history?'TAA':'No TAA'} · ${rt.native||rt.optics.wide?'HDR':'SDR'}`:null,
      rt.rays?.active?'Ray Tracing On':'Ray Tracing Off',
      p.otel?.enabled?`OTel (${p.otel.spans.length}s/${p.otel.logs.length}l)`:null,
      rt.software?'Software GPU':null,
    ].filter(Boolean);
    els.meta.style.whiteSpace=film?'normal':'';
    els.meta.textContent=meta.join(' · ');

    const badge=p.diagnose(now,pacing.avg,pacing.p95);
    els.badge.textContent=badge.text;
    els.badge.className='ph-badge'+(badge.cls?' '+badge.cls:'');

    if(this.mode==='compact')return;

    const budget=film?filmMs:16.67;
    // 1. GPU Render meter
    if(p.hasGpuSample){
      const gMs=p.emaGpu.total;
      const pct=Math.round(gMs/budget*100);
      els.mGpu.textContent=`${fmtMs(gMs)} ms (${pct}% of ${film?filmFPS:60}fps)`;
      els.bGpu.style.width=Math.min(100,pct)+'%';
      els.bGpu.style.background=gMs>budget?'#fb7185':gMs>budget*.75?'#fbbf24':'#38bdf8';
    }else{
      els.mGpu.textContent=p.gpu.supported?'Measuring…':'Timer unavailable';
      els.bGpu.style.width='0%';
    }

    // 2. Game CPU meter
    const cMs=p.emaCpu.total;
    const cPct=Math.min(100,Math.round(cMs/budget*100));
    els.mCpu.textContent=`${fmtMs(cMs)} ms (Sim ${fmtMs(p.emaCpu.sim)} · Draw ${fmtMs(p.emaCpu.render)})`;
    els.bCpu.style.width=cPct+'%';
    els.bCpu.style.background=cMs>(film?budget:14)?'#fb7185':cMs>(film?budget*.75:9)?'#fbbf24':'#34d399';

    // 2b. Tick & Latency meter
    const tMs=p.emaTickMs,tHz=Math.round(p.tickHz()),latMs=p.emaLatencyMs,jit=p.emaFpsJitter;
    const netPart=p.netLatencyMs!=null?` · Net ${Math.round(p.netLatencyMs)}ms`:'';
    els.mTick.textContent=`Tick ${fmtMs(tMs)}ms (${tHz}Hz) · Lat ${fmtMs(latMs)}ms (±${jit.toFixed(0)})${netPart}`;
    const latPct=Math.min(100,Math.round(latMs/33.33*100));
    els.bTick.style.width=latPct+'%';
    els.bTick.style.background=latMs>(film?50:33.3)||jit>=12?'#fb7185':latMs>(film?35:20)||jit>=6?'#fbbf24':'#60a5fa';

    // 3. Shaders & Uploads meter
    const recentUp=p.recentUploadInfo&&now-p.recentUploadInfo.time<4000?p.recentUploadInfo:null;
    const progs=rt.renderer.info.programs?.length||0;
    if(recentUp){
      els.mUp.textContent=`${fmtBytes(recentUp.bytes)} ${recentUp.label} (${fmtMs(recentUp.ms)} ms)`;
      els.bUp.style.width=Math.min(100,Math.max(15,Math.round(recentUp.ms/budget*100)))+'%';
      els.bUp.style.background='#c084fc';
    }else{
      els.mUp.textContent=p.gl?`Idle · ${progs} shaders ready`:'Unavailable';
      els.bUp.style.width=Math.min(100,Math.round(p.emaUploadMs/budget*100))+'%';
      els.bUp.style.background='#e879f9';
    }

    // 4. Scene Complexity meter
    const info=rt.renderer.info;
    const tris=info.render.triangles,calls=info.render.calls;
    els.mScene.textContent=`${fmtCount(tris)} tris · ${calls} draws`;
    const triPct=Math.min(100,Math.round(tris/750000*100));
    els.bScene.style.width=triPct+'%';
    els.bScene.style.background=tris>600000?'#fb7185':tris>420000?'#fbbf24':'#4ade80';

    this.renderSpikes(now);

    // Optional Details drawer (only updated when open)
    if(this.detailsOpen){
      if(p.gpu.supported&&p.hasGpuSample&&p.hasGpuPerPass){
        els.gpuTitle.textContent='GPU Passes';
        els.gpuTotal.textContent=`${fmtMs(p.emaGpu.total)} ms`;
        for(const d of PASS_DEFS)els.passVal[d.id].textContent=`${fmtMs(p.emaGpu[d.id])} ms`;
      }else{
        els.gpuTitle.textContent='Passes (Tris · Draws)';
        els.gpuTotal.textContent=p.hasGpuSample?`${fmtMs(p.emaGpu.total)} ms GPU`:`${calls} draws`;
        for(const d of PASS_DEFS){
          const tc=p.passTris[d.id],dc=p.passCalls[d.id];
          els.passVal[d.id].textContent=dc?`${fmtCount(tc)} · ${dc}dc`:'—';
        }
      }
      els.cpuTotal.textContent=`${fmtMs(cMs)} ms`;
      for(const c of CPU_DEFS)els.cpuVal[c.id].textContent=`${fmtMs(p.emaCpu[c.id])} ms`;

      const st=p.streamSummary();
      els.stream.textContent=st.active
        ?`${st.buildings} bldg · ${st.trees} tree · ${st.ground} ground (${st.pendingJobs} queued)`
        :(rt.interior?'Indoors':'—');

      const rs=rt.rays?.stats;
      if(rt.rays?.active&&rs){
        const limit=[24000,51000,86000][rt.compact?0:rt.q];
        const triCount=rs.triangles??rs.tris??rs.count??0;
        els.bvh.textContent=`${fmtCount(triCount)}/${fmtCount(limit)} tris · ${fmtBytes(rs.textureBytes||0)}`;
      }else{
        els.bvh.textContent=rt.rays?.enabled?'Warming…':'Off';
      }

      const cStats=p.compile;
      els.shaders.textContent=!p.gl?'Unavailable':`${progs} active · ${cStats?.totalLinks||0} linked (${fmtMs(cStats?.totalMs||0)} ms)`;
      const heap=performance.memory?` · ${Math.round(performance.memory.usedJSHeapSize/1048576)} MB JS`:'';
      els.mem.textContent=!info.memory?`Unavailable${heap}`:`${info.memory.geometries} meshes · ${info.memory.textures} tex${heap}`;
    }
  }

  renderSpikes(now){
    const box=this.els?.spikes;
    if(!box)return;
    const p=this.probe;
    if(this.els.spikeTitle){
      const n=p.sessionSpikes.length;
      this.els.spikeTitle.textContent=p.autoLog&&!p.sessionFlushDisabled&&n
        ?`Recent Glitches (${n} logged)`
        :'Recent Glitches & Stutters';
    }
    const list=p.spikes;
    if(!list.length){
      box.innerHTML='<span class="ph-dim">No events recorded</span>';
      return;
    }
    box.innerHTML=list.slice(0,4).map(s=>{
      const ageSec=Math.max(0,Math.round((now-s.time)/1000));
      const age=ageSec<60?`${ageSec}s ago`:`${Math.floor(ageSec/60)}m ago`;
      return `<div class="ph-spike">
        <div class="ph-spike-top">
          <span><span class="ph-tag ${s.tag}">${s.title}</span><strong class="ph-mono">${fmtMs(s.dt)} ms</strong></span>
          <span class="ph-dim">${age}</span>
        </div>
        <div class="ph-spike-sub">${s.detail}</div>
      </div>`;
    }).join('');
  }

  toggleInspect(){
    this.inspectOpen=!this.inspectOpen;
    this.els.inspectBtn.setAttribute('aria-pressed',String(this.inspectOpen));
    this.els.inspect.hidden=!this.inspectOpen;
    if(!this.inspectOpen)return;
    const res=this.probe.inspectView(5);
    if(!res.top.length){
      this.els.inspect.innerHTML='<span class="ph-dim">No visible objects in view</span>';
      return;
    }
    this.els.inspect.innerHTML=`<div class="ph-sec-head"><span>Heaviest in current view</span><span class="ph-sec-val ph-mono">${fmtCount(res.totalVisibleTris)} tris</span></div>`+
      res.top.map(g=>`
        <div class="ph-insp-row">
          <div class="ph-kv">
            <span class="ph-k">${g.label}</span>
            <span class="ph-v ph-mono">${fmtCount(g.tris)} (${g.sharePct}%) · ${g.calls} draws</span>
          </div>
          <div class="ph-track ph-track-sm"><i style="width:${g.sharePct}%;background:#38bdf8"></i></div>
        </div>`).join('');
    if(this.els.body)this.els.body.scrollTop=this.els.body.scrollHeight;
  }

  toggleDetails(){
    this.detailsOpen=!this.detailsOpen;
    this.els.detailsBtn.setAttribute('aria-pressed',String(this.detailsOpen));
    this.els.details.hidden=!this.detailsOpen;
    if(this.detailsOpen){
      this.updateText(performance.now());
      if(this.els.body)this.els.body.scrollTop=this.els.body.scrollHeight;
    }
  }

  toggleRecord(){
    const p=this.probe,btn=this.els?.recordBtn;
    if(!p.capture){
      p.startCapture('HUD Profile');
      if(btn){btn.textContent='Stop';btn.setAttribute('aria-pressed','true')}
      this.flashStatus('Recording…');
      return;
    }
    const cap=p.stopCapture({includeFrames:true,inspect:true});
    if(btn){btn.textContent='Record';btn.setAttribute('aria-pressed','false')}
    const trace=p.exportChromeTrace(cap);
    const json=JSON.stringify(trace);
    try{
      const blob=new Blob([json],{type:'application/json'});
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;a.download=`madverse-trace-${Date.now()}.json`;
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),15000);
      this.flashStatus(`Saved ${cap?.frames?.length||0}f`);
    }catch{
      console.log('[Madverse PerfTrace]',trace);
      this.flashStatus('Logged');
    }
  }

  async copyOtel(){
    const payload=this.probe.otel.export();
    const text=JSON.stringify(payload,null,2);
    try{
      await navigator.clipboard.writeText(text);
      this.flashStatus(`OTel ${payload.stats.spans}s/${payload.stats.logs}l`);
    }catch{
      console.log('[Madverse OTel]',payload);
      this.flashStatus('Logged OTel');
    }
  }

  async copyJson(){
    const text=JSON.stringify(this.probe.snapshot(),null,2);
    try{
      await navigator.clipboard.writeText(text);
      this.flashStatus('Copied');
    }catch{
      console.log('[Madverse PerfHUD]',text);
      this.flashStatus('Logged');
    }
  }
  flashStatus(msg){
    if(!this.els?.status)return;
    this.els.status.textContent=msg;
    clearTimeout(this.statusTimer);
    this.statusTimer=setTimeout(()=>{if(this.els?.status)this.els.status.textContent=''},1800);
  }
}
