// Runtime extensions scoped to the existing lab. No eval or arbitrary property writes.
const skies=['sunny','clear','overcast','mist','drizzle','rain','flurries','snow'];
const usage=['sweep 6 hd · sweep -6 · pan 20 · stop (walk only)','glass r18c21/W r20c25/N · panes 0','go r19c37/S  ·  turn 90  ·  here','time 18.5  ·  weather rain  ·  bloom on|off','day  ·  night  ·  rain  ·  snow  ·  reset','view 11  ·  gain 2  ·  final  ·  step','freeze  ·  resume  ·  stop  ·  channels','save A  ·  load A  ·  save B  ·  load B','stats  ·  near  ·  report  ·  help','Alt J / backquote · console    Alt F · freeze','Alt [ ] · jump    ↑ ↓ · command history'].join('\n');
const slots=new Map(),history=[],events=[],timings=[];
let settings={},lastFrame=0,historyPos=0,installed=false;
const round=n=>Math.round(n*100)/100;
function note(event){events.push({time:new Date().toISOString(),event});if(events.length>30)events.shift()}
function writable(){if(busy)throw Error('Jump in progress');return ready()}
function resetTiming(){timings.length=0;lastFrame=0}
function install(g){
 if(installed)return;
 installed=true;
 if(typeof g.render!=='function')return;
 const render=g.render;
 g.render=function(...args){
  // Only override the settings during synchronous rendering. The shared
  // game menu, save data and other page keep their original values.
  const now=performance.now(),running=!lab().hold&&!document.hidden&&!root.hidden&&!busy;
  if(running&&lastFrame&&now>lastFrame){timings.push(now-lastFrame);if(timings.length>120)timings.shift()}
  lastFrame=running?now:0;
  if(!Object.keys(settings).length||root.hidden)return render.apply(this,args);
  const prev=this.settings;
  this.settings={...prev,...settings};
  try{return render.apply(this,args)}finally{this.settings=prev}
 }
}
function sceneInfo(){
 const [l,g]=ready(),s={...g.settings,...settings};
 return {clock:s.clock,hour:g.light?.u?.dayHour?.value??s.hour,weather:s.weather,bloom:s.bloom,quality:s.quality,ev:g.photometry?.cameraEV??null,gain:l.gain,override:{...settings}}
}
function lights(patch,replace=false,repaint=true){
 const [l,g]=writable(),next=replace?{}:{...settings};
 for(const k of Object.keys(patch))if(!['hour','weather','bloom','clock'].includes(k))throw Error('Unsupported lighting option');
 if('hour' in patch){next.hour=finite(patch.hour,0,23.99);next.clock='manual'}
 if('weather' in patch){
  if(!skies.includes(patch.weather))throw Error('Weather: '+skies.join(', '));
  next.weather=patch.weather
 }
 if('bloom' in patch){
  if(typeof patch.bloom!=='boolean')throw Error('Use bloom on or bloom off');
  next.bloom=patch.bloom
 }
 settings=next;
 g.climate=null;g.weatherTime=undefined;g.force=true;resetTiming();
 if(repaint){l.change(l.mode);check(g)}
 const s=sceneInfo();
 el('#envstate').textContent=Object.keys(settings).length?('Hour '+round(settings.hour??s.hour)+' · '+s.weather+' · bloom '+(s.bloom?'on':'off')):'Game settings · no overrides';
 if(settings.hour!==undefined)el('#hour').value=String(settings.hour);
 if(settings.weather)el('#sky').value=settings.weather;
 return el('#envstate').textContent
}
function stepFrame(){
 const [l,g]=writable();freeze(true);
 g.render(1/60,{force:true});check(g);
 return 'Frozen · rendered one 1/60 s animation step · frame '+g.frame
}
function stats(){
 const [l,g]=ready(),canvas=g.canvas||g.renderer.domElement;
 const v=timings.slice().sort((a,b)=>a-b),p=q=>v.length?round(v[Math.ceil(q*v.length)-1]):null;
 return {backend:g.native?'WebGPU':'WebGL 2',resolution:canvas?[canvas.width,canvas.height]:null,frame:g.frame,draws:g.renderer.info?.render?.calls??null,triangles:g.renderer.info?.render?.triangles??null,animation:l.hold?'frozen':'live',frameIntervals:v.length,medianMs:p(.5),p95Ms:p(.95),softwareHint:g.software??null}
}
function near(){
 const [,g]=ready(),{x,z}=g.state,w=g.world;
 const d=(u,v)=>Math.hypot(x-u,z-v);
 let building=null,tree=null;
 for(const b of w.buildings||[]){
  if(Number.isFinite(b.r)&&d(b.x,b.z)>b.r+(building?.distance??Infinity))continue;
  for(const ring of b[6]||[])for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
   const a=ring[j],b0=ring[j+1],u=ring[i]-a,v=ring[i+1]-b0;
   const t=Math.max(0,Math.min(1,((x-a)*u+(z-b0)*v)/(u*u+v*v||1)));
   const distance=d(a+t*u,b0+t*v);
   if(!building||distance<building.distance)building={id:b[0],name:b[1]||b[2],distance}
  }
 }
 for(const t of w.trees||[]){const distance=d(t[0],t[1]);if(!tree||distance<tree.distance)tree={id:t.id,x:t[0],z:t[1],distance}}
 for(const t of [building,tree])if(t)t.distance=round(t.distance);
 return {ground:w.floor?round(w.floor(x,z)):null,nearestWall:building,nearestTree:tree}
}
function save(slot){
 const [l]=writable();if(!['A','B'].includes(slot))throw Error('Choose A or B');
 const n=pos();slots.set(slot,{pose:here(),view:n.view,frozen:n.frozen,gain:l.gain,fix:l.fix,overrides:{...settings}});
 return 'Saved '+slot+' · '+here()
}
async function load(slot){
 const [l]=writable(),b=slots.get(slot);if(!b)throw Error('No saved view in '+slot);
 const previous={...settings},gain=l.gain,fix=l.fix;
 try{
  lights(b.overrides,true,false);l.gain=b.gain;l.fix=b.fix;
  return await go(b.pose,{view:b.view,freeze:b.frozen})
 }catch(e){
  l.gain=gain;l.fix=fix;settings=previous;
  if(!fault)lights(previous,true);
  throw e
 }
}
function report(){
 return {build:'V22 lab',captured:new Date().toISOString(),pose:pos(),scene:sceneInfo(),frames:stats(),nearby:near(),events:events.slice()}
}
function exportReport(data=report()){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 a.href=url;a.download='madison-frame-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
 return 'Saved a local frame report'
}
// Raw channels are copied in the same task as replay, before presentation.
// Report pixel counts, never infer a material defect from the ratio alone.
let glassRows=[],scanning=false;
async function glassCheck(keys){
 const [l,g]=writable();
 if(scanning||!keys.length||keys.length>300)throw Error('Choose 1–300 locations');
 for(const key of keys)target(key);
 modeId(l,62);modeId(l,60);
 const probe=document.createElement('canvas'),ctx=probe.getContext('2d',{willReadFrequently:true});
 if(!ctx)throw Error('No diagnostic canvas');
 const prev=l.mode,was=l.hold,ticket=++seq;
 const read=id=>{
  l.change(id);check(g);
  if(g.canvas.width!==probe.width||g.canvas.height!==probe.height)throw Error('Resolution changed');
  ctx.drawImage(g.canvas,0,0);
  return ctx.getImageData(0,0,probe.width,probe.height).data
 };
 scanning=true;glassRows=[];
 try{
  for(const key of keys){
   if(ticket!==seq||document.hidden)break;
   const n=await go(key,{freeze:true,view:0});
   const w=probe.width=g.canvas.width,h=probe.height=g.canvas.height;
   const mask=read(62),detail=read(60);
   const stride=w*4;
   let inner=0,nonzero=0,peak=0,lit=0;
   for(let y=1;y<h-1;y++)for(let x=1,i=y*stride+4;x<w-1;x++,i+=4){
    if(detail[i]>5)lit++;
    if(mask[i]<250||mask[i-4]<250||mask[i+4]<250||mask[i-stride]<250||mask[i+stride]<250)continue;
    inner++;if(detail[i]>5)nonzero++;peak=Math.max(peak,detail[i])
   }
   glassRows.push([key,inner,nonzero,peak,lit,w,h,n.backend]);
   status('Glass '+glassRows.length+' / '+keys.length+' · '+key);
   await new Promise(resolve=>requestAnimationFrame(resolve))
  }
  return 'Glass '+glassRows.length+' / '+keys.length+' · use panes 0 for results'
 }finally{
  scanning=false;l.hold=true;
  try{if(!fault)l.change(prev)}finally{l.hold=was;l.refresh?.();el('#hold').textContent=was?'Resume':'Freeze'}
 }
}
// Track runs of 1–6 very dark samples bounded by bright frames. The
// horizontal extent helps distinguish isolated noise from larger flashes.
function makeProbe(g,hd){
 const c=document.createElement('canvas');
 const scale=hd?Math.min(1,1920/g.canvas.width,1080/g.canvas.height):1;
 const w=c.width=hd?Math.round(g.canvas.width*scale):160,h=c.height=hd?Math.round(g.canvas.height*scale):90;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 const ages=new Uint8Array(w*h),maxByLength=[0,0,0,0,0,0];
 let maxRun=0,probed=0,invalid=false,peakAll=0;
 return {
  sample(){
   if(!ctx||invalid)return;
   try{
    ctx.drawImage(g.canvas,0,0,w,h);
    const data=ctx.getImageData(0,0,w,h).data,counts=[0,0,0,0,0,0];
    let lit=0,run=0;
    for(let i=0,j=0;i<ages.length;i++,j+=4){
     const y=(data[j]+2*data[j+1]+data[j+2])>>2,a=ages[i];
     if(y>20)lit++;
     if(i%w===0)run=0;
     if(y>72&&a>=2){counts[a-2]++;maxRun=Math.max(maxRun,++run)}else run=0;
     ages[i]=y>72?1:y<24&&a>0&&a<7?a+1:0
    }
    if(lit<100){invalid=true;return}
    for(let k=0;k<6;k++)maxByLength[k]=Math.max(maxByLength[k],counts[k]);
    peakAll=Math.max(peakAll,counts.reduce((a,b)=>a+b));probed++
   }catch{invalid=true}
  },
  result(){
   const valid=!invalid&&probed>=3;
   return {samples:probed,probe:[w,h],peakDarkReturn:valid?maxByLength[0]:null,
    peakByDuration:valid?maxByLength:null,peakAll:valid?peakAll:null,longestRow:valid?maxRun:null}
  }
 }
}
// Drive the normal player and stream. Never teleport between samples.
let cancelSweep;
async function sweep(arg,hd=false,pan=false){
 const limit=pan?90:14;
 const meters=finite(arg,-limit,limit),[l,g]=writable(),p=g.player;
 if(Math.abs(meters)<.5)throw Error(pan?'Use pan ±0.5 to 90 degrees':'Use sweep 0.5 to 14 metres, negative for reverse');
 if(l.hold||g.state.mode!=='walk'||!p?.keys||p.keys.size||p.goal||p.chair||document.hidden)throw Error('Stand still in a live outdoor walking view');
 const key=meters>0?'KeyW':'KeyS',start=pos(),render=g.render,tick=p.tick,hadTick=Object.hasOwn(p,'tick');
 const probe=makeProbe(g,hd);
 let turned=0;
 const tiles=new Set();
 let frames=0,transitions=0,stopped=false;
 const distance=()=>pan?Math.abs(turned):Math.hypot(g.state.x-start.x,g.state.z-start.z);
 const cancel=()=>{stopped=true};
 const valid=()=>!stopped&&!l.hold&&!document.hidden&&!g.interior&&g.state.mode==='walk'&&!p.keys.size&&!g.friends?.room&&!g.network?.connected;
 const sample=()=>{
  frames++;
  let activeFade=false;
  for(const id of g.stream?.fades?.pending?.keys()||[])if(String(id).startsWith('t')){tiles.add(id);activeFade=true}
  if(activeFade)transitions++;
  probe.sample()
 };
 busy=true;cancelSweep=cancel;status((pan?'Turning '+meters+'°':'Walking '+meters+' m')+' · Stop to cancel');
 const deadline=performance.now()+12000;
 try{
  p.tick=function(...args){
   if(!valid()||distance()>=Math.abs(meters)||performance.now()>deadline)return tick.apply(this,args);
   if(pan){
    turned+=Math.sign(meters)*Math.min(.35,Math.abs(meters-turned));
    g.state.yaw=(start.yaw+turned+360)%360;
    return tick.apply(this,args)
   }
   this.keys.add(key);
   try{return tick.apply(this,args)}finally{this.keys.delete(key)}
  };
  g.render=function(...args){const result=render.apply(this,args);if(valid())sample();return result};
  while(valid()&&distance()<Math.abs(meters)&&performance.now()<deadline){
   await new Promise(resolve=>requestAnimationFrame(resolve));check(g);ready();
  }
  return {...(pan?{degrees:round(turned)}:{metres:round(distance())}),completed:distance()>=Math.abs(meters),frames,fadeFrames:transitions,treeCells:[...tiles],...probe.result()};
 }finally{
  if(hadTick)p.tick=tick;else delete p.tick;
  g.render=render;busy=false;cancelSweep=undefined;
  if(!p.keys.size&&g.state.mode==='walk'&&!g.interior)p.stop();
  resetTiming()
 }
}
async function command(line){
 const text=String(line).trim();
 if(!text||text.length>(/^glass\s/i.test(text)?4096:160))throw Error('Enter a command or help');
 const [op,...args]=text.split(/\s+/),name=op.toLowerCase(),arg=args.join(' ');
 if(name==='help')return usage;
 if(name==='panes'){
  const offset=finite(arg||0,0,300);
  if(!Number.isInteger(offset))throw Error('Use a whole row number');
  return JSON.stringify(glassRows.slice(offset,offset+50))
 }
 if(scanning&&name!=='stop')throw Error('Glass check in progress');
 if(name==='glass')return glassCheck(args);
 if(name==='sweep')return args.length===2&&args[1]==='hd'?sweep(args[0],true):sweep(arg);
 if(name==='pan')return sweep(arg,true,true);
 if(name==='stop'){cancelSweep?.();seq++;return 'Queue stopped after current position'}
 if(name==='go')return go(arg);
 if(name==='load')return load(arg.toUpperCase());
 const [l,g]=writable();
 switch(name){
 case 'here':return pos();
 case 'channels':return l.available.join(' · ');
 case 'turn':{const n=pos();return go({...n,yaw:((n.yaw+finite(arg,-360,360))%360+360)%360})}
 case 'time':return lights({hour:arg});
 case 'weather':return lights({weather:arg});
 case 'bloom':if(!['on','off'].includes(arg))throw Error('Use bloom on or bloom off');return lights({bloom:arg==='on'});
 case 'day':return lights({hour:9,weather:'sunny'});
 case 'night':return lights({hour:22,weather:'clear'});
 case 'rain':case 'snow':return lights({weather:name});
 case 'reset':return lights({},true);
 case 'view':case 'final':{const id=view(name==='final'?0:arg);check(g);return 'Channel '+id}
 case 'gain':{const gain=finite(arg,.0625,16);if(![.0625,.25,.5,1,2,4,16].includes(gain))throw Error('Choose a listed display gain');l.gain=gain;l.change(l.mode);return 'Gain ×'+gain}
 case 'freeze':case 'resume':return freeze(name==='freeze')?'Frozen':'Live';
 case 'step':return stepFrame();
 case 'save':return save(arg.toUpperCase());
 case 'near':return near();
 case 'stats':return stats();
 case 'report':return exportReport();
 default:throw Error('Unknown command. Type help.')
 }
}
function showResult(value){status(typeof value==='string'?value:JSON.stringify(value,null,2))}
function execute(line){return run(async()=>showResult(await command(line)))}
const input=el('#command');
el('#helptext').textContent=usage;
for(const sky of skies)el('#sky').add(new Option(sky,sky));
el('#command').onkeydown=e=>{
 if(!['ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();historyPos=Math.min(history.length,Math.max(0,historyPos+(e.key==='ArrowUp'?-1:1)));input.value=history[historyPos]||''
};
el('#console').onsubmit=e=>{
 e.preventDefault();const line=input.value.trim();if(!line)return;
 history.push(line);if(history.length>40)history.shift();historyPos=history.length;input.value='';execute(line)
};
el('#lighting').onsubmit=e=>{e.preventDefault();run(()=>showResult(lights({hour:el('#hour').value,weather:el('#sky').value})))};
for(const [id,line] of Object.entries({day:'day',night:'night',rain:'rain',snow:'snow',restore:'reset',turn:'turn 90',stats:'stats',probe:'near',step:'step',report:'report',saveA:'save A',saveB:'save B',loadA:'load A',loadB:'load B',stop:'stop'}))el('#'+id).onclick=()=>execute(line);
el('#bloom').onclick=()=>run(()=>showResult(lights({bloom:!sceneInfo().bloom})));
for(let i=0;i<3;i++)el('#tab'+i).onclick=()=>{
 for(let j=0;j<3;j++){
  el('#page'+j).hidden=i!==j;el('#tab'+j).setAttribute('aria-pressed',String(i===j))
 }
};

// Keep diagnostics available even when the renderer cannot create a context.
// This panel only observes game initialization and never opens a second device.
function startup(){
 const g=lab()?.game,selected=params.get('renderer');
 return {build:'V22 test',requested:['native','webgpu','webgl','hybrid'].includes(selected)?selected:'default',active:g?.renderer?(g.native?'WebGPU':'WebGL 2'):'No active renderer',secure:globalThis.isSecureContext===true,webgpuAPI:!!globalThis.navigator?.gpu,webgl2API:typeof WebGL2RenderingContext!=='undefined',viewport:[window.innerWidth,window.innerHeight],pixelRatio:window.devicePixelRatio,invalid:!!fault,events:events.slice()}
}
function startupUI(){
 const title=document.getElementById('title');if(!title)return;
 const btn=document.createElement('button');
 btn.type='button';btn.id='lab-startup';btn.textContent='Diagnostics';btn.title='Renderer status and launch checks';
 btn.style.cssText='position:fixed;z-index:48;right:max(var(--edge,16px),env(safe-area-inset-right));top:calc(var(--top,20px) + 58px);color:white;border:1px solid #ffffff4a;background:#10212be8;border-radius:10px;font:600 13px system-ui;line-height:1.5;padding:9px 14px;cursor:pointer';
 title.append(btn);
 const mount=document.createElement('div');document.body.append(mount);
 const panel=mount.attachShadow({mode:'open'});
 panel.innerHTML=`<style>dialog{box-sizing:border-box;color:#edf7fa;background:#13272f;border:1px solid #52727a;border-radius:16px;width:min(390px,94vw);padding:20px;font:14px/1.5 system-ui}dialog::backdrop{background:#0310199c}h2{margin:0;font-size:19px}small{color:#a1e7d4}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.6 monospace}button{background:#25404b;color:white;border:1px solid #ffffff24;padding:9px 12px;border-radius:8px;cursor:pointer}button:last-child{background:#b6eeda;color:#123}</style>
 <dialog aria-label="Startup diagnostics"><small>V22 · LIGHT LAB</small><h2>Startup diagnostics</h2><pre></pre>
 <p>API presence does not guarantee a working graphics device. Start the game to test it. Use Alt J in the scene to open the console.</p>
 <button id="download">Save JSON</button> <button id="dismiss">Close</button></dialog>`;
 const dialog=panel.querySelector('dialog');
 const refresh=()=>{
  const r=startup();
  panel.querySelector('pre').textContent=['Requested   '+r.requested,'Renderer    '+r.active,'WebGL 2 API '+(r.webgl2API?'present':'absent'),'WebGPU API  '+(r.webgpuAPI?'present':'absent'),'Viewport    '+r.viewport.join(' × ')+' @ '+r.pixelRatio,...r.events.slice(-6).map(e=>e.time.slice(11,19)+'  '+e.event)].join('\n')
 };
 btn.onclick=()=>{refresh();dialog.showModal()};
 panel.querySelector('#dismiss').onclick=()=>dialog.close();
 panel.querySelector('#download').onclick=()=>exportReport(startup());
 document.getElementById('play')?.addEventListener('click',()=>note('Launch requested'),true);
 for(const name of ['webglcontextcreationerror','webglcontextrestored'])document.addEventListener(name,()=>{note(name);refresh()},true);
 const message=document.getElementById('panel');
 if(message)new MutationObserver(()=>{
  if(message.open&&/WebGL 2|graphics context|load campus/i.test(message.textContent))note(/WebGL 2/i.test(message.textContent)?'WebGL 2 unavailable':'Campus failed to load')
 }).observe(message,{attributes:true,attributeFilter:['open']});
}
if(document.getElementById)startupUI();
