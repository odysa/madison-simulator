// CHROME=/path/to/chromium node tests/native-climate.mjs
// Exercise the production climate session, frame packing and sky WGSL
// without a campus download, a game boot, or a fixed exposure screenshot.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {chromium} from 'playwright';
import {Light} from '../src/light.js';
import {conditions} from '../src/climate.js';
import {nativeEnvironment,nativeWeather,writeNativeWeather} from '../src/native-environment.js';
import {cameraBytes,frameWGSL} from '../src/native-shader.js';
import {skyWGSL} from '../src/native-sky.js';
import {windAt} from '../src/wind.js';

const light=new Light({capabilities:{maxTextureSize:4096}},{userData:{}},2);
const game={light,camera:{position:new Vector3()},settings:{},time:12};
nativeEnvironment(game);
function sample(time,weather='clear',season='fall',report=null){
  const now=new Date('2026-12-31T18:00:00Z');
  const scene=game.outlook=conditions({time,weather,season},now,report);
  light.setScene(scene);
  nativeWeather(game);
  const frame=new Float32Array(cameraBytes/4);
  writeNativeWeather(frame,0,light);
  const dusk=light.u.dusk.value.z;
  frame.set([1,1-.33*dusk,1-.55*dusk,1],44);
  assert.deepEqual([...frame.slice(36,39)],scene.solarDirection.map(Math.fround));
  assert.equal(frame[39],Math.fround(scene.power));
  assert.equal(frame[151],+scene.moonlit);
  return [...frame]
}

const day=sample('morning'),night=sample('night'),sunset=sample('sunset');
assert(night[37]<-.5&&night[49]>.5&&night[43]===1);
assert(sunset[37]>0&&sunset[37]<.05&&sunset[49]>.139);
assert.deepEqual(day.slice(144,152),[0,0,0,0,0,0,0,0]);
assert.deepEqual(sample('morning','clear','spring').slice(144,147),[0,1,1]);
assert.deepEqual(sample('morning','clear','summer').slice(144,148),[0,1,0,1]);
const winter=sample('noon','clear','winter'),storm=sample('noon','snow','winter');
assert.deepEqual(winter.slice(144,148),[1,0,0,1]);
assert(winter[42]===0&&winter[149]>.85&&storm[42]===1&&storm[149]>winter[149]);
const fog=sample('noon','auto','auto',{weather:'fog',visibility:300,snowDepth:0});
assert(fog[41]===0&&fog[148]>.29&&fog[149]===0&&fog[150]===Math.fround(.01));
assert.equal(light.u.weatherTime.value,12);
game.time+=2;
sample('noon','fog');
assert.equal(light.u.weatherTime.value,12+2*.24);
assert.equal(game.wind.speed,windAt(game.time).speed*.24);
game.settings.reduce=true;
const rain=sample('noon','rain');
assert(rain[41]===1&&rain[148]===1&&rain[138]===0);
assert.equal(game.wind.speed,windAt(game.time).speed*1.51);
assert.equal(light.u.weatherTime.value,12+2*.24);
console.log('Climate frame, snow cover, seasonal foliage, wind and local solar direction passed');

const code=frameWGSL+skyWGSL+`
@fragment fn sampleSky(@builtin(position) p:vec4f)->@location(0) vec4f{
  // Constant rays across each quad keep derivatives independent of neighbours.
  let side=normalize(vec3f(.8,.21,-.6));
  let level=normalize(vec3f(.8,.001,-.6));
  let rays=array<vec3f,3>(side,level,frame.dir.xyz);
  let k=u32(p.x)/2u;
  let color=sky(rays[min(k,2u)]);
  return vec4f(select(color,keyRadiance(),k==3u),1.);
}`;
const image=name=>{
  const {width,height,data}=light.u[name].value.image;
  return {width,height,bytes:Buffer.from(data).toString('base64')}
};
const browser=await chromium.launch({executablePath:process.env.CHROME,args:[
  '--no-sandbox','--enable-gpu','--enable-features=Vulkan,WebGPUService',
  '--use-angle=swiftshader','--use-vulkan=swiftshader','--disable-vulkan-surface',
  '--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--disable-dev-shm-usage','--ignore-gpu-blocklist'
]});
try{
  const page=await browser.newPage();
  await page.route('http://localhost/**',r=>r.fulfill(r.request().url().endsWith('.js')?
    {contentType:'text/javascript',body:readFileSync(new URL('../src/native-sky.js',import.meta.url))}:
    {contentType:'text/html',body:'<title>Native sky samples</title>'}));
  await page.goto('http://localhost/');
  const rows=await page.evaluate(async({code,frames,table,clouds})=>{
    const {createSky}=await import('/sky.js');
    const d=await((await navigator.gpu?.requestAdapter()||await navigator.gpu?.requestAdapter({forceFallbackAdapter:true}))).requestDevice();
    d.pushErrorScope('validation');
    const tex=({width,height,bytes})=>({value:{image:{width,height,data:Uint8Array.from(atob(bytes),c=>c.charCodeAt(0))}}});
    const u={clearSky:{value:1},weatherTime:{value:12},scatterLUT:tex(table),cloudField:tex(clouds)};
    const sky=createSky(d,{light:{u}});
    const layout=d.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.FRAGMENT,buffer:{}}]});
    const module=d.createShaderModule({code});
    const {messages}=await module.getCompilationInfo();
    for(const msg of messages)if(msg.type==='error')throw Error(msg.lineNum+' '+msg.message);
    const pipeline=await d.createRenderPipelineAsync({
      layout:d.createPipelineLayout({bindGroupLayouts:[layout,sky.layout]}),
      vertex:{module,entryPoint:'triangle'},
      fragment:{module,entryPoint:'sampleSky',targets:[{format:'rgba8unorm'}]}
    });
    const color=d.createTexture({size:[8,1],format:'rgba8unorm',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
    const output=d.createBuffer({size:256*frames.length,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
    const cmd=d.createCommandEncoder();
    for(const [index,frame] of frames.entries()){
      const buffer=d.createBuffer({size:frame.length*4,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
      d.queue.writeBuffer(buffer,0,new Float32Array(frame));
      const group=d.createBindGroup({layout,entries:[{binding:0,resource:{buffer}}]});
      const pass=cmd.beginRenderPass({colorAttachments:[{view:color.createView(),loadOp:'clear',storeOp:'store'}]});
      pass.setPipeline(pipeline);pass.setBindGroup(0,group);pass.setBindGroup(1,sky.group);pass.draw(3);pass.end();
      cmd.copyTextureToBuffer({texture:color},{buffer:output,offset:256*index,bytesPerRow:256},[8,1])
    }
    d.queue.submit([cmd.finish()]);
    const error=await d.popErrorScope();
    if(error)throw Error(error.message);
    await output.mapAsync(GPUMapMode.READ);
    const data=new Uint8Array(output.getMappedRange());
    const result=frames.map((_,i)=>[0,8,16,24].map(j=>[...data.slice(256*i+j,256*i+j+3)]));
    output.unmap();sky.destroy();d.destroy();return result
  },{code,frames:[day,night],table:image('scatterLUT'),clouds:image('cloudField')});
  console.log('Linear RGB8 samples (off-axis, horizon, disc, direct light)',rows);
  const [[sky,horizon,sun,direct],[dark,low,moon,key]]=rows;
  assert(sky[1]>60&&horizon[1]>90&&sun[0]>200&&direct[0]>200);
  // The production cloud volume partly covers the moon at this time.
  assert(dark[1]<18&&low[1]<18&&moon[2]>4*dark[2]&&moon[2]>2*low[2]);
  assert(key[0]>0&&key[2]>key[0]&&key[2]<40);
}finally{await browser.close()}
