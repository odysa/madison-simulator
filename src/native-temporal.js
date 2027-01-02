import {Matrix4,Quaternion,Vector3} from 'three';

// First frame at pixel centres, then the eight positions in temporal.js.
// The still sequence integrates four samples of a single simulation step.
const jitter=[[0,0],[1,-3],[-1,3],[5,1],[-7,-1],[3,7],[-3,-5],[-5,5],[7,-7]].map(([x,y])=>[x/16,y/16]);
const stills=[[-.375,-.125],[.125,-.375],[.375,.125],[-.125,.375]];

// Appended to the native output shader so grading and bloom run once.
// Both histories are display-referred RGBA8. Alpha carries log eye depth.
const historyWGSL=`
struct Capture {
  back:mat4x4f,
  clipPlane:vec4f,
  lens:vec4f, // focus in texture UV, aperture samples, history mix
  overlay:vec4f
}
@group(1) @binding(0) var previous:texture_2d<f32>;
@group(1) @binding(1) var sceneZ:texture_depth_2d;
@group(1) @binding(2) var<uniform> capture:Capture;
@group(1) @binding(3) var overlayZ:texture_depth_2d;

fn pitch()->vec2f{return config.xy;}
fn readHistory(uv:vec2f)->vec4f{
  return textureSampleLevel(previous,linearClamp,uv,0.);
}
fn eyeDepth(z:f32)->f32{
  let near=capture.clipPlane.x;
  let ratio=near/capture.clipPlane.y;
  return near/max(ratio,1.-z*(1.-ratio));
}
fn packDepth(z:f32)->f32{
  return log2(eyeDepth(z)+.25)*.0625+.125;
}
// Collapse separable cubic reconstruction to the five strongest bilinear
// samples. Linear filtering alone softens lettering each time it is reused.
fn reconstruct(uv:vec2f)->vec4f{
  let pixel=pitch();
  let base=(floor(uv/pixel-.5)+.5)*pixel;
  let s=(uv-base)/pixel;
  let w0=-.5*s*(1.-s)*(1.-s);
  let w3=-.5*s*s*(1.-s);
  let w2=s*(.5+s*(2.-1.5*s));
  let w12=1.-w0-w3;
  let mid=base+pixel*w2/w12;
  var last=readHistory(mid)*w12.x*w12.y;
  last+=readHistory(vec2f(base.x-pixel.x,mid.y))*w0.x*w12.y;
  last+=readHistory(vec2f(base.x+2.*pixel.x,mid.y))*w3.x*w12.y;
  last+=readHistory(vec2f(mid.x,base.y-pixel.y))*w12.x*w0.y;
  last+=readHistory(vec2f(mid.x,base.y+2.*pixel.y))*w12.x*w3.y;
  return last/(1.-(w0.x+w3.x)*(w0.y+w3.y));
}
fn litAt(xy:vec2i)->vec3f{
  return sqrt(bloomInput(textureLoad(source,xy,0).rgb));
}
fn stabilize(xy:vec2i,uv:vec2f,depth:f32,c:vec3f)->vec3f{
  let amount=capture.lens.w;
  if(amount<0.){
    let last=readHistory(uv).rgb;
    return sqrt(mix(c*c,last*last,-amount));
  }
  if(amount<.01){return c;}
  // Camera matrices use OpenGL clip space. WebGPU stores texture rows
  // from the top and has already mapped depth into [0,1] in project().
  let clip=vec4f((uv-.5)*vec2f(2.,-2.),2.*depth-1.,1.);
  let back=capture.back*clip;
  if(back.w<=0.){return c;}
  let coord=back.xyz/back.w;
  let oldUV=coord.xy*vec2f(.5,-.5)+.5;
  let pixel=pitch();
  if(any(oldUV<pixel)||any(oldUV>1.-pixel)||abs(coord.z)>1.00001){return c;}
  let last=reconstruct(oldUV);
  if(last.a>=.99){return c;}
  let drift=abs(last.a-packDepth(coord.z*.5+.5));
  let moving=smoothstep(1.,11.,length((oldUV-uv)/pixel));
  let limit=vec2i(textureDimensions(source))-1;
  let a=litAt(min(xy+vec2i(1,0),limit));
  let b=litAt(max(xy-vec2i(1,0),vec2i(0)));
  let d=litAt(min(xy+vec2i(0,1),limit));
  let e=litAt(max(xy-vec2i(0,1),vec2i(0)));
  let center=litAt(xy);
  let hi=max(center,max(max(a,b),max(d,e)));
  let lo=min(center,min(min(a,b),min(d,e)));
  let average=(a+b+d+e+center)*.2;
  let sigma=sqrt(abs((a*a+b*b+d*d+e*e+center*center)*.2-average*average));
  let envelope=sigma*mix(1.65,1.22,moving)+.032;
  let bias=(c-center)*.59;
  let low=min(c,max(lo-.014,average-envelope)+bias);
  let high=max(c,min(hi+.014,average+envelope)+bias);
  let valid=max(vec3f(0.),clamp(last.rgb,low,high));
  let confidence=1.-smoothstep(.0035,.014,drift);
  let weight=amount*mix(mix(.862,.122,moving),1.,confidence)*(1.-.287*moving);
  return sqrt(mix(c*c,valid*valid,weight));
}
@fragment fn accumulate(@builtin(position) p:vec4f)->@location(0) vec4f{
  let c=saturate(develop(p).rgb);
  let xy=vec2i(p.xy);
  // The cockpit has a different camera. Never transport its foreground
  // through the world matrix, or leave it in the history of revealed pixels.
  if(capture.overlay.x>0.&&textureLoad(overlayZ,xy,0)<1.){return vec4f(c,1.);}
  let z=textureLoad(sceneZ,xy,0);
  return vec4f(stabilize(xy,p.xy*pitch(),z,c),packDepth(z));
}

fn distanceAt(uv:vec2f)->f32{
  let size=vec2i(textureDimensions(sceneZ));
  let xy=clamp(vec2i(uv*vec2f(size)),vec2i(0),size-1);
  return eyeDepth(textureLoad(sceneZ,xy,0));
}
fn median(a:f32,b:f32,c:f32)->f32{return max(min(a,b),min(max(a,b),c));}
fn subject()->f32{
  let focus=capture.lens.xy;
  let dx=vec2f(1.88*pitch().x,0.);
  let dy=vec2f(0.,1.88*pitch().y);
  let c=distanceAt(focus);
  let h=median(c,distanceAt(focus+dx),distanceAt(focus-dx));
  let v=median(c,distanceAt(focus+dy),distanceAt(focus-dy));
  return median(c,h,v);
}
@fragment fn present(@builtin(position) p:vec4f)->@location(0) vec4f{
  let pixel=pitch();
  let uv=p.xy*pixel;
  let dx=vec2f(pixel.x,0.);
  let dy=vec2f(0.,pixel.y);
  let c=readHistory(uv).rgb;
  let around=readHistory(uv+dx).rgb+readHistory(uv-dx).rgb+
    readHistory(uv+dy).rgb+readHistory(uv-dy).rgb;
  let sharp=c+.328*clamp(c-around*.25,vec3f(-.107),vec3f(.107));
  let taps=capture.lens.z;
  if(taps<1.){return vec4f(sharp,1.);}
  // f/1.8 thin lens, 36 mm long sensor edge. A signed circle of confusion
  // distinguishes nearby occluders from distant highlight disks.
  let d=distanceAt(uv);
  let f=.018/max(capture.clipPlane.z,capture.clipPlane.w);
  let focal=max(f+.048,subject());
  let pitch=min(pixel.x,pixel.y);
  let radius=f*f/(2.*1.8*.036*pitch*(focal-f));
  let cap=min(26.,.016/pitch);
  let circle=clamp(radius*(1.-focal/d),-cap,cap);
  let extent=abs(circle);
  if(extent<.46){return vec4f(sharp,1.);}
  var dir=vec2f(.887,.462);
  var weight=1.;
  var sum=c*c;
  for(var j=0;j<i32(taps);j++){
    let r=sqrt((.58+f32(j))/taps)*extent;
    let tap=uv+dir*r*pixel;
    let z=distanceAt(tap);
    let disk=clamp(radius*(1.-focal/z),-cap,cap);
    var w=smoothstep(r-.74,r+.63,abs(disk));
    if(circle<0.){w*=1.-smoothstep(.036,.228,(z-d)/max(.1,d));}
    else if(disk<-.15){w*=.384;}
    let col=readHistory(tap).rgb;
    w*=1.+1.14*smoothstep(.825,1.,max(col.r,max(col.g,col.b)));
    sum+=w*col*col;
    weight+=w;
    dir=mat2x2f(-.7373689,.6754903,-.6754903,-.7373689)*dir;
  }
  return vec4f(mix(sharp,sqrt(sum/weight),smoothstep(.46,1.44,extent)),1.);
}
`;

export class NativeTemporal{
  constructor(uniforms){
    this.mix=uniforms.historyMix={value:0};
    this.back=new Matrix4();this.lastVP=new Matrix4();
    this.original=new Matrix4();this.inverse=new Matrix4();
    this.pos=new Vector3();this.look=new Quaternion();
    this.params=new Float32Array(28);
    this.reset()
  }
  reset(){this.frames=0;this.mix.value=0}
  async prepare(device,format,postLayout,postWGSL){
    this.device=device;
    const visibility=GPUShaderStage.FRAGMENT;
    const entries=[{texture:{}},{texture:{sampleType:'depth'}},
      {buffer:{type:'uniform'}},{texture:{sampleType:'depth'}}];
    this.layout=device.createBindGroupLayout({entries:entries.map((e,binding)=>({...e,binding,visibility}))});
    const layout=device.createPipelineLayout({bindGroupLayouts:[postLayout,this.layout]});
    this.buffer=device.createBuffer({size:this.params.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    const module=device.createShaderModule({label:'Temporal resolve and photo lens',code:postWGSL+historyWGSL});
    const pipe=(entryPoint,format)=>device.createRenderPipelineAsync({layout,label:entryPoint,
      vertex:{module,entryPoint:'screen'},fragment:{module,entryPoint,targets:[{format}]}
    });
    [this.accumulate,this.present]=await Promise.all([pipe('accumulate','rgba8unorm'),pipe('present',format)])
  }
  release(){
    this.reset();
    for(const frame of this.buffers||[])frame.texture.destroy();
    this.buffers=null;this.depth=null;this.scene=null
  }
  destroy(){this.release();this.buffer?.destroy()}
  configure(renderer,scene,cam,enabled=true){
    const {game:g,optics:o,color:{width,height},z}=renderer;
    this.time=g.time;this.outdoor=!g.interior;
    const slug=g.interior?.slug;
    this.mode=!g.interior?1:(slug==='union'||slug==='redgym')?-1:0;
    const light=g.light;
    this.afternoon=!g.interior&&light?.afternoon?1-(light.u?.keyLight?.value?.z??0):0;
    this.exposures=enabled&&o.capturing&&g.q>0&&!g.software?4:1;
    this.active=o.history=enabled&&(g.q>0||!!o.autoAA||!!o.lens||!!o.capturing);
    this.taps=this.active&&o.lens?(o.capturing?52:g.q===2?30:20):0;
    if(!this.active){
      this.release();this.spatial=1;
      return
    }
    if(this.depth!==z||this.width!==width||this.height!==height){
      this.release();
      this.width=width;this.height=height;this.depth=z;
      this.buffers=[0,1].map(i=>{
        const texture=this.device.createTexture({label:'Colour history '+i,size:[width,height],
          format:'rgba8unorm',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
        return {texture,view:texture.createView()}
      })
    }
    if(this.scene!==scene||this.q!==g.q||o.capturing||cam.position.distanceToSquared(this.pos)>6.25||
       Math.abs(cam.quaternion.dot(this.look))<.985||Math.abs(cam.fov-this.fov)>5||
       Math.abs(cam.near-this.near)>.0001||Math.abs(cam.far-this.far)>.01)this.reset();
    this.scene=scene;this.q=g.q;this.fov=cam.fov;this.near=cam.near;this.far=cam.far;
    this.pos.copy(cam.position);this.look.copy(cam.quaternion);
    this.original.copy(cam.projectionMatrix);this.inverse.copy(cam.projectionMatrixInverse);
    // Projection history lives at pixel centres, independently of the rays
    // selected below. Restoring both matrices also protects custom frusta.
    this.back.copy(this.lastVP).multiply(cam.matrixWorld).multiply(this.inverse).toArray(this.params);
    this.lastVP.multiplyMatrices(this.original,cam.matrixWorldInverse);
    const p=this.original.elements;
    this.params.set([cam.near,cam.far,1/p[0],1/p[5],o.lens?.x??.5,1-(o.lens?.y??.5),this.taps],16);
    this.spatial=this.frames||o.capturing||o.samples>1?0:.76;
  }
  start(cam,i){
    if(!this.active)return;
    const seq=this.frames?1+(this.frames-1)%8:0;
    const still=this.exposures>1;
    const [x,y]=still?stills[i]:jitter[seq];
    const m=cam.projectionMatrix;
    m.elements[8]+=x*2/this.width;m.elements[9]+=y*2/this.height;
    cam.projectionMatrixInverse.copy(m).invert();
    this.params[23]=this.mix.value=still?-i/(i+1):Math.min(.844,this.frames/(this.frames+1));
    this.frames++
  }
  restore(cam){
    if(this.active){
      cam.projectionMatrix.copy(this.original);
      cam.projectionMatrixInverse.copy(this.inverse)
    }
  }
  draw(encoder,source,output,timer,overlay){
    const device=this.device;
    this.params[24]=overlay?1:0;
    device.queue.writeBuffer(this.buffer,0,this.params);
    const [next,last]=this.buffers;
    const pass=(pipeline,history,view)=>{
      if(!history.bind||overlay!==history.overlay){
        history.overlay=overlay;
        history.bind=device.createBindGroup({layout:this.layout,entries:[
          history.view,this.depth,{buffer:this.buffer},overlay||this.depth
        ].map((resource,binding)=>({resource,binding}))})
      }
      const p=encoder.beginRenderPass({label:pipeline.label,timestampWrites:timer?.pass('post'),
        colorAttachments:[{view,loadOp:'clear',storeOp:'store'}]});
      p.setPipeline(pipeline);p.setBindGroup(0,source);p.setBindGroup(1,history.bind);p.draw(3);p.end()
    };
    pass(this.accumulate,last,next.view);
    if(output)pass(this.present,next,output);
    this.buffers.reverse();
    if(output&&this.exposures>1)this.reset()
  }
}
