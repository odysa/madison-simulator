import {create,globals} from 'webgpu';
import fs from 'node:fs';
import assert from 'node:assert/strict';
Object.assign(globalThis,globals);
const gpu=create(['backend=vulkan','enable-dawn-features=allow_unsafe_apis']);
const a=await gpu.requestAdapter({forceFallbackAdapter:true})||await gpu.requestAdapter();
console.log(a?.info.description,a?.info.architecture);
const d=await a.requestDevice();
const read=f=>fs.readFileSync(f,'utf8');
const driver=read('../candidate/src/native-sky.js').split('export async function createPost')[1];
const deviceErrors=[];
d.addEventListener("uncapturederror",e=>deviceErrors.push(e.error.message));
const width=256,height=144,N=width*height;
const src=d.createTexture({format:'rgba16float',size:[width,height],usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING});
const out=d.createTexture({format:'rgba8unorm',size:[width,height],usage:GPUTextureUsage.COPY_SRC|GPUTextureUsage.RENDER_ATTACHMENT});
const dump=d.createBuffer({size:N*4,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
async function frame(post,signal,bloom){
 const data=new Uint16Array(N*4);
 for(let i=0;i<N;i++)data.set([0x3500+(i%67)*40,0x3600+(i%113)*20,0x3700+(i%27)*50,0x3c00],4*i);
 if(signal)data.fill(signal,4*(width*30+1),4*(width*30+1)+3);
 d.queue.writeTexture({texture:src},data,{bytesPerRow:width*8},[width,height]);
 const e=d.createCommandEncoder();post.draw(e,src.createView(),out.createView(),1,bloom,width,height);
 e.copyTextureToBuffer({texture:out},{buffer:dump,bytesPerRow:width*4},[width,height]);
 d.queue.submit([e.finish()]);await dump.mapAsync(GPUMapMode.READ);
 const bytes=new Uint8Array(dump.getMappedRange().slice(0));dump.unmap();
 const black=[];
 for(let i=0;i<N;i++)if(!bytes[i*4]&&!bytes[i*4+1]&&!bytes[i*4+2])black.push(i);
 const xx=black.map(i=>i%width),yy=black.map(i=>Math.floor(i/width));
 return {bytes,black:black.length,box:black.length?[Math.min(...xx),Math.min(...yy),Math.max(...xx),Math.max(...yy)]:[]}
}
function extract(s){let i=s.indexOf('fn bright(');assert(i>0);return s.slice(s.lastIndexOf(String.fromCharCode(96),i)+1,s.indexOf(String.fromCharCode(96),i))}
const snapshots={};
for(const [name,base,patched] of [['source','../original/src/native-sky.js','../candidate/src/native-sky.js'],...['index','lab'].map(k=>{
 const entry=read('../stage/dist/'+(k==='index'?'test-v22':'lighting-lab')+'.html');
 const filename=entry.match(new RegExp('assets/('+k+'-[a-z0-9]+.js)'))[1];
 const prev='../baseline/'+(k==='index'?'game':'lab')+'/assets/';
 return [k,prev+fs.readdirSync(prev).find(x=>x.startsWith(k+'-')&&x.endsWith('.js')),'../stage/dist/assets/'+filename]
})]){
 for(const [fixed,path] of [base,patched].entries()){
  const code=extract(read(path));
  const make=Function('postWGSL','return async function createPost'+(name==='lab'?driver.replace('size:16','size:32').replace('new Float32Array(4)','new Float32Array(8)').replace('values[0]=','values[5]=1;values[0]='):driver))(code);
  const post=await make(d,'rgba8unorm');
  for(const [label,sig,on] of [['regular',0,true],['off',0,false],['NaN',0x7e00,true],['+Inf',0x7c00,true],['-Inf',0xfc00,true],['max',0x7bff,true]]){
   const f=await frame(post,sig,on),key=name+'/'+label;
   if(!fixed)snapshots[key]=f;
   const diff=f.bytes.reduce((c,v,i)=>c+(v!==snapshots[key].bytes[i]),0);
   console.log(name,fixed?'fixed':'base',label,'black',f.black,f.box,'changed bytes',diff);
   if(fixed&&['regular','off','max'].includes(label))assert.equal(diff,0);
   if(fixed)assert(f.black<=5);
  }
  post.destroy();
 }
}
assert.deepEqual(deviceErrors,[]);
d.destroy();
