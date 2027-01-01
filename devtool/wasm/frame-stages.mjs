// Optional timing for the frame and campus CPU replays. A matched pair of
// marks measures the renderer thread only. Nested work (including GC)
// stays in the enclosing pass. Other CPU includes all unwrapped stages.
export function instrumentFrame(campus=false){
  const {game:g}=window.tour;
  const hooks=campus?[
    ['stream',g.stream,'step'],['life',g.life,'update'],['landscape',g.landscape,'update'],
    ['curbs',g.roads,'update'],['world',g.optics,'render']
  ]:g.native?
    [['stream',g.stream,'step'],['shadows',g.renderer,'shadows'],['world',g.renderer,'world'],['finish',g.native,'finish']]:
    [['stream',g.stream,'step'],['shadows',g.light,'updateShadow'],['mirror',g.weather,'reflect'],['world',g.optics,'render']];
  const active={suffix:null};
  window.frameDiagnostic=active;
  for(const [name,owner,key] of hooks){
    const method=owner[key];
    if(typeof method!=='function')throw Error('Missing pass '+name);
    owner[key]=function(...args){
      const path=active.suffix;
      if(!path)return method.apply(this,args);
      const id='/'+name+path;
      performance.mark('madverse/pass/start'+id);
      try{return method.apply(this,args)}
      finally{performance.mark('madverse/pass/end'+id)}
    }
  }
  return hooks.map(([name])=>name)
}

export function measureFrameStages(trace,run,passes){
  const marks=new Map(),events=[];
  for(const e of trace.traceEvents){
    if(e.ph==='I'&&e.name.startsWith('madverse/')){
      if(marks.has(e.name))throw Error('Duplicate mark '+e.name);
      marks.set(e.name,e)
    }else if(e.ph==='X'&&e.dur>0&&/^(?:MajorGC|MinorGC|V8\.GC|V8\.Garbage)/.test(e.name)){
      events.push(e)
    }
  }
  events.sort((a,b)=>a.ts-b.ts);
  const {key}=run;
  for(const group of run.scenarios){
    group.phases=group.samples[key].map((_,i)=>{
      const suffix='/'+group.id+'/'+key+'/'+i;
      const a=marks.get('madverse/start'+suffix),b=marks.get('madverse/end'+suffix);
      const current=e=>e?.pid===a.pid&&e.tid===a.tid;
      const cpu={},wall={};
      let other=b.tts-a.tts;
      for(const pass of passes){
        const name='/'+pass+suffix;
        const first=marks.get('madverse/pass/start'+name),last=marks.get('madverse/pass/end'+name);
        if(!current(first)||!current(last)||!(last.tts>=first.tts&&first.tts>=a.tts&&last.tts<=b.tts))
          throw Error('Missing or out-of-range pass '+name);
        cpu[pass]=(last.tts-first.tts)/1000;
        wall[pass]=(last.ts-first.ts)/1000;
        other-=last.tts-first.tts
      }
      if(other<0)throw Error('Overlapping passes at '+suffix);
      cpu.other=other/1000;
      // Count the union of recorded main-thread GC intervals. This is
      // elapsed overlap, never an extra component of the measured CPU.
      let end=a.ts,gc=0;
      for(const e of events){
        if(e.ts>=b.ts)break;
        if(!current(e)||e.ts+e.dur<=end)continue;
        const to=Math.min(e.ts+e.dur,b.ts);
        gc+=to-Math.max(end,e.ts);end=to
      }
      return {cpu,wall,gcOverlapMs:gc/1000}
    })
  }
}
