import {computePipeline,prepareCompute} from './campus-pipelines.js';
// Secondary diffuse and direct rays for the shared ray-bvh.js field.
// Screen coordinates in the estimator are bottom-up, as are ray-history
// rows. Only camera depth, receiver color and solar depth need a Y flip.
import {Matrix4} from 'three/webgpu';
import {rayKernel} from './game-rays.js';

const secondary=rayKernel+/* wgsl */`
struct LightFrame {
  pixel:vec2f, pitch:vec2f,
  clip:vec2f, plane:vec2f,
  offset:vec2f, phase:vec2f,
  sun:vec3f, afternoon:f32,
  direct:f32, samples:f32, weight:f32, disc:f32,
  eye:mat4x4f, history:mat4x4f, solar:mat4x4f,
}
@group(0) @binding(0) var<uniform> u:LightFrame;
@group(0) @binding(1) var cameraDepth:texture_depth_2d;
@group(0) @binding(2) var receiver:texture_2d<f32>;
@group(0) @binding(3) var solarDepth:texture_depth_2d;
@group(0) @binding(4) var compareSolar:sampler_comparison;
@group(0) @binding(5) var previous:texture_2d<f32>;
@group(0) @binding(6) var current:texture_storage_2d<rgba8unorm,write>;
@group(0) @binding(7) var linearSampler:sampler;
const neutral=128./255.;
fn linearDepth(v:vec2f)->f32{
  let size=vec2i(textureDimensions(cameraDepth));
  let p=clamp(vec2i(v*vec2f(size)),vec2i(0),size-1);
  let z=textureLoad(cameraDepth,vec2i(p.x,size.y-1-p.y),0);
  return u.clip.x/(1.-z*(1.-u.clip.x/u.clip.y));
}
fn primaryAt(v:vec2f)->vec3f{
  return vec3f((v*2.-1.+u.offset)*u.plane,-1.)*linearDepth(v);
}
fn deltaTo(st:vec2f,p:vec3f,direction:vec2f)->vec3f{
  let d=primaryAt(st+direction)-p;
  let b=p-primaryAt(st-direction);
  return select(b,d,dot(d,d)<dot(b,b));
}
fn incident(point:vec3f,n:vec3f)->f32{
  let q=(u.solar*vec4f(point+n*.023,1.)).xyz*vec3f(.5,-.5,1.)+vec3f(.5,.5,0.);
  if(any(q<vec3f(.002))||any(q>vec3f(.998))){return .76;}
  return textureSampleCompareLevel(solarDepth,compareSolar,q.xy,q.z-.000293);
}
fn randomN(p:vec2f)->f32{return fract(52.982*fract(dot(p,vec2f(.06711056,.00583715))));}
fn hemisphere(st:vec2f,n:vec3f,x:vec3f,y:vec3f)->vec3f{
  let r=sqrt(st.y);
  let phi=st.x*6.283185307;
  return x*(r*cos(phi))+y*(r*sin(phi))+n*sqrt(1.-st.y);
}
fn solarDisc(st:vec2f)->vec3f{
  let side=normalize(cross(u.sun,vec3f(0.,1.,0.)));
  let up=cross(side,u.sun);
  let phi=st.x*6.283185307;
  return normalize(u.sun+.00465*sqrt(st.y)*(side*cos(phi)+up*sin(phi)));
}
fn firstBounce(source:vec3f,dir:vec3f,h:RayHit)->vec3f{
  if(h.range>=10.){return vec3f(0.);}
  let p=source+h.range*dir;
  let face=dot(h.normal,u.sun);
  var key=max(.0,face);
  if(h.layer>.5){key+=.57*max(.0,-face);}
  key*=u.direct;
  if(key>.005){key*=incident(p,h.normal);}
  let daylight=mix(vec3f(.968,.853,.695),vec3f(1.082,.777,.479),u.afternoon);
  let sky=mix(vec3f(.169,.199,.258),vec3f(.157,.173,.218),u.afternoon)*(.855+.145*h.normal.y);
  let incoming=h.diffuse*h.diffuse*(sky+daylight*key);
  let nearby=1.-smoothstep(.14,2.7,h.range);
  let blocked=mix(vec3f(.129,.147,.173),vec3f(.221,.23,.248),nearby);
  let delta=clamp(.737*incoming-blocked,vec3f(-.254),vec3f(.248));
  return delta*(1.-smoothstep(2.4,10.,h.range));
}
fn rayDepth(z:f32)->f32{return min(1.,log2(1.+z)/6.);}
fn history(now:vec3f,world:vec3f,st:vec2f)->vec3f{
  if(u.weight<.001){return now;}
  let back=u.history*vec4f(world,1.);
  let centre=(back.xy/max(.001,back.w)+1.)*.5;
  if(back.w<=0.||any(centre<u.pitch)||any(centre>1.-u.pitch)){return now;}
  let z=rayDepth(back.w);
  let grid=centre/u.pitch-.5;
  let sub=fract(grid);
  var past=vec3f(0.);
  var sum=0.;
  for(var i=0;i<4;i++){
    let cell=vec2i(i&1,i>>1u);
    let w=1.-abs(sub-vec2f(cell));
    let v=textureLoad(previous,vec2i(floor(grid))+cell,0);
    let weight=w.x*w.y*(1.-smoothstep(.0043,.019,abs(z-v.a)));
    past+=v.rgb*weight;
    sum+=weight;
  }
  let motion=length((centre-st)/u.pitch);
  let trust=smoothstep(.11,.81,sum)*(1.-.3*smoothstep(.5,7.,motion));
  return mix(now,past/max(.00001,sum),u.weight*trust);
}
fn integrate(xy:vec2f,st:vec2f,p:vec3f)->vec3f{
  let z=-p.z;
  if(z>33.||z<.071){return vec3f(neutral);}
  let world=(u.eye*vec4f(p,1.)).xyz;
  let radius=distance(world,field.header.yzw);
  if(radius>35.){return vec3f(neutral);}
  let tx=deltaTo(st,p,vec2f(u.pixel.x,0.));
  let ty=deltaTo(st,p,vec2f(0.,u.pixel.y));
  let axis=cross(tx,ty);
  if(dot(axis,axis)<1.e-18){return vec3f(neutral);}
  let normal=normalize(select(axis,-axis,dot(axis,p)>0.));
  let n=(u.eye*vec4f(normal,0.)).xyz;
  let tangent=normalize(cross(select(vec3f(1.,0.,0.),vec3f(0.,1.,0.),abs(n.y)<.937),n));
  let other=cross(n,tangent);
  let random=fract(vec2f(randomN(xy),randomN(xy.yx+vec2f(39.2,83.5)))+u.phase);
  let bias=clamp(.011+z*u.pixel.y*u.plane.y,.011,.065);
  let source=world+n*bias;
  let sunward=dot(n,u.sun);
  var exposed=0.;
  if(u.disc>.001&&sunward>.045&&z<19.&&radius<24.){
    let mask=textureSampleLevel(receiver,linearSampler,vec2f(st.x,1.-st.y),0.).a;
    if(mask>.23){exposed=incident(world,n)*smoothstep(.045,.32,sunward)*mask;}
  }
  var energy=vec3f(0.);
  for(var i=0;i<5;i++){
    let direct=f32(i)>=u.samples;
    if(direct&&exposed<.065){break;}
    let uv=fract(random+vec2f(.5,.618034)*f32(i)+vec2f(.254878,.0)*floor(f32(i)*.5));
    var dir:vec3f;
    if(direct){dir=solarDisc(uv);}else{dir=hemisphere(uv,n,tangent,other);}
    let reach=select(10.,3.67,direct);
    let hit=rayTrace(source,dir,.018,reach,direct);
    if(direct){
      if(hit.range<reach){
        let proximity=1.-smoothstep(.56,reach,hit.range);
        var remaining=exposed*(1.-smoothstep(9.,19.,z))*proximity;
        if(hit.layer>.5){remaining*=.498;}
        let color=mix(vec3f(.241,.211,.178),vec3f(.294,.224,.133),u.afternoon);
        energy-=u.disc*remaining*color;
      }
      break;
    }
    energy+=firstBounce(source,dir,hit)/u.samples;
  }
  let fade=1.-smoothstep(18.,34.,max(radius,z));
  return history(vec3f(neutral)+energy*(fade*1.48),world,st);
}
@compute @workgroup_size(8,8)
fn trace(@builtin(global_invocation_id) id:vec3u){
  if(any(id.xy>=textureDimensions(current))){return;}
  let xy=vec2f(id.xy)+.5;
  let st=xy*u.pitch;
  let p=primaryAt(st);
  textureStore(current,id.xy,vec4f(integrate(xy,st,p),rayDepth(-p.z)));
}`;

const spatial=/* wgsl */`
@group(0) @binding(0) var raw:texture_2d<f32>;
@group(0) @binding(1) var filtered:texture_storage_2d<rgba8unorm,write>;
@compute @workgroup_size(8,8)
fn reconstruct(@builtin(global_invocation_id) id:vec3u){
  let size=vec2i(textureDimensions(raw));
  let p=vec2i(id.xy);
  if(any(p>=size)){return;}
  let middle=textureLoad(raw,p,0);
  var sum=middle.rgb*1.55;
  var total=1.55;
  if(middle.a<=.87){
    for(var i=0;i<16;i++){
      let a=(f32(i)+.5)*2.399963;
      let r=sqrt((f32(i)+.8)*.634);
      let shift=vec2i(round(vec2f(cos(a),sin(a))*r));
      let v=textureLoad(raw,clamp(p+shift,vec2i(0),size-1),0);
      let w=(1.-smoothstep(.0043,.019,abs(v.a-middle.a)))/(1.+.267*r*r);
      sum+=v.rgb*w;
      total+=w;
    }
  }
  textureStore(filtered,p,vec4f(sum/total,middle.a));
}`;

function tracePipeline(device,async){
  return computePipeline(device,'Trace short secondary rays',secondary,'trace',async)
}
function filterPipeline(device,async){
  return computePipeline(device,'Filter indirect light',spatial,'reconstruct',async)
}

function group(device,pipeline,resources){
  return device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:resources.map((resource,binding)=>({binding,resource}))})
}

export class RayLight{
  constructor(optics){
    this.optics=optics;
    this.strength=1;this.sunStrength=1;
    this.frames=0;
    this.history=new Matrix4();
    this.params=new Float32Array(68);
    this.device=optics.renderer.backend.device;
    optics.u.rayStrength={value:0}
  }
  reset(){this.frames=0}
  release(){
    this.reset();
    for(const t of this.targets??[])t.destroy();
    this.targets=this.groups=this.atlas=null;
    this.color=this.depth=this.sunDepth=null;
    this.optics.u.rayStrength.value=0
  }
  warmup(){
    return Promise.all([prepareCompute(this,'trace',async=>tracePipeline(this.device,async)),
      prepareCompute(this,'filter',async=>filterPipeline(this.device,async))])
  }
  dispose(){
    this.disposed=true;
    this.release();
    this.buffer?.destroy();this.buffer=null
  }
  resize(w,h){
    if(this.targets&&this.w===w&&this.h===h)return;
    this.release();
    const {device}=this;
    if(!this.buffer){
      this.trace??=tracePipeline(device);
      this.filter??=filterPipeline(device);
      this.buffer=device.createBuffer({label:'Ray frame and camera history',size:this.params.byteLength,
        usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    }
    this.w=w;this.h=h;
    this.targets=['Ray history A','Ray history B','Indirect light'].map(label=>device.createTexture({
      label,size:[w,h],format:'rgba8unorm',
      usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_SRC
    }));
    this.index=0
  }
  setup(color,depth,sunDepth){
    if(this.groups&&this.color===color&&this.depth===depth&&this.sunDepth===sunDepth)return;
    const {device,trace,filter}=this,{post}=this.optics;
    Object.assign(this,{color,depth,sunDepth});
    const views=this.targets.map(t=>post.view(t));
    this.groups=views.slice(0,2).map((view,i)=>({
      primary:group(device,trace,[{buffer:this.buffer},post.view(depth),post.view(color),post.view(sunDepth),
        post.solar,views[1-i],view,post.linear]),
      spatial:group(device,filter,[view,views[2]])
    }))
  }
  encode(encoder,cam,color,depth,sunDepth,q,still){
    const {image,software,compact,rayBudget,field,light,u,capturing}=this.optics;
    if(!field.atlas||this.strength<.001){
      if(this.targets)this.release();
      return null
    }
    const photo=still>=0||capturing;
    const budget=rayBudget.diffuse(q,compact,software,photo);
    const k=Math.min(.5,Math.sqrt(budget/(image.width*image.height)));
    this.resize(Math.max(1,Math.round(image.width*k)),Math.max(1,Math.round(image.height*k)));
    this.setup(color,depth,sunDepth);
    const weather=light.u.keyLight.value,late=light.afternoon?1-weather.z:0;
    const atlas=light.u.rayAtlas.value,generation=atlas.userData.generation;
    if(this.atlas!==atlas||this.generation!==generation||this.afternoon!==late)this.reset();
    this.atlas=atlas;this.generation=generation;this.afternoon=late;
    const {params:p,w,h,frames,history}=this;
    const proj=cam.projectionMatrix.elements;
    p[0]=1/image.width;p[1]=1/image.height;p[2]=1/w;p[3]=1/h;
    p[4]=cam.near;p[5]=cam.far;p[6]=1/proj[0];p[7]=1/proj[5];
    p[8]=proj[8];p[9]=proj[9];p[10]=frames*.7548776662%1;p[11]=frames*.569840291%1;
    light.sun.toArray(p,12);p[15]=late;p[16]=1-weather.x;
    p[17]=photo?(software?2:4):q===2&&!software&&!compact?2:1;
    p[18]=Math.min(.911,frames/(1+frames));
    p[19]=q>0||photo?this.sunStrength*p[16]:0;
    cam.matrixWorld.toArray(p,20);history.toArray(p,36);light.u.sunVP.value.toArray(p,52);
    this.device.queue.writeBuffer(this.buffer,0,p);
    const {primary,spatial}=this.groups[this.index];
    const x=Math.ceil(w/8),y=Math.ceil(h/8);
    const pass=encoder.beginComputePass({label:'Campus secondary lighting'});
    pass.setPipeline(this.trace);
    pass.setBindGroup(0,primary);
    pass.setBindGroup(1,field.bind(this.trace));
    pass.dispatchWorkgroups(x,y);
    pass.setPipeline(this.filter);
    pass.setBindGroup(0,spatial);
    pass.dispatchWorkgroups(x,y);
    pass.end();
    history.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    this.index=1-this.index;
    this.frames++;u.rayStrength.value=this.strength;
    return this.targets[2]
  }
}
