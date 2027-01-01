// CHROME=/path/to/chromium node tests/native-trail.mjs
// Two cross sections through the actual 4.2 m Temin path. Exercise the
// production material, texture bindings and terrain shader without a game boot.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {chromium} from 'playwright';
import {shoulderField,side} from '../src/trail.js';
import {classify,surfaceWGSL} from '../src/native-surface.js';
import {cameraBytes,frameWGSL,sceneWGSL} from '../src/native-shader.js';
import {detailsWGSL} from '../src/native-details.js';

const read=file=>readFileSync(new URL(file,import.meta.url));
const {roads}=JSON.parse(gunzipSync(read('../public/world/campus.gz')));
const origin={x:-768,y:-128},map=shoulderField(roads,origin.x,origin.y);
assert.equal(map.image.data.length,side*side);
const uniforms={groundMap:{},tileOrigin:{value:origin},shoulders:{value:map},
  levelCoverage:{value:1.25},morphDirection:{value:1}};
const {kind,extra}=classify({uniforms},{attributes:{}},{});
assert.equal(kind,1);
assert.deepEqual(extra,[.75,-768,-128,1.25]);
assert.equal(shoulderField(roads,0,0),null);

const code='diagnostic(off, derivative_uniformity);\n'+frameWGSL+sceneWGSL+surfaceWGSL+detailsWGSL+`
@fragment fn section(@builtin(position) p:vec4f)->@location(0) vec4f{
  var i:Vary;
  let center=select(vec2f(-697.,-100.7),vec2f(-724.33,-110.086),p.y>1.);
  i.world=vec3f(center.x,2.42,center.y+(p.x-32.5)*.25);
  i.uv=vec2f(.5);
  return vec4f(terrainAt(i,6.).color,1.);
}`;
const browser=await chromium.launch({executablePath:process.env.CHROME,args:[
  '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
  '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
  '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
]});
try{
  const page=await browser.newPage();
  await page.route('http://localhost/**',route=>route.fulfill(route.request().url().endsWith('.js')?
    {contentType:'text/javascript',body:read('../src/native-surface-textures.js')}:
    {contentType:'text/html',body:'<title>Temin path</title>'}));
  await page.goto('http://localhost/');
  const result=await page.evaluate(async({cameraBytes,code,extra,side,field})=>{
    const {createSurface}=await import('/textures.js');
    const d=await((await navigator.gpu?.requestAdapter()||await navigator.gpu?.requestAdapter({forceFallbackAdapter:true}))).requestDevice();
    d.pushErrorScope('validation');
    // Neutral detail, green grass and pale gravel isolate the road mask.
    const array=depth=>{
      const data=new Uint8Array(depth*4);
      for(let j=0;j<depth;j++)data.set([128,128,128,255],4*j);
      for(const j of depth===8?[6]:[5,37])data.set([173,159,134,156],4*j);
      for(const j of depth===8?[2]:[1,36])data.set([42,110,30,156],4*j);
      return {value:{image:{data,width:1,height:1,depth}}}
    };
    const surface=await createSurface(d,{light:{u:{palette:array(76),closeTex:array(8)}}});
    const a=d.createBindGroupLayout({entries:[0,1].map(binding=>({
      binding,visibility:GPUShaderStage.FRAGMENT,buffer:{type:'uniform'}
    }))});
    const module=d.createShaderModule({code});
    const pipeline=await d.createRenderPipelineAsync({
      layout:d.createPipelineLayout({bindGroupLayouts:[a,surface.layout]}),
      vertex:{module,entryPoint:'triangle'},
      fragment:{module,entryPoint:'section',targets:[{format:'rgba8unorm'}]}
    });
    const entries=[cameraBytes,192].map((size,binding)=>({binding,resource:{
      buffer:d.createBuffer({size,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    }}));
    d.queue.writeBuffer(entries[1].resource.buffer,96,new Float32Array(extra));
    const matrices=d.createBindGroup({layout:a,entries});
    const bank={image:{data:Uint8Array.from(atob(field),c=>c.charCodeAt(0)),width:side,height:side}};
    const color=d.createTexture({size:[64,2],format:'rgba8unorm',
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
    const output=d.createBuffer({size:512,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    async function draw(shoulders,falling=0,settled=0){
      const frame=new Float32Array(cameraBytes/4);
      frame[42]=falling;frame[149]=settled;
      d.queue.writeBuffer(entries[0].resource.buffer,0,frame);
      const groundMap={value:{image:{width:1,height:1,data:new Uint8Array([0,0,0,255])}}};
      const group=surface.forMaterial({uniforms:{groundMap,shoulders}});
      const cmd=d.createCommandEncoder();
      const pass=cmd.beginRenderPass({colorAttachments:[{view:color.createView(),loadOp:'clear',storeOp:'store'}]});
      pass.setPipeline(pipeline);pass.setBindGroup(0,matrices);pass.setBindGroup(1,group);pass.draw(3);pass.end();
      cmd.copyTextureToBuffer({texture:color},{buffer:output,bytesPerRow:256},[64,2]);
      d.queue.submit([cmd.finish()]);await output.mapAsync(GPUMapMode.READ);
      const red=new Uint8Array(output.getMappedRange()).filter((_,i)=>i%4===0);
      output.unmap();return [red.slice(0,64),red.slice(64)].map(row=>({
        center:row[32],left:row[0],right:row[63],width:row.filter(r=>r>130).length*.25
      }))
    }
    const path=await draw({value:bank}),grass=await draw();
    const flurries=await draw(null,1),snowpack=await draw(null,0,.86);
    const error=(await d.popErrorScope())?.message;
    surface.destroy();d.destroy();return {path,grass,flurries,snowpack,error}
  },{cameraBytes,code,extra,side,field:Buffer.from(map.image.data).toString('base64')});
  console.log(result);
  assert(!result.error);
  assert.deepEqual(result.flurries,result.grass);
  for(const [i,p] of result.path.entries()){
    const g=result.grass[i];
    assert(result.snowpack[i].center>g.center+40);
    assert(p.center>g.center+80&&p.width>3.4&&p.width<5.6);
    assert.equal(p.left,g.left);assert.equal(p.right,g.right);assert.equal(g.width,0)
  }
}finally{await browser.close()}
