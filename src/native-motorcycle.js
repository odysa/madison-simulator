import {frameWGSL,shadowWGSL} from './native-shader.js';
import {skyWGSL} from './native-sky.js';
import {vertexBuffers} from './native-mesh.js';
import {gaugesWGSL} from './native-motorcycle-dash.js';

// The seat lives in camera space. Only light queries and reflected rays
// follow the player's world heading. Colours enter the shared HDR image
// before exposure and display conversion, including the two mirror views.
export const motorcycleWGSL='diagnostic(off, derivative_uniformity);\n'+frameWGSL+shadowWGSL+skyWGSL+`
struct Seat {
  model:mat4x4f,bars:mat4x4f,brake:mat4x4f,throttle:mat4x4f,
  rear:array<mat4x4f,2>,limbs:array<vec4f,5>,
  glass:vec4f,aim:vec4f,eyes:vec4f,sleeve:vec4f,dressed:vec4f,
  heading:vec4f,panel:vec4f,dials:vec4f
}
@group(3) @binding(0) var<uniform> moto:Seat;
@group(3) @binding(1) var linear:sampler;
@group(3) @binding(2) var repeatCloth:sampler;
@group(3) @binding(3) var dash:texture_2d<f32>;
@group(3) @binding(4) var cloth:texture_2d<f32>;
@group(3) @binding(5) var leftGlass:texture_2d<f32>;
@group(3) @binding(6) var rightGlass:texture_2d<f32>;
struct Surface {
  @builtin(position) clip:vec4f,@location(0) local:vec3f,@location(1) p:vec3f,
  @location(2) normal:vec3f,@location(3) uv:vec2f,@location(4) tint:vec3f,
  @location(5) @interpolate(flat) part:u32
}
fn mirrorNormal(p:vec3f)->vec3f{
  let s=sign(p.x);
  return vec3f(s*moto.aim.x+(p.x-s*moto.glass.x)*moto.glass.z,moto.aim.y+(p.y-moto.glass.y)*moto.glass.z,-1.);
}
@vertex fn seatVS(@location(0) position:vec3f,@location(1) uv:vec2f,@location(2) normal:vec4f,
  @location(3) tint:vec4f,@location(5) rig:vec4u)->Surface{
  var p=vec4f(position,1.);
  var n=vec4f(select(normal.xyz,mirrorNormal(position),rig.x==47u),0.);
  if(rig.x==11u){
    p+=vec4f(vec3f(-sign(p.x),1.,1.)*moto.dressed.xyz*(1.-smoothstep(moto.dressed.w-.0365,moto.dressed.w-.0035,p.z)),0.);
  }
  let go=vec3f(rig.yzw)/255.;
  p=mix(p,moto.throttle*p,go.z);n=mix(n,moto.throttle*n,go.z);
  p=mix(p,moto.brake*p,go.y);n=mix(n,moto.brake*n,go.y);
  p=mix(p,moto.bars*p,go.x);n=mix(n,moto.bars*n,go.x);
  let view=moto.model*p;
  var q=frame.vp*view;
  if(moto.dressed.z!=0.&&rig.x==10u){q=vec4f(2.,2.,2.,1.);}
  return Surface(vec4f(q.xy,.5*(q.z+q.w),q.w),position,view.xyz,normalize((moto.model*n).xyz),uv,tint.rgb,rig.x);
}
fn street(d:vec3f)->vec3f{
  let a=moto.heading.xy;
  return vec3f(a.x*d.x-a.y*d.z,d.y,a.y*d.x+a.x*d.z);
}
fn daylight(n:vec3f,sh:f32)->vec3f{
  let nDotL=saturate(dot(n,frame.dir.xyz));
  let sun=sh*nDotL;
  let ambient=vec3f(.46,.49,.54)*(.93+.33*n.y);
  return mix(ambient,vec3f(.155,.17,.215),frame.climate.w)+keyRadiance()*sun*.49;
}
fn grain(p:vec2f)->vec3f{
  return textureSample(cloth,repeatCloth,p).rgb;
}
// The painted rear street is visible while geometry is arriving, or all
// the time on Performance. Lane seams track the same heading as the bike.
fn painted(r:vec3f,sh:f32)->vec3f{
  let turn=atan2(r.z,r.x);
  let leaf=grain(vec2f(turn*.53,r.y*.23));
  let ridge=.05+.17*grain(vec2f(turn*.17,.31)).g+.05*(leaf.g-.5);
  let trees=mix(vec3f(.17,.19,.10),vec3f(.55,.33,.12),smoothstep(.38,.66,leaf.g))*(.42+.9*leaf.r)*(.62+.38*sh);
  let d=r.xz*(1.12/max(.012,-r.y));
  let g=frame.eyeTime.xz+d;
  let side=dot(d,moto.heading.xy);
  let along=dot(g,vec2f(-moto.heading.y,moto.heading.x))/7.3;
  let w=max(.03,1.6*fwidth(along));
  let px=max(.02,fwidth(side));
  let seam=(1.-smoothstep(0.,w,abs(fract(along)-.5)))*(.03/w);
  let edge=abs(side+1.2)-4.6;
  var road=vec3f(.31,.31,.32)*(.80+.34*grain(g*.31).g)*(1.-.75*seam)*(.55+.45*sh);
  road=mix(road,vec3f(.52,.51,.48)*(.6+.4*sh),smoothstep(-px,px,edge));
  road=mix(road,vec3f(.32,.29,.16)*(.6+.4*sh),smoothstep(.45-px,.45+px,edge));
  let far=saturate(length(d)/70.);
  let land=weatherTint(mix(road,trees,far*far))*(1.-.72*frame.climate.w);
  return mix(land*land,sky(r),smoothstep(ridge-.012,ridge+.012,r.y));
}
fn sleeve(c:vec3f,o:vec3f,d:vec3f,a:vec4f,b:vec4f,dye:vec3f,side:f32,sh:f32)->vec3f{
  let u=b.xyz-a.xyz;
  let w=o-a.xyz;
  let e=dot(u,d);
  let f=dot(w,d);
  let k=saturate((dot(u,w)-e*f)/max(.000001,dot(u,u)-e*e));
  let gap=w+d*(k*e-f)-k*u;
  let radius=mix(a.w,b.w,k);
  let q=length(gap)/radius;
  let n=normalize(gap/radius-d*sqrt(max(0.,1.-q*q)));
  let fold=grain(vec2f(k*.34+a.w*7.,atan2(n.y,n.z)*.11)).g;
  let fabric=dye*(.62+.76*fold)*daylight(street(vec3f(-side*n.x,n.y,-n.z)),sh);
  let rim=vec3f(.671,.757,.837)*(.019+.13*pow(min(1.,q),4.))*(.63+.37*n.y);
  let color=fabric+rim;
  return mix(c,color*color,1.-smoothstep(radius-.0022,radius+.0022,q*radius));
}
fn rearward(r:vec3f,at:vec3f,uv:vec2f,sh:f32)->vec3f{
  let side=sign(at.x);
  let i=select(1u,0u,side>0.);
  let amount=moto.aim.zw[i];
  var c=vec3f(0.);
  if(amount<1.){c=painted(r,sh);}
  if(amount>0.){
    let q=moto.rear[i]*vec4f(r,0.);
    let st=q.xy/max(q.w,.001)*vec2f(.5,-.5)+.5;
    let left=textureSampleLevel(leftGlass,linear,st,0.).rgb;
    let right=textureSampleLevel(rightGlass,linear,st,0.).rgb;
    c=mix(c,select(right,left,i==0u),amount);
  }
  var n=mirrorNormal(at);
  var p=at;
  if(moto.eyes.w>0.){
    p=(moto.bars*vec4f(p,1.)).xyz;
    n=(moto.bars*vec4f(n,0.)).xyz;
  }
  let flip=vec3f(side,1.,1.);
  let o=p*flip;
  let d=reflect(normalize(p-moto.eyes.xyz),normalize(n))*flip;
  c=sleeve(c,o,d,moto.limbs[0],moto.limbs[1],moto.sleeve.rgb,side,sh);
  c=sleeve(c,o,d,moto.limbs[1],moto.limbs[2],moto.sleeve.rgb,side,sh);
  c=sleeve(c,o,d,moto.limbs[3],moto.limbs[4],vec3f(.17,.174,.188),side,sh);
  let q=abs(uv-.5);
  let edge=1.-.35*smoothstep(.43,.50,max(q.x,q.y));
  return mix(c,vec3f(.49,.58,.67)*(1.-.9*frame.climate.w),.06)*edge*edge;
}
`+gaugesWGSL+`
fn enamel(base:vec3f,p:vec3f)->vec3f{
  let x=abs(p.x);
  let model=moto.dials.z;
  if(model==0.&&x>.045&&p.z>-.22&&p.z<.16&&p.y>.69&&base.g>.3){
    let h=p.y+.225*p.z;
    let e=max(.0002,fwidth(h));
    let stripe=smoothstep(.793-e,.793+e,h)*(1.-smoothstep(.8075-e,.8075+e,h));
    let band=mix(vec3f(.055,.053,.058),vec3f(.96,.63,.13),stripe);
    return mix(base,band,smoothstep(.784-e,.784+e,h)*(1.-smoothstep(.8225-e,.8225+e,h)));
  }
  if(model==1.&&base.r<.12&&p.y>.94&&x<.25){
    let h=p.xy/.0062;
    let c=vec2f(h.x+fract(floor(h.y)*.5),h.y);
    let w=max(fwidth(h.x),fwidth(h.y));
    let hole=1.-smoothstep(.26-w*.6,.30+w*.6,length(fract(c)-.5));
    return base*mix(1.7,mix(2.,.25,hole),1.-smoothstep(.35,.8,w));
  }
  return base;
}
fn polished(r:vec3f,sh:f32,rough:f32)->vec3f{
  let noise=grain(r.xz*.08+.05*r.y);
  let t=r.y+.051*(noise.r-.5);
  let horizon=.048+.2*noise.g+.166*(1.-sh);
  let edge=.017+rough*.104+min(.35,length(fwidth(r)));
  let air=weatherTint(mix(vec3f(.73,.81,.91),vec3f(.84,.76,.65),1.-frame.light.b));
  let road=mix(vec3f(.17,.16,.15),vec3f(.62,.60,.565),.75*sh+.19*noise.r);
  let trees=mix(vec3f(.108,.101,.08),vec3f(.50,.33,.13),smoothstep(.389,.759,noise.r));
  let land=mix(mix(road,vec3f(.084,.091,.104),smoothstep(-.493,-.072,t)),trees,smoothstep(-.034,.061,t));
  return mix(land,air,smoothstep(horizon-edge,horizon+edge,t))*(1.-.8*frame.climate.w);
}
@fragment fn seatFS(i:Surface,@builtin(front_facing) front:bool)->@location(0) vec4f{
  let n=normalize(select(-i.normal,i.normal,front));
  let v=normalize(-i.p);
  let world=frame.eyeTime.xyz+street(i.p)-vec3f(0.,.2,0.);
  let N=street(n);
  let r=reflect(-street(v),N);
  let sh=sliceShadow(0u,world,N);
  let id=i32(i.part)-32;
  if(id==15){return vec4f(rearward(r,i.local,i.uv,sh),1.);}
  let fres=pow(1.-saturate(dot(v,n)),4.);
  let sun=saturate(dot(r,frame.dir.xyz));
  let glare=vec3f(1.,.89,.756)*keyRadiance()*sh;
  let shine=polished(r,sh,.45);
  let silver=mix(shine,vec3f(dot(shine,vec3f(.3,.59,.11))),.72);
  let base=select(vec3f(.1,.1,.106),i.tint,front);
  let day=daylight(N,sh);
  var c=base*day;
  if(id<0){
    let swatch=grain(i.uv*select(.03125,.039,i.part==15u));
    let weave=swatch.g-.454;
    let wool=swatch.r-.486;
    c*=1.+select(.387*weave+.125*(swatch.b-.5),.58*wool,i.part==11u||i.part==15u);
    c+=vec3f(.671,.757,.837)*(.019+.13*fres)*(.63+.37*n.y)*(1.-.7*frame.climate.w);
    c+=glare*.24*(.224*pow(sun,23.)+.113*pow(sun,6.));
  }else if(id==17){
    let face=textureSample(dash,linear,i.uv).rgb;
    c=gauge(face,vec2f(i.uv.x,1.-i.uv.y)*moto.panel.xy)*(.94-.12*frame.climate.w);
    c+=shine*(.03+.22*fres)+glare*.10*pow(sun,40.);
  }else if(id==1){
    c=mix(enamel(base,i.local)*day,shine,.07+.50*fres)+glare*(.62*pow(sun,170.)+.06*pow(sun,22.));
  }else{
    if(id==21||id==5){
      c=mix(c,base*(.05+silver*1.08),select(.70,.92,id==21));
      c+=glare*(.10*pow(sun,17.)+.55*pow(sun,190.)+.08*fres);
    }else if(id==3||id==14){
      c=mix(c,base*(.16+silver),.62*smoothstep(.35,.65,base.g));
      c+=shine*(.055+.18*fres)+glare*(.16*pow(sun,60.)+.05*pow(sun,12.));
    }else if(id==4){
      let rib=abs(fract((i.uv.y-.15)/.215+.13*sin(i.uv.x*6.2832+1.)+.5)-.5);
      c*=.8+.5*smoothstep(.02,.07,rib);
      c+=glare*.04*pow(sun,10.);
    }else{
      c*=.86+.28*grain(i.local.xz*5.+i.local.y*3.).r;
      c+=shine*(.018+.13*fres)+glare*(.055*pow(sun,14.)+.05*pow(sun,60.));
    }
    c*=mix(.42,1.,smoothstep(moto.panel.z,moto.panel.w,i.local.y));
  }
  c/=1.+max(vec3f(0.),c-.87)*.87;
  return vec4f(c*c,1.);
}
@fragment fn screenFS(i:Surface)->@location(0) vec4f{
  let v=normalize(-i.p);
  let n=normalize(select(-i.normal,i.normal,dot(i.normal,v)>0.));
  let N=street(n);
  let r=reflect(-street(v),N);
  let sh=sliceShadow(0u,frame.eyeTime.xyz+street(i.p)-vec3f(0.,.2,0.),N);
  let film=pow(1.-saturate(dot(v,n)),3.);
  let a=saturate(dot(r,frame.dir.xyz));
  let line=min(min(i.uv.x,1.-i.uv.x)*.62,i.uv.y*.44);
  let px=max(.00001,fwidth(line));
  let rim=1.-smoothstep(.0032-px,.0032+px,line);
  let bevel=1.-smoothstep(.006,.016,line);
  let glare=vec3f(1.,.89,.756)*keyRadiance()*sh;
  var c=mix(polished(r,sh,.35),vec3f(.90,.94,.95),.72*rim)+glare*.6*pow(a,220.);
  var alpha=.060+.30*film+.20*bevel+.55*rim+.5*sh*pow(a,220.);
  let small=smoothstep(.0009,.0015,px);
  let drawn=small*(1.-smoothstep(px,1.8*px,line));
  let inner=small*(1.-smoothstep(2.4*px,3.4*px,line));
  c=mix(c,vec3f(.86,.90,.92)*(.55+.45*sh),inner);
  alpha=mix(alpha,.42,inner);
  c=mix(c,vec3f(.17,.20,.21),.9*drawn);
  alpha=mix(alpha,.72,drawn);
  if(i.uv.y<0.){
    let dark=max(smoothstep(.16,.18,-i.uv.y),smoothstep(.03,.07,fwidth(i.uv.y)));
    c=mix(vec3f(.62,.67,.68)*(.55+.45*sh)+glare*.3*pow(a,20.),vec3f(.12,.14,.15),dark);
    alpha=.85;
  }
  c*=1.-.7*frame.climate.w;
  return vec4f(c*c,min(.92,alpha));
}
`;

const models=['sport','tourer','vfour','racer','cruiser'];
const blend={color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{srcFactor:'zero',dstFactor:'one'}};
const depth=view=>({view,depthLoadOp:'clear',depthClearValue:1,depthStoreOp:'discard'});

// MotorcycleSeat waits for compileAsync when first mounted. Keep the
// pipelines across changes of bike, but let each seat own its mesh and
// dashboard resources. No second canvas or separate device is needed.
export class MotorcyclePass{
  constructor(renderer){
    this.renderer=renderer;
    this.data=new Float32Array(148);
    const d=renderer.device;
    this.uniform=d.createBuffer({label:'Rider',size:this.data.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
    const filter={minFilter:'linear',magFilter:'linear',mipmapFilter:'linear',maxAnisotropy:4};
    this.linear=d.createSampler(filter);
    this.repeat=d.createSampler({...filter,addressModeU:'repeat',addressModeV:'repeat'});
    this.groups=new WeakMap()
  }
  compileAsync(){return this.ready??=this.compile()}
  async compile(){
    const {device:d,p}=this.renderer;
    const visibility=GPUShaderStage.FRAGMENT;
    this.layout=d.createBindGroupLayout({entries:[
      {binding:0,visibility:visibility|GPUShaderStage.VERTEX,buffer:{}},
      ...[1,2].map(binding=>({binding,visibility,sampler:{}})),
      ...[3,4,5,6].map(binding=>({binding,visibility,texture:{}}))
    ]});
    const layout=d.createPipelineLayout({bindGroupLayouts:[p.layout,p.sky.layout,p.opaque.getBindGroupLayout(2),this.layout]});
    const module=d.createShaderModule({label:'Motorcycle',code:motorcycleWGSL});
    const buffers=[vertexBuffers[0],{arrayStride:4,attributes:[{shaderLocation:5,offset:0,format:'uint8x4'}]}];
    const make=(label,entryPoint,glass=false)=>d.createRenderPipelineAsync({label,layout,
      vertex:{module,entryPoint:'seatVS',buffers},
      depthStencil:{format:'depth24plus',depthWriteEnabled:!glass,depthCompare:'less-equal'},
      fragment:{module,entryPoint,targets:[{format:'rgba16float',blend:glass?blend:undefined}]}
    });
    [this.solid,this.screen]=await Promise.all([make('Motorcycle','seatFS'),make('Windscreen','screenFS',true)])
  }
  bindings(seat){
    const {device:d,p}=this.renderer,{uniforms:u,bike}=seat,a=this.data;
    seat.solid.matrixWorld.toArray(a);
    [u.bars.value,u.brake.value,u.throttle.value,...u.rearView.value].forEach((m,i)=>m.toArray(a,16+i*16));
    u.limbs.value.forEach((v,i)=>v.toArray(a,96+i*4));
    u.glass.value.toArray(a,116);
    u.aim.value.toArray(a,120);u.rearShown.value.toArray(a,122);
    u.eyes.value.toArray(a,124);a[127]=+!!bike.mirrorsOnBars;
    u.sleeve.value.toArray(a,128);
    u.dressed.value.toArray(a,132);a[135]=u.cuff.value;
    u.direction.value.toArray(a,136);
    u.canvas.value.toArray(a,140);u.shade.value.toArray(a,142);
    a[144]=u.revs.value;a[145]=u.pace.value;a[146]=models.indexOf(bike.id);
    d.queue.writeBuffer(this.uniform,0,a);
    const dash=p.surface.texture(u.dash.value),{targets}=seat.mirrors;
    let entry=this.groups.get(seat);
    if(!entry||entry.targets!==targets){
      const resources=[{buffer:this.uniform},this.linear,this.repeat,dash,p.surface.texture(u.swatch.value),
        targets?.[0].texture??dash,targets?.[1].texture??dash];
      const group=d.createBindGroup({layout:this.layout,entries:resources.map((resource,binding)=>({resource,binding}))});
      this.groups.set(seat,entry={group,targets})
    }
    return entry.group
  }
  drawSeat(seat){
    // The seat can also have been loaded while taking a photograph.
    if(!this.solid){this.compileAsync();return}
    const r=this.renderer,{scene,cam,solid,arms,glass}=seat;
    scene.updateMatrixWorld();cam.updateMatrixWorld();
    const view=r.view(cam,2),group=this.bindings(seat);
    const pass=r.encoder.beginRenderPass({label:'Motorcycle cockpit',timestampWrites:r.timer?.pass('cockpit'),
      colorAttachments:[{view:r.hdr,loadOp:'load',storeOp:'store'}],depthStencilAttachment:{...depth(r.cockpitDepth()),depthStoreOp:'store'}});
    const draw=(o,pipeline)=>{
      const g=o.geometry,mesh=r.cache.mesh(g,false,false);
      // The packed 4-byte rig lives as long as the cache entry. There is
      // no instancing of this mesh, so its second stream is available.
      mesh.instances??=r.cache.upload(null,g.attributes.rig?.array??new Uint8Array(4*g.attributes.position.count));
      pass.setPipeline(pipeline);pass.setBindGroup(0,r.page(0).group,[view,0]);
      pass.setBindGroup(1,r.p.sky.group);pass.setBindGroup(2,r.receiver);pass.setBindGroup(3,group);
      pass.setVertexBuffer(0,mesh.vertex);pass.setVertexBuffer(1,mesh.instances);
      pass.setIndexBuffer(mesh.index,mesh.format);pass.drawIndexed(g.index.count);
      r.info.render.calls++;r.info.render.triangles+=g.index.count/3
    };
    draw(solid,this.solid);
    const o=arms.mesh;
    if(o.parent&&o.visible){
      const g=o.geometry;
      r.draw(pass,[{o,g,m:o.material,first:0,count:g.index?.count??g.attributes.position.count,instances:1}],scene,cam,view,false)
    }
    if(glass)draw(glass,this.screen);
    pass.end()
  }
  rearTarget(width,height){
    const d=this.renderer.device;
    const picture=d.createTexture({label:'Rear view',size:[width,height],format:'rgba16float',
      usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
    const z=d.createTexture({size:[width,height],format:'depth24plus',usage:GPUTextureUsage.RENDER_ATTACHMENT});
    return {width,height,texture:picture.createView(),z:z.createView(),dispose(){picture.destroy();z.destroy()}}
  }
  resident(g){return !!this.renderer.cache.cache.get(g)?.vertex}
  drawRear(scene,cam,target){
    const r=this.renderer,{p}=r;
    // frame() has already shifted the lens and folded the tree LOD scale
    // into the view matrix. Updating the camera again would lose that.
    const view=r.view(cam,3),opaque=[],transparent=[];
    r.cameraData.set([target.width,target.height],view/4+52);
    for(const o of scene.children){
      const g=o.geometry;
      const instances=o.isInstancedMesh?o.count:1;
      if(!instances)continue;
      const range=g.drawRange,total=g.index?.count??g.attributes.position.count;
      function add(m,start=0,length=total){
        if(!m?.visible||m.uniforms?.tufts)return;
        const first=Math.max(range.start,start),count=Math.min(range.start+range.count,start+length,total)-first;
        if(count<3)return;
        const z=m.transparent?r.center.setFromMatrixPosition(o.matrixWorld).distanceToSquared(cam.position):0;
        (m.transparent?transparent:opaque).push({o,g,m,first,count,instances,z})
      }
      if(Array.isArray(o.material))for(const part of g.groups)add(o.material[part.materialIndex],part.start,part.count);
      else add(o.material)
    }
    const pass=r.encoder.beginRenderPass({label:'Rear view',timestampWrites:r.timer?.pass('rear'),
      colorAttachments:[{view:target.texture,loadOp:'clear',storeOp:'store'}],depthStencilAttachment:depth(target.z)});
    r.draw(pass,opaque,scene,cam,view,false);
    p.lake.draw(pass,r,r.game,view);
    pass.setPipeline(p.skyPass);pass.setBindGroup(0,r.page(0).group,[view,0]);pass.setBindGroup(1,p.sky.group);pass.draw(3);
    r.draw(pass,transparent.sort((a,b)=>a.o.renderOrder-b.o.renderOrder||b.z-a.z),scene,cam,view,false);
    pass.end()
  }
}
