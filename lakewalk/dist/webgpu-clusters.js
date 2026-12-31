import {lampRGB} from './lighting-units.js';
// Experimental native WebGPU backend. No device creation, uploads, copies or
// synchronization here: the caller owns the frame, emitter and G-buffer data.
// Frame: 96 bytes (column-major camera.matrixWorld, projection[0,5,8,9],
// then uint32 width, height, active emitters, padding). Emitters use the same
// three vec4s as ClusterLight.values, ordered independently of the CPU bins.
// Each cluster has 6 x 32 bits, so dense streets need no per-cell truncation.
const X=16,Y=12,Z=12,words=6;
export const maxEmitters=words*32;
export const clusterWGSL=packed=>`
struct Frame {eye:mat4x4f, lens:vec4f, size:vec4u}
struct Light {origin:vec4f, sash:vec4f, kind:vec4f}
@group(0) @binding(0) var<uniform> frame:Frame;
@group(0) @binding(1) var<storage,read> lights:array<Light>;
@group(0) @binding(2) var<storage,read_write> bins:array<u32>;
@group(0) @binding(3) var surfaces:texture_2d<f32>; // world normal, positive view depth
@group(0) @binding(4) var reflectance:texture_2d<f32>; // diffuse albedo
// Keep the reference path full precision for numerical comparisons.
@group(0) @binding(5) ${packed?'var spill:texture_storage_2d<rgba16float,write>;':'var<storage,read_write> spill:array<vec4f>;'}
fn storeSpill(at:vec2u,value:vec4f){
  ${packed?'textureStore(spill,at,value);':'spill[at.x+frame.size.x*at.y]=value;'}
}
const grid=vec2u(${X},${Y});
const words=${words}u;
fn rotation()->mat3x3f{
  return mat3x3f(frame.eye[0].xyz,frame.eye[1].xyz,frame.eye[2].xyz);
}
// One invocation owns one mask word. Intersect light spheres with each
// cluster's six planes, including off-centre projection and near crossings.
@compute @workgroup_size(64)
fn classify(@builtin(global_invocation_id) id:vec3u){
  let word=id.x%words;
  let cell=id.x/words;
  let slice=cell/(grid.x*grid.y);
  if(slice>=${Z}u){return;}
  let base=word*32u;
  let end=min(min(frame.size.z,arrayLength(&lights)),base+32u);
  var bits=0u;
  if(base<end){
    let tile=vec2f(vec2u(cell%grid.x,(cell/grid.x)%grid.y));
    let span=vec2f(2.)/vec2f(grid);
    let lo=(tile*span-vec2f(1.)+frame.lens.zw)/frame.lens.xy;
    let hi=lo+span/frame.lens.xy;
    let a=sqrt(vec2f(1.)+lo*lo);
    let b=sqrt(vec2f(1.)+hi*hi);
    let nearZ=select(3.*exp2(.5*f32(slice)),0.,slice==0u);
    let farZ=min(122.,3.*exp2(.5*f32(slice+1u)));
    for(var i=base;i<end;i++){
      let light=lights[i];
      let p=(light.origin.xyz-frame.eye[3].xyz)*rotation();
      let r=select(6.,12.,light.kind.y>.5);
      let z=-p.z;
      if(z+r<nearZ||z-r>farZ){continue;}
      if(any(p.xy<lo*z-r*a)||any(p.xy>hi*z+r*b)){continue;}
      bits|=1u<<(i-base);
    }
  }
  bins[id.x]=bits;
}
${emitterWGSL}
@compute @workgroup_size(8,8)
fn shade(@builtin(global_invocation_id) id:vec3u){
  if(any(id.xy>=frame.size.xy)){return;}
  ${packed?`
  let raw=textureLoad(surfaces,id.xy,0);
  let oct=raw.ba*2.-1.;
  var normal=vec3f(oct,1.-abs(oct.x)-abs(oct.y));
  normal=vec3f(normal.xy-sign(normal.xy)*max(-normal.z,0.),normal.z);
  let surface=vec4f(normalize(normal),dot(raw.rg,vec2f(256.,1.))*(128./257.));`:
    'let surface=textureLoad(surfaces,id.xy,0);'}
  let z=surface.w;
  if(z<=0.||z>122.||frame.size.z==0u){storeSpill(id.xy,vec4f(0.));return;}
  // WebGPU framebuffer rows run down, cluster rows run up.
  let uv=(vec2f(id.xy)+vec2f(.5))/vec2f(frame.size.xy);
  let st=vec2f(uv.x,1.-uv.y);
  let ray=(st*2.-vec2f(1.)+frame.lens.zw)/frame.lens.xy;
  let p=frame.eye[3].xyz+rotation()*vec3f(ray*z,-z);
  let xy=min(vec2u(st*vec2f(grid)),grid-vec2u(1u));
  let slice=min(${Z-1}u,u32(2.*log2(max(3.,z)/3.)));
  let start=words*(xy.x+grid.x*(xy.y+grid.y*slice));
  var power=0.;
  for(var j=0u;j<min(words,(frame.size.z+31u)/32u);j++){
    var mask=bins[start+j];
    while(mask!=0u){
      let index=j*32u+firstTrailingBit(mask);
      mask&=mask-1u;
      power+=irradiance(lights[index],p,surface.xyz);
    }
  }
  if(power<=0.){storeSpill(id.xy,vec4f(0.));return;}
  ${packed?`
  let source=vec2u(uv*vec2f(textureDimensions(reflectance)));
  let base=clamp(textureLoad(reflectance,source,0).rgb*4.,vec3f(.09),vec3f(.95));`:
    'let base=textureLoad(reflectance,id.xy,0).xyz;'}
  storeSpill(id.xy,vec4f(vec3f(${lampRGB})*base*power,0.));
}`;

// Bind a set of device resources once per target allocation. Reuse across
// frames. Packed gameplay uses a reduced RGBA16F storage texture and full
// display colour. The reference test uses a 16-byte buffer per pixel.
export async function createWebGPUClusters(device,packed=false){
  const code=clusterWGSL(packed);
  const module=device.createShaderModule({label:'Madison clustered lighting',code});
  const [classify,shade]=await Promise.all(['classify','shade'].map(entryPoint=>
    device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint}})));
  return function bind({frame,lights,surfaces,reflectance,spill}){
    const {width,height}=surfaces;
    const invalid=packed?
      spill.width!==width||spill.height!==height||spill.format!=='rgba16float':
      width!==reflectance.width||height!==reflectance.height||spill.size<16*width*height;
    if(invalid)throw new RangeError('Mismatched deferred lighting targets');
    const bins=device.createBuffer({label:'Cluster masks',size:X*Y*Z*words*4,
      usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
    const buffers=[frame,lights,bins].map(buffer=>({buffer}));
    const group=(pipeline,resources)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
      entries:resources.map((resource,binding)=>({binding,resource}))});
    const lists=group(classify,buffers);
    const gather=group(shade,[...buffers,surfaces.createView(),reflectance.createView(),packed?spill.createView():{buffer:spill}]);
    return {
      bins,
      encode(encoder){
        const pass=encoder.beginComputePass({label:'Deferred light clusters'});
        pass.setPipeline(classify);pass.setBindGroup(0,lists);
        pass.dispatchWorkgroups(Math.ceil(X*Y*Z*words/64));
        pass.setPipeline(shade);pass.setBindGroup(0,gather);
        pass.dispatchWorkgroups(Math.ceil(surfaces.width/8),Math.ceil(surfaces.height/8));
        pass.end()
      },
      destroy(){bins.destroy()}
    }
  }
}

export const emitterWGSL=`fn irradiance(l:Light,p:vec3f,n:vec3f)->f32{
  let d=p-l.origin.xyz;
  let r2=dot(d,d);
  if(l.kind.y>.5){
    if(r2>=144.){return 0.;}
    let dir=-d*inverseSqrt(max(.001,r2));
    let cone=select(1.,smoothstep(.37,.60,dir.y),l.kind.y>1.5);
    let fall=1.-r2/144.;
    // The street pool pass already covers level ground.
    return l.origin.w*cone*max(0.,dot(n,dir))*fall*fall*
      (1.-smoothstep(.18,.8,n.y))*(1./max(1.,r2));
  }
  let s=l.sash;
  let z=dot(s.xy,d.xz);
  if(r2>=36.||z<=.04){return 0.;}
  let t=1.6/(1.6+z);
  let q=vec2f(dot(vec2f(s.y,-s.x),d.xz)*t,mix(l.kind.x,p.y,t)-l.origin.y+.5*s.w);
  let pen=vec2f(.043)+(1.-t)*vec2f(min(.94,.31*s.z),.19);
  let visible=smoothstep(-pen,pen,.5*s.zw-abs(q));
  let dir=vec3f(-d.x-1.6*s.x,l.kind.x-p.y,-d.z-1.6*s.y);
  let fall=1.-r2/36.;
  return l.origin.w*max(0.,dot(n,normalize(dir)))*visible.x*visible.y*fall*fall*(1./max(2.25,dot(dir,dir)));
}
`;
