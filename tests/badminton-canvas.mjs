// Run against a Vite dev server. On WebGPU the court opens a WebGL canvas of its
// own. It has to go away with the game and leave nothing on the campus models.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const url=new URL(process.env.URL||'http://127.0.0.1:5174/'),errors=[];
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--no-sandbox']});
const fixture=`
 import '/src/style.css';
 import {loadVisitors} from '/src/visitor-library.js';
 import {cloth} from '/src/badminton-figure.js';
 import {BadmintonSession} from '/src/badminton-session.js';
 const world=document.querySelector('canvas'),visitors=await loadVisitors(true);
 const compileCloth=asset=>{
   const m=cloth(asset,false);
   const s={uniforms:{},vertexShader:'#include <common>\\n#include <begin_vertex>',
     fragmentShader:'#include <common>\\n#include <map_fragment>\\n#include <roughnessmap_fragment>\\n#include <normal_fragment_maps>'};
   m.onBeforeCompile(s);m.dispose();return s.fragmentShader;
 };
 window.uvCheck={
   heroFlipY:[...visitors.values()].filter(v=>v.hero).every(v=>!v.map.flipY&&!v.detail.flipY),
   heroFrag:compileCloth(visitors.get('m16')),
   legacyFrag:compileCloth({...visitors.get('m16'),hero:false})
 };
 window.left=0;
 window.court=new BadmintonSession({audio:{enabled:false},mute(){},leave(){window.left++},
   game:{native:{domElement:world},canvas:world,light:{visitors},character:'m16',compact:true,software:true}});
 window.held=()=>[...visitors.values()].flatMap(v=>[v.map,v.detail,v.geometry])
   .filter(o=>o._listeners?.dispose?.length).length;
 window.ok=true`;
try{
  const page=await browser.newPage({viewport:{width:480,height:320}});
  page.on('pageerror',e=>errors.push(e.message));
  await page.routeWebSocket('**/*',()=>{});
  await page.route('**/*',route=>route.request().resourceType()==='document'?
    route.fulfill({contentType:'text/html',body:'<!doctype html><canvas id="game"></canvas><script type=module>'+fixture+'</script>'}):
    route.continue());
  await page.goto(url.href);
  await page.waitForFunction(()=>window.ok,null,{timeout:60000});
  const uv=await page.evaluate(()=>window.uvCheck);
  assert.equal(uv.heroFlipY,true,'Hero visitor maps must keep flipY=false');
  assert(uv.heroFrag.includes('vec2 sheetUV=vec2(vMapUv.x,1.-vMapUv.y);')&&
    uv.heroFrag.includes('texture2D(map,sheetUV)')&&
    uv.heroFrag.includes('texture2D(surfaceMap,sheetUV)')&&
    uv.heroFrag.includes('vec2 s0=dFdx(vMapUv),s1=dFdy(vMapUv);'),
    'Hero badminton cloth must flip v on texture lookups while keeping unflipped derivatives');
  assert(uv.legacyFrag.includes('vec2 sheetUV=vMapUv;')&&!uv.legacyFrag.includes('1.-vMapUv.y'),
    'Legacy badminton cloth must preserve unflipped vMapUv');
  const visit=await page.evaluate(()=>{
    court.open();court.start();
    cancelAnimationFrame(court.queued);court.request=()=>{};
    const r=court.view.renderer,gl=r.getContext(),{canvas}=gl,pixel=new Uint8Array(4),seen=new Set();
    court.frame(performance.now()+50);
    for(let x=1;x<16;x++){
      gl.readPixels(canvas.width*x/16,canvas.height*.3,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      seen.add(String(pixel))
    }
    const out={next:document.querySelector('#game').nextElementSibling===canvas,colors:seen.size,error:gl.getError()};
    court.close();
    return {...out,lost:gl.isContextLost(),canvases:document.querySelectorAll('canvas').length,held:held(),left}
  });
  assert(visit.colors>4,'The court is blank');
  delete visit.colors;
  assert.deepEqual(visit,{next:true,error:0,lost:true,canvases:1,held:0,left:1});
  // Losing that canvas ends the game and hands the campus back.
  const lost=await page.evaluate(async()=>{
    delete court.request;
    court.open();const closed=[!!court.root];
    court.view.renderer.forceContextLoss();
    for(let i=0;i<100&&court.root;i++)await new Promise(f=>setTimeout(f,50));
    return [...closed,!!court.root,left,document.querySelectorAll('canvas').length]
  });
  assert.deepEqual(lost,[true,false,2,1]);
  assert.deepEqual(errors,[]);
  console.log('Badminton on a canvas of its own',visit)
}finally{await browser.close()}
