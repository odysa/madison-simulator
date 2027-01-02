import {runtimeImports,runtimeModule} from './runtime-imports.mjs';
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
      body:runtimeImports});
    if(!runtimeModule(p)&&!/^\/(src|node_modules\/three\/build)\/[\w.-]+\.(js|json)$/.test(p))return route.abort();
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
  // A settled photo preview makes no more update() calls. Simulate
  // worker replies on both sides of ready() and inspect each upload.
  const bands=await page.evaluate(async()=>{
    const rays=window.rays,{game,u}=rays,uploads=[];
    game.scene.clear();
    const resident=new WeakSet();
    rays.worker={postMessage(){},terminate(){}};
    const base=rays.generation;
    let poses=0;
    rays.motion=()=>poses++;
    game.renderer={
      properties:resident,getContext:()=>({isContextLost:()=>false}),
      copyTextureToTexture(source,atlas,region,offset){
        if(atlas===u.rayAtlas.value)throw Error('Overwrote the active atlas');
        const {data,height}=source.image;
        uploads.push([offset.y,height,data[3]])
      }
    };
    const reply=()=>{
      // 288 static rows plus the two reserved motion slots at q=0.
      const data=new Float32Array(320*1024*4);
      data[144*1024*4+3]=17;
      rays.finish({data,width:1024,rows:320,end:0})
    };
    const request=()=>{rays.invalidate();rays.update()};
    for(let i=0;i<2;i++){
      request();reply();
      const atlas=u.rayAtlas.value;
      resident.add(atlas);atlas.onUpdate()
    }
    const ready=()=>Promise.race([rays.ready(),
      new Promise((_,reject)=>setTimeout(()=>reject(Error('Waiting for an undrawn frame')),2000))]);
    request();
    const before=ready();
    reply();
    if(!await before)throw Error('Lost field');
    request();reply();
    if(rays.generation!==base+3||!await ready())throw Error('Published a partial atlas');
    request();reply();
    poses=0;rays.update();
    const committed=poses;
    // A request queued while the worker was busy must keep waiters
    // pending after the first field's last slice.
    request();request();reply();
    const saved=ready();
    const stillWaiting=await Promise.race([saved.then(()=>false),
      new Promise(resolve=>setTimeout(()=>resolve(true),0))]);
    if(!stillWaiting)throw Error('Photo used the previous field');
    reply();
    if(!await saved||rays.generation!==base+7)throw Error('Did not finish the queued field');
    rays.invalidate();rays.update(true);reply();
    if(rays.generation!==base+8||rays.pendingUpload)throw Error('Photo preview did not refresh');
    request();reply();
    rays.stop();
    return {uploads,committed,active:rays.active,pending:!!rays.pendingUpload}
  });
  const pair=[[0,144,2],[144,144,17]];
  assert.deepEqual(bands,{uploads:[[0,288,2],...pair,...pair,...pair,[0,288,2],[0,288,2],pair[0]],
    committed:1,active:false,pending:false});
  // Keep the worker busy while a cyclist moves past a queued location.
  // Replay replies explicitly so this also runs on fast CI machines.
  const ride=await page.evaluate(async()=>{
    const {RayWorld}=await import('/src/ray-world.js');
    const {game}=window.rays,rays=new RayWorld(game),starts=[];
    rays.worker={postMessage:({eye})=>starts.push(eye[0]),terminate(){}};
    const move=x=>{game.camera.position.x=x;rays.update()};
    const reply=()=>rays.finish({data:new Float32Array(34*1024*4),width:1024,rows:34,end:0});
    move(0);reply();
    move(7);move(14);move(19);reply();
    const bridge=rays.active&&rays.center.x;
    move(26);move(33);reply();
    const nearLimit=rays.active&&rays.center.x;
    move(40);move(51);reply();
    const expired=rays.active;
    reply();
    move(59);move(51);reply();
    const turned=rays.center.x;
    reply();
    const final=rays.center.x;
    rays.stop();
    return {starts,bridge,nearLimit,expired,turned,final}
  });
  assert.deepEqual(ride,{starts:[0,7,19,33,51,59,51],bridge:7,nearLimit:19,expired:false,turned:51,final:51});
  console.log('Worker cover, cancellation, retries, canvas reuse, ray history, sliced uploads and queued rides passed.')
}finally{await browser.close()}
