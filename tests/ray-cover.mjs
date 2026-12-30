// Exercise the real worker, including its 2D fallback, without loading the game.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium'});
try{
  const page=await browser.newPage();
  let failRead=false;
  await page.route('**/*',route=>{
    const {pathname:p,search}=new URL(route.request().url());
    if(p==='/')return route.fulfill({contentType:'text/html',
      body:'<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>'});
    if(!/^\/(src|node_modules\/three\/build)\/[\w.-]+\.(js|json)$/.test(p))return route.abort();
    const js=body=>route.fulfill({contentType:'text/javascript',body});
    if(p==='/src/ray-worker.js'&&search)return js('export default "/src/ray-worker.js"');
    const path=fileURLToPath(new URL('..'+p,import.meta.url));
    if(p==='/src/ray-worker.js'&&failRead)
      return js("OffscreenCanvas.prototype.getContext=()=>null;"+readFileSync(path,'utf8'));
    return route.fulfill({path})
  });
  await page.goto('http://localhost/');
  await page.evaluate(async()=>{
    const T=await import('three'),{RayWorld}=await import('/src/ray-world.js');
    const u={rayAtlas:{},rayMoving:{value:new T.Vector2()},rayHeader:{value:new T.Vector4()}};
    const game={q:0,settings:{rays:'on'},camera:{position:new T.Vector3(64,4,64)},light:{u},
      scene:new T.Scene(),kayak:{},weather:{waterUniforms:{nearSails:{value:[]}}}};
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=260;
    const ctx=canvas.getContext('2d');
    const rays=new RayWorld(game);
    // Recycle one backing canvas across distinct tiles, as the ground pool does.
    window.tile=async color=>{
      ctx.fillStyle=color;ctx.fillRect(0,0,260,260);
      ctx.fillStyle='#00f';ctx.fillRect(0,0,130.4,260);
      const geo=new T.PlaneGeometry(20,20).rotateX(-Math.PI/2).translate(64,2,64);
      const m=new T.Mesh(geo,new T.ShaderMaterial({uniforms:{groundMap:{value:new T.CanvasTexture(canvas)}}}));
      m.name='g0_0';game.scene.clear();game.scene.add(m);
      rays.invalidate();rays.update();
      const timeout=new Promise((_,reject)=>setTimeout(()=>reject(Error('Worker timeout')),30000));
      if(!await Promise.race([rays.ready(),timeout]))return null;
      const data=u.rayAtlas.value.image.data,first=u.rayHeader.value.x;
      return {field:[...data.slice(first*4,first*4+32)],bytes:rays.stats.bytes}
    };
    window.rays=rays
  });
  const sample=color=>page.evaluate(c=>window.tile(c),color);
  const original=await sample('#f00');
  assert(original.bytes>=260*260*4,'Transferred bitmap missing from byte count');
  // Cancel while an image is in flight. Its late completion must not
  // submit to a replacement worker or keep the bitmap alive.
  assert.equal(await page.evaluate(async()=>{
    const make=window.createImageBitmap;
    let finish,source;
    window.createImageBitmap=image=>new Promise(resolve=>{source=image;finish=resolve});
    const stopped=window.tile('#080');
    window.rays.stop();
    window.createImageBitmap=make;
    const snapshot=await make(source);
    finish(snapshot);
    await new Promise(resolve=>setTimeout(resolve));
    return await stopped===null&&!window.rays.active&&!snapshot.width
  }),true);
  failRead=true;
  const fallback=await sample('#f00');
  assert.deepEqual(fallback.field,original.field,'Worker and main-thread samples differ');
  assert(fallback.bytes>original.bytes,'Expected a retry after a worker without 2D canvas');
  const next=await sample('#0f0');
  assert(next.bytes<original.bytes,'Subsequent tiles should use synchronous thumbnails');
  assert.notDeepEqual(next.field,original.field,'Repainted canvas inherited a stale cover');

  // Let two worker results arrive between draws, reusing the first GPU slot.
  const history=await page.evaluate(async()=>{
    const T=await import('three'),{RayLight}=await import('/src/ray-light.js');
    const {refitPeople,rigidModel}=await import('/src/ray-people.js');
    const {u,game}=window.rays,atlas=u.rayAtlas.value;
    u.afternoon={value:0};
    const light=new RayLight({u,light:game.light,image:{width:64,height:64},layer:{},
      rayBudget:{diffuse:()=>100},renderer:{render(){},setRenderTarget(){}}},()=>({}),'');
    const camera=new T.PerspectiveCamera();
    const draw=()=>{light.render(camera,0,-1);return u.rayHistoryWeight.value};
    draw();
    const model=rigidModel([0,0,0,1,0,0,0,1,0],new Float32Array(9),[0,1,2]);
    refitPeople(atlas,u.rayMoving.value,window.rays.start,[],0,[{model,matrix:new T.Matrix4()}]);
    atlas.needsUpdate=true; // A motion upload can bump Three's texture version.
    const motion=draw();
    await window.tile('#ff0');
    await window.tile('#f00');
    const reused=u.rayAtlas.value===atlas,rebuild=draw(),steady=draw();
    u.rayAtlas.value=atlas.clone(); // Another world can start at the same generation.
    const replacement=draw();
    light.release();
    return {reused,motion,rebuild,steady,replacement}
  });
  assert.deepEqual(history,{reused:true,motion:.5,rebuild:0,steady:.5,replacement:0});
  await page.evaluate(()=>window.rays.stop());
  console.log('Worker cover, cancellation, synchronous retry, transfer counts, canvas reuse and ray history passed.')
}finally{await browser.close()}
