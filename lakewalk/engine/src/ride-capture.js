// Opt-in diagnostic for real browsers. Never wait for the graphics queue.
// A sample is the time between successive draws, not a presentation fence.
const round=x=>Math.round(100*x)/100;
export function summarize(frames){
  if(!frames.length)return null;
  const sorted=frames.map(f=>f.ms).sort((a,b)=>a-b);
  const pick=p=>sorted[Math.ceil(p*sorted.length)-1];
  const elapsed=sorted.reduce((a,b)=>a+b,0);
  return {count:frames.length,fps:round(frames.length*1000/elapsed),
    p50:round(pick(.5)),p95:round(pick(.95)),p99:round(pick(.99)),
    over20:sorted.filter(ms=>ms>20).length,max:round(pick(1))}
}

export function beginRideProfile(game,build,requested,start){
  const {native,canvas}=game;
  const backend=native?'webgpu':'webgl2';
  const issues=new Set(),frames=[],queries=[];
  const driver=native?.adapter;
  const adapter=[driver?.vendor,driver?.architecture,driver?.description].filter(Boolean).join(' ');
  if(game.software||driver?.isFallbackAdapter||/swiftshader|llvmpipe|software/i.test(adapter))issues.add('software');
  if(backend!==requested)issues.add('backend fallback');
  const width=canvas.width,height=canvas.height,dpr=devicePixelRatio;
  const stage=game.optics.image;
  const scene=[stage?.width,stage?.height];
  const viewport=[innerWidth,innerHeight];
  const match=()=>canvas.width===width&&canvas.height===height&&
    width===Math.round(innerWidth*devicePixelRatio)&&height===Math.round(innerHeight*devicePixelRatio)&&
    game.optics.image?.width===width&&game.optics.image?.height===height;
  if(!match()||game.q!==2)issues.add('resolution or quality');
  const mark=phase=>performance.mark('Madison/'+build+'/'+backend+'/'+phase);
  mark('warmup');
  let begin,last,previous,closed=false,late=false;
  return {
    // Start after a real warm-up draw and base camera motion on wall time.
    seconds(now){return begin===undefined?0:Math.min(15,(now-begin)/1000)},
    draw(now,encode,blocked){
      if(closed)return;
      if(!match()||devicePixelRatio!==dpr||game.q!==2)issues.add('resolution or quality');
      const sample=native?.timer?.latest;
      if(begin===undefined){
        if(now-start>=3000){
          begin=last=now;previous=sample;mark('ride')
        }
        return
      }
      const t=now-begin;
      if(!late&&t>=10000){mark('last5s');late=true}
      const info=game.renderer.info.render;
      frames.push({t:round(t),ms:now-last,renderMs:round(encode),blocked,
        draws:info.calls,triangles:info.triangles});
      if(sample&&previous!==sample){
        queries.push({observedAt:round(t),...sample});previous=sample
      }
      last=now
    },
    finish(reason){
      if(closed)return;
      closed=true;mark(reason||'end');
      if(reason)issues.add(reason);
      if(native?.errors.length)issues.add('WebGPU errors');
      if(frames.length<120)issues.add('fewer than 120 frames');
      const duration=frames.at(-1)?.t||0;
      if(duration<15000||duration>15500)issues.add('incomplete or stalled');
      const result={build,route:'alumni-15s',requested,backend,adapter,viewport,dpr,
        canvas:[width,height],scene,quality:game.q,weather:game.settings.weather,
        hour:game.settings.hour,issues:[...issues],timestampQueries:!!native?.timer,
        epochMs:begin===undefined?null:Math.round(performance.timeOrigin+begin),
        all:summarize(frames),first:summarize(frames.filter(f=>f.t<=5000)),
        last:summarize(frames.filter(f=>f.t>10000)),queries,frames};
      return result
    }
  }
}

export function showRide(result){
  if(!result)return;
  const card=document.createElement('section');
  card.id='ride-result';
  card.style.cssText='position:fixed;z-index:1000;bottom:max(16px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(92vw,380px);box-sizing:border-box;padding:16px;border-radius:18px;background:#201b18f5;color:#fff;font:14px/1.45 system-ui;box-shadow:0 4px 30px #0006;pointer-events:auto';
  const text=document.createElement('div');
  text.style.whiteSpace='pre-line';
  const {all,first,last,issues,queries,backend,build,scene}=result;
  text.textContent=[
    'Alumni Way · '+build+' · '+backend+' · '+scene.join(' × '),
    issues.length?'Check run · '+issues.join(', '):'15 s ride complete',
    all?all.fps+' FPS · P95 '+all.p95+' ms · '+all.over20+' frames > 20 ms':'No samples',
    'First / last 5 s · '+(first?.fps??'—')+' / '+(last?.fps??'—')+' FPS',
    queries.length?'GPU timestamps · '+queries.length+' samples':'GPU timestamps unavailable'
  ].join('\n');
  card.append(text);
  const json=JSON.stringify(result);
  const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
  const close=()=>{card.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)};
  for(const [label,action] of [
    ['Save JSON',null],
    ['Copy',async event=>{
      const button=event.currentTarget;
      try{await navigator.clipboard.writeText(json);button.textContent='Copied'}
      catch{
        let area=card.querySelector('textarea');
        if(!area){
          area=document.createElement('textarea');area.readOnly=true;area.value=json;
          area.style.cssText='display:block;width:100%;height:70px;margin-top:10px;font-size:16px';
          card.append(area)
        }
        area.focus();area.select()
      }
    }],
    ['Replay',()=>location.reload()],
    ['Close',close]
  ]){
    const button=document.createElement(action?'button':'a');
    button.textContent=label;
    if(action)button.onclick=action;
    else{
      button.href=url;button.download='madison-'+build+'-'+backend+'-'+Date.now()+'.json'
    }
    button.style.cssText='display:inline-block;vertical-align:middle;text-decoration:none;background:#f6e5c7;color:#261b12;border:0;border-radius:16px;padding:9px 10px;font:600 13px system-ui;margin:12px 6px 0 0';
    card.append(button)
  }
  document.getElementById('ride-result')?.remove();
  document.body.append(card)
}
