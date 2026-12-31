// Development entry only. Reuse the live campus, streaming queues and renderer.
;(()=>{
const points=__MADISON_POINTS__;
const headings={N:0,E:90,S:180,W:270};
const favorites=['r10c2/N','r20c7/E','r21c22/N','r27c23/W','r21c12/S','r18c21/W','r19c37/N','r19c37/S','r24c4/S','r16c7/E','r22c24/S','r16c24/E','r21c35/E','r22c19/W'];
function finite(v,lo,hi){
 if((typeof v!=='string'&&typeof v!=='number')||String(v).trim()===''||!Number.isFinite(+v)||+v<lo||+v>hi)throw Error('Expected a number in '+lo+' … '+hi);
 return +v
}
function target(q){
 if(typeof q==='string'){
  const id=q.trim().match(/^r(\d+)c(\d+)(?:[ /]([nesw]))?$/i);
  if(id){
   const key='r'+Number(id[1])+'c'+Number(id[2]),dir=(id[3]||'N').toUpperCase();
   if(!Object.hasOwn(points,key))throw Error('No safe survey point for '+key);
   const [x,z,water]=points[key];
   return {key:key+'/'+dir,x,z,mode:water?'kayak':'walk',yaw:headings[dir],pitch:-5}
  }
  const a=q.split(',').map(s=>s.trim());
  if(a.length<2||a.length>5)throw Error('Use r10c2/N or x,z,yaw,pitch,mode');
  q={x:a[0],z:a[1],yaw:a[2],pitch:a[3],mode:a[4]}
 }
 if(!q||typeof q!=='object')throw Error('Missing location');
 const x=finite(q.x,-3584,874),z=finite(q.z,-1792,1280),yaw=(finite(q.yaw??0,-360,360)+360)%360,pitch=finite(q.pitch??-5,-50,50),mode=q.mode??'walk';
 if(x>768&&(z<128||z>384))throw Error("Outside the eastern district");
 if(!['walk','kayak'].includes(mode))throw Error('Mode must be walk or kayak');
 return {x,z,yaw,pitch,mode,key:[x,z,yaw,pitch,mode].join(',')}
}
const params=new URLSearchParams(location.search),lab=()=>globalThis.__lightLab;
let active=false,fault='',seq=0,opened=false,busy=false;
const root=document.createElement('div');root.id='madison-inspector';root.hidden=true;
const shadow=root.attachShadow({mode:'open'});
shadow.innerHTML=`__CONSOLE_UI__`;
document.body.append(root);
const el=s=>shadow.querySelector(s),dest=el('#dest'),pick=el('#pick');
for(const id of favorites)pick.add(new Option(id,id));
function toggle(show){opened=show;el("#toggle").setAttribute("aria-expanded",String(show));el('section').hidden=!show;el('#toggle').hidden=show}
function status(text,bad=false){el('output').textContent=text;el('output').dataset.error=String(bad)}
function ready(){
 const l=lab(),g=l?.game;
 if(fault)throw Error(fault);
 if(!g||!active||document.querySelector('#hud')?.hidden||g.interior)throw Error('Start exploring outdoors first');
 if(g.friends?.room||g.network?.connected||new URLSearchParams(location.hash.slice(1)).has('room'))throw Error('Leave the shared room first');
 return [l,g]
}
function pos(){
 const [l,g]=ready(),{x,z,yaw,pitch,mode}=g.state;
 return {x,z,yaw,pitch,mode,view:l.mode,backend:g.native?'WebGPU':'WebGL 2',frozen:l.hold,eye:g.camera.position.toArray()}
}
function modeId(l,id){id=finite(id,0,1000);if(!l.available.includes(id))throw Error('Channel unavailable on this backend');return id}
function freeze(on){if(on!==undefined&&typeof on!=='boolean')throw Error('Freeze must be boolean');if(busy)throw Error('Jump in progress');const [l]=ready();l.hold=on??!l.hold;l.refresh?.();el('#hold').textContent=l.hold?'Resume':'Freeze';return l.hold}
function view(id){if(busy)throw Error('Jump in progress');const [l]=ready();l.change(modeId(l,id));return l.mode}
function check(g){
 if(fault)throw Error(fault);
 if(!g.native){const gl=g.renderer.getContext();if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL 2 frame invalid')}
 else if(g.renderer.errors?.length)throw Error('WebGPU frame invalid')
}
async function go(q,options={}){
 if(busy)throw Error('Jump in progress');
 const [l,g]=ready(),p=target(q),id=modeId(l,options.view??l.mode);
 if(options.freeze!==undefined&&typeof options.freeze!=='boolean')throw Error('Freeze must be boolean');
 if(p.mode==='kayak'&&!g.world.findWater(p.x,p.z))throw Error('No navigable lake at target');
 if(p.mode==='walk'&&g.world.collide(p.x,p.z,.25))throw Error('Blocked landing. Choose clear ground.');
 const previous=l.hold,oldMode=g.state.mode;resetTiming();
 busy=true;el('#go').disabled=true;status('Loading '+p.key);l.hold=true;
 let ok=false;
 try{
  g.state.mode=p.mode;
  await g.arrive(p,()=>{});
  check(g);
  if(document.querySelector('#hud')?.hidden)throw Error('Game left the outdoor view');
  if(g.state.mode!==p.mode||Math.hypot(g.state.x-p.x,g.state.z-p.z)>.6)throw Error('Landing moved. Check the actual position.');
  // Refresh the same HUD controls as a normal mode change after arrival.
  // The mode is already set, so no shore transition or preference write runs.
  if(typeof M$==='function')M$(p.mode);
  l.change(id);check(g);ok=true;dest.value=p.key;
  if(favorites.includes(p.key))pick.value=p.key;
  const n=pos();status(n.backend+' · '+p.key+' · '+n.x.toFixed(2)+', '+n.z.toFixed(2)+' · view '+id);
 }catch(e){if(!Number.isFinite(g.state.x)||!ok&&g.state.mode!==p.mode)g.state.mode=oldMode;throw e}
 finally{
  busy=false;el('#go').disabled=false;l.hold=ok?(options.freeze??previous):previous;l.refresh?.();el('#hold').textContent=l.hold?'Resume':'Freeze'
 }
 return pos()
}
const run=fn=>Promise.resolve().then(fn).catch(e=>{note(e.message);toggle(true);status(e.message,true)});
function step(k){pick.selectedIndex=(pick.selectedIndex+k+favorites.length)%favorites.length;return go(pick.value)}
function here(){const n=pos();return [n.x,n.z,n.yaw,n.pitch].map(x=>Number(x.toFixed(4))).concat(n.mode).join(',')}
function link(){
 const n=pos(),url=new URL(location.pathname,location.origin);
 url.searchParams.set('qa',here());url.searchParams.set('view',n.view);url.searchParams.set('freeze',Number(n.frozen));url.searchParams.set('renderer',n.backend==='WebGPU'?'webgpu':'webgl2');for(const [k,v] of Object.entries(settings))if(k!=='clock')url.searchParams.set('lab'+k,String(v));return url.href
}
async function queue(list,each){
 if(!Array.isArray(list)||!list.length||list.length>5000)throw Error('Expected 1–5000 locations');
 if(busy)throw Error('Jump in progress');
 const ticket=++seq,rows=[];
 for(const q of list){
  if(ticket!==seq)break;
  const n=await go(q,{freeze:true});rows.push(n);
  if(each)await each(n);
  await new Promise(resolve=>requestAnimationFrame(resolve))
 }
 return rows
}
__BENCH__
el('form').onsubmit=e=>{e.preventDefault();run(()=>go(dest.value))};
el('#toggle').onclick=()=>toggle(true);el('#close').onclick=()=>toggle(false);
el('#prev').onclick=()=>run(()=>step(-1));el('#next').onclick=()=>run(()=>step(1));
pick.onchange=()=>{dest.value=pick.value};
el('#hold').onclick=()=>run(()=>freeze());el('#final').onclick=()=>run(()=>view(0));
el('#here').onclick=()=>run(()=>{dest.value=here();dest.select()});
el('#copy').onclick=()=>run(async()=>{const url=link();try{await navigator.clipboard.writeText(url);status('Pose link copied')}catch{status(url)}});
for(const event of ['pointerdown','pointerup','touchstart','touchend','wheel','click','keydown','keyup'])root.addEventListener(event,e=>e.stopPropagation());
window.addEventListener('keydown',e=>{
 if(!active||root.hidden||e.repeat)return;
 if(e.key==='Escape'&&opened){toggle(false);e.stopImmediatePropagation();return}
 if(e.code==='Backquote'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing){
  if(e.target!==root&&e.target?.matches?.('input,textarea,select,[contenteditable]'))return;
  e.preventDefault();e.stopImmediatePropagation();toggle(!opened);if(opened)input.focus();return
 }
 if(!e.altKey||e.ctrlKey||e.metaKey||!['KeyJ','KeyF','BracketLeft','BracketRight'].includes(e.code))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(e.code==='KeyJ'){toggle(!opened);if(opened)dest.select()}
 else if(e.code==='KeyF')run(()=>freeze());
 else{toggle(true);run(()=>step(e.code==='BracketRight'?1:-1))}
},true);
function invalidate(){note('context lost');fault='Graphics context lost. Restart before collecting more frames.';seq++;toggle(true);status(fault,true)}
document.addEventListener('webglcontextlost',invalidate,true);
globalThis.madison=Object.freeze({startup,command,stats,near,report,save,load,step:stepFrame,lights,go,view,freeze,here:pos,link,queue,stop:()=>++seq,points:Object.keys(points).length,favorites:Object.freeze(favorites),parse:target});
const hud=document.querySelector('#hud');
if(!hud)return;
function sync(){
 root.hidden=hud.hidden||!lab()?.game||!!lab().game.interior;
 if(root.hidden||active)return;
 active=true;install(lab().game);el('#readout').textContent=lab().game.native?'V22 · WebGPU':'V22 · WebGL 2';
 const q=params.get('qa');
 if(q||['view','freeze','labhour','labweather','labbloom'].some(k=>params.has(k))){
  toggle(true);
  run(async()=>{
   const scene={};
   for(const k of ['hour','weather','bloom'])if(params.has('lab'+k)){
    const value=params.get('lab'+k);
    if(k==='bloom'&&!['true','false'].includes(value))throw Error('Invalid bloom value');
    scene[k]=k==='bloom'?value==='true':value;
   }
   if(Object.keys(scene).length)lights(scene,true,false);
   const freezeValue=params.has('freeze')?params.get('freeze')==='1':undefined;
   if(q&&q!=='1')await go(q,{view:params.get('view')??0,freeze:freezeValue});
   else{if(freezeValue!==undefined)freeze(freezeValue);if(params.has('view')||Object.keys(scene).length)view(params.get('view')??0)}
  })
 }
}
new MutationObserver(sync).observe(hud,{attributes:true,attributeFilter:['hidden']});sync();
})();
