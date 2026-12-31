// Compare an incrementally edited tree line with a freshly rebuilt one
// after every LOD change, on each of WebGL2 and native WebGPU.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';

const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))});
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>`,
      contentType:'text/html'});
    if(/^\/art\/compact\/[a-z-]+\.webp$/.test(path))return r.fulfill({path:'public'+path,contentType:'image/webp'});
    if(/^\/(treeline|treeline-late|woods|daylight)\.webp$/.test(path))return r.fulfill({path:'public/art/compact'+path,contentType:'image/webp'});
    if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.webgpu.js');
    const GL=await import('three');
    const {Grid}=await import('/src/geo.js');
    const {Light,loadPalette}=await import('/src/light.js');
    const {identity}=await import('/src/foliage.js');
    const {loadCrowns,distantStand,StreamedStand}=await import('/src/treeline.js');
    const {gameMaterials}=await import('/src/webgpu/game-materials.js');
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    const atlas=new Image();atlas.src='/treeline.webp';
    await atlas.decode();
    const width=384,height=96;
    const grid=new Grid(48),trees=[],tiles=[];
    const world={altitude:(x,z)=>x*.02+z*.01,trees};
    for(let k=0;k<9;k++){
      const x=k%3*48,z=48*Math.floor(k/3);
      for(let j=0;j<(k%2?2:1);j++){
        const t=[x+7+(k/3|0)*13+j*8,z+24,14+(k+j)%5,Number((k+j)%3===1)];
        t.id=trees.length;trees.push(t);grid.insert(t,...t.slice(0,2))
      }
      tiles.push(grid.get(x,z))
    }
    async function compare(gpu){
      const r=gpu?new T.WebGPURenderer({device}):new GL.WebGLRenderer();
      if(gpu)await r.init();
      const palette=await loadPalette(true,false,null,true),light=new Light(r,palette,1);
      const u=light.u;
      u.shadeOn.value=0;u.time.value=23.61;
      const field=new T.DataTexture(new Uint8Array([96,91,110,0,180,179,183,0]),1,2);
      field.minFilter=field.magFilter=T.LinearFilter;field.needsUpdate=true;
      u.skyField.value=field;u.probeRect.value.set(-512,-512,.001,.001);
      r.setRenderTarget(light.target);r.clear();r.setRenderTarget(null);
      u.outsideMap.value=light.target.depthTexture;
      light.crowns=loadCrowns(light,atlas);
      const scene=new T.Scene(),cam=new T.OrthographicCamera(-80,80,20,-20,.1,700);
      cam.position.set(72,13,285);
      cam.updateMatrixWorld();
      const rt=gpu?new T.RenderTarget(width,height,{type:T.HalfFloatType}):new GL.WebGLRenderTarget(width,height);
      r.setRenderTarget(rt);r.setClearColor(0,0);
      const batch=new StreamedStand(0,grid,0,0,light);
      const translate=gameMaterials();
      async function draw(mesh){
        if(gpu)mesh.material=translate(mesh,light.crowns);
        r.render(scene,cam);
        if(gpu)return r.readRenderTargetPixelsAsync(rt,0,0,width,height);
        const pixels=new Uint8Array(width*height*4);
        r.readRenderTargetPixels(rt,0,0,width,height,pixels);
        return pixels
      }
      function set(i,on){
        if(on)batch.add(i,tiles[i],world,identity);
        else batch.remove(i);
        batch.flush()
      }
      let pixels=0,checks=0;
      async function check(){
        const replacement=distantStand([...batch.tiles.values()].flat(),world,light,identity);
        const actual=await draw(batch.node.children[0]);
        batch.node.visible=false;
        scene.add(replacement);
        const expected=await draw(replacement.children[0]);
        scene.remove(replacement);replacement.children[0].geometry.dispose();
        batch.node.visible=true;
        const mismatch=actual.findIndex((v,i)=>v!==expected[i]);
        if(mismatch>=0)throw Error('Stale '+(gpu?'WebGPU':'WebGL')+' frame '+checks+', byte '+mismatch);
        let n=0;
        for(let i=0;i<actual.length;i+=4)if(actual[i]||actual[i+1]||actual[i+2])n++;
        if(n<25)throw Error('Empty draw');
        pixels+=n;checks++
      }
      set(5,true);scene.add(batch.node);
      await check();
      set(1,true);await check();
      set(7,true);await check();
      set(5,false);await check();
      // Pending updates can span several frames outside the view frustum.
      cam.position.x=800;cam.updateMatrixWorld();
      for(const i of [4,8,0,3,2,6,5]){
        set(i,true);r.render(scene,cam)
      }
      cam.position.x=72;cam.updateMatrixWorld();
      await check();
      set(5,false);await check();
      set(0,false);set(3,false);set(5,true);set(0,true);
      await check();
      u.foliageYear.value.set(1,0,0,1);
      await check();
      if(!gpu&&r.getContext().getError())throw Error('WebGL validation failed');
      r.setRenderTarget(null);rt.dispose();light.target.dispose();r.dispose();
      return {checks,pixels}
    }
    return {gl:await compare(false),gpu:await compare(true),error:(await device.popErrorScope())?.message}
  });
  console.log(values);
  assert.deepEqual(errors,[]);
  assert.equal(values.error,undefined);
  assert.equal(values.gl.checks,8);assert.equal(values.gpu.checks,8)
}finally{await browser.close()}
