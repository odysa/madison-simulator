// Static Terrace district. Pack each block once and let a compute pass
// toggle drawIndexedIndirect instance counts, with no visibility readback.
import {Group,Matrix4,ShaderMaterial} from 'three';
import {Batch} from '../mesh.js';
import {building} from '../architecture.js';
import {Roadside} from '../roadside.js';

const shader=/* wgsl */`
struct View { vp:mat4x4f, eye:vec4f }
struct Box { low:vec4f, high:vec4f }
struct Draw { count:u32, instances:u32, first:u32, base:i32, firstInstance:u32 }
@group(0) @binding(0) var<uniform> view:View;
@group(0) @binding(1) var<storage,read> bounds:array<Box>;
@group(0) @binding(2) var<storage,read_write> commands:array<Draw>;
@compute @workgroup_size(64)
fn cull(@builtin(global_invocation_id) id:vec3u){
  let i=id.x;
  if(i>=u32(view.eye.w)){return;}
  let b=bounds[i];
  var mask=63u;
  for(var j=0u;j<8u;j++){
    let corner=select(b.low.xyz,b.high.xyz,(vec3u(j)&vec3u(1,2,4))!=vec3u(0));
    let p=view.vp*vec4f(corner,1);
    let lo=p.xyz<vec3f(-p.w,-p.w,0);
    let hi=p.xyz>vec3f(p.w);
    mask &= dot(select(vec3u(0),vec3u(1,2,4),lo),vec3u(1)) |
            dot(select(vec3u(0),vec3u(8,16,32),hi),vec3u(1));
  }
  commands[i].instances=select(0u,1u,mask==0u);
}
struct Varyings {
  @builtin(position) clip:vec4f,
  @location(0) pigment:vec3f,
  @location(1) normal:vec3f,
  @location(2) world:vec3f
}
@vertex fn vertex(@location(0) p:vec3f,@location(1) n:vec4f,@location(2) color:vec4f)->Varyings{
  return Varyings(view.vp*vec4f(p,1.),pow(color.rgb,vec3f(2.2)),n.xyz,p);
}
@fragment fn fragment(v:Varyings)->@location(0) vec4f{
  let sun=normalize(vec3f(-45,55,54));
  let sky=vec3f(.44,.5,.58)+.1*v.normal.y;
  let light=sky+vec3f(.84,.77,.62)*max(dot(v.normal,sun),0.);
  let d=length(v.world-view.eye.xyz)*.0012;
  return vec4f(mix(vec3f(.47,.62,.78),light*v.pigment,exp(-d*d)),1.);
}`;

const stride=20,capacity=4*1024*1024,maxChunks=160;
const x=41,z=30;
const distance=b=>Math.hypot(b.x-x,b.z-z);

function* district(w){
  const buildings=w.buildings.filter(b=>!b.sharedFacade&&distance(b)<280)
    .sort((a,b)=>distance(a)-distance(b));
  for(const b of buildings){
    const m=new Batch(),d=distance(b);
    building(m,b,w,d<215?1:2);
    if(m.idx.length)yield {pos:m.pos,ns:m.ns,col:m.col,idx:m.idx,kind:'buildings'}
  }
  const solid=new ShaderMaterial();
  const road=new Roadside(new Group(),w,{solid,u:{}});
  try{
    // Schedule first so Roadside uses its normal per-frame time budget.
    road.schedule(x,z,2,[0,0]);
    let next=0;
    while(road.jobs.length){
      road.update(x,z,2);
      while(next<road.group.children.length){
        const g=road.group.children[next++].geometry;
        const a=g.attributes;
        yield {pos:a.position.array,ns:a.normal.array,col:a.tint.array,idx:g.index.array,kind:'streets'}
      }
      yield null
    }
  }finally{
    road.group.traverse(o=>o.geometry?.dispose());
    solid.dispose();road.street.dispose()
  }
}

export function districtBatch(device,w){
  const U=GPUBufferUsage;
  const create=(label,size,usage)=>device.createBuffer({label,size,usage:usage|U.COPY_DST});
  const arena=create('District vertices and indices',capacity,U.VERTEX|U.INDEX);
  const boxes=create('District AABBs',maxChunks*32,U.STORAGE);
  const commands=create('District indexed draws',maxChunks*20,U.STORAGE|U.INDIRECT|U.COPY_SRC);
  const view=create('District camera',80,U.UNIFORM);
  const module=device.createShaderModule({label:'District',code:shader});
  const compute=device.createComputePipeline({layout:'auto',compute:{module,entryPoint:'cull'}});
  const render=device.createRenderPipeline({layout:'auto',
    vertex:{module,entryPoint:'vertex',buffers:[{arrayStride:stride,attributes:[
      {shaderLocation:0,offset:0,format:'float32x3'},
      {shaderLocation:1,offset:12,format:'snorm8x4'},
      {shaderLocation:2,offset:16,format:'unorm8x4'}
    ]}]},fragment:{module,entryPoint:'fragment',targets:[{format:'rgba16float'}]},
    depthStencil:{format:'depth32float',depthWriteEnabled:true,depthCompare:'less-equal'}
  });
  const bind=(pipeline,...buffers)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:buffers.map((buffer,binding)=>({binding,resource:{buffer}}))});
  const culling=bind(compute,view,boxes,commands),drawing=bind(render,view);
  const jobs=district(w),vp=new Matrix4(),params=new Float32Array(20);
  const stats={chunks:0,buildings:0,streets:0,bytes:0,done:false};
  function upload({pos,ns,col,idx,kind}){
    // Pad each record to a vertex boundary so baseVertex indexes the
    // entire mixed-use buffer, independent of the previous index count.
    const vertices=pos.length/3;
    const start=stats.bytes,end=start+vertices*stride;
    const bytes=Math.ceil((end+idx.length*4)/stride)*stride;
    if(bytes>capacity||stats.chunks>=maxChunks)throw RangeError('Terrace district exceeds arena');
    const packet=new ArrayBuffer(bytes-start);
    const floats=new Float32Array(packet),packed=new Uint8Array(packet);
    const box=new Float32Array([Infinity,Infinity,Infinity,0,-Infinity,-Infinity,-Infinity,0]);
    for(let i=0;i<vertices;i++){
      for(let axis=0;axis<3;axis++){
        const k=i*3+axis,v=pos[k];
        floats[i*5+axis]=v;
        packed[i*stride+12+axis]=Math.round(ns[k]*127);
        packed[i*stride+16+axis]=Math.round(Math.max(0,Math.min(1,col[k]))*255);
        box[axis]=Math.min(box[axis],v);box[axis+4]=Math.max(box[axis+4],v)
      }
    }
    new Uint32Array(packet,end-start,idx.length).set(idx);
    device.queue.writeBuffer(arena,start,packet);
    device.queue.writeBuffer(boxes,stats.chunks*32,box);
    device.queue.writeBuffer(commands,stats.chunks*20,new Uint32Array([idx.length,0,end/4,start/stride,0]));
    stats.chunks++;stats[kind]++;stats.bytes=bytes
  }
  return {stats,commands,
    encode(encoder,{camera,color,depth,settle=false}){
      // The generator yields at building boundaries. Avoid stacking more
      // work on a frame that already built a large custom landmark.
      const deadline=performance.now()+2;
      for(let n=0;(settle||n<3)&&!stats.done;n++){
        const {done,value}=jobs.next();
        stats.done=done;
        if(!value){if(settle)continue;break}
        upload(value);
        if(!settle&&performance.now()>=deadline)break
      }
      if(!stats.chunks)return;
      vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).toArray(params);
      camera.position.toArray(params,16);params[19]=stats.chunks;
      device.queue.writeBuffer(view,0,params);
      const c=encoder.beginComputePass({label:'District frustum culling'});
      c.setPipeline(compute);c.setBindGroup(0,culling);
      c.dispatchWorkgroups(Math.ceil(stats.chunks/64));c.end();
      const pass=encoder.beginRenderPass({label:'District indirect draw',
        colorAttachments:[{view:color.createView(),loadOp:'load',storeOp:'store'}],
        depthStencilAttachment:{view:depth.createView(),depthLoadOp:'load',depthStoreOp:'store'}});
      pass.setPipeline(render);pass.setBindGroup(0,drawing);
      pass.setVertexBuffer(0,arena);pass.setIndexBuffer(arena,'uint32');
      for(let i=0;i<stats.chunks;i++)pass.drawIndexedIndirect(commands,i*20);
      pass.end()
    },
    dispose(){
      jobs.return();
      for(const b of [arena,boxes,commands,view])b.destroy()
    }
  }
}
