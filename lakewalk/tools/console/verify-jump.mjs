import fs from 'node:fs';import assert from 'node:assert/strict';
const read=f=>fs.readFileSync(f,'utf8');
const points=JSON.parse(read('survey-points.json'));
const [index,lab,worker]=JSON.parse(read('active.json')).map(f=>read('../..'+'/dist/assets/'+f));
const s=read('lab-tools.js').replace('__MADISON_POINTS__',JSON.stringify(points)).replace('__BENCH__',()=>read('bench.js')).replace('__CONSOLE_UI__',()=>read('console-ui.html'));
assert(lab.endsWith(s));assert(!index.includes('madison-inspector')&&!worker.includes('madison-inspector'));
const parse=Function(s.slice(s.indexOf('const points='),s.indexOf('const params='))+';return target')();
let total=0;
for(const [key,[x,z,water]] of Object.entries(points)){
 for(const [i,c] of [...'NESW'].entries()){
  const p=parse(key+'/'+c);
  assert.deepEqual(p,{key:key+'/'+c,x,z,mode:water?'kayak':'walk',yaw:i*90,pitch:-5});
  const o=parse([x,z,i*90,-5,p.mode].join(','));
  assert.equal(o.x,p.x);assert.equal(o.z,p.z);assert.equal(o.yaw,p.yaw);
  total++
 }
}
assert.equal(total,4796);
for(const q of ['r0c41/N','r999c1','r1c1/<script>','10,,0','NaN,5','10,Infinity','1000,0','0,0,100000','0,0,0,-90','0,0,0,0,other',[],null,{},'1,2,3,4,walk,extra'])assert.throws(()=>parse(q));
assert.equal(parse('r10c2/n').key,'r10c2/N');assert.equal(parse({x:0,z:100,yaw:-90}).yaw,270);
console.log(total,'directions + coordinate mode, 14 invalid targets rejected, release isolation OK');
// Unit-test command sequencing without a graphics device. Use mock streaming and camera objects.
const controls=new Map(),el=id=>{if(!controls.has(id))controls.set(id,{dataset:{},setAttribute(){},add(){},selectedIndex:0});return controls.get(id)};
let fail=false,arrivals=0,rendered;
const g={settings:{hour:10,weather:'sunny',bloom:true},frame:0,render(dt){this.frame++;rendered={...this.settings,dt}},state:{},camera:{position:{toArray:()=>[g.state.x,1.6,g.state.z]}},world:{collide:()=>false,findWater:()=>true},renderer:{getContext:()=>({NO_ERROR:0,getError:()=>fail?1282:0,isContextLost:()=>false})},async arrive(p){arrivals++;Object.assign(this.state,p)}};
const l={game:g,mode:0,gain:1,available:[0,11,19,26],hold:false,change(id){this.mode=id;if(this.hold)g.render(0)}};
let faultHandler;
const root={addEventListener(){},attachShadow:()=>({querySelector:el})};
const document={body:{append(){}},createElement:()=>root,querySelector:()=>({hidden:false}),addEventListener(t,f){if(t==='webglcontextlost')faultHandler=f}};
const host={__lightLab:l};
Function('globalThis','window','document','MutationObserver','Option','location','requestAnimationFrame',s)(host,{addEventListener(){}},document,class{observe(){}},class{},{origin:'http://localhost',pathname:'/lighting-lab.html',hash:'',search:'?qa=r19c37%2FN&view=11&freeze=1'},fn=>queueMicrotask(fn));
await new Promise(r=>setImmediate(r));
const api=host.madison;
assert.equal(api.here().view,11);assert.equal(api.here().yaw,0);assert(l.hold);assert.equal(arrivals,1);
await api.go('r19c37/S',{view:0});assert.equal(api.here().yaw,180);
assert.equal(api.view(26),26);assert.throws(()=>api.view(66));assert.equal(api.freeze(false),false);
let result=await api.queue(['r10c2/N','r20c7/E','r21c22/N']);assert.equal(result.length,3);assert(l.hold);
assert.equal((await api.queue(['r10c2/N','r20c7/E'],()=>api.stop())).length,1);
assert(new URL(api.link()).searchParams.get('qa').includes('walk'));
assert.equal(new URL(api.link()).searchParams.get('renderer'),'webgl2');
await assert.rejects(api.go('r0c41/N'));await assert.rejects(api.go('r10c2/N',{view:302}));
const ongoing=api.go('r10c2/N');await assert.rejects(api.go('r10c2/S'));await ongoing;
const original=g.settings;
await api.command('day');assert.equal(rendered.hour,9);assert.equal(g.settings,original);assert.equal(original.hour,10);
await api.command('weather rain');assert.equal(rendered.weather,'rain');
await api.command('bloom off');assert.equal(rendered.bloom,false);assert.equal(original.bloom,true);
await api.command('save A');const saved=api.here();
await api.command('night');await api.command('turn 90');assert.equal(rendered.hour,22);
await api.command('load A');assert.equal(api.here().yaw,saved.yaw);assert.equal(rendered.weather,'rain');
await api.command('step');assert(l.hold);assert.equal(rendered.dt,1/60);
assert.equal(new URL(api.link()).searchParams.get('labbloom'),'false');
await api.command('reset');assert.equal(rendered.hour,10);assert.equal(rendered.weather,'sunny');
for(const cmd of ['time 31','bloom 2','weather hurricane','load Z','view 999','invalid()','gain 8'])await assert.rejects(api.command(cmd));
assert.equal(api.stats().backend,'WebGL 2');
g.world.buildings=[[123,'Tower','house',0,0,0,[[0,0,0,1,1,1,1,0]]]];g.world.trees=[[0,0]];
assert.equal(api.report().nearby.nearestWall.id,123);
console.log('lighting override isolation, A/B, turn, step, report, command validation OK');
await assert.rejects(api.command('sweep 0'));
await assert.rejects(api.command('sweep 15'));
await api.go('r10c2/N',{freeze:false});
const baseRender=g.render;
const player=g.player={keys:new Set(),stop(){},tick(){g.state.x+=this.keys.has('KeyW')?.25:-.25}};
const baseTick=player.tick;
document.createElement=()=>({getContext:()=>null});
const walk=api.command('sweep 1');
for(let n=0;n<4;n++){player.tick();g.render(1/60)}
assert.equal((await walk).completed,true);
assert.equal(player.keys.size,0);assert.equal(player.tick,baseTick);assert.equal(g.render,baseRender);
const back=api.command('sweep -1');player.tick();await api.command('stop');
assert.equal((await back).completed,false);assert.equal(player.keys.size,0);assert.equal(player.tick,baseTick);
console.log('Sweep, cancellation and control restoration OK');
g.canvas={width:32,height:16};
l.available.push(60,62);
let signal=255;
document.createElement=()=>({getContext:()=>({drawImage(){},getImageData(){
 const data=new Uint8Array(32*16*4).fill(l.mode===60?0:signal);
 if(l.mode===60)data[(32+2)*4]=10;
 if(l.mode===0&&signal===1)data.fill(255,4*7);
 return {data}
}})});
await assert.rejects(api.command('glass r0c99/N'));
await assert.rejects(api.command('panes -1'));
await assert.rejects(api.command('pan 100'));
const prevView=l.mode;await api.command('glass r18c21/W r20c25/N');
const rows=JSON.parse(await api.command('panes 0'));
assert.deepEqual(rows.map(a=>a.slice(1,5)),[[420,1,10,1],[420,1,10,1]]);
assert.equal(l.mode,prevView);assert(!l.hold);api.view(0);
const spin=api.command('pan 1.4');
for(const v of [255,1,1,255]){signal=v;player.tick();g.render(1/60)}
const resultSpin=await spin;
assert.equal(resultSpin.completed,true);assert.deepEqual(resultSpin.probe,[32,16]);
assert.equal(resultSpin.peakDarkReturn,0);assert.equal(resultSpin.peakByDuration[1],7);assert.equal(resultSpin.longestRow,7);
assert.equal(g.render,baseRender);assert.equal(player.tick,baseTick);
console.log('Glass interior mask, HD multi-frame dark return, yaw sweep and state cleanup OK');
fail=true;await assert.rejects(api.go('r10c2/S'));fail=false;faultHandler();await assert.rejects(api.go('r10c2/N'));
console.log('mock runtime: startup, heading, view, freeze, queue, cancellation, busy lock, context loss OK');
