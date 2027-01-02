import {LakeSpectrum} from './wave-spectrum.js';
import {frameWGSL,shadowWGSL} from './native-shader.js';
import {skyWGSL} from './native-sky.js';
import {WINTER_LIBERTY} from './winter-lake-site.js';

// World-space slopes, bathymetry, paddle stamps and the FFT are the
// simulation's original fields. This shader never samples a GL target.
export const lakeWGSL=`
struct Lake {
  mirrorVP:mat4x4f, view:mat4x4f, shoreUV:vec4f, depthUV:vec4f,
  pose:vec4f, state:vec4f, marks:array<vec4f,4>, sailU:vec4f, sailV:vec4f,
  nearSails:array<vec4f,2>
}
@group(3) @binding(0) var<uniform> lake:Lake;
@group(3) @binding(1) var waves:sampler;
@group(3) @binding(2) var bankSampler:sampler;
@group(3) @binding(3) var slopes:texture_2d<f32>;
@group(3) @binding(4) var bankMap:texture_2d<f32>;
@group(3) @binding(5) var bench:texture_2d<f32>;
@group(3) @binding(6) var survey:texture_2d<f32>;
@group(3) @binding(7) var chopField:texture_2d<f32>;
@group(3) @binding(8) var shelf:texture_2d<f32>;
@group(3) @binding(9) var focusField:texture_2d<f32>;
@group(3) @binding(10) var mirrored:texture_2d<f32>;
struct WaterPoint {
  @builtin(position) clip:vec4f, @location(0) p:vec3f,
  @location(1) swell:vec2f, @location(2) mirror:vec4f
}
@vertex fn lakeVS(@location(0) ring:vec3f)->WaterPoint{
  let q=frame.eyeTime.xz+ring.xz;
  let frozen=smoothstep(.5,.95,frame.foliageYear.x);
  let k=vec3f(1.33,-1.91,-1.76);
  let l=vec3f(2.04,1.1,-2.84);
  let phase=q.x*k+q.y*l-frame.eyeTime.w*vec3f(4.89,4.65,5.72);
  let amplitude=vec3f(.0081,.0043,.0029)*(1.-smoothstep(5.1,13.8,length(ring.xz)))*(1.-frozen);
  let ds=amplitude*cos(phase);
  let p=vec3f(q.x,dot(amplitude,sin(phase)),q.y);
  let c=frame.vp*vec4f(p,1.);
  return WaterPoint(vec4f(c.xy,.5*(c.z+c.w),c.w),p,vec2f(dot(k,ds),dot(l,ds)),lake.mirrorVP*vec4f(q.x,0.,q.y,1.));
}
fn shoal(q:vec2f)->f32{
  let st=q*lake.shoreUV.xy+lake.shoreUV.zw;
  let edge=min(st,1.-st)/lake.shoreUV.xy;
  let height=textureSampleLevel(bankMap,bankSampler,st,0.).r*42.5-1.;
  var bank=mix(41.5,height,smoothstep(-12.,22.,min(edge.x,edge.y)));
  if(q.x>=-24.&&q.x<=144.&&q.y>=-20.&&q.y<6.){
    let along=((q.x-55.7)*(255./88.3)+.5)/256.;
    let line=select(textureSampleLevel(bench,bankSampler,vec2f(along,.5),0.).r*8.-2.,3.2+(q.x-55.7)*.19687875,q.x<=55.7);
    let exactEdge=smoothstep(-20.,-14.,q.y)*smoothstep(-24.,-21.,q.x)*(1.-smoothstep(142.,144.,q.x));
    bank=mix(bank,(line-q.y)*.98117,exactEdge);
  }
  return max(0.,bank);
}
fn column(q:vec2f,bank:f32)->f32{
  let uv=q*lake.depthUV.xy+lake.depthUV.zw;
  let edge=min(uv,1.-uv)/lake.depthUV.xy;
  let measured=textureSampleLevel(survey,bankSampler,uv,0.).r*25.5;
  let slope=.12+.02*min(bank,8.);
  return mix(12.,mix(slope,max(measured,slope),smoothstep(0.,8.,bank)),smoothstep(-4.,32.,min(edge.x,edge.y)));
}
// Both hulls use the CPU simulation's world-anchored trail and blade stamps.
fn disturbance(p:vec2f,chop:vec2f,t:f32)->vec4f{
  if(lake.state.x<.5){return vec4f(0.);}
  let delta=p-lake.pose.xy;
  let dist2=dot(delta,delta);
  let sail=lake.state.y>1.5;
  var shade=0.;
  if(sail&&lake.sailU.w>.001&&dist2<484.){
    let u=dot(vec3f(delta,1.),lake.sailU.xyz);
    let v=dot(vec3f(delta,1.),lake.sailV.xyz);
    let rim=min(min(u,v),1.-u-v+.176*v*(1.-v))+.009*chop.y;
    shade=lake.sailU.w*smoothstep(-lake.sailV.w,lake.sailV.w,rim)*(1.-smoothstep(411.,484.,dist2));
  }
  if(dist2>100.){return vec4f(0.,0.,0.,shade);}
  let speed=lake.state.y-select(0.,2.,sail);
  let f=lake.pose.zw;
  let side=vec2f(-f.y,f.x);
  let v=vec2f(dot(side,delta),dot(f,delta));
  let aft=select(2.28,1.63,sail)-v.y;
  let beam=select(.34*pow(saturate(aft/1.856),.82),.608*sqrt(max(0.,1.-pow(abs(aft-1.81)*.55,2.))),sail);
  let edge=abs(v.x)-beam;
  let sweep=smoothstep(-.12,.287,aft)*(1.-smoothstep(4.36,5.1,aft));
  shade+=(1.-shade)*(1.-smoothstep(.022,.337,edge))*sweep;
  let across=side*sign(v.x);
  let trail=abs(v.x)-.353553*aft+.134*chop.x-select(0.,.17,sail);
  let pulse=trail*mix(37.,17.,speed)+.76*chop.y;
  let decay=exp(-abs(trail)*4.92)*smoothstep(-.12,.31,aft)*(1.-smoothstep(1.7,8.,aft));
  let curl=sqrt(speed)*sweep*exp(-abs(edge+.174*chop.y)*11.17);
  var slope=.159*speed*decay*normalize(across+.353553*f)*cos(pulse)+curl*(.103*across+chop*.168);
  var foam=curl*(.141+.391*smoothstep(.03,.54,abs(chop.x)))+.158*speed*decay*smoothstep(.27,.93,sin(pulse));
  for(var j=0;j<4;j++){
    let mark=lake.marks[j];
    let age=t-mark.z;
    if(mark.w<.01||age<0.||age>2.18){continue;}
    let offset=p-mark.xy+chop*.054;
    let radius=length(offset);
    let along=radius-select(.82,.33,sail)*age-.103;
    let decayRing=exp(-6.2*abs(along))*(1.-smoothstep(.134,2.13,age));
    let eddy=1.-smoothstep(.03,.242+.108*age,radius);
    slope+=mark.w*(.197*decayRing*cos(40.*along)*offset/max(.004,radius)+.276*eddy*chop);
    foam+=mark.w*(eddy*(1.-smoothstep(.118,1.26,age))*(.326+.622*abs(chop.y))+.201*decayRing*smoothstep(.16,.82,sin(40.*along)));
  }
  return vec4f(slope,foam,shade);
}
// Leave the distant shore to the planar mirror. The acceleration structure
// includes nearby landing posts, the hull and passing sailboats.
fn waterReceiver(q:vec2f,bank:f32,d:f32)->f32{
  let shore=(1.-smoothstep(10.,19.,d))*(1.-smoothstep(6.,12.,bank));
  let hull=lake.state.x*(1.-smoothstep(2.91,5.1,d));
  var sail=0.;
  for(var j=0;j<2;j++){
    let v=lake.nearSails[j];
    if(v.w>.5){sail=max(sail,1.-smoothstep(7.,16.,distance(q,v.xy)-v.z));}
  }
  return max(max(shore,hull),sail*(1.-smoothstep(13.,19.,d)));
}
fn iceHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
fn iceNoise(p:vec2f)->f32{
  let i=floor(p);
  var f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(iceHash(i),iceHash(i+vec2f(1.,0.)),f.x),
    mix(iceHash(i+vec2f(0.,1.)),iceHash(i+vec2f(1.,1.)),f.x),f.y);
}
fn lakePixel(i:WaterPoint,receiver:bool)->vec4f{
  auroraFragXY=vec2f(i.clip.x,frame.counts.y-i.clip.y);
  let delta=frame.eyeTime.xyz-i.p;
  let d=length(delta);
  if(receiver&&d>=19.){discard;}
  let view=delta/max(.001,d);
  let t=frame.eyeTime.w;
  let q=i.p.xz;
  let bank=shoal(q);
  let frozen=smoothstep(.5,.95,frame.foliageYear.x);
  if(frozen>.5){
    if(receiver){discard;}
    let dx=dpdx(q);
    let dy=dpdy(q);
    let footprint=max(length(dx),length(dy));
    let snow=frame.weather.y;
    let night=frame.climate.w;
    let cloud=frame.climate.x;
    let sun=frame.dir.xyz;
    let late=skyLowSun();
    let wRot=mat2x2f(.82,.57,-.57,.82);
    let wq=wRot*q;
    let d1=iceNoise(wq*vec2f(.017,.054));
    let d2=iceNoise(wq*vec2f(.072,.205)+vec2f(4.3));
    let d3=iceNoise(q*.62+vec2f(11.7));
    let drift=d1*.52+d2*.33+d3*.15;
    let rinkMask=1.-smoothstep(.76,1.03,length((q-vec2f(76.,-25.))/vec2f(10.4,6.2)));
    let shoreSnow=(1.-smoothstep(0.,4.6,bank))*.66;
    var snowMask=clamp(smoothstep(.34,.78,drift+snow*.38-.20)*smoothstep(.04,.48,snow)+shoreSnow,0.,1.);
    snowMask*=1.-.88*rinkMask;
    let depth=max(.04,column(q,bank));
    let iceDeep=mix(vec3f(.24,.38,.49),vec3f(.10,.19,.30),1.-exp(-depth*.44));
    let frost=iceNoise(q*.34+vec2f(2.1))*.62+iceNoise(q*1.42-vec2f(3.7))*.38;
    var iceBase=mix(iceDeep,vec3f(.53,.66,.77),frost*.54+(1.-smoothstep(0.,8.,bank))*.22);
    let aa=1.-smoothstep(.07,.52,footprint);
    let warp1=iceNoise(q*.11)*2.6+iceNoise(q*.37)*.7;
    let r1=abs(fract(dot(q,vec2f(.047,.031))+warp1*.28)-.5);
    let r2=abs(fract(dot(q,vec2f(-.035,.051))+warp1*.33+.37)-.5);
    let cMacro=max(1.-smoothstep(.003,.023,r1),1.-smoothstep(.003,.021,r2));
    let warp2=iceNoise(q*.43+vec2f(7.1))*1.4;
    let r3=abs(fract(dot(q,vec2f(.17,-.11))+warp2*.35)-.5);
    let cFine=(1.-smoothstep(.004,.032,r3))*(1.-smoothstep(14.,52.,d));
    let crack=clamp(cMacro*.85+cFine*.52,0.,1.)*aa*(1.-smoothstep(28.,145.,d))*(1.-snowMask*.86);
    iceBase=mix(iceBase,vec3f(.79,.89,.97),crack*.70);
    let gIce=(textureSample(slopes,waves,q*.085).rg-.5)*(.038+.072*snowMask);
    let nIce=normalize(vec3f(gIce.x,1.,gIce.y));
    let rIce=reflect(-view,nIce);
    let rough=smoothstep(.04,.22,footprint);
    let flatRay=vec3f(-view.x,view.y,-view.z);
    let sky=skyDisplay(normalize(mix(rIce,flatRay,.24*rough)),true);
    var env=sky;
    if(frame.counts.w!=3.&&lake.state.w>.01&&d<165.&&i.mirror.w>.01){
      let tilt=lake.view*vec4f(nIce.x,0.,nIce.z,0.);
      let uv=i.mirror.xy/i.mirror.w*vec2f(.5,-.5)+.5-tilt.xz*vec2f(.08,.14)*(.51+.56*exp(-d*.018));
      let border=min(uv,1.-uv);
      let usable=smoothstep(.006,.075,min(border.x,border.y))*(1.-smoothstep(72.,165.,d));
      let mirror=textureSampleLevel(mirrored,bankSampler,uv,0.);
      let rgb=sqrt(max(mirror.rgb/max(.001,mirror.a),vec3f(0.)));
      env=mix(env,rgb,usable*lake.state.w*mirror.a*(1.-.84*snowMask));
    }
    let snowCol=vec3f(.86,.90,.95)*(.91+.14*d3);
    let surf=mix(iceBase,snowCol,snowMask);
    let wet=visibility(i.p,vec3f(0.,1.,0.));
    let directPower=frame.sun.w;
    let wetVis=wet*directPower;
    let fill=mix(vec3f(.56,.62,.71),vec3f(.50,.54,.61),late);
    let directTint=mix(vec3f(.68,.60,.50),vec3f(.82,.60,.38),late);
    let climateTone=mix(vec3f(1.),vec3f(1.21,1.23,1.25),cloud)*mix(vec3f(1.),mix(vec3f(.5,.515,.585),vec3f(.565,.52,.485),cloud),night);
    var litSurf=surf*(fill+directTint*wetVis*pow(max(0.,dot(nIce,sun)),.72));
    litSurf=mix(litSurf,vec3f(dot(litSurf,vec3f(.3,.6,.1)))*vec3f(.97,1.03,1.07),.35*cloud)*climateTone;
    let nv=saturate(dot(nIce,view));
    let fres=(.08+.56*pow(1.-nv,4.1))*(1.-.86*snowMask);
    var color=mix(litSurf,env,fres);
    let direct=mix(wetVis,smoothstep(.14,.93,wetVis),late);
    let sunAlign=saturate(dot(sun,rIce));
    let rayTint=mix(vec3f(1.,.96,.88),vec3f(1.,.74,.44),late);
    color+=direct*rayTint*(pow(sunAlign,180.)*(1.-.88*snowMask)*1.55+pow(sunAlign,22.)*(.12+.08*(1.-snowMask)));
    if(skyParams.dusk.w>.004){
      let auroraShimmer=skyAurora(normalize(mix(rIce,flatRay,.16*rough)))*(1.-.9*cloud);
      color+=auroraShimmer*(.14+.52*fres)*(1.-.68*snowMask)*smoothstep(-.08,.12,rIce.y);
    }
    let flicker=1.+.09*sin(t*7.3)+.05*sin(t*13.7);
    let nightTorch=clamp(night*1.25+skyParams.dusk.z*.55,0.,1.);
    var warmGlow=vec3f(0.);
    if(nightTorch>.01){
      let lp=vec3f(${WINTER_LIBERTY.torchX},${WINTER_LIBERTY.torchY},${WINTER_LIBERTY.torchZ})-i.p;
      let ld2=dot(lp,lp);
      let att=1./(1.+ld2*.0095)*exp(-ld2*.0011);
      let ldir=lp*inverseSqrt(max(.01,ld2));
      let lspec=pow(saturate(dot(rIce,ldir)),48.)*(1.-.78*snowMask);
      warmGlow+=vec3f(1.,.68,.24)*nightTorch*flicker*(surf*att*1.15+vec3f(1.,.82,.42)*lspec*att*1.65);
    }
    let fireVis=.14+nightTorch*.85;
    let fp0=vec3f(33.,1.35,-17.)-i.p;
    let fd0=dot(fp0,fp0);
    let fa0=1./(1.+fd0*.065)*exp(-fd0*.0055);
    let fs0=pow(saturate(dot(rIce,fp0*inverseSqrt(max(.01,fd0)))),36.)*(1.-.78*snowMask);
    warmGlow+=vec3f(1.,.52,.16)*fireVis*flicker*(surf*fa0*.85+vec3f(1.,.72,.35)*fs0*fa0*1.0);
    let fp1=vec3f(60.,1.35,-17.)-i.p;
    let fd1=dot(fp1,fp1);
    let fa1=1./(1.+fd1*.065)*exp(-fd1*.0055);
    let fs1=pow(saturate(dot(rIce,fp1*inverseSqrt(max(.01,fd1)))),36.)*(1.-.78*snowMask);
    warmGlow+=vec3f(1.,.52,.16)*fireVis*flicker*(surf*fa1*.85+vec3f(1.,.72,.35)*fs1*fa1*1.0);
    color+=warmGlow/(vec3f(1.)+warmGlow*.65);
    let far=mix(vec3f(.68,.75,.82),vec3f(.127,.172,.213)+sky*.458,late);
    let air=1.-exp(-max(0.,d-85.)*.00057-max(0.,d-7.)*frame.weather.z);
    color=mix(color,skyAtmosphere(far,-view),air);
    if(skyParams.weather.z<.5){color=weatherTint(color);}
    return vec4f(color*color,select(1.,.111,frame.counts.w==0.));
  }
  var local=0.;
  if(receiver){
    local=waterReceiver(q,bank,d);
    if(bank<=0.||local<=0.){discard;}
  }
  let turn=mat2x2f(.743,.669,-.669,.743);
  let wind=textureSample(slopes,waves,q*.0116+vec2f(-.006,.003)*t).rg-.5;
  let wave=textureSample(slopes,waves,q*.047-vec2f(.013,.016)*t+wind*.014).rg-.5;
  let windUV=turn*q*.132-vec2f(.009,.052)*t+wave*.022;
  let crossWind=textureSample(slopes,waves,windUV).rg-.5;
  let ripple=textureSample(slopes,waves,q*.337+vec2f(.053,-.081)*t+crossWind*.026).gr-.5;
  let slope=wind*.16+wave*.69+transpose(turn)*crossWind*.54+ripple*.36;
  var micro=slope*(.305+.113*smoothstep(.1,7.,bank))*(1.+.26*frame.climate.y);
  if(lake.state.z>=0.&&d<220.){
    let pair=textureSampleLevel(chopField,waves,q/26.+vec2f(.5/32.),0.);
    let chop=(mix(pair.rg,pair.ba,lake.state.z)*255.-128.)/550.;
    micro-=smoothstep(.6,15.,bank)*(1.-smoothstep(90.,220.,d))*chop;
  }
  let wake=disturbance(q,ripple+crossWind+wave,t);
  micro+=wake.xy;
  let n=normalize(vec3f(micro.x-i.swell.x,1.,micro.y-i.swell.y));
  let ray=reflect(-view,n);
  let incident=saturate(dot(n,view));
  let horizon=smoothstep(-.11,.113,ray.y);
  let down=smoothstep(.16,.65,view.y);
  var fres=.089+.471*pow(1.-incident,4.57)*(.227+.918*horizon)+down*(.036+.134*(1.-incident));
  if(receiver){
    if(ray.y< -.023||incident<=0.){discard;}
    return vec4f(n,local*fres*(1.-min(wake.z,.746)));
  }
  let ambient=skyDisplay(ray,true);
  var env=ambient;
  if(frame.counts.w!=3.&&lake.state.w>.01&&d<165.&&i.mirror.w>.01){
    let tilt=lake.view*vec4f(n.x,0.,n.z,0.);
    let uv=i.mirror.xy/i.mirror.w*vec2f(.5,-.5)+.5-tilt.xz*vec2f(.174,.29)*(.51+.56*exp(-d*.018));
    let border=min(uv,1.-uv);
    let usable=smoothstep(.006,.075,min(border.x,border.y))*(1.-smoothstep(72.,165.,d));
    let mirror=textureSampleLevel(mirrored,bankSampler,uv,0.);
    let rgb=sqrt(max(mirror.rgb/max(.001,mirror.a),vec3f(0.)));
    env=mix(env,rgb,usable*lake.state.w*mirror.a);
  }
  let depth=max(.04,i.p.y+column(q,bank));
  let path=depth/(.29+.71*max(0.,view.y));
  var basin=mix(vec3f(.083,.267,.247),vec3f(.022,.197,.274),1.-exp(-path*.51))+down*vec3f(.024,.006,-.019);
  let wet=visibility(i.p,vec3f(0.,1.,0.));
  let dx=dpdx(q);
  let dy=dpdy(q);
  if(bank<14.){
    let detail=(1.-smoothstep(8.,18.,d))*(1.-smoothstep(5.,12.,bank));
    var bed=vec3f(.401,.382,.288);
    if(detail>0.){
      let r=refract(-view,n,.7502);
      let bottom=q+r.xz*(depth/max(.49,-r.y));
      let gravel=textureSampleGrad(shelf,waves,bottom/3.14,dx*.416,dy*.416);
      let lens=windUV+.132*(turn*(bottom-q));
      let focus=textureSampleGrad(focusField,waves,lens,.132*(turn*dx),.132*(turn*dy)).r-.5;
      let normal=gravel.ba*2.-1.;
      let tilt=vec3f(normal.x,sqrt(max(.01,1.-dot(normal,normal))),normal.y);
      let diffuse=max(0.,dot(tilt,frame.dir.xyz));
      let mineral=mix(vec3f(.85,.953,.931),vec3f(1.126,.91,.523),gravel.g);
      bed=mix(bed,gravel.r*(.595+.513*diffuse)*mineral*(1.+.31*focus*wet),detail);
    }
    basin=mix(basin,bed,.815*exp(-path*1.44)*(1.-smoothstep(10.,14.,bank)));
    fres+=detail*down*(.015+.114*smoothstep(.0012,.017,1.-n.y));
    basin*=.79+.21*smoothstep(0.,.23,bank);
  }
  basin+=vec3f(.028,.048,.055)*(wind.x+wave.y*.69);
  let night=frame.climate.w;
  let sun=frame.dir.xyz;
  let cloud=frame.climate.x;
  let late=skyLowSun();
  let climateTone=mix(vec3f(1.),vec3f(1.21,1.23,1.25),cloud)*mix(vec3f(1.),mix(vec3f(.5,.515,.585),vec3f(.565,.52,.485),cloud),night);
  basin=mix(basin,vec3f(dot(basin,vec3f(.3,.6,.1)))*vec3f(.98,1.09,1.12),.6*cloud)*climateTone;
  let directPower=frame.sun.w;
  let wetVis=wet*directPower;
  let direct=mix(wetVis,smoothstep(.14,.93,wetVis),late);
  let sunlight=saturate(dot(sun,ray));
  let span=fwidth(ray);
  let resolved=1./(1.+late*min(6.,87.*dot(span,span)));
  let core=pow(sunlight,mix(453.,1240.,late)*resolved)*resolved;
  let veil=pow(sunlight,mix(24.,49.,late));
  let tint=mix(vec3f(1.,.949,.824),vec3f(1.,.688,.323),late);
  basin*=mix(vec3f(1.),mix(vec3f(.71,.743,.828),vec3f(.962,.845,.749),wetVis),late);
  var color=mix(basin,env,fres);
  if(skyParams.dusk.w>.004){
    let footprint=max(length(dx),length(dy));
    let rough=smoothstep(.038,.201,footprint);
    let flatRay=vec3f(-view.x,view.y,-view.z);
    let auroraShimmer=skyAurora(normalize(mix(ray,flatRay,.18*rough)))*(1.-.9*cloud);
    color+=auroraShimmer*(.26+.58*fres)*horizon;
  }
  color*=mix(1.,.74+.26*wetVis/max(.02,directPower),smoothstep(.02,.3,directPower));
  color+=direct*tint*(core*mix(4.3,1.47,late)+veil*mix(.245,.137,late));
  let chop=abs(.72*wave.x+.54*crossWind.y+.52*ripple.x);
  let crest=smoothstep(.206,.384,chop)*smoothstep(.12,.31,dot(slope,vec2f(.74,.67)));
  let glitter=smoothstep(.779,.999,sunlight);
  let sparkle=smoothstep(.065,.343,abs(ripple.y-.52*crossWind.x));
  let foam=mix(vec3f(.81,.885,.936),vec3f(.927,.756,.546)*(.47+.97*saturate(dot(n,sun))),late)*climateTone;
  color+=direct*foam*(.249+.51*glitter)*crest*(.158+sparkle)*(.59+.41*smoothstep(.22,5.,bank))*(1.-.683*down);
  color=mix(color*(1.-.389*wake.w),foam*(.742+.163*wetVis),min(wake.z,.746));
  let far=mix(vec3f(.379,.532,.658),vec3f(.127,.172,.213)+ambient*.458,late);
  let air=1.-exp(-max(0.,d-85.)*.00057-max(0.,d-7.)*frame.weather.z);
  color=mix(color,skyAtmosphere(far,-view),air);
  if(skyParams.weather.z<.5){color=weatherTint(color);}
  // The water already receives physical shadows. Avoid contact bands
  // from screen-space occlusion in the main outdoor pass.
  return vec4f(color*color,select(1.,.111,frame.counts.w==0.));
}
@fragment fn lakeFS(i:WaterPoint)->@location(0) vec4f{return lakePixel(i,false);}
@fragment fn lakeReceiver(i:WaterPoint)->@location(0) vec4f{return lakePixel(i,true);}
`;

// Only power-of-two repeating fields use mipmaps. Average packed signed
// slopes in their native encoding so unresolved ripples become flat.
function upload(d,texture,source,channels){
  let {width:w,height:h,data}=source.image;
  for(let mipLevel=0;mipLevel<texture.mipLevelCount;mipLevel++){
    d.queue.writeTexture({texture,mipLevel},data,{bytesPerRow:w*channels},[w,h]);
    if(mipLevel+1===texture.mipLevelCount)break;
    const next=new Uint8Array(w*h*channels/4),row=w*channels;
    let i=0;
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
      let j=y*row+x*channels;
      for(let c=0;c<channels;c++,j++)
        next[i++]=(data[j]+data[j+channels]+data[j+row]+data[j+row+channels]+2)>>2
    }
    data=next;w/=2;h/=2
  }
}

export function reflect(r,scene,cam,g,color,depth,label='reflection'){
  if(scene.matrixWorldAutoUpdate&&!r.matrices.has(scene)){
    scene.updateMatrixWorld();r.matrices.set(scene,true)
  }
  const view=r.view(cam,3),items=[];
  scene.traverseVisible(o=>{
    if(!o.isMesh||!cam.layers.test(o.layers)||o===g.weather.water||o===g.weather.sky||o===g.weather.horizon)return;
    const geo=o.geometry,a=geo.attributes;
    if(!a.position?.count||!geo.drawRange.count||a.leafOrigin||a.emitter||a.rainSeed||a.flow||a.trail)return;
    const instances=o.isInstancedMesh?o.count:1;
    if(!instances||!r.frustum.intersectsObject(o))return;
    const sphere=o.boundingSphere||geo.boundingSphere;
    if(sphere){
      const dist=r.center.copy(sphere.center).applyMatrix4(o.matrixWorld).distanceTo(cam.position);
      const radius=sphere.radius*o.matrixWorld.getMaxScaleOnAxis();
      if(dist-radius>180||radius<dist*.003)return
    }
    const range=geo.drawRange,total=geo.index?.count??a.position.count;
    function add(m,start=0,length=total){
      if(!m?.visible||m.colorWrite===false||m.transparent||m.uniforms?.tufts)return;
      const first=Math.max(range.start,start),count=Math.min(range.start+range.count,start+length,total)-first;
      if(count>=3)items.push({o,g:geo,m,first,count,instances})
    }
    if(Array.isArray(o.material))for(const group of geo.groups)add(o.material[group.materialIndex],group.start,group.count);
    else add(o.material)
  });
  // Transparent black denotes unoccluded sky. Sample the analytic sky
  // along the actual perturbed reflection vector in the main pass.
  const pass=r.encoder.beginRenderPass({label,timestampWrites:r.timer?.pass(label),
    colorAttachments:[{view:color,loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'}],
    depthStencilAttachment:{view:depth,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}});
  r.draw(pass,items,scene,cam,view,false);
  pass.end()
}

export async function createLakePass(d,layout,lighting,sky){
  const F=GPUShaderStage.FRAGMENT,V=GPUShaderStage.VERTEX;
  const bindings=d.createBindGroupLayout({entries:[
    {binding:0,visibility:V|F,buffer:{}},
    {binding:1,visibility:F,sampler:{}},{binding:2,visibility:F,sampler:{}},
    ...Array.from({length:8},(_,i)=>({binding:i+3,visibility:F,texture:{}}))
  ]});
  const module=d.createShaderModule({label:'Lake',code:'diagnostic(off, derivative_uniformity);\n'+frameWGSL+shadowWGSL+skyWGSL+lakeWGSL});
  const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');
  if(errors.length)throw Error(errors.map(m=>m.lineNum+' '+m.message).join('\n'));
  const make=(label,entryPoint,count=1)=>d.createRenderPipelineAsync({label,multisample:{count},
    layout:d.createPipelineLayout({bindGroupLayouts:[layout,sky.layout,lighting,bindings]}),
    vertex:{module,entryPoint:'lakeVS',buffers:[{arrayStride:12,attributes:[{shaderLocation:0,offset:0,format:'float32x3'}]}]},
    fragment:{module,entryPoint,targets:[{format:'rgba16float'}]},
    depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less-equal'}
  });
  const pipeline=await make('Lake Mendota','lakeFS');
  let high,receiver,pending;
  async function prepareHigh(){high=await make('Lake Mendota 4x','lakeFS',4)}
  function prepareReceiver(){
    return pending??=make('Water ray receivers','lakeReceiver').then(p=>{receiver=p})
  }
  const resources=[],data=new Float32Array(80);
  let group,uniform,vertices,indices,indexFormat,color,depth,chop,version;
  function init(weather,u){
    function buffer(bytes,usage,src){
      const b=d.createBuffer({size:(bytes+3)&~3,usage:usage|GPUBufferUsage.COPY_DST});
      if(src)d.queue.writeBuffer(b,0,src);
      resources.push(b);return b
    }
    function image(desc){
      const t=d.createTexture(desc);
      resources.push(t);return t
    }
    const mesh=weather.water.geometry;
    uniform=buffer(data.byteLength,GPUBufferUsage.UNIFORM);
    const p=mesh.attributes.position.array,index=mesh.index.array;
    vertices=buffer(p.byteLength,GPUBufferUsage.VERTEX,p);
    indices=buffer(index.byteLength,GPUBufferUsage.INDEX,index);
    indexFormat=index.BYTES_PER_ELEMENT===4?'uint32':'uint16';
    const T=GPUTextureUsage;
    function field(src,channels,mips=false){
      const {width,height}=src.image;
      const texture=image({size:[width,height],format:[null,'r8unorm','rg8unorm',null,'rgba8unorm'][channels],
        mipLevelCount:mips?1+Math.log2(width):1,usage:T.TEXTURE_BINDING|T.COPY_DST});
      upload(d,texture,src,channels);
      return texture
    }
    const size=weather.compact?[320,192]:[576,320];
    color=image({size,format:'rgba16float',usage:T.TEXTURE_BINDING|T.RENDER_ATTACHMENT}).createView();
    depth=image({size,format:'depth24plus',usage:T.RENDER_ATTACHMENT}).createView();
    chop=field(u.chopField.value,4);version=u.chopField.value.version;
    const linear={minFilter:'linear',magFilter:'linear'};
    const entries=[{buffer:uniform},d.createSampler({...linear,mipmapFilter:'linear',maxAnisotropy:2,addressModeU:'repeat',addressModeV:'repeat'}),
      d.createSampler(linear),field(u.slopes.value,2,true).createView(),field(u.shore.value,1).createView(),
      field(u.seating.value,1).createView(),field(u.soundings.value,1).createView(),chop.createView(),
      field(u.lakeBed.value,4,true).createView(),field(u.focusField.value,2,true).createView(),color];
    group=d.createBindGroup({layout:bindings,entries:entries.map((resource,binding)=>({resource,binding}))})
  }
  function update(r,g,scene,cam,quality=g.q){
    const weather=g.weather,u=weather.waterUniforms;
    if(!group){
      weather.spectrum=new LakeSpectrum();
      Object.assign(u,weather.spectrum.u);
      init(weather,u)
    }
    weather.spectrum.update(g.time,quality>0&&cam.position.z<240);
    // Reuse the city's sun invalidation, area test, clip plane and wake.
    // Route its mirror camera into the native half-resolution target.
    // Photo previews can move the lens while simulation time is frozen.
    weather.reflect({
      getRenderTarget:()=>null,setRenderTarget(){},
      render:(scene,mirror)=>reflect(r,scene,mirror,g,color,depth)
    },scene,cam,g.time,quality,!!(g.optics.capturing||g.optics.photo||g.optics.temporal?.frames===0));
    if(version!==u.chopField.value.version){
      upload(d,chop,u.chopField.value,4);version=u.chopField.value.version
    }
    u.mirrorVP.value.toArray(data,0);cam.matrixWorldInverse.toArray(data,16);
    u.shoreUV.value.toArray(data,32);u.soundingsUV.value.toArray(data,36);
    u.boatPose.value.toArray(data,40);u.boatState.value.toArray(data,44);
    data[46]=u.chopMix.value;data[47]=u.hasMirror.value;
    u.bladeWaves.value.forEach((mark,i)=>mark.toArray(data,48+i*4));
    u.sailShadeU.value.toArray(data,64);u.sailShadeV.value.toArray(data,68);
    if(receiver)u.nearSails.value.forEach((v,i)=>v.toArray(data,72+i*4));
    d.queue.writeBuffer(uniform,0,data)
  }
  function draw(pass,r,g,view,program=pipeline){
    const water=g.weather.water;
    if(!water.visible)return;
    pass.setPipeline(program);
    pass.setBindGroup(0,r.page(0).group,[view,0]);pass.setBindGroup(1,sky.group);
    pass.setBindGroup(2,r.receiver);pass.setBindGroup(3,group);
    pass.setVertexBuffer(0,vertices);pass.setIndexBuffer(indices,indexFormat);
    pass.drawIndexed(water.geometry.index.count);
    r.info.render.calls++;r.info.render.triangles+=water.geometry.index.count/3
  }
  function drawReceiver(pass,r,g,view){
    const eye=g.camera.position;
    if(receiver&&eye.y<=15&&eye.z<=140)draw(pass,r,g,view,receiver)
  }
  return {update,draw,prepareHigh,get high(){return high},prepareReceiver,drawReceiver,destroy(){for(const item of resources)item.destroy()}}
}
