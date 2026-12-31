// A campus-only experiment. Reuse the live cell generator, original
// shaders and GroundView's camera refresh + bounding-box decisions.
// The lab's raw culling pipeline draws a different leaf silhouette and
// reorders survivors with atomics, which can change contact blending.
import * as T from 'three/webgpu';
import {Landscape as GameLandscape} from '../landscape.js';
import {GroundView} from '../ground-view.js';

// One workgroup owns one patch. Each lane visits a contiguous group of up
// to 32 leaves, then an inclusive scan determines its output offset. Lane
// order and record order within each lane are identical to patchView.apply.
const compact=`
struct View {
  planes:array<vec4f,6>,
  eye:vec4f,
  limits:vec4f
}
struct Leaf { root:vec4f, form:vec4f, axis:vec4f, color:vec4f }
@group(0) @binding(0) var<uniform> view:View;
@group(0) @binding(1) var<storage,read> source:array<Leaf>;
@group(0) @binding(2) var<storage,read_write> leaves:array<Leaf>;
@group(0) @binding(3) var<storage,read_write> draws:array<u32>;
var<workgroup> sums:array<u32,128>;

fn sees(p:vec3f)->bool{
  let dxz=view.eye.xz-p.xz;
  let y=view.eye.y-p.y;
  let my=view.eye.y+p.y;
  let d=dot(dxz,dxz)+y*y;
  let m=dot(dxz,dxz)+my*my;
  var regular=d<=view.limits.y;
  var reflected=view.eye.w>0. && m<=view.limits.y;
  if(!regular&&!reflected){return false;}
  let pad=view.limits.x+view.limits.z*sqrt(max(select(0.,d,regular),select(0.,m,reflected)));
  for(var i=0u;i<6u;i++){
    let plane=view.planes[i];
    let gap=dot(plane.xz,p.xz)+plane.w+pad;
    let up=plane.y*p.y;
    regular=regular&&gap+up>=0.;
    reflected=reflected&&gap-up>=0.;
    if(!regular&&!reflected){return false;}
  }
  return true;
}

@compute @workgroup_size(128)
fn main(@builtin(local_invocation_index) lane:u32){
  let count=arrayLength(&source);
  let span=(count+127u)/128u;
  let start=span*lane;
  let end=min(count,start+span);
  var keep=0u;
  for(var i=start;i<end;i++){
    if(sees(source[i].root.xyz)){keep|=1u<<(i-start);}
  }
  let hits=countOneBits(keep);
  sums[lane]=hits;
  workgroupBarrier();
  for(var shift=1u;shift<128u;shift*=2u){
    let add=select(0u,sums[lane-min(lane,shift)],lane>=shift);
    workgroupBarrier();
    sums[lane]+=add;
    workgroupBarrier();
  }
  if(lane==127u){
    draws[1]=sums[lane]; draws[6]=sums[lane]; draws[11]=sums[lane];
  }
  var next=sums[lane]-hits;
  while(keep!=0u){
    leaves[next]=source[start+countTrailingZeros(keep)];
    keep&=keep-1u;
    next++;
  }
}`;

// The three LODs share one index buffer (leaf-fall.js). The contact pass
// temporarily changes the drawRange in its existing onBeforeRender.
const ranges=[0,12,36,132];
function patchResources(backend,node,patch,view,pipeline){
  const g=node.children[0].geometry,data=g.attributes.leafOrigin.data;
  const device=backend.device,B=GPUBufferUsage;
  const source=device.createBuffer({label:'Original leaf records',size:patch.source.byteLength,
    usage:B.STORAGE|B.COPY_SRC,mappedAtCreation:true});
  new Float32Array(source.getMappedRange()).set(patch.source);
  source.unmap();
  const args=new T.IndirectStorageBufferAttribute(
    new Uint32Array(ranges.slice(0,3).flatMap((first,i)=>[ranges[i+1]-first,patch.count,first,0,0])),1);

  backend.createIndirectStorageAttribute(args);
  const output=backend.get(data).buffer,indirect=backend.get(args).buffer;
  const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:[view,source,output,indirect].map((buffer,binding)=>({binding,resource:{buffer}}))});
  // Draw full patches directly, copying back the source in GPU memory
  // after the first partial draw. Zero-count and full draws bypass compute.
  for(const mesh of node.children){
    const before=mesh.onBeforeRender;
    mesh.onBeforeRender=function(...values){
      before.apply(this,values);
      g.indirectOffset=ranges.indexOf(g.drawRange.start)*20
    }
  }
  g.addEventListener('dispose',()=>{
    source.destroy();
    args.dispose();
    // If the mesh was never rendered Three did not acquire the attributes.
    // Let the normal geometry disposal listeners run first.
    queueMicrotask(()=>{
      if(backend.has(args))backend.destroyAttribute(args)
    })
  });
  return {source,output,args,bind}
}

export class LeafView extends GroundView{
  constructor(backend){
    super();
    this.backend=backend;
    this.params=new Float32Array(32);
    this.groups=[];
    this.patches=new WeakSet()
  }
  setup(){
    const device=this.backend.device;
    this.pipeline=device.createComputePipeline({label:'Ordered leaf compaction',layout:'auto',
      compute:{module:device.createShaderModule({code:compact}),entryPoint:'main'}});
    this.views=[1,3].map(()=>device.createBuffer({label:'Leaf view',size:128,
      usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}))
  }
  install(node,patch){
    if(patch.kind===2||patch.count<512||patch.count>4096||this.patches.has(patch))return;
    const g=node.children[0].geometry;
    if(g.index.count!==ranges[3]||!g.attributes.leafOrigin?.isInterleavedBufferAttribute)return;
    // Prepare storage usage before any draw, even when this patch first
    // appears fully visible and the first partial view comes later.
    const data=g.attributes.leafOrigin.data;
    if(this.backend.has(data))return;
    data.setUsage(T.StaticDrawUsage);
    this.backend.createStorageAttribute(data);
    g.addEventListener('dispose',()=>queueMicrotask(()=>{
      if(this.backend.has(data))this.backend.destroyAttribute(data)
    }));
    const original=patch.apply;
    let resources;
    const i=patch.kind===1?0:1;
    const region={region:(center,extent,radius,reach)=>{
      const state=this.region(center,extent,radius,reach);
      if(!state){
        if(!this.pipeline)this.setup();
        resources??=patchResources(this.backend,node,patch,this.views[i],this.pipeline);
        this.queue(i,radius,reach,resources.bind)
      }
      if(state>0&&g.indirect){
        this.encoder??=this.backend.device.createCommandEncoder();
        this.encoder.copyBufferToBuffer(resources.source,0,resources.output,0,patch.source.byteLength)
      }
      if(state>=0)g.setIndirect(state===0?resources.args:null);
      return state<0?-1:1
    }};
    // A full result leaves the original CPU records untouched. Returning -1
    // suppresses the direct draw. For partial results the GPU supplies the
    // real count to drawIndexedIndirect, shared by blade and shadow.
    patch.apply=view=>{
      if(!view&&g.indirect){
        const encoder=this.backend.device.createCommandEncoder();
        encoder.copyBufferToBuffer(resources.source,0,resources.output,0,patch.source.byteLength);
        this.backend.device.queue.submit([encoder.finish()]);
        g.setIndirect(null)
      }
      original(view?region:null)
    };
    this.patches.add(patch)
  }
  queue(i,radius,reach,bind){
    if(!(this.updated&(1<<i))){
      const a=this.params;
      this.frustum.planes.forEach((p,k)=>{p.normal.toArray(a,4*k);a[4*k+3]=p.constant});
      this.eye.toArray(a,24);a[27]=Number(this.mirror);
      // GroundView.sees in f32, rounding outwards over campus coordinates.
      // A boundary within the roundoff band keeps the original leaf.
      a[28]=radius+.004;
      a[29]=Number.isFinite(reach)?(reach+.001)**2:1e20;
      a[30]=2*Math.sqrt(1-.999**2);
      this.backend.device.queue.writeBuffer(this.views[i],0,a);
      this.updated|=1<<i
    }
    this.groups.push(bind)
  }
  render(cells,cam,mirror){
    if(this.changed)for(const node of cells.values()){
      const patch=node?.userData.patch;
      if(patch)this.install(node,patch)
    }
    this.updated=0;
    super.render(cells,cam,mirror);
    const device=this.backend.device;
    if(this.groups.length){
      this.encoder??=device.createCommandEncoder();
      const pass=this.encoder.beginComputePass({label:'Compact leaf patches'});
      pass.setPipeline(this.pipeline);
      for(const bind of this.groups){pass.setBindGroup(0,bind);pass.dispatchWorkgroups(1)}
      pass.end();
      this.groups.length=0
    }
    if(this.encoder){
      device.queue.submit([this.encoder.finish()]);
      this.encoder=null
    }
  }
}

export class Landscape extends GameLandscape{
  constructor(scene,w,light){
    super(scene,w,light);
    const backend=light.renderer?.backend;
    if(backend?.isWebGPUBackend&&new URLSearchParams(location.search).get('leafCompute')==='1')
      this.view=new LeafView(backend)
  }
}
