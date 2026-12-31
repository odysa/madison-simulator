// Compile both native WGSL programs and compare planar mirror on/off at
// identical coordinates. Distinct sampler bindings model the game textures.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';

const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  page.on('console',m=>{console.error(m.text().slice(0,900))});
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/src/webgpu/game-lake.js'||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:'text/javascript'});
    return r.fulfill({body:`<script type="importmap">{"imports":{"three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>`,
      contentType:'text/html'})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.webgpu.js');
    const {positionWorld}=await import('three/tsl');
    const {sky,water}=await import('/src/webgpu/game-lake.js');
    const adapter=await navigator.gpu.requestAdapter();
    const device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    const renderer=new T.WebGPURenderer({device});
    await renderer.init();
    const target=new T.RenderTarget(16,16);
    renderer.setRenderTarget(target);
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
    camera.position.set(0,2,0);
    camera.up.set(0,0,-1);
    camera.lookAt(0,0,0);
    function tex(r=20,g=30,b=40){
      const t=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1);
      t.magFilter=t.minFilter=T.LinearFilter;
      t.needsUpdate=true;
      return t
    }
    const inputs={
      lampMap:null,lampRect:new T.Vector4(),boatPose:new T.Vector4(0,0,1,0),boatState:new T.Vector2(),
      bladeWaves:Array.from({length:4},()=>new T.Vector4(0,0,0,0)),sailShadeU:new T.Vector4(0,0,0,0),sailShadeV:new T.Vector4(),
      skyDome:tex(),time:1,climate:new T.Vector4(),keyLight:new T.Vector4(),dusk:new T.Vector4(),
      skyTurn:new T.Vector2(0,1),sun:new T.Vector3(1,0,0),shore:tex(),seating:tex(),
      soundings:tex(),slopes:tex(128,128),focusField:tex(),lakeBed:tex(),
      reflection:tex(255,0,0),mirrorVP:new T.Matrix4(),hasMirror:0,
      shoreUV:new T.Vector4(1,1,.5,.5),soundingsUV:new T.Vector4(1,1,.5,.5)
    };
    const u=Object.fromEntries(Object.entries(inputs).map(([key,value])=>[key,{value}]));
    async function pixel(){
      renderer.render(scene,camera);
      return Array.from(await renderer.readRenderTargetPixelsAsync(target,8,8,1,1)).slice(0,3)
    }
    const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicNodeMaterial());
    mesh.rotation.x=-Math.PI/2;
    scene.add(mesh);
    mesh.material.colorNode=sky(u,positionWorld.normalize());
    const day=await pixel();
    inputs.climate.y=1;
    const night=await pixel();
    inputs.climate.y=0;
    mesh.material=new T.MeshBasicNodeMaterial();
    mesh.material.colorNode=water(u,mesh.material);
    const clear=await pixel();
    u.hasMirror.value=.91;
    const mirror=await pixel();
    u.hasMirror.value=0;
    inputs.boatState.set(1,.75);
    const kayak=await pixel();
    inputs.boatState.set(1,2.75);
    const sail=await pixel();
    inputs.boatState.set(0,0);
    inputs.climate.y=1;
    u.lampMap.value=tex(0,0,0);
    const dark=await pixel();
    u.lampMap.value=tex(0,255,0);
    const lit=await pixel();
    const error=(await device.popErrorScope())?.message;
    target.dispose();
    renderer.dispose();
    return {error,day,night,clear,mirror,kayak,sail,dark,lit}
  });
  console.log(values);
  assert.equal(values.error,undefined);
  assert.notDeepEqual(values.day,values.night);
  assert.ok(values.mirror[0]>values.clear[0]);
  assert.notDeepEqual(values.clear,values.kayak);
  assert.notDeepEqual(values.clear,values.sail);
  assert.ok(values.lit[1]>values.dark[1]);
  assert.ok(values.mirror[2]<=values.clear[2])
}finally{await browser.close()}
