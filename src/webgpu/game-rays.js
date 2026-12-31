// Shared by the primary surface shaders and the two secondary-ray passes.
// Secondary images are stored in GPU orientation (row zero at the top).
import {live} from './campus-uniforms.js';
import {cameraPosition,float,screenCoordinate,texture,wgslFn} from 'three/tsl';


export function rayInfluence(u,p,detail){
  if(!u.rayReflection?.value)return float(0);
  const head=live(u.rayHeader),port=live(u.rayViewport);
  const enabled=head.x.greaterThanEqual(.5).and(port.x.greaterThanEqual(1e-7)).and(cameraPosition.y.greaterThan(0));
  const fade=p.sub(head.yzw).length().smoothstep(21,34).oneMinus();
  return enabled.select(float(detail).smoothstep(.24,.46).mul(fade),float(0))
}

// Keep the four weights separate. Hardware bilinear interpolation would
// mix eye depths across silhouettes before the rejection test.
export const raySample=wgslFn(`
fn surfaceReflection(fallback:vec3f,p:vec3f,n:vec3f,ray:vec3f,amount:f32,eye:vec3f,
  coord:vec2f,viewport:vec4f,image:texture_2d<f32>)->vec3f{
  if(amount<.009||dot(ray,n)<.001||viewport.x<.0000001){return fallback;}
  let grid=coord*viewport.xy-.5;
  let fraction=fract(grid);
  let z=log2(1.+distance(p,eye))*.166666667+.042;
  var result=vec3f(0.);
  var coverage=0.;
  for(var i=0;i<4;i++){
    let cell=vec2f(f32(i&1),f32(i>>1u));
    let w=1.-abs(fraction-cell);
    let at=vec2i(clamp(floor(grid)+cell,vec2f(0.),viewport.zw-1.));
    let s=textureLoad(image,at,0);
    let weight=w.x*w.y*(1.-smoothstep(.007,.037,abs(z-s.a)));
    result+=s.rgb*weight;
    coverage+=weight;
  }
  return fallback+amount*.954*(result-fallback*coverage);
}`);

export function rayMap(u){
  const map=texture(u.rayReflection.value).onRenderUpdate(()=>u.rayReflection.value);
  map.mergeable=false;
  return map
}
export function traceReflection(u,color,p,n,ray,amount,eye=cameraPosition){
  if(!u.rayReflection?.value)return color;
  return raySample(color,p,n,ray,float(amount),eye,screenCoordinate,live(u.rayViewport),rayMap(u))
}

// The worker and pose refitter write the same threaded array as WebGL.
// Binding it as vec4 storage avoids the extra 1024-wide RGBA32F texture.
// Reserve group 1 in each pipeline so diffuse and reflection rays share
// one upload, sampler and palette, independent of their workgroup sizes.
export const rayKernel=/* wgsl */`
struct RayFieldParams {header:vec4f,moving:vec2f}
@group(1) @binding(0) var<storage,read> rayAtlas:array<vec4f>;
@group(1) @binding(1) var rayPalette:texture_2d_array<f32>;
@group(1) @binding(2) var raySampler:sampler;
@group(1) @binding(3) var<uniform> field:RayFieldParams;
struct RayHit {range:f32,normal:vec3f,diffuse:vec3f,layer:f32}

fn rayCoord(f:f32)->vec2f{
  let bits=u32(f);
  return vec2f(vec2u(bits>>12u,bits&4095u))/4095.;
}
fn rayColor(f:f32)->vec3f{
  let bits=u32(f);
  return vec3f(vec3u(bits>>16u,(bits>>8u)&255u,bits&255u))/255.;
}
fn rayWall(col:vec3f,p:vec3f,n:vec3f,sub:vec2f,id:f32,mip:f32)->vec3f{
  let layer=select(id,floor((id-100.)*.25),id>=100.);
  if(layer<1.||layer>15.){return col;}
  let m=select(vec2f(dot(p.xz,vec2f(n.z,-n.x)),p.y),p.xz,abs(n.y)>.82);
  let uv=m/select(3.3,1.04,layer==7.);
  var base=textureSampleLevel(rayPalette,raySampler,uv,i32(layer),mip).rgb;
  if(layer==7.){base*=vec3f(.971,.86,.82);}
  if(layer==8.||layer==9.){base=mix(base,textureSampleLevel(rayPalette,raySampler,uv,46,mip).rgb,.451);}
  if(id>=100.){
    let bay=textureSampleLevel(rayPalette,raySampler,(sub-.5)*48.,16+i32(id-100.)%4,mip);
    base=mix(base,bay.rgb,bay.a);
  }
  return col*base;
}
// Holes in stamped chairs and expanded metal affect reflections and
// diffuse rays alike. At distance retain the same footprint as stamp.js.
fn rayStamp(id:f32,uv:vec2f,footprint:f32)->f32{
  let q=uv-.5;
  let r=length(q);
  if(id>31.5){
    let net=abs(fract(vec2f(q.x+q.y,q.x-q.y)*34.)-.5);
    let mesh=max(net.x,net.y)-.357+smoothstep(.0032,.0088,footprint)*.373;
    return min(select(mesh,1.,r>.454),.5-r);
  }
  let count=select(22.,16.,id>30.5);
  let rays=atan2(q.y,q.x+.000001)*.15915494*count;
  let d=abs(fract(rays+.5)-.5)*6.28318531/count*r;
  let lo=select(.151,.164,id>30.5);
  let hi=select(.463,.427,id>30.5);
  let t=saturate((r-lo)/(hi-lo));
  let cut=(.016+.009*t)*pow(max(0.,4.*t*(1.-t)),.708);
  return min(min(.499-r,r-.006),max(d-cut,max(lo-r,r-hi)));
}
fn rayTrace(origin:vec3f,dir:vec3f,start:f32,farLimit:f32,shadow:bool)->RayHit{
  var hit=RayHit(farLimit,vec3f(0,1,0),vec3f(0),0.);
  let inv=select(vec3f(-1),vec3f(1),dir>=vec3f(0))/max(abs(dir),vec3f(1e-8));
  var node=u32(field.moving.x);
  let stationary=u32(field.header.x);
  var end=select(stationary,u32(field.moving.y),field.moving.y>.5);
  var wall=-1.;
  var wallUV=vec2f(0.);
  for(var visit=0u;visit<384u;visit++){
    if(node>=end){
      if(end==stationary||stationary==0u){break;}
      node=0u;
      end=stationary;
    }
    let lo=rayAtlas[node];
    let hi=rayAtlas[node+1u];
    let a=(lo.xyz-origin)*inv;
    let b=(hi.xyz-origin)*inv;
    let t0=min(a,b);
    let t1=max(a,b);
    let enter=max(start,max(t0.x,max(t0.y,t0.z)));
    let leave=min(hit.range,min(t1.x,min(t1.y,t1.z)));
    if(enter>leave){node=u32(lo.w);continue;}
    if(hi.w==0.){node+=2u;continue;}
    node=u32(lo.w);
    let f=u32(hi.w);
    let base=end+4u*(f>>3u);
    for(var k=0u;k<(f&7u);k++){
      let o=base+4u*k;
      let p=rayAtlas[o];
      let e1=rayAtlas[o+1u];
      let e2=rayAtlas[o+2u];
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
      if(t<start||t>=hit.range){continue;}
      if(shadow&&e1.w==0.){
        hit.range=t;hit.layer=0.;continue;
      }
      let record=rayAtlas[o+3u];
      var col=rayColor(p.w);
      if(record.z==1.&&record.y>0.){
        let ground=(1.-u-v)*col+u*rayColor(e2.w)+v*rayColor(record.x);
        col=mix(ground,rayColor(record.y),2.456*min(1.-u-v,min(u,v)));
      }else if(abs(e1.w)>.5||record.z==2.){
        let uv=(1.-u-v)*rayCoord(e2.w)+u*rayCoord(record.x)+v*rayCoord(record.y);
        if(e1.w<-.5){
          if(rayStamp(-e1.w,uv,t*.00056)<0.){continue;}
        }else if(e1.w>.5){
          let mip=clamp(log2(max(1.,t*1.05)),.81,3.48);
          let sprig=textureSampleLevel(rayPalette,raySampler,uv,i32(e1.w),mip);
          if(sprig.a<.37){continue;}
          let cut=e1.w>=48.||(e1.w>=32.&&e1.w<=35.)||(e1.w>=40.&&e1.w<=43.);
          col*=sprig.rgb/select(1.,sprig.a,cut);
        }else{wallUV=uv;}
      }
      wall=select(-1.,record.w,record.z==2.);
      hit.range=t;
      hit.normal=normalize(cross(e1.xyz,e2.xyz))*sign(det);
      hit.diffuse=min(col,vec3f(1.));
      hit.layer=e1.w;
    }
  }
  if(!shadow&&wall>=1.){
    let mip=clamp(log2(max(1.,hit.range*1.05)),.81,3.48);
    hit.diffuse=rayWall(hit.diffuse,origin+dir*hit.range,hit.normal,wallUV,wall,mip);
  }
  return hit;
}
`;

// Last threaded node is a leaf. Its packed triangle index and count give
// the exact end of the used faces, without scanning or uploading slack.
function usedBytes(data,end){
  const f=data[end*4-1];
  return 16*end+64*((f>>3)+(f&7))
}

export class RayField{
  constructor(renderer,u){
    this.renderer=renderer;
    this.device=renderer.backend.device;
    this.u=u;
    this.params=new Float32Array(8);
    this.bindings=new WeakMap()
  }
  update(){
    const {device,u,renderer,params}=this;
    const atlas=u.rayAtlas.value,header=u.rayHeader.value,moving=u.rayMoving.value;
    if(!header.x||!atlas?.image?.data){
      if(this.atlas)this.dispose();
      return false
    }
    const {data}=atlas.image;
    if(!this.atlas||this.atlas.size<data.byteLength){
      this.atlas?.destroy();
      this.atlas=device.createBuffer({label:'Campus threaded BVH',size:data.byteLength,
        usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
      this.source=null;
      this.bindings=new WeakMap()
    }
    const rebuilt=this.source!==atlas||this.generation!==atlas.userData.generation||this.contents!==data;
    if(rebuilt){
      this.contents=data;
      device.queue.writeBuffer(this.atlas,0,data.buffer,data.byteOffset,usedBytes(data,header.x));
      this.source=atlas;
      this.generation=atlas.userData.generation
    }
    // refitPeople marks this DataTexture dirty on every pose update.
    // A photograph, nested render or stopped simulation can render the
    // same pose more than once before the next refit.
    const moved=moving.x!==params[4]||moving.y!==params[5];
    if(moving.y>moving.x&&(rebuilt||moved||atlas.version===undefined||atlas.version!==this.poseVersion)){
      const offset=moving.x*16;
      device.queue.writeBuffer(this.atlas,offset,data.buffer,data.byteOffset+offset,usedBytes(data,moving.y)-offset)
    }
    this.poseVersion=atlas.version;
    if(!this.uniform){
      this.uniform=device.createBuffer({label:'Campus ray field',size:32,
        usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
      this.sampler=device.createSampler({addressModeU:'repeat',addressModeV:'repeat',
        magFilter:'linear',minFilter:'linear',mipmapFilter:'linear',maxAnisotropy:u.palette.value.anisotropy||1})
    }
    if(rebuilt||moved||header.x!==params[0]||Math.fround(header.y)!==params[1]||
        Math.fround(header.z)!==params[2]||Math.fround(header.w)!==params[3]){
      header.toArray(params);
      moving.toArray(params,4);
      device.queue.writeBuffer(this.uniform,0,params)
    }
    renderer.initTexture(u.palette.value);
    const palette=renderer.backend.get(u.palette.value).texture;
    if(palette!==this.palette){
      this.palette=palette;
      this.view=palette.createView({dimension:'2d-array'});
      this.bindings=new WeakMap()
    }
    return true
  }
  bind(pipeline){
    let group=this.bindings.get(pipeline);
    if(!group){
      group=this.device.createBindGroup({layout:pipeline.getBindGroupLayout(1),entries:[
        {binding:0,resource:{buffer:this.atlas}},
        {binding:1,resource:this.view},
        {binding:2,resource:this.sampler},
        {binding:3,resource:{buffer:this.uniform}}
      ]});
      this.bindings.set(pipeline,group)
    }
    return group
  }
  dispose(){
    this.atlas?.destroy();
    this.uniform?.destroy();
    this.atlas=this.source=this.contents=this.uniform=this.palette=this.view=this.sampler=null;
    this.bindings=new WeakMap()
  }
}
