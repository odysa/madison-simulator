// Trace local reflections against the same threaded, four-texel triangles
// as the WebGL worker. This pass shades opaque hits with their packed tint.
// Skip alpha-tested cards until a matching array palette is available.
import {buildField} from '../ray-bvh.js';

function shader(depthTexture,normalTexture){
  return /* wgsl */`
struct View {
  inverseVP:mat4x4f,
  eye:vec3f,
  distance:f32,
  end:u32,
  water:f32,
  tolerance:f32,
}
@group(0) @binding(0) var<uniform> view:View;
@group(0) @binding(1) var<storage,read> atlas:array<vec4f>;
@group(0) @binding(2) var depth:${depthTexture?'texture_depth_2d':'texture_2d<f32>'};
@group(0) @binding(3) var result:texture_storage_2d<rgba16float,write>;
${normalTexture?'@group(0) @binding(4) var normals:texture_2d<f32>;':''}
fn unpackColor(value:f32)->vec3f{
  let bits=u32(value);
  return vec3f(vec3u(bits>>16u,(bits>>8u)&255u,bits&255u))/255.;
}
fn trace(origin:vec3f,dir:vec3f)->vec4f{
  let inv=select(vec3f(-1),vec3f(1),dir>=vec3f(0))/max(abs(dir),vec3f(1e-8));
  var node=0u;
  var nearest=view.distance;
  var hit=vec4f(0);
  for(var budget=0u;budget<384u&&node<view.end;budget++){
    let lo=atlas[node];let hi=atlas[node+1u];
    let a=(lo.xyz-origin)*inv;let b=(hi.xyz-origin)*inv;
    let near3=min(a,b);let far3=max(a,b);
    let enter=max(.003,max(near3.x,max(near3.y,near3.z)));
    let leave=min(nearest,min(far3.x,min(far3.y,far3.z)));
    if(enter>leave){node=u32(lo.w);continue;}
    if(hi.w==0.){node+=2u;continue;}
    node=u32(lo.w);
    let leaf=u32(hi.w);
    let base=view.end+4u*(leaf>>3u);
    for(var k=0u;k<(leaf&7u);k++){
      let offset=base+4u*k;
      let p=atlas[offset];let e1=atlas[offset+1u];let e2=atlas[offset+2u];
      if(e1.w!=0.){continue;}
      let pv=cross(dir,e2.xyz);
      let det=dot(e1.xyz,pv);
      if(abs(det)<1.6e-7){continue;}
      let delta=origin-p.xyz;
      let u=dot(delta,pv)/det;
      if(u<0.||u>1.){continue;}
      let qv=cross(delta,e1.xyz);
      let v=dot(dir,qv)/det;
      if(v<0.||u+v>1.){continue;}
      let t=dot(e2.xyz,qv)/det;
      if(t<.003||t>=nearest){continue;}
      nearest=t;
      let extra=atlas[offset+3u];
      var tint=unpackColor(p.w);
      if(extra.z==1.&&extra.y>0.){
        let c=(1.-u-v)*tint+u*unpackColor(e2.w)+v*unpackColor(extra.x);
        tint=mix(c,unpackColor(extra.y),2.456*min(1.-u-v,min(u,v)));
      }
      hit=vec4f(tint,1.);
    }
  }
  return hit;
}
fn zAt(p:vec2i)->f32{return textureLoad(depth,p,0)${depthTexture?'':'.x'};}
fn position(p:vec2i,z:f32)->vec3f{
  let uv=(vec2f(p)+.5)/vec2f(textureDimensions(depth));
  let h=view.inverseVP*vec4f(uv*vec2f(2,-2)+vec2f(-1,1),z,1);
  return h.xyz/h.w;
}
fn tangent(p:vec2i,axis:vec2i,center:vec3f)->vec3f{
  let a=clamp(p-axis,vec2i(0),vec2i(textureDimensions(depth))-1);
  let b=clamp(p+axis,vec2i(0),vec2i(textureDimensions(depth))-1);
  let left=center-position(a,zAt(a));
  let right=position(b,zAt(b))-center;
  if(all(p==a)){return right;}
  if(all(p==b)){return left;}
  return select(right,left,dot(left,left)<dot(right,right));
}
@compute @workgroup_size(8,8)
fn reflectScene(@builtin(global_invocation_id) gid:vec3u){
  if(any(gid.xy>=textureDimensions(depth))){return;}
  let p=vec2i(gid.xy);
  let z=zAt(p);
  if(z>=1.||view.end==0u){textureStore(result,p,vec4f(0));return;}
  let point=position(p,z);
  var n=vec3f(0,1,0);
  if(view.tolerance>=0.){
    if(abs(point.y-view.water)>view.tolerance){textureStore(result,p,vec4f(0));return;}
  }else{
    ${normalTexture?'n=textureLoad(normals,p,0).xyz;':`
    n=cross(tangent(p,vec2i(1,0),point),tangent(p,vec2i(0,1),point));`}
  }
  let incoming=point-view.eye;
  if(dot(n,n)<1e-18||dot(incoming,incoming)<1e-10){textureStore(result,p,vec4f(0));return;}
  n=normalize(n);
  let dir=reflect(normalize(incoming),n);
  textureStore(result,p,trace(point+dir*.015,dir));
}`
}

function positionArray(v){return v.toArray?v.toArray():v}

// The mesh adapter is for static scene setup. For streamed districts call
// setField directly with a worker result instead of rebuilding per frame.
export class ReflectionTracer{
  constructor(device){
    this.device=device;
    this.pipelines=new Map();
    this.params=new Float32Array(24);
    this.words=new Uint32Array(this.params.buffer);
    this.uniform=device.createBuffer({label:'Reflection view',size:96,
      usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
  }
  setMeshes(meshes,cameraPosition,{limit=24000,distance=53}={}){
    const sets=[];
    for(const mesh of meshes){
      if(!mesh?.isMesh||mesh.isInstancedMesh||mesh.isSkinnedMesh||!mesh.visible)continue;
      const g=mesh.geometry,a=g.attributes;
      if(!a.position)continue;
      mesh.updateWorldMatrix(true,false);
      const position=a.position.clone().applyMatrix4(mesh.matrixWorld).array;
      const index=g.index?.array??Uint32Array.from({length:a.position.count},(_,i)=>i);
      const vertex=a.tint??a.color;
      let tint=vertex?.itemSize===3&&!vertex.normalized?vertex.array:null;
      if(!tint&&mesh.material?.color){
        tint=new Float32Array(position.length);
        const c=mesh.material.color;
        for(let i=0;i<tint.length;i+=3){tint[i]=c.r;tint[i+1]=c.g;tint[i+2]=c.b}
      }
      sets.push({position,index,tint,tile:a.tile?.array,uv:a.uv?.array,kind:mesh.userData.rayKind??'solid'})
    }
    const field=buildField(sets,positionArray(cameraPosition),limit,distance);
    this.setField(field);
    return field.count
  }
  setField({data,end,count}){
    const bytes=count===undefined?data.byteLength:Math.max(16,(end+4*count)*16);
    if(!this.atlas||this.atlas.size<bytes){
      this.atlas?.destroy();
      this.atlas=this.device.createBuffer({label:'Threaded triangle BVH',size:bytes,
        usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST})
    }
    this.words[20]=end;
    this.device.queue.writeBuffer(this.atlas,0,data.buffer,data.byteOffset,bytes)
  }
  encode(encoder,{depth,inverseViewProjection,cameraPosition,normal=null,maxDistance=80,
    waterHeight,waterTolerance=.12}){
    if(!this.atlas)throw Error('Call setMeshes or setField before tracing');
    const {device,params}=this;
    const {width,height}=depth;
    if(!this.result||width!==this.result.width||height!==this.result.height){
      this.result?.destroy();
      this.result=device.createTexture({label:'BVH reflections',size:[width,height],format:'rgba16float',
        usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC})
    }
    params.set(inverseViewProjection.elements??inverseViewProjection,0);
    params.set(positionArray(cameraPosition),16);
    params[19]=maxDistance;
    params[21]=waterHeight??0;params[22]=waterHeight==null?-1:waterTolerance;
    device.queue.writeBuffer(this.uniform,0,params);
    const depthTexture=depth.format.startsWith('depth');
    const key=Number(depthTexture)+2*Number(!!normal);
    if(!this.pipelines.has(key)){
      const module=device.createShaderModule({label:'Threaded reflections',code:shader(depthTexture,!!normal)});
      this.pipelines.set(key,device.createComputePipeline({layout:'auto',
        compute:{module,entryPoint:'reflectScene'}}))
    }
    const pipeline=this.pipelines.get(key);
    const old=this.binding;
    if(!old||old.atlas!==this.atlas||old.result!==this.result||old.depth!==depth||old.normal!==normal){
      const entries=[{binding:0,resource:{buffer:this.uniform}},{binding:1,resource:{buffer:this.atlas}},
        {binding:2,resource:depth.createView()},{binding:3,resource:this.result.createView()}];
      if(normal)entries.push({binding:4,resource:normal.createView()});
      const bind=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries});
      this.binding={atlas:this.atlas,result:this.result,depth,normal,bind}
    }
    const pass=encoder.beginComputePass({label:'Trace static reflections'});
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,this.binding.bind);
    pass.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8));pass.end();
    return this.result
  }
  dispose(){
    this.uniform.destroy();this.atlas?.destroy();this.result?.destroy();
    this.binding=null;this.pipelines.clear()
  }
}
