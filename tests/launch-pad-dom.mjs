// Local DOM test. Use real pointer capture and production HUD CSS, with no
// server, no WebGL context and no scene rendering. Run from the repo root.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';

const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:[
  '--disable-gpu','--disable-webgl','--disable-software-rasterizer','--disable-gpu-compositing',
  '--disable-accelerated-2d-canvas','--disable-dev-shm-usage'
]});
try{
  const page=await browser.newPage({hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const problems=[];
  page.on('pageerror',e=>problems.push(e.message));
  const fflate='/node_modules/three/examples/jsm/libs/fflate.module.js';
  const html=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="stylesheet" href="/src/hud.css"><link rel="stylesheet" href="/src/fishing.css">
    <style>#hud{position:fixed;inset:0}[hidden]{display:none!important}</style>
    <script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js",
      "three/addons/libs/fflate.module.js":"${fflate}"}}</script>
    <body class="playing"><div id="hud"><div id="stick"><div></div></div></div>`;
  await page.route('**/*',route=>{
    const u=new URL(route.request().url()),path=u.pathname;
    if(u.origin!=='http://campus.test')return route.abort();
    if(path==='/')return route.fulfill({body:html,contentType:'text/html'});
    if(path!==fflate&&!/^\/(src|node_modules\/three\/build)\/[a-z0-9.-]+\.(js|css|json)$/i.test(path))return route.abort();
    const file=fileURLToPath(new URL('..'+path,import.meta.url));
    return route.fulfill({path:file,contentType:path.endsWith('.json')?'application/json':path.endsWith('.css')?'text/css':'text/javascript'})
  });
  await page.goto('http://campus.test/');
  const input=await page.context().newCDPSession(page);
  const touch=(type,x,y)=>input.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y,id:0}]});
  await page.evaluate(async()=>{
    const {enablePad,Player}=await import('/src/player.js');
    const {sample,validSample}=await import('/src/room-wire.js');
    const {PerspectiveCamera}=await import('three');
    const stick=document.getElementById('stick'),hud=document.getElementById('hud');
    const camera=new PerspectiveCamera(77,.46,.065,11200);
    const state={mode:'walk'},world={floor:()=>.86,support:()=>-Infinity,collide:()=>null};
    const p=new Player(world,state,{step(){}},()=>{});
    enablePad(stick,p,()=>{});
    let id,hiddenMoves,lost,cancel;
    stick.addEventListener('pointerdown',e=>{id=e.pointerId});
    stick.addEventListener('pointermove',()=>{if(!stick.clientWidth)hiddenMoves++});
    stick.addEventListener('lostpointercapture',()=>lost++);
    stick.addEventListener('pointercancel',()=>cancel++);
    window.begin=()=>{
      hiddenMoves=lost=cancel=0;
      state.mode='walk';
      p.relocate({x:45,z:3,yaw:0,pitch:-7});
      const b=stick.getBoundingClientRect();
      return [b.x+b.width/2,b.y+b.height/2,b.width]
    };
    window.inspect=()=>{
      p.tick(1/60);p.camera(camera,false);
      return {hiddenMoves,lost,cancel,captured:stick.hasPointerCapture(id),moving:p.pad[1]>.2,
        neutral:p.pad.every(v=>v===0)&&!p.stickBoost&&!stick.firstElementChild.style.transform,
        valid:validSample(sample(1,state,p,0,0,false,false)),
        finite:camera.matrixWorld.elements.every(Number.isFinite)&&Number.isFinite(p.forward+p.side+p.tilt+p.bob)}
    };
    window.releaseStick=()=>{if(stick.hasPointerCapture(id))stick.releasePointerCapture(id)};
    window.hideStick=type=>{
      if(type==='lost')stick.releasePointerCapture(id);
      if(type.startsWith('gear')||type==='photo')p.stop();
      if(type.startsWith('gear')||type==='css')hud.classList.add('fishing');
      if(type==='photo')hud.hidden=true;
      return stick.getBoundingClientRect().width
    };
    window.resume=type=>{
      // First gameplay tick after stowing the rod, before lifting a finger.
      hud.hidden=false;hud.classList.remove('fishing');
      if(type==='photo')p.stop();
      if(type==='gear'||type==='swap')state.mode='bike';
      return window.inspect()
    };
  });
  const failures=[];
  const readStick=()=>page.evaluate(()=>{
    const b=document.getElementById('stick').getBoundingClientRect();
    let probe=document.getElementById('stick-probe');
    if(!probe){
      probe=document.createElement('div');probe.id='stick-probe';
      probe.style.cssText='position:fixed;visibility:hidden;pointer-events:none;left:var(--edge);bottom:var(--btm);padding:var(--stick-y) 0 0 var(--stick-x)';
      document.getElementById('hud').append(probe)
    }
    const p=getComputedStyle(probe);
    return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,width:b.width,
      edge:parseFloat(p.left),btm:parseFloat(p.bottom),dx:parseFloat(p.paddingLeft),dy:parseFloat(p.paddingTop)}
  });
  for(const [width,height] of [[390,844],[844,390]]){
    await page.setViewportSize({width,height});
    const pose=await readStick();
    assert(pose.left>=0&&pose.top>=0&&pose.right<=width&&pose.bottom<=height,'stick clipped at '+width+'x'+height);
    assert(Math.abs((pose.left-pose.edge)-pose.dx)<.5&&Math.abs(((height-pose.bottom)-pose.btm)-pose.dy)<.5,
      'stick box should match --edge + --stick-x and --btm + --stick-y');
    if(height>width){
      assert(pose.dx>=18&&pose.dx<=28&&pose.dy>=48&&pose.dy<=64,`unexpected portrait thumb offset (${pose.dx.toFixed(1)}, ${pose.dy.toFixed(1)})`)
    }else{
      assert(pose.dx>=28&&pose.dx<=52&&pose.dy>=18&&pose.dy<=34,`unexpected landscape thumb offset (${pose.dx.toFixed(1)}, ${pose.dy.toFixed(1)})`)
    }
    let hidden=0;
    for(const type of ['cancel','lost','gear','gear-walk','gear-cancel','gear-lost','gear-lift','css','photo','swap']){
      const [x,y,w]=await page.evaluate(()=>window.begin());
      assert(w>0);
      await touch('touchStart',x,y);
      await touch('touchMove',x+5,y-w*.61);
      const normal=await page.evaluate(()=>window.inspect());
      assert(normal.moving&&normal.captured&&normal.valid&&normal.finite);
      const size=await page.evaluate(t=>window.hideStick(t),type);
      const invisible=type.startsWith('gear')||type==='css'||type==='photo';
      if(invisible)assert.equal(size,0);
      if(type==='cancel')await touch('touchCancel');
      else{
        await touch('touchMove',x+4,y-w*.5);
        await touch('touchMove',x-4,y-w*.1);
        if(type==='gear-lost')await page.evaluate(()=>window.releaseStick());
        await touch('touchMove',x-12,y-w*.48);
        if(type==='gear-cancel')await touch('touchCancel');
        if(type==='gear-lift')await touch('touchEnd');
      }
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      const first=await page.evaluate(t=>window.resume(t),type);
      hidden+=first.hiddenMoves;
      if(invisible)assert(first.hiddenMoves||first.lost,'Expected movement or lost capture while the HUD was hidden');
      if(!['cancel','gear-cancel','gear-lift'].includes(type))await touch('touchEnd');
      const after=await page.evaluate(()=>window.inspect());
      if(type.endsWith('cancel'))assert(first.cancel&&first.lost);
      if(type.endsWith('lost'))assert(first.lost);
      if(!(first.valid&&first.finite&&(type==='swap'?first.moving:first.neutral)
          &&after.valid&&after.finite&&after.neutral&&!after.captured))failures.push({width,type,first,after})
    }
    console.log({width,height,hiddenMoves:hidden,errors:problems.length})
  }
  for(const [width,height] of [[320,320],[480,320]]){
    await page.setViewportSize({width,height});
    const pose=await readStick();
    assert(Math.abs(pose.dx)<.5&&Math.abs(pose.dy)<.5,`cramped viewport ${width}x${height} should keep zero offset, got (${pose.dx}, ${pose.dy})`)
  }
  assert.deepEqual(problems,[]);
  assert.deepEqual(failures,[]);
}finally{await browser.close()}
