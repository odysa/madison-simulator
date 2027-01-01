// Optional Chromium sampler for slow CPU replay updates. Time deltas and
// blink.user_timing timestamps use the same monotonic clock (microseconds).
// Count actual samples only. Never attribute an unsampled interval to the
// next JS function that happened to run.
export async function startSampler(page){
  const session=await page.context().newCDPSession(page);
  await session.send('Profiler.enable');
  await session.send('Profiler.setSamplingInterval',{interval:500});
  await session.send('Profiler.start');
  return async()=>{
    const {profile}=await session.send('Profiler.stop');
    await session.detach();
    return profile
  }
}

function name({url,functionName}){
  // Keep script names and functions only. Do not save the browser profile.
  if(url.startsWith('wasm:'))return '(wasm)';
  const file=url.split('?')[0].split('/').at(-1);
  return [file,functionName].filter(Boolean).join(' ')||'(anonymous)'
}

export function slowSamples(trace,{key,scenarios},profile){
  const {startTime,endTime,nodes,samples,timeDeltas}=profile;
  if(!samples?.length||samples.length!==timeDeltas?.length||
    !Number.isFinite(startTime)||!Number.isFinite(endTime)||endTime<=startTime)throw Error('Missing CPU profile samples');
  const marks=new Map();
  for(const e of trace.traceEvents){
    if(e.ph==='I'&&e.name.startsWith('madverse/'))marks.set(e.name,e.ts)
  }
  const frames=new Map(nodes.map(n=>[n.id,name(n.callFrame)]));
  const intervals=[];
  for(const group of scenarios){
    group.slow=[];
    for(const [index,value] of group.samples[key].entries()){
      const suffix='/'+group.id+'/'+key+'/'+index;
      const a=marks.get('madverse/start'+suffix),b=marks.get('madverse/end'+suffix);
      if(!(startTime<=a&&a<=b&&b<=endTime))throw Error('Out-of-range profile timestamps '+suffix);
      if(value>50)intervals.push({group,index,a,b})
    }
  }
  intervals.sort((a,b)=>a.a-b.a);
  let clock=startTime;
  const times=timeDeltas.map((delta,i)=>{
    clock+=delta;
    if(!Number.isFinite(clock)||!frames.has(samples[i]))throw Error('Invalid CPU sample '+i);
    return {ts:clock,label:frames.get(samples[i])}
  });
  // Chromium occasionally delivers neighboring samples out of time order.
  times.sort((a,b)=>a.ts-b.ts);
  let i=0,last=startTime;
  for(const {group,index,a,b} of intervals){
    if(a<last)throw Error('Overlapping CPU profiles');
    last=b;
    while(i<times.length&&times[i].ts<a)i++;
    const counts=new Map(),start=i;
    let prev=a,gap=0;
    while(i<times.length&&times[i].ts<b){
      const {label,ts}=times[i++];
      counts.set(label,(counts.get(label)||0)+1);
      gap=Math.max(gap,ts-prev);
      prev=ts
    }
    gap=Math.max(gap,b-prev);
    group.slow.push({index,hits:i-start,maxGapMs:gap/1000,
      top:[...counts].sort((a,b)=>b[1]-a[1]).slice(0,8)})
  }
}
