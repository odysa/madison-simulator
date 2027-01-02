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
  const domeSampler=d.createSampler({minFilter:'linear',magFilter:'linear',
    addressModeU:'repeat',addressModeV:'clamp-to-edge'});
  const weather=d.createBuffer({size:48,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const values=new Float32Array(12);
  const visibility=GPUShaderStage.FRAGMENT;
  const layout=d.createBindGroupLayout({entries:[
    {binding:0,visibility,texture:{}},{binding:1,visibility,texture:{viewDimension:'3d'}},
    {binding:2,visibility,sampler:{}},{binding:3,visibility,buffer:{type:'uniform'}},
    {binding:4,visibility,sampler:{}}
  ]});
  let domeTex=null;
  const tableView=table.createView(),volumeView=volume.createView();
  let group=null,loadedDome=null,loadedImage=null,hasDome=false;
  function rebuildGroup(){
    const skyView=hasDome&&domeTex?domeTex.createView():tableView;
    group=d.createBindGroup({layout,entries:[
      skyView,volumeView,sampler,{buffer:weather},domeSampler
    ].map((resource,binding)=>({resource,binding}))})
  }
  rebuildGroup();
  function syncDome(){
    const dome=u.skyDome?.value,img=dome?.image;
    const w=img?.width||0,h=img?.height||0;
    if(!img||!w||!h){
      if(hasDome){hasDome=false;rebuildGroup()}
      return
    }
    if(dome===loadedDome&&img===loadedImage&&hasDome)return;
    const needRebuild=!hasDome||!domeTex||domeTex.width!==w||domeTex.height!==h;
    if(!domeTex||domeTex.width!==w||domeTex.height!==h){
      domeTex?.destroy();
      domeTex=d.createTexture({label:'Sky dome',size:[w,h],format:'rgba8unorm',
        usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT})
    }
    if(img.data){
      d.queue.writeTexture({texture:domeTex},img.data,{bytesPerRow:4*w},[w,h])
    }else{
      d.queue.copyExternalImageToTexture({source:img,flipY:dome.flipY!==false},{texture:domeTex},[w,h])
    }
    loadedDome=dome;loadedImage=img;hasDome=true;
    if(needRebuild)rebuildGroup()
  }
  function update(){
    syncDome();
    values[0]=u.clearSky?.value??1;
    values[1]=u.weatherTime?.value??0;
    values[2]=hasDome?1:0;
    values[3]=u.time?.value??0;
    values[4]=u.skyTurn?.value?.x??0;
    values[5]=u.skyTurn?.value?.y??1;
    values[6]=u.keyLight?.value?.z??0;
    values[7]=0;
    values[8]=u.dusk?.value?.x??0;
    values[9]=u.dusk?.value?.y??0;
    values[10]=u.dusk?.value?.z??0;
    values[11]=u.dusk?.value?.w??0;
    d.queue.writeBuffer(weather,0,values)
  }
  update();
  return {layout,get group(){return group},update,destroy(){domeTex?.destroy();volume.destroy();table.destroy();weather.destroy()}}
}

export const skyWGSL=`
struct SkyParams { weather:vec4f, turn:vec4f, dusk:vec4f }
@group(1) @binding(0) var skyTable:texture_2d<f32>;
@group(1) @binding(1) var skyField:texture_3d<f32>;
@group(1) @binding(2) var skySampler:sampler;
@group(1) @binding(3) var<uniform> skyParams:SkyParams;
@group(1) @binding(4) var domeSampler:sampler;

fn skyNoise(p:vec3f,lod:f32)->vec2f{
  return textureSampleLevel(skyField,skySampler,p,lod).rg;
}
fn skyStars(v:vec2f)->f32{
  var p=fract(v.xyx*.1031);
  p+=vec3f(dot(p,p.yzx+vec3f(33.33)));
  return fract((p.x+p.y)*p.z);
}
fn skySoftNoise(p:vec2f)->f32{
  let i=floor(p);
  var f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(skyStars(i),skyStars(i+vec2f(1.,0.)),f.x),
    mix(skyStars(i+vec2f(0.,1.)),skyStars(i+1.),f.x),f.y);
}
fn skyLowSun()->f32{
  return (1.-smoothstep(.275637,.601815,frame.dir.y))*(1.-skyParams.turn.z);
}
fn skyAtmosphere(clear:vec3f,ray:vec3f)->vec3f{
  let cloud=frame.climate.x;
  let night=frame.climate.w;
  var air=mix(clear,vec3f(.702,.735,.768),cloud);
  air=mix(air,mix(vec3f(.082,.094,.158),vec3f(.212,.19,.178),cloud),night);
  if(skyParams.dusk.z>.001){
    let side=dot(normalize(ray.xz+vec2f(.00001)),skyParams.dusk.xy)*.5+.5;
    let low=exp(-max(0.,ray.y)*4.6);
    let glow=mix(vec3f(.61,.36,.42),vec3f(1.,.56,.27),side*side);
    air=mix(air,glow,skyParams.dusk.z*low*(.18+.62*side*side)*(1.-.45*night));
  }
  return air;
}
fn skyNightAir(ray:vec3f)->vec3f{
  let up=saturate(ray.y);
  return mix(vec3f(.071,.086,.15),vec3f(.018,.028,.069),smoothstep(0.,.62,up))+vec3f(.16,.105,.062)*exp(-up*7.);
}
fn skyCityCloud(ray:vec3f)->vec3f{
  return mix(vec3f(.212,.19,.178),vec3f(.125,.117,.128),smoothstep(.02,.6,ray.y));
}
fn skyThroughFog(skyIn:vec3f,ray:vec3f)->vec3f{
  var s=skyIn;
  if(skyParams.dusk.z>.001){s=mix(s,skyAtmosphere(s,ray),skyParams.dusk.z);}
  let thick=1.-exp(-frame.weather.z*420./(max(0.,ray.y)*2.4+.35));
  return mix(s,skyAtmosphere(vec3f(.79,.83,.86),ray),thick);
}
fn skyStarField(ray:vec3f)->f32{
  let q=ray*104.;
  let cell=floor(q);
  let seed=skyStars(cell.xy+cell.z*vec2f(17.13,41.71));
  if(seed<.93){return 0.;}
  let at=cell+.25+.5*vec3f(skyStars(cell.yz+3.1),skyStars(cell.zx+7.7),skyStars(cell.xy+11.3));
  return (1.-smoothstep(.05,.21,distance(q,at)))*(.3+.7*fract(seed*61.7));
}
fn auroraHash(v:vec2f)->f32{
  var p=fract(v.xyx*vec3f(.1031,.1030,.0973));
  p+=vec3f(dot(p,p.yzx+vec3f(33.33)));
  return fract((p.x+p.y)*p.z);
}
fn auroraNoise(p:vec2f)->f32{
  let i=floor(p);
  var f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(auroraHash(i),auroraHash(i+vec2f(1.,0.)),f.x),
    mix(auroraHash(i+vec2f(0.,1.)),auroraHash(i+1.),f.x),f.y);
}
fn skyAurora(ray:vec3f)->vec3f{
  let strength=skyParams.dusk.w;
  if(strength<=.004||ray.y<=.008){return vec3f(0.);}
  let north=smoothstep(-.22,.48,-ray.z);
  let elev=smoothstep(.016,.13,ray.y)*(1.-smoothstep(.66,.96,ray.y));
  let mask=strength*north*elev;
  if(mask<=.002){return vec3f(0.);}
  let t=skyParams.weather.w*.052;
  var glow=vec3f(0.);
  for(var i=0;i<10;i++){
    let h=(f32(i)+.5)*.1;
    let p=ray.xz/(ray.y+.34-.24*h);
    let w1=auroraNoise(vec2f(p.x*.36+t*.45,p.y*.32-t*.22));
    let w2=auroraNoise(vec2f(p.x*.95-t*.38+w1*2.4,p.y*.85+t*.28));
    let fold=sin(p.x*.85+t*1.1+w1*3.8)*.48+cos(p.x*1.85-t*.75+w2*2.9)*.22+(w2-.5)*.38;
    let d1=abs(p.y+1.32+fold);
    let r1=exp(-d1*d1*24.)+exp(-d1*d1*4.5)*.28;
    let fold2=sin(p.x*.64-t*.9+w1*3.2+1.8)*.58+cos(p.x*1.42+t*.62+w2*2.1)*.18;
    let d2=abs(p.y+2.28+fold2);
    let r2=(exp(-d2*d2*18.)+exp(-d2*d2*3.8)*.25)*.82;
    let fold3=sin(p.x*1.12+t*.78-w2*3.4+3.7)*.42;
    let d3=abs(p.y+3.35+fold3);
    let r3=(exp(-d3*d3*12.)+exp(-d3*d3*3.2)*.22)*.58;
    let ribbon=r1+r2+r3;
    let u=p.x+fold*.55;
    let fine=auroraNoise(vec2f(u*11.5+t*.4,p.y*1.2-t*.5));
    let micro=auroraNoise(vec2f(u*24.-t*.7,p.y*1.9+t*.35));
    let shimmer=.55+.45*sin(u*18.+t*3.6+w2*4.5+h*2.2);
    let rays=.24+.76*(fine*.62+micro*.38)*shimmer;
    let profile=smoothstep(0.,.11,h)*exp(-h*1.75);
    let sheet=ribbon*rays*profile;
    let hue=.5+.5*sin(p.x*.68+w1*3.1-t*.85);
    let hue2=.5+.5*cos(p.x*.46-w2*2.6+t*.62);
    let rim=vec3f(.96,.22,.64);
    let lowA=mix(vec3f(.14,.98,.42),vec3f(.05,.92,.76),hue);
    let mid=mix(lowA,vec3f(.08,.68,.98),hue2*.55);
    let high=mix(vec3f(.54,.18,.94),vec3f(.92,.14,.46),hue);
    var tint=mix(mid,high,smoothstep(.26,.78,h));
    tint=mix(rim,tint,smoothstep(.02,.15,h+.06*(1.-hue2)));
    glow+=tint*sheet;
  }
  return glow*(mask*.62);
}
fn skyNightDome(ray:vec3f)->vec3f{
  let moonlit=frame.weather.w;
  var c=skyNightAir(ray)+vec3f(.8,.86,1.)*skyStarField(ray)*smoothstep(.03,.24,saturate(ray.y));
  c+=skyAurora(ray);
  let facing=dot(ray,frame.dir.xyz)*step(.001,moonlit);
  let disc=smoothstep(.99992,.99996,facing);
  c+=moonlit*(vec3f(.92,.93,.89)*disc*(.8+.2*skySoftNoise(ray.xy*230.))
    +vec3f(.16,.19,.25)*pow(saturate(facing),900.)+vec3f(.03,.037,.055)*pow(saturate(facing),24.));
  return c;
}
fn skyCloudDeck(ray:vec3f)->vec3f{
  let p=ray.xz/(max(0.,ray.y)+.19)+skyParams.weather.w*vec2f(.0021,.0009);
  let folds=skySoftNoise(p*1.3)*.58+skySoftNoise(p*3.1+4.7)*.28+skySoftNoise(p*7.3)*.14;
  let deck=mix(vec3f(.55,.585,.63),vec3f(.79,.807,.823),folds);
  return mix(vec3f(.702,.735,.768),deck,smoothstep(.01,.35,ray.y));
}
fn skyClearDome(ray:vec3f)->vec3f{
  let late=skyLowSun();
  let u=skyParams.turn.x+atan2(ray.x,-ray.z)*.1591549431;
  let v=atan2(max(0.,ray.y)*skyParams.turn.y,max(.000001,length(ray.xz)))*.63661977;
  let drift=.0043*sin(skyParams.weather.w*.0048)*(1.-smoothstep(.48,.941,dot(ray,frame.dir.xyz)));
  var a=textureSampleLevel(skyTable,domeSampler,vec2f(u+drift,v),0.).rgb;
  let vivid=1.-smoothstep(.54,.89,a.r);
  a*=mix(vec3f(1.,1.013,1.),vec3f(.879,1.014,1.058),vivid);
  a=mix(a,a*vec3f(1.16,1.22,1.14)+vec3f(.035,.055,.065),(1.-late)*vivid*.5);
  if(late>.01){
    let horizon=1.-smoothstep(.0,.36,ray.y);
    let side=saturate(dot(ray,frame.dir.xyz));
    let disc=smoothstep(.999947,.999993,side);
    a*=mix(vec3f(.88,.76,.74),vec3f(1.16,.88,.68),horizon*(.49+.51*side));
    a=mix(a,vec3f(1.,.88,.72),.2*pow(side,15.));
    a+=vec3f(.64,.49,.33)*disc+vec3f(.138,.097,.044)*pow(side,487.);
    a=mix(a,vec3f(.96,.76,.60),horizon*.32);
  }
  return mix(a,mix(vec3f(.812,.864,.916),vec3f(.96,.77,.62),late),.327*(1.-smoothstep(.0,.14,v)));
}
fn openSky(ray:vec3f)->vec3f{
  let cloud=frame.climate.x;
  let night=frame.climate.w;
  var s=vec3f(0.);
  if(night<1.){
    if(cloud>=.85){s=skyCloudDeck(ray);}
    else{
      s=skyClearDome(ray);
      if(cloud>.004){s=mix(s,skyCloudDeck(ray),smoothstep(0.,.85,cloud));}
    }
  }
  if(night>.004){
    var nSky=skyNightDome(ray);
    if(cloud>0.){
      let folds=.86+.28*skySoftNoise(ray.xz/(max(0.,ray.y)+.3)*2.1);
      nSky=mix(nSky,skyCityCloud(ray)*folds,cloud*.94);
    }
    s=select(mix(s,nSky,night),nSky,night>=1.);
  }
  return skyThroughFog(s,ray);
}
// The sky and water share the clock's calibrated sunset tint. Colors
// passed to this function use the same perceptual space as airTint.
fn weatherTint(color:vec3f)->vec3f{
  let dusk=saturate((1.-frame.light.b)/.55);
  let gray=dot(color,vec3f(.299,.587,.114))*.87;
  return mix(color,vec3f(gray),.53*frame.climate.x)*mix(vec3f(1.),vec3f(1.04,.81,.65),dusk);
}
fn cloudPuff(voxel:vec2f,h:f32,weather:f32)->f32{
  let floorLoss=.26*(1.-smoothstep(-.08,.21,h));
  let crownLoss=.24*smoothstep(.46,1.05,h);
  return voxel.r+.32*(voxel.g-.54)+weather-floorLoss-crownLoss;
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
  if(skyParams.dusk.w>.004 && y>.008){
    let aurora=skyAurora(dir);
    let combined=sqrt(max(vec3f(0.),radiance))+aurora;
    radiance=combined*combined;
  }
  let edge=max(.00028,pixel*.75);
  let disc=1.-smoothstep(.01025-edge,.01025+edge,length(dir-sunDir));
  let moon=1.-smoothstep(.015-edge,.015+edge,length(dir+sunDir));
  let cone=select(0.,edge*edge,lakeMode);
  let discs=min(vec2f(1.),vec2f(.000105,.000225)/max(.000001,cone));
  radiance+=smoothstep(-.004,.007,dir.y)*(direct*disc*discs.x*6.+night*vec3f(.78,.85,1.)*
    (moon*discs.y+.11*pow(max(0.,-mu),390.)));
  let cover=smoothstep(.25,.95,over);
  let deck=(vec3f(.4,.455,.53)+vec3f(.185*frame.climate.z-.184*frame.climate.y+.078*(1.-y)))*
    mix(vec3f(1.),vec3f(.02,.042,.099),night);
  radiance=mix(radiance,deck,cover);
  if(y<.018){return radiance;}

  let high=(frame.eyeTime.xz+(2650.-frame.eyeTime.y)*slope-skyParams.weather.y*vec2f(15.,-4.))*.00018;
  let cirrus=mat2x2f(.64,-.77,.77,.64)*high*vec2f(.54,2.15);
  let wisps=skyNoise(vec3f(cirrus,.49),lod+1.35).x;
  let veil=smoothstep(.46,.74,wisps+.076*over)*smoothstep(.018,.21,y);
  let lamp=mix(sunDir,-sunDir,night);
  let lit=mix(vec3f(1.,.995,.98),vec3f(1.22,.52,.29),dusk)*mix(vec3f(1.),vec3f(.014,.029,.074),night);
  let clearSun=skyParams.weather.x;
  radiance=mix(radiance,lit,.39*veil*(1.-.81*clearSun)*(1.-cover));
  if(y<.055){return radiance;}

  let drift=(frame.eyeTime.xz+(610.-frame.eyeTime.y)*slope-skyParams.weather.y*vec2f(6.4,1.5))/2150.;
  let bank=skyNoise(vec3f(mat2x2f(.32,-.23,.23,.32)*drift,.11),lod-1.35).x-.5;
  let shade=mix(vec3f(.19,.26,.4),vec3f(.25,.14,.18),dusk)*mix(vec3f(1.),vec3f(.013,.025,.064),night);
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
      let detail=skyNoise(p*4.1+skyParams.weather.y*vec3f(.0007,0.,.001),lod+2.).r;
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
fn skyDisplay(dir:vec3f,lakeMode:bool)->vec3f{
  if(skyParams.weather.z>.5){return openSky(dir);}
  return weatherTint(sqrt(max(vec3f(0.),skyModel(dir,lakeMode))));
}
fn sky(dir:vec3f)->vec3f{
  let color=skyDisplay(dir,false);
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
@group(0) @binding(4) var<uniform> finishFX:vec4f; // time, mode (>0 outdoor, 0 std indoor, <0 film indoor), spatial AA, afternoon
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
  if(finishFX.y>.5){
    // Match WebGL 2 optics.js tone() in display-referred space (sqrt of gamma-2 linear HDR).
    var c=sqrt(color);
    if(config.w>0.){
      let gl=sqrt(max(bloomInput(textureSampleLevel(glow,linearClamp,uv,0.).rgb),vec3f(0.)));
      c+=gl*vec3f(.18,.158,.132)*(vec3f(1.)-c*.61);
    }
    c*=1.+(config.z-1.)*(1.-.938*smoothstep(vec3f(.43),vec3f(.986),c));
    let y=dot(c,vec3f(.25,.67,.08));
    var s=mix(vec3f(y),c,.905);
    let skyW=smoothstep(.44,.9,y);
    s*=mix(vec3f(.96,.997,1.066),vec3f(1.053,1.012,.946),skyW*.89+.12);
    let af=mix(vec3f(.984,.994,1.057),vec3f(1.057,1.003,.945),smoothstep(.19,.687,y));
    s*=mix(vec3f(1.),af,finishFX.w);
    s=shoulder(s);
    s+=.213*s*(vec3f(1.)-s)*(s*2.-vec3f(.867));
    s+=vec3f(.011,.009,.006)*smoothstep(.024,.188,y)*(1.-smoothstep(.194,.407,y));
    let lens=(uv-.5)*1.5;
    let phase=p.xy+floor(finishFX.x*17.);
    let noise=fract(52.982*fract(dot(phase,vec2f(.06711056,.00583715))));
    s=s*(1.024-.121*dot(lens,lens))+(noise-.5)*.0105;
    return vec4f(s,1.);
  }
  if(config.w>0.){color+=config.w*bloomInput(textureSampleLevel(glow,linearClamp,uv,0.).rgb);}
  if(finishFX.y< -.5){
    // Match baked-film interiors (union, college, redgym: film() / displayRGB()).
    let knee=vec3f(.62);
    let rolled=min(knee,color)+(vec3f(1.)-knee)*(vec3f(1.)-exp(min(vec3f(0.),(knee-color)/(vec3f(1.)-knee))));
    return vec4f(srgb(rolled),1.);
  }
  let y=luma(color);
  color*=1.+(config.z-1.)*(1.-.938*smoothstep(.15,.96,y));
  color*=mix(vec3f(.951,.99,1.057),vec3f(1.015,1.,.987),smoothstep(.08,.54,y));
  var s=srgb(shoulder(color));
  s+=.16*s*(vec3f(1.)-s)*(s*2.-vec3f(.867));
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
  function pass(encoder,pipeline,group,view,timer,label){
    const p=encoder.beginRenderPass({label,timestampWrites:timer?.pass('post'),colorAttachments:[{view,loadOp:'clear',storeOp:'store'}]});
    p.setPipeline(pipeline);p.setBindGroup(0,group);p.draw(3);p.end()
  }
  let raw,glow,first,last,down,blurred,final,previous;
  const viewCache=new Map();
  function release(){
    raw?.destroy();glow?.destroy();viewCache.clear();
    raw=glow=previous=down=blurred=final=first=last=null
  }
  function draw(encoder,hdrView,outputView,exposure,bloomEnabled,width,height,timer,temporal,overlay){
    const w=Math.ceil(width/4),h=Math.ceil(height/4);
    if(raw&&(!bloomEnabled||w!==raw.width||h!==raw.height))release();
    if(bloomEnabled&&!raw){
      const descriptor={size:[w,h],format:'rgba16float',
        usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING};
      raw=d.createTexture(descriptor);glow=d.createTexture(descriptor);
      first=raw.createView();last=glow.createView();blurred=bind(first);previous=null;viewCache.clear()
    }
    if(previous!==hdrView){
      const hit=!globalThis.__lightLab&&viewCache.get(hdrView);
      if(hit){down=hit.down;final=hit.final;previous=hdrView}
      else{
        down=bind(hdrView);final=bloomEnabled?bind(hdrView,last):down;previous=hdrView;
        if(!globalThis.__lightLab)viewCache.set(hdrView,{down,final})
      }
    }
    const mode=temporal.mode??+temporal.outdoor;
    values[0]=1/width;values[1]=1/height;values[2]=mode>.5?exposure:1;values[3]=bloomEnabled&&mode>.5 ? .067 : 0;
    d.queue.writeBuffer(uniform,0,values);
    effects[0]=temporal.time;effects[1]=mode;effects[2]=temporal.spatial;effects[3]=temporal.afternoon??0;
    d.queue.writeBuffer(fx,0,effects);
    if(bloomEnabled){pass(encoder,extract,down,first,timer,'Bloom extract');pass(encoder,blur,blurred,last,timer,'Bloom blur')}
    if(temporal.active)temporal.draw(encoder,final,outputView,timer,overlay);
    else pass(encoder,display,final,outputView,timer,'Display')
  }
  let history;
  return {draw,prepare(temporal){
    history=temporal;
    return history.prepare(d,format,layout,postWGSL)
  },destroy(){release();history?.destroy();uniform.destroy();fx.destroy()}}
}
