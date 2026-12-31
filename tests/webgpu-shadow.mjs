// Render a depth and packed-blocker map in each backend. Compare local,
// outer and combined shadow coverage, including the two penumbra filters.
// World geometry and PCF thresholds are shared with the campus renderer.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';
import {common} from '../src/light.js';
import {writeBlocker} from '../src/penumbra.js';

const browser=await chromium.launch({
  executablePath:process.env.CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
  args:['--enable-features=Vulkan','--use-vulkan=swiftshader','--disable-vulkan-surface','--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try{
  const page=await browser.newPage(),errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1400))});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://localhost/**',r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({body:`<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/webgpu":"/node_modules/three/build/three.webgpu.js","three/tsl":"/node_modules/three/build/three.tsl.js"}}</script>`,
      contentType:'text/html'});
    if(/^\/src\/[\w/-]+\.js$/.test(path)||/^\/node_modules\/three\/build\/three\.(webgpu|tsl|nodes|core|module)\.js$/.test(path))
      return r.fulfill({path:'.'+path,contentType:'text/javascript'});
    return r.fulfill({status:404,body:''})
  });
  await page.goto('http://localhost/');
  const report=await page.evaluate(async ({common,writeBlocker})=>{
    const T=await import('three/webgpu'),GL=await import('three');
    const {normalWorldGeometry,uniform,vec4}=await import('three/tsl');
    const {surveyShadow,outsideShadow,shadowMaterials,surveyWGSL}=await import('/src/webgpu/campus-shadow.js');
    const adapter=await navigator.gpu.requestAdapter(),device=await adapter.requestDevice();
    device.pushErrorScope('validation');
    const raw=await device.createShaderModule({code:surveyWGSL}).getCompilationInfo();
    const standaloneErrors=[...raw.messages].filter(m=>m.type==='error').map(m=>m.message);
    const compile=device.createShaderModule.bind(device);
    const declarations=[],bindings=[];
    device.createShaderModule=opts=>{
      if(opts.code.includes('fn surveyVisibility')){
        bindings.push(opts.code.split('\n').filter(l=>l.includes('texture_depth_2d')&&l.includes('@binding')).length);
        declarations.push(['solarRing','outerVisibility','surveyVisibility'].map(name=>opts.code.split('fn '+name).length-1))
      }
      return compile(opts)
    };
    const gpu=new T.WebGPURenderer({device});
    await gpu.init();
    const gl=new GL.WebGLRenderer({alpha:true});
    const width=96,height=64;
    const trials=[
      ['plain',0,1,0,12,0],['soft',1,1,0,12,0],['fine',2,1,0,12,0],
      ['wind',2,1,1.937,12,0],['fade',2,1,1.937,49,0],['far',2,1,1.937,78,0],
      ['overcast',1,1,0,12,.39],['off',2,0,0,12,0],['farEdge',2,1,0,24,0,51.37],
      ['outsideLocalDepth',2,1,0,12,0,0,-181],['outsideBoth',2,1,0,12,0,0,-580]
    ];
    const fixtures=[
      // x, y, distance in front of the receiver, width, height, wind flag
      [-6.36,4.42,4.94,14.219,6.012,false],[4.02,-.2,9.21,4.182,11.513,true],
      [8.227,5.583,11.12,4.304,3.718,true],[12.76,-6.78,2.98,13.487,2.915,false],
      [-11.117,-4.632,12.36,5.52,5.76,true],[19.33,5.018,7.483,2.783,6.16,false]
    ];
    const vertexShader=`
      varying vec3 vP,vN;
      void main(){
        vec4 world=modelMatrix*vec4(position,1.);
        vP=world.xyz;vN=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`;
    async function backend(renderer,isGPU){
      const lib=isGPU?T:GL;
      const target=(w,h,options)=>isGPU?new T.RenderTarget(w,h,options):new GL.WebGLRenderTarget(w,h,options);
      const makeCaster=isGPU?shadowMaterials(mesh=>mesh.material):null;
      function cascade(far){
        const size=far?128:256,span=far?60:20;
        const depth=new lib.DepthTexture(size,size,lib.UnsignedIntType);
        depth.magFilter=depth.minFilter=lib.LinearFilter;
        depth.compareFunction=lib.LessEqualCompare;
        const map=target(size,size,{depthTexture:depth,format:far?lib.RedFormat:lib.RGFormat,
          minFilter:lib.NearestFilter,magFilter:lib.NearestFilter});
        const cam=new lib.OrthographicCamera(-span,span,span,-span,1,far?701:270);
        cam.position.z=far?200:100;
        const scene=new lib.Scene();
        const boxes=far?[...fixtures.slice(0,2),[10.11,2.07,3.49,7.12,4.32],[53.82,.14,4.17,12.24,8.33]]:fixtures;
        for(const [x,y,z,w,h,moving=false] of boxes){
          // Keep boundaries on texel edges. A subpixel triangle landing
          // at a sample centre can be filled on just one backend before
          // any PCF filtering takes place.
          const spacing=2*span/size;
          const edge=v=>Math.round(v/spacing)*spacing;
          const left=edge(x-w/2),right=edge(x+w/2),bottom=edge(y-h/2),top=edge(y+h/2);
          const geometry=new lib.PlaneGeometry(right-left,top-bottom);
          geometry.setAttribute('tile',new lib.Float32BufferAttribute(Array(4).fill(moving?61:0),1));
          const mesh=new lib.Mesh(geometry);
          mesh.position.set((left+right)/2,(bottom+top)/2,z);
          if(isGPU){
            if(moving){
              mesh.userData.depth={};
              mesh.material=new T.MeshBasicNodeMaterial();
              mesh.material.maskShadowNode=null
            }
            mesh.material=makeCaster(mesh,{uniforms:{trees:{value:null}}})
          }else{
            mesh.material=new GL.ShaderMaterial({vertexShader,fragmentShader:writeBlocker+
              'void main(){gl_FragColor=blockerDepth('+(moving?'1.':'0.')+');}'})
          }
          scene.add(mesh)
        }
        renderer.setRenderTarget(map);renderer.setClearColor(0,0);renderer.render(scene,cam);
        const matrix=new lib.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
        return {matrix,map,depth,size}
      }
      const near=cascade(false),far=cascade(true);
      const u={
        sun:{value:new lib.Vector3(.37,.61,.743).normalize()},keyLight:{value:new lib.Vector4()},
        time:{value:0},shadeOn:{value:1},highQuality:{value:0},
        sunVP:{value:near.matrix},outsideVP:{value:far.matrix},
        shadows:{value:near.depth},blockers:{value:near.map.texture},texel:{value:1/near.size},
        outsideMap:{value:far.depth},farPixel:{value:1/far.size}
      };
      let material;
      if(isGPU){
        const local=surveyShadow(u,normalWorldGeometry);
        const outer=outsideShadow(u,normalWorldGeometry);
        material=new T.MeshBasicNodeMaterial();
        material.outputNode=vec4(local,outer,local.mul(uniform(u.keyLight.value).x.oneMinus()),1)
      }else{
        material=new GL.ShaderMaterial({uniforms:u,vertexShader,fragmentShader:common+`
          varying vec3 vP,vN;
          void main(){
            vec3 n=normalize(vN);
            float local=sunReaching(vP,n);
            float outer=shadeOn<.5?1.:outsideShadow(vP,n);
            gl_FragColor=vec4(local,outer,visibility(vP,n),1.);
          }`})
      }
      const targetScreen=target(width,height,{type:lib.HalfFloatType});
      renderer.setRenderTarget(targetScreen);
      const scene=new lib.Scene();
      const receiver=new lib.Mesh(new lib.PlaneGeometry(48,32),material);
      scene.add(receiver);
      const camera=new lib.OrthographicCamera(-24,24,16,-16,.1,1024);
      const values={};
      for(const [tag,quality,on,t,d,power,x=0,z=0] of trials){
        camera.position.set(x+1.927,.302,z+d);
        receiver.position.set(x+1.927,.302,z);
        u.time.value=t;u.highQuality.value=quality;u.shadeOn.value=on;u.keyLight.value.x=power;
        if(!isGPU)material.uniformsNeedUpdate=true;
        renderer.render(scene,camera);
        const pixels=isGPU?await renderer.readRenderTargetPixelsAsync(targetScreen,0,0,width,height):
          new Uint16Array(width*height*4);
        if(!isGPU)renderer.readRenderTargetPixels(targetScreen,0,0,width,height,pixels);
        const frame=new Float32Array(width*height*3);
        for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let k=0;k<3;k++){
          const index=((isGPU?height-1-y:y)*width+x)*4+k;
          frame[(y*width+x)*3+k]=lib.DataUtils.fromHalfFloat(pixels[index])*255
        }
        values[tag]=frame
      }
      renderer.setRenderTarget(null);
      targetScreen.dispose();near.map.dispose();far.map.dispose();
      return values
    }
    const webgl=await backend(gl,false),webgpu=await backend(gpu,true),cases={};
    const error=await device.popErrorScope();
    const diff=(a,b)=>{
      let max=0,sum=0,nonzero=0;
      for(let j=0;j<a.length;j++){
        const delta=Math.abs(a[j]-b[j]);
        max=Math.max(max,delta);sum+=delta*delta;if(delta>.25)nonzero++
      }
      return {max,rms:Math.sqrt(sum/a.length),nonzero}
    };
    const channel=(tag,k=0)=>webgpu[tag].filter((_,i)=>i%3===k);
    for(const [tag] of trials){
      const values=channel(tag);
      cases[tag]={...diff(webgpu[tag],webgl[tag]),dark:values.filter(x=>x<14).length,
        lit:values.filter(x=>x>250).length,partial:values.filter(x=>x>=14&&x<=250).length}
    }
    return {bindings,error:error?.message,standaloneErrors,declarations,cases,channels:width*height*trials.length*3,
      changes:{soft:diff(channel('plain'),channel('soft')),fine:diff(channel('soft'),channel('fine')),
        wind:diff(channel('fine'),channel('wind')),fade:diff(channel('wind'),channel('fade')),
        power:diff(channel('overcast',0),channel('overcast',2)),outer:diff(channel('far',0),channel('far',1))}}
  },{common,writeBlocker});
  if(process.argv.includes('--verbose'))console.dir(report,{depth:4});
  assert.deepEqual(errors,[]);
  assert.equal(report.error,undefined);
  assert.deepEqual(report.standaloneErrors,[]);
  assert.ok(report.declarations.length>0);
  for(const d of report.declarations)assert.deepEqual(d,[1,1,1],'TSL must share one shadow helper per module');
  for(const count of report.bindings)assert.equal(count,2,'sashes and local PCF share the same outer depth map');
  let max=0;
  for(const [tag,trial] of Object.entries(report.cases)){
    assert.ok(trial.max<=.5&&trial.rms<=.05,`${tag}: ${JSON.stringify(trial)}`);
    max=Math.max(max,trial.max)
  }
  for(const key of ['soft','fine','wind','fade','power'])assert.ok(report.changes[key].nonzero>0,key+' coverage');
  assert.equal(report.changes.outer.nonzero,0,'outside camera range uses only the outer cascade');
  const {off,fine,outsideBoth}=report.cases;
  assert.ok(fine.dark>40&&fine.lit>40&&fine.partial>40);
  assert.equal(off.dark+off.partial,0);
  assert.equal(outsideBoth.dark+outsideBoth.partial,0);
  console.log('WebGL/WebGPU solar shadow comparison',report.channels,'channels, maximum delta',max.toFixed(3))
}finally{await browser.close()}
