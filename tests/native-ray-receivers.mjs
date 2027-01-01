// CHROME=/path/to/chromium node tests/native-ray-receivers.mjs
// Render each face to one texel with its normal pointing away from the eye.
// A valid receiver flips that normal and writes a positive reflection weight.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {DataUtils} from 'three';
import {vertexBuffers} from '../src/native-mesh.js';
import {cameraBytes,frameWGSL,sceneWGSL} from '../src/native-shader.js';
import {surfaceWGSL,rayReceiverMaterial} from '../src/native-surface.js';
import {detailsWGSL} from '../src/native-details.js';

const traffic=(z,y)=>({uniforms:{ride:{value:{z}},shape:{value:{y}}}});
assert(rayReceiverMaterial(traffic(.9,1)));
assert(!rayReceiverMaterial(traffic(.1,1))&&!rayReceiverMaterial(traffic(1,0)));
assert(rayReceiverMaterial({uniforms:{rider:{},shaft:{}}}));
assert(!rayReceiverMaterial({uniforms:{rider:{}}}));

// Name, expected coverage, kind, tile, optional UV and distance.
const faces=[
  ['pane',1,12,-1],['frost',0,12,-15],['glass',1,12,-13],['bar',0,12,-13,0],
  ['sash',1,12,16,.37,.54],['outer wall',0,12,16,.02,.95],['brick',0,12,7],
  ['chair',1,24,0],['hole',0,24,30],['distant chair',0,24,0,.5,.5,16],
  ['paint',1,9,-2],['windshield',1,9,-1],['tire',0,9,-4],
  ['hull',1,7,3],['blade',1,7,18],['chrome',1,7,1],['cord',0,7,8]
];
const code='diagnostic(off, derivative_uniformity);\n'+frameWGSL+sceneWGSL+surfaceWGSL+detailsWGSL;
const samples=faces.map(([,,kind,tile,u=.5,v=.5,dist=4])=>[kind,DataUtils.toHalfFloat(tile),u,v,dist]);
const browser=await chromium.launch({executablePath:process.env.CHROME,args:[
  '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
  '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
  '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
]});
try{
  const page=await browser.newPage();
  await page.route('http://localhost/**',r=>r.fulfill({contentType:'text/html',body:'<title>Receivers</title>'}));
  await page.goto('http://localhost/');
  const results=await page.evaluate(async({cameraBytes,code,vertexBuffers,samples})=>{
    const d=await((await navigator.gpu?.requestAdapter()||await navigator.gpu?.requestAdapter({forceFallbackAdapter:true}))).requestDevice();
    d.pushErrorScope('validation');
    const module=d.createShaderModule({code});
    const pipeline=await d.createRenderPipelineAsync({
      layout:'auto',vertex:{module,entryPoint:'rayReceiverVertex',buffers:vertexBuffers},
      fragment:{module,entryPoint:'rayReceiver',targets:[{format:'rgba16float'}]}
    });
    const B=GPUBufferUsage,T=GPUTextureUsage;
    const buffer=(size,usage)=>d.createBuffer({size,usage:usage|B.COPY_DST});
    const bind=(i,inputs)=>d.createBindGroup({layout:pipeline.getBindGroupLayout(i),
      entries:inputs.map(([binding,resource])=>({binding,resource}))});
    const camera=buffer(cameraBytes,B.UNIFORM),model=buffer(192,B.UNIFORM);
    const frame=bind(0,[[0,{buffer:camera}],[1,{buffer:model}],[2,{buffer:buffer(64,B.STORAGE)}]]);
    const palette=d.createTexture({size:[1,1,76],format:'rgba8unorm',usage:T.TEXTURE_BINDING});
    const lawn=d.createTexture({size:[1,1],format:'rgba32float',usage:T.TEXTURE_BINDING});
    const surface=bind(1,[[0,d.createSampler()],[2,palette.createView()],[11,lawn.createView()]]);
    const color=d.createTexture({size:[1,1],format:'rgba16float',usage:T.RENDER_ATTACHMENT|T.COPY_SRC});
    const output=buffer(8*samples.length,B.MAP_READ);
    const vertices=buffer(132,B.VERTEX),instance=buffer(80,B.VERTEX);
    const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
    const vp=new Float32Array(identity);vp[10]=.01;
    d.queue.writeBuffer(camera,0,vp);
    d.queue.writeBuffer(model,0,new Float32Array(identity));
    for(const [j,[kind,tile,u,v,dist]] of samples.entries()){
      const data=new Float32Array(33),bits=new Uint16Array(data.buffer);
      for(let i=0;i<3;i++){
        data.set([i===1?3:-1,i===2?3:-1,-dist,u,v],i*11);
        bits[i*22+12]=0xbc00; // half(-1), normal.z
        bits[i*22+17]=tile
      }
      d.queue.writeBuffer(vertices,0,data);
      d.queue.writeBuffer(model,80,new Float32Array([kind]));
      const cmd=d.createCommandEncoder();
      const pass=cmd.beginRenderPass({colorAttachments:[{view:color.createView(),loadOp:'clear',storeOp:'store'}]});
      pass.setPipeline(pipeline);pass.setBindGroup(0,frame);pass.setBindGroup(1,surface);
      pass.setVertexBuffer(0,vertices);pass.setVertexBuffer(1,instance);pass.draw(3);pass.end();
      cmd.copyTextureToBuffer({texture:color},{buffer:output,offset:j*8},[1,1]);
      d.queue.submit([cmd.finish()])
    }
    await output.mapAsync(GPUMapMode.READ);
    const values=Array.from(new Uint16Array(output.getMappedRange()));
    const error=await d.popErrorScope();
    d.destroy();
    if(error)throw Error(error.message);
    return values
  },{cameraBytes,code,vertexBuffers,samples});
  for(const [j,[name,active]] of faces.entries()){
    const [x,y,z,weight]=results.slice(j*4,j*4+4).map(DataUtils.fromHalfFloat);
    assert(x===0&&y===0&&z===active,name);
    assert(active?weight>0&&weight<=1:weight===0,name)
  }
  console.log('WebGPU ray receiver checks passed',faces.length)
}finally{await browser.close()}
