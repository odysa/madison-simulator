// The outdoor sky reuses the campus scattering table and tileable density /
// erosion volume. Build only the power-of-two reductions of the 80³ volume.
// The coarsest 5³ level is already below the horizon fade.
function uploadClouds(d,{width:n,data}){
  const texture=d.createTexture({label:'Cloud density and erosion',dimension:'3d',
    size:[n,n,n],mipLevelCount:5,format:'rg8unorm',
    usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
  for(let mipLevel=0;mipLevel<5;mipLevel++){
    d.queue.writeTexture({texture,mipLevel},data,{bytesPerRow:2*n,rowsPerImage:n},[n,n,n]);
    if(mipLevel===4)break;
    const m=n/2,next=new Uint8Array(m*m*m*2);
    for(let z=0;z<m;z++)for(let y=0;y<m;y++)for(let x=0;x<m;x++){
      const base=4*(x+n*(y+n*z));
      for(let c=0;c<2;c++){
        let sum=0;
        for(let dz=0;dz<2;dz++)for(let dy=0;dy<2;dy++){
          const at=base+2*n*(dy+n*dz)+c;
          sum+=data[at]+data[at+2]
        }
        next[2*(x+m*(y+m*z))+c]=(sum+4)>>3
      }
    }
    data=next;n=m
  }
  return texture
}

export function createSky(d,game){
  const u=game.light.u,{width,height,data}=u.scatterLUT.value.image;
  const table=d.createTexture({label:'Atmospheric scattering',size:[width,height],format:'rgba8unorm',
    usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
  d.queue.writeTexture({texture:table},data,{bytesPerRow:4*width},[width,height]);
  const volume=uploadClouds(d,u.cloudField.value.image);
  const sampler=d.createSampler({minFilter:'linear',magFilter:'linear',mipmapFilter:'linear',
    addressModeU:'repeat',addressModeV:'repeat',addressModeW:'repeat'});
  const weather=d.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const values=new Float32Array(4);
  function update(){
    values[0]=u.clearSky.value;
    values[1]=u.weatherTime.value;
    d.queue.writeBuffer(weather,0,values)
  }
  update();
  const visibility=GPUShaderStage.FRAGMENT;
  const layout=d.createBindGroupLayout({entries:[
    {binding:0,visibility,texture:{}},{binding:1,visibility,texture:{viewDimension:'3d'}},
    {binding:2,visibility,sampler:{}},{binding:3,visibility,buffer:{type:'uniform'}}
  ]});
  const group=d.createBindGroup({layout,entries:[table.createView(),volume.createView(),sampler,{buffer:weather}]
    .map((resource,binding)=>({resource,binding}))});
  return {layout,group,update,destroy(){volume.destroy();table.destroy();weather.destroy()}}
}

export const skyWGSL=`
@group(1) @binding(0) var skyTable:texture_2d<f32>;
@group(1) @binding(1) var skyField:texture_3d<f32>;
@group(1) @binding(2) var skySampler:sampler;
@group(1) @binding(3) var<uniform> skyWeather:vec4f;

fn skyNoise(p:vec3f,lod:f32)->vec2f{
  return textureSampleLevel(skyField,skySampler,p,lod).rg;
}
fn skyStars(v:vec2f)->f32{
  var p=fract(v.xyx*.1031);
  p+=vec3f(dot(p,p.yzx+vec3f(33.33)));
  return fract((p.x+p.y)*p.z);
}
// The sky and water share the clock's calibrated sunset tint. Colors
// passed to this function use the same perceptual space as airTint.
fn weatherTint(color:vec3f)->vec3f{
  let dusk=saturate((1.-frame.light.b)/.55);
  let gray=dot(color,vec3f(.299,.587,.114))*.87;
  return mix(color,vec3f(gray),.53*frame.climate.x)*mix(vec3f(1.),vec3f(1.04,.81,.65),dusk);
}
fn skyModel(dir:vec3f,lakeMode:bool)->vec3f{
  // frame.sun tracks the visible disc, unlike frame.dir which is
  // quantized for the shadow cache and inverted below the horizon.
  let sunDir=frame.sun.xyz;
  let over=frame.climate.x;
  let night=frame.climate.w;
  let dusk=saturate((1.-frame.light.b)/.55);
  let mu=clamp(dot(dir,sunDir),-1.,1.);
  let y=clamp(dir.y,0.,1.);
  let horizon=1.-smoothstep(.0,.44,y);
  let pixel=max(length(dpdx(dir)),length(dpdy(dir)));
  let slope=dir.xz/max(.035,y);
  let footprint=max(length(dpdx(slope)),length(dpdy(slope)));
  let lod=log2(max(select(1.,2.,lakeMode),footprint*22.7));
  let st=vec2f(sqrt(y),clamp((sunDir.y+.2)/1.2,0.,1.));
  let lut=textureSampleLevel(skyTable,skySampler,(st*vec2f(79.,71.)+vec2f(.5))/vec2f(80.,72.),0.);
  let depth=lut*lut;
  let mie=.36*pow(1.64-1.6*mu,-1.5);
  let direct=mix(vec3f(1.,.97,.92),vec3f(1.,.52,.23),dusk);
  let scatter=depth.rgb*(1.+mu*mu)*1.82+depth.a*direct*mie;
  var radiance=(vec3f(1.)-exp(-scatter))*mix(vec3f(1.),vec3f(.64,.86,1.38),(1.-night)*(1.-.7*horizon));
  radiance=mix(radiance,vec3f(.67,.77,.89),.73*(1.-night)*horizon*horizon);
  radiance+=dusk*mix(vec3f(.013,.028,.12),vec3f(.56,.22,.08)*(.29+.71*max(mu,0.)),horizon);
  radiance+=night*mix(vec3f(.001,.003,.010),vec3f(.009,.021,.057),horizon);
  if(!lakeMode && night>.1 && y>.04 && over<.95){
    let s=dir.xz/(1.+y)*172.;
    let cell=floor(s);
    let point=fract(s)-vec2f(.32)-.36*vec2f(skyStars(cell+vec2f(3.)),skyStars(cell+vec2f(7.)));
    let cone=pixel*172./(1.+y);
    let r2=.009+.4*cone*cone;
    let stars=exp(-dot(point,point)/r2)*(.009/r2)*smoothstep(.971,1.,skyStars(cell));
    radiance+=vec3f(.51,.61,.8)*stars*night*smoothstep(.04,.33,y);
  }
  let edge=max(.00028,pixel*.75);
  let disc=1.-smoothstep(.01025-edge,.01025+edge,length(dir-sunDir));
  let moon=1.-smoothstep(.015-edge,.015+edge,length(dir+sunDir));
  // On the lake a pixel can span many solar diameters. Preserve the
  // disc energy without large white patches on steep wave normals.
  let cone=select(0.,edge*edge,lakeMode);
  let discs=min(vec2f(1.),vec2f(.000105,.000225)/max(.000001,cone));
  radiance+=smoothstep(-.004,.007,dir.y)*(direct*disc*discs.x*6.+night*vec3f(.78,.85,1.)*
    (moon*discs.y+.11*pow(max(0.,-mu),390.)));
  let cover=smoothstep(.25,.95,over);
  let deck=(vec3f(.4,.455,.53)+vec3f(.185*frame.climate.z-.184*frame.climate.y+.078*(1.-y)))*
    mix(vec3f(1.),vec3f(.02,.042,.099),night);
  radiance=mix(radiance,deck,cover);
  if(y<.018){return radiance;}

  // High ice filaments shear independently of the near cloud bank.
  let high=(frame.eyeTime.xz+(2650.-frame.eyeTime.y)*slope-skyWeather.y*vec2f(15.,-4.))*.00018;
  let cirrus=mat2x2f(.64,-.77,.77,.64)*high*vec2f(.54,2.15);
  let wisps=skyNoise(vec3f(cirrus,.49),lod+1.35).x;
  let veil=smoothstep(.46,.74,wisps+.076*over)*smoothstep(.018,.21,y);
  let lamp=mix(sunDir,-sunDir,night);
  let lit=mix(vec3f(1.,.995,.98),vec3f(1.22,.52,.29),dusk)*mix(vec3f(1.),vec3f(.014,.029,.074),night);
  let clearSun=skyWeather.x;
  radiance=mix(radiance,lit,.39*veil*(1.-.81*clearSun)*(1.-cover));
  if(y<.055){return radiance;}

  // Three finite layers in world space. Look a short distance toward the
  // light only at occupied samples. No per-frame noise or screen jitter.
  let drift=(frame.eyeTime.xz+(610.-frame.eyeTime.y)*slope-skyWeather.y*vec2f(6.4,1.5))/2150.;
  let bank=skyNoise(vec3f(mat2x2f(.32,-.23,.23,.32)*drift,.11),lod-1.35).x-.5;
  let shade=mix(vec3f(.19,.26,.4),vec3f(.25,.14,.18),dusk)*mix(vec3f(1.),vec3f(.013,.025,.064),night);
  // The cloud rim follows the illuminating body too. A white solar rim
  // above a sun that has already set makes the night horizon glow.
  let rim=.44*pow(max(0.,dot(dir,lamp)),9.)*(1.-cover)*mix(direct,vec3f(.014,.029,.074),night);
  var sum=vec3f(0.);
  var remain=1.;
  let steps=select(3,2,lakeMode);
  for(var i=0;i<steps;i++){
    let h=(f32(i)+.5)/f32(steps);
    let delta=196.*(h-.5);
    let xz=drift+slope*(delta/2150.);
    let p=vec3f(xz.x,(610.+delta)*1.6/2150.+.18*bank,xz.y);
    let v=skyNoise(p,lod);
    var density=v.r+.27*(v.g-.54)+.22*bank+.16*over-.17*clearSun-.4*(h-.36)*(h-.36);
    if(density<.437){continue;}
    if(!lakeMode && density<.75 && lod<1.75){
      let detail=skyNoise(p*4.1+skyWeather.y*vec3f(.0007,0.,.001),lod+2.).r;
      density+=.21*(detail-.5)*smoothstep(.437,.52,density)*(1.-smoothstep(1.,1.75,lod));
    }
    let rho=smoothstep(.526,.713,density);
    if(rho<=0.){continue;}
    let alpha=1.-exp(-rho*select(2.67,3.,lakeMode)/(.58+.42*y));
    let tap=skyNoise(p+lamp*.064,lod+.45);
    let lightFactor=clamp(.47+.49*h+(v.r-tap.r)*2.7+(v.g-tap.g)*.32-.22*rho,0.,1.);
    var color=mix(shade,lit,lightFactor)+rim*(1.-rho);
    color=mix(color,deck*(.60+.58*lightFactor),.91*cover);
    sum+=remain*alpha*color;
    remain*=1.-alpha;
    if(remain<.009){break;}
  }
  return mix(radiance,radiance*remain+sum,smoothstep(.055,.29,y));
}
fn sky(dir:vec3f)->vec3f{
  let color=weatherTint(sqrt(max(vec3f(0.),skyModel(dir,false))));
  return color*color;
}
`;

// Two small (quarter width, quarter height) targets, allocated only when
// bloom is enabled. Grading is shared by single frames and history writes.
const postWGSL=`
@group(0) @binding(0) var source:texture_2d<f32>;
@group(0) @binding(1) var glow:texture_2d<f32>;
@group(0) @binding(2) var linearClamp:sampler;
@group(0) @binding(3) var<uniform> config:vec4f; // reciprocal dimensions, meter, bloom
@group(0) @binding(4) var<uniform> finishFX:vec4f; // time, outdoors, spatial AA strength
@vertex fn screen(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
  return vec4f(f32((i<<1u)&2u)*2.-1.,f32(i&2u)*2.-1.,0.,1.);
}
fn luma(c:vec3f)->f32{
  return dot(c,vec3f(.2126,.7152,.0722));
}
fn sampleScene(uv:vec2f)->vec3f{
  return textureSampleLevel(source,linearClamp,uv,0.).rgb;
}
// Reject invalid HDR components before downsampling spreads them to adjacent pixels.
fn bloomInput(value:vec3f)->vec3f{
  let bits=bitcast<vec3u>(value);
  return select(vec3f(0.),value,bits<vec3u(0x7f800000u));
}
fn bright(uv:vec2f)->vec3f{
  let c=bloomInput(sampleScene(uv));
  let peak=max(c.r,max(c.g,c.b));
  return c*smoothstep(.62,1.5,peak)*min(1.,3.8/max(peak,.001));
}
@fragment fn highlights(@builtin(position) p:vec4f)->@location(0) vec4f{
  let pixel=config.xy;
  let uv=p.xy/ceil(.25*vec2f(textureDimensions(source)));
  let d=pixel*vec2f(-1.,1.);
  return vec4f(.25*(bright(uv+pixel)+bright(uv-pixel)+bright(uv+d)+bright(uv-d)),1.);
}
@fragment fn blur(@builtin(position) p:vec4f)->@location(0) vec4f{
  let pixel=vec2f(1.)/vec2f(textureDimensions(source));
  let uv=p.xy*pixel;
  let x=vec2f(1.34*pixel.x,0.);
  let y=vec2f(0.,1.34*pixel.y);
  let a=sampleScene(uv-x)+sampleScene(uv+x)+sampleScene(uv-y)+sampleScene(uv+y);
  let b=sampleScene(uv-x-y)+sampleScene(uv+x+y)+sampleScene(uv-x+y)+sampleScene(uv+x-y);
  return vec4f(.16*sampleScene(uv)+.12*a+.09*b,1.);
}
fn resolve(uv:vec2f)->vec3f{
  let dx=vec2f(config.x,0.);
  let dy=vec2f(0.,config.y);
  let center=sampleScene(uv);
  if(finishFX.z==0.){return center;}
  let l=sampleScene(uv-dx);
  let r=sampleScene(uv+dx);
  let t=sampleScene(uv-dy);
  let b=sampleScene(uv+dy);
  let axial=vec4f(luma(l),luma(r),luma(t),luma(b));
  let axis=vec2f(axial.z-axial.w,axial.y-axial.x);
  let peak=max(max(axial.x,axial.y),max(axial.z,axial.w));
  let threshold=max(.009,.16*max(luma(center),peak));
  let strength=max(abs(axis.x),abs(axis.y));
  if(strength<threshold){return center;}
  let span=config.xy*axis*(1.24/strength);
  let along=.5*(sampleScene(uv+span)+sampleScene(uv-span));
  let edge=smoothstep(threshold,2.6*threshold,strength);
  let filtered=.49*center+.41*along+.025*(l+r+t+b);
  return mix(center,filtered,edge*finishFX.z);
}
fn shoulder(c:vec3f)->vec3f{
  let peak=max(c.r,max(c.g,c.b));
  if(peak<=.844){return c;}
  let knee=vec3f(.844);
  let rolled=min(c,knee)+.156*(vec3f(1.)-exp(-max(c-knee,vec3f(0.))/.156));
  let ratio=max(rolled.r,max(rolled.g,rolled.b))/peak;
  return mix(c*ratio,rolled,.63+.257*smoothstep(.887,1.51,peak));
}
fn srgb(c:vec3f)->vec3f{
  return select(12.92*c,1.055*pow(c,vec3f(1./2.4))-vec3f(.055),c>vec3f(.0031308));
}
fn develop(p:vec4f)->vec4f{
  let uv=p.xy*config.xy;
  var color=max(resolve(uv),vec3f(0.));
  if(config.w>0.){color+=config.w*bloomInput(textureSampleLevel(glow,linearClamp,uv,0.).rgb);}
  let y=luma(color);
  color*=1.+(config.z-1.)*(1.-.938*smoothstep(.15,.96,y));
  color*=mix(vec3f(.951,.99,1.057),vec3f(1.015,1.,.987),smoothstep(.08,.54,y));
  var s=srgb(shoulder(color));
  s+=.16*s*(vec3f(1.)-s)*(s*2.-vec3f(.867));
  if(finishFX.y>0.){
    let lens=(uv-.5)*1.5;
    let phase=p.xy+floor(finishFX.x*17.);
    let noise=fract(52.982*fract(dot(phase,vec2f(.06711056,.00583715))));
    s=s*(1.024-.121*dot(lens,lens))+(noise-.5)*.0105;
  }
  return vec4f(s,1.);
}
@fragment fn display(@builtin(position) p:vec4f)->@location(0) vec4f{
  return develop(p);
}
`;

export async function createPost(d,format){
  const visibility=GPUShaderStage.FRAGMENT;
  const layout=d.createBindGroupLayout({entries:[
    {binding:0,visibility,texture:{}},{binding:1,visibility,texture:{}},
    {binding:2,visibility,sampler:{}},{binding:3,visibility,buffer:{type:'uniform'}},
    {binding:4,visibility,buffer:{type:'uniform'}}
  ]});
  const pipeLayout=d.createPipelineLayout({bindGroupLayouts:[layout]});
  const module=d.createShaderModule({label:'HDR output',code:postWGSL});
  const [extract,blur,display]=await Promise.all(['highlights','blur','display'].map(entryPoint=>
    d.createRenderPipelineAsync({label:entryPoint,layout:pipeLayout,vertex:{module,entryPoint:'screen'},
      fragment:{module,entryPoint,targets:[{format:entryPoint==='display'?format:'rgba16float'}]}})));
  const sampler=d.createSampler({minFilter:'linear',magFilter:'linear'});
  const uniform=d.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const fx=d.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const effects=new Float32Array(4);
  const values=new Float32Array(4);
  function bind(src,glow=src){
    return d.createBindGroup({layout,entries:[src,glow,sampler,{buffer:uniform},{buffer:fx}]
      .map((resource,binding)=>({resource,binding}))})
  }
  function pass(encoder,pipeline,group,view,timer){
    const p=encoder.beginRenderPass({timestampWrites:timer?.pass('post'),colorAttachments:[{view,loadOp:'clear',storeOp:'store'}]});
    p.setPipeline(pipeline);p.setBindGroup(0,group);p.draw(3);p.end()
  }
  let raw,glow,first,last,down,blurred,final,previous;
  function release(){
    raw?.destroy();glow?.destroy();
    raw=glow=previous=down=blurred=final=first=last=null
  }
  function draw(encoder,hdrView,outputView,exposure,bloomEnabled,width,height,timer,temporal,overlay){
    const w=Math.ceil(width/4),h=Math.ceil(height/4);
    if(raw&&(!bloomEnabled||w!==raw.width||h!==raw.height))release();
    if(bloomEnabled&&!raw){
      const descriptor={size:[w,h],format:'rgba16float',
        usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING};
      raw=d.createTexture(descriptor);glow=d.createTexture(descriptor);
      first=raw.createView();last=glow.createView();blurred=bind(first);previous=null
    }
    if(previous!==hdrView){
      down=bind(hdrView);final=bloomEnabled?bind(hdrView,last):down;previous=hdrView
    }
    values[0]=1/width;values[1]=1/height;values[2]=exposure;values[3]=bloomEnabled ? .067 : 0;
    d.queue.writeBuffer(uniform,0,values);
    effects[0]=temporal.time;effects[1]=+temporal.outdoor;effects[2]=temporal.spatial;
    d.queue.writeBuffer(fx,0,effects);
    if(bloomEnabled){pass(encoder,extract,down,first,timer);pass(encoder,blur,blurred,last,timer)}
    if(temporal.active)temporal.draw(encoder,final,outputView,timer,overlay);
    else pass(encoder,display,final,outputView,timer)
  }
  let history;
  return {draw,prepare(temporal){
    history=temporal;
    return history.prepare(d,format,layout,postWGSL)
  },destroy(){release();history?.destroy();uniform.destroy();fx.destroy()}}
}
