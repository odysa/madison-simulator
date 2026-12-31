// Compare real outdoor survey tiles across seasons and lighting changes.
// Includes the compact color/relief scans, walking map, swept streetwork,
// actual lamp field, headlight motion and the afternoon probe swap. The
// sun cascade is isolated in webgpu-shadow.mjs. Precipitation quads are
// covered separately by webgpu-distance.mjs. Does not enable user settings.
// OUT=results/weather node tests/webgpu-weather.mjs
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {chromium} from 'playwright';

const out=process.env.OUT;
const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage(),errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))});
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({body:'<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>',
      contentType:'text/html'});
    if(/^\/art\/compact\/[a-z-]+\.webp$/.test(path))return r.fulfill({path:'public'+path,contentType:'image/webp'});
    if(/^\/world\/[a-z-]+\.gz$/.test(path))return r.fulfill({path:'public'+path,contentType:'application/octet-stream'});
    if(/^\/src\/[\w/-]+\.(js|json)$/.test(path)||/^\/node_modules\/three\/(build\/three\.(webgpu|tsl|nodes|core|module)|examples\/jsm\/utils\/BufferGeometryUtils)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:path.endsWith('.js')?'text/javascript':'application/json'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const values=await page.evaluate(async save=>{
    const T=await import('three/webgpu'),GL=await import('three');
    const {readCampus,unpack}=await import('/src/geo.js');
    const {getImage,loadPalette,Light}=await import('/src/light.js');
    const {conditions}=await import('/src/climate.js');
    const {buildGround}=await import('/src/ground.js');
    const {Street}=await import('/src/street.js');
    const {Roadside}=await import('/src/roadside.js');
    const {WalkField}=await import('/src/walk-surface.js');
    const {NightLights}=await import('/src/night-lights.js');
    const {gameMaterials}=await import('/src/webgpu/game-materials.js');
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    const [world,palette,bounce]=await Promise.all([readCampus(),loadPalette(true),unpack('light')]);
    const width=256,height=144,gl=new GL.WebGLRenderer({alpha:true}),gpu=new T.WebGPURenderer({device,alpha:true});
    await gpu.init();
    if(!gpu.backend.isWebGPUBackend)throw Error('No WebGPU backend');
    const output=new GL.WebGLRenderTarget(width,height),target=new T.RenderTarget(width,height);
    const scene=new T.Scene(),light=new Light(gl,palette,1,world,bounce);
    const camera=new T.PerspectiveCamera(61,width/height,.05,130);
    scene.add(new T.DirectionalLight());
    // Keep the real sampler layouts but isolate solar shadows, tested in
    // webgpu-shadow. Use separate allocation for each API's depth textures.
    light.u.shadeOn.value=0;
    const maps=new Map();
    for(const [renderer,Target,api] of [[gl,GL.WebGLRenderTarget,GL],[gpu,T.RenderTarget,T]]){
      const d=new api.DepthTexture(16,16,api.UnsignedIntType);
      d.minFilter=d.magFilter=api.LinearFilter;d.compareFunction=api.LessEqualCompare;
      const buffer=new Target(16,16,{depthTexture:d});
      renderer.setRenderTarget(buffer);renderer.clear();maps.set(renderer,buffer)
    }
    function shadows(renderer){
      const {depthTexture,texture}=maps.get(renderer);
      light.u.shadows.value=light.u.outsideMap.value=depthTexture;
      light.u.blockers.value=texture
    }
    gl.setRenderTarget(output);gpu.setRenderTarget(target);
    gl.setClearColor(0,0);gpu.setClearColor(0,0);
    light.crowns={uniforms:{crowns:{value:new T.Texture(await getImage('treeline',true))}}};
    const walk=new WalkField(),street=new Street(new T.Scene(),world,light);
    const road=new Roadside(new T.Scene(),world,light);
    const night=new NightLights(scene,world,light,{street,traffic:{group:{visible:false}}},{list:[]});
    scene.add(road.group);
    const unmatched=[],translate=gameMaterials((obj,src,kind)=>unmatched.push([obj.name,kind]));
    const draw=gpu.renderObject.bind(gpu);
    gpu.renderObject=(object,scene,camera,geometry,source,...args)=>{
      draw(object,scene,camera,geometry,translate(object,source,true),...args)
    };
    const ref=new Uint8Array(width*height*4),stride=width*4,rows=[],images={};
    function capture(name,data,flip){
      if(!save)return;
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext('2d'),image=ctx.createImageData(width,height);
      for(let y=0;y<height;y++){
        const k=(flip?height-1-y:y)*stride;
        image.data.set(data.subarray(k,k+stride),y*stride)
      }
      // Contact shade is stored in A, never used as transparency for RGB.
      for(let i=3;i<image.data.length;i+=4)image.data[i]=255;
      ctx.putImageData(image,0,0);images[name+'.png']=canvas.toDataURL().split(',')[1]
    }
    async function compare(name){
      for(const renderer of [gl,gpu]){
        shadows(renderer);
        camera.coordinateSystem=renderer.coordinateSystem;camera.updateProjectionMatrix();
        renderer.render(scene,camera)
      }
      gl.readRenderTargetPixels(output,0,0,width,height,ref);
      const gpuPixels=await gpu.readRenderTargetPixelsAsync(target,0,0,width,height);
      capture('webgl-'+name,ref,true);capture('webgpu-'+name,gpuPixels,false);
      let active=0,mae=0,large=0,rms=0,alpha=0,glSum=0,gpuSum=0;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++){
        const i=y*stride+x*4,j=(height-y-1)*stride+x*4;
        if(!gpuPixels[i+3]&&!ref[j+3])continue;
        active++;
        alpha+=Math.abs(gpuPixels[i+3]-ref[j+3]);
        for(let k=0;k<3;k++){
          const d=Math.abs(gpuPixels[i+k]-ref[j+k]);
          glSum+=ref[j+k];gpuSum+=gpuPixels[i+k];mae+=d;rms+=d*d;
          if(d>20)large++
        }
      }
      const count=active*3;
      rows.push({name,active,mae:mae/count,rms:Math.sqrt(rms/count),large:large/count,
        ao:alpha/active,webgl:glSum/count,webgpu:gpuSum/count})
    }
    const date=new Date('2026-10-15T12:00:00Z');
    for(const [id,x,z,yaw] of [
      ['observatory',-86,81.5,270],['bascom',-226,198,278],['state',324.8,241.8,81],['lakeshore',-697,-100.7,289]
    ]){
      road.update(x,z,1);
      walk.update(world,x,z);
      const ground=buildGround(world,light,Math.floor(x/128)*128,Math.floor(z/128)*128,0,walk);
      scene.add(ground);
      camera.position.set(x,world.altitude(x,z)+1.69,z);
      camera.rotation.set(-.492,-yaw*Math.PI/180,.015,'YXZ');
      for(const [season,weather,time,mode='walk',turn=0] of [
        ['fall','clear','morning'],['spring','fog','sunrise'],['summer','rain','afternoon'],
        ['winter','snow','sunset'],['winter','snow','night'],['fall','rain','night'],
        ['fall','rain','night','bike'],['fall','rain','night','bike',34],['fall','clear','morning','return']
      ]){
        const env=conditions({season,weather,time},date);
        await light.setAfternoon(env.afternoon);
        light.setScene(env);
        night.update(camera,{mode,x,z,yaw:yaw+turn},false);
        await compare([id,weather,time,mode+turn].join('-'))
      }
      ground.removeFromParent();ground.userData.dispose();ground.geometry.dispose()
    }
    const validation=(await device.popErrorScope())?.message;
    return {width,height,rows,images,unmatched,validation,glError:gl.getContext().getError()}
  },!!out);
  const {rows,images,...status}=values;
  if(out){
    mkdirSync(out,{recursive:true});
    for(const [file,data] of Object.entries(images))writeFileSync(join(out,file),Buffer.from(data,'base64'));
    writeFileSync(join(out,'weather.json'),JSON.stringify({...status,rows,errors,browser:browser.version()},null,2)+'\n')
  }
  console.table(rows);
  assert.deepEqual(errors,[]);assert.deepEqual(status.unmatched,[]);
  assert.equal(status.validation,undefined);assert.equal(status.glError,0);
  for(const row of rows){
    assert.ok(row.active>status.width*status.height*.4&&row.webgl>15,row.name+' empty');
    assert.ok(row.mae<3&&row.rms<9&&row.large<.02&&row.ao<1,row.name+' parity')
  }
  for(let i=0;i<rows.length;i+=9){
    for(const api of ['webgl','webgpu']){
      assert.equal(rows[i][api],rows[i+8][api],'restored morning environment');
      assert.ok(rows[i+6][api]>rows[i+5][api],'bike light activated');
      assert.notEqual(rows[i+7][api],rows[i+6][api],'bike light rotated')
    }
  }
}finally{await browser.close()}
