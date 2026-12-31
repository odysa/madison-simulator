import {rayInfluence,rayMap,raySample} from './game-rays.js';
import {climateLit,fogged} from './campus-climate.js';
import {campusShadow,litAt} from './campus-daylight.js';
// Keep the surveyed texture fields from Weather. The game uses display-space
// lighting, so only convert at the boundary of the linear HDR render target.
import {DataTexture,LightingModel,LinearFilter,MeshBasicNodeMaterial} from 'three/webgpu';
import {attribute,bool,uv,cameraPosition,cameraViewMatrix,dFdx,dFdy,float,frontFacing,mix,
  modelWorldMatrix,modelWorldMatrixInverse,normalWorldGeometry,positionGeometry,positionWorld,
  output,sampler,screenCoordinate,texture,uniform,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {live} from './campus-uniforms.js';

function pair(w){
  const t=texture(w.value);
  return [t,sampler(t)]
}

// light.js and climate-shader.js. Keep the same calibrated panorama rotation
// in the main camera, the inverted camera and the facet reflections.
export const air=wgslFn(`
fn lakeAir(clear:vec3f,ray:vec3f,weather:vec4f,dusk:vec4f)->vec3f{
  let cloud=mix(clear,vec3f(.702,.735,.768),weather.x);
  let night=mix(cloud,mix(vec3f(.082,.094,.158),vec3f(.212,.19,.178),weather.x),weather.y);
  if(dusk.z<=.001){return night;}
  let side=dot(normalize(ray.xz+vec2f(.00001)),dusk.xy)*.5+.5;
  let glow=mix(vec3f(.61,.36,.42),vec3f(1.,.56,.27),side*side);
  return mix(night,glow,dusk.z*exp(-max(0.,ray.y)*4.6)*(.18+.62*side*side)*(1.-.45*weather.y));
}`);
const throughFog=wgslFn(`
fn lakeFog(sky:vec3f,ray:vec3f,weather:vec4f,dusk:vec4f,density:f32)->vec3f{
  var color=sky;
  if(dusk.z>.001){color=mix(sky,lakeAir(sky,ray,weather,dusk),dusk.z);}
  if(density==0.){return color;}
  let fog=1.-exp(-density*420./(max(0.,ray.y)*2.4+.35));
  return mix(color,lakeAir(vec3f(.79,.83,.86),ray,weather,dusk),fog);
}`,[air]);
const hash=wgslFn(`
fn lakeHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.1030,.0973));
  a+=vec3f(dot(a,a.yzx+vec3f(33.33)));
  return fract((a.x+a.y)*a.z);
}`);
export const noise=wgslFn(`
fn lakeNoise(p:vec2f)->f32{
  let i=floor(p);
  let f=smoothstep(vec2f(0.),vec2f(1.),fract(p));
  return mix(mix(lakeHash(i),lakeHash(i+vec2f(1.,0.)),f.x),
    mix(lakeHash(i+vec2f(0.,1.)),lakeHash(i+vec2f(1.)),f.x),f.y);
}`,[hash]);
const clearSky=wgslFn(`
fn lakeClear(ray:vec3f,sun:vec3f,turn:vec2f,t:f32,weather:vec4f,key:vec4f,dusk:vec4f,
  skyTex:texture_2d<f32>,skySampler:sampler)->vec3f{
  let facing=dot(ray,sun);
  let side=saturate(facing);
  let up=max(0.,ray.y);
  let drift=.0043*sin(t*.0048)*(1.-smoothstep(.48,.941,facing));
  let st=vec2f(turn.x+atan2(ray.x,-ray.z)*.1591549431+drift,
    atan2(up*turn.y,max(.000001,length(ray.xz)))*.63661977);
  let a=textureSampleLevel(skyTex,skySampler,st,.02).rgb;
  var color=a*mix(vec3f(1.,1.013,1.),vec3f(.879,1.014,1.058),1.-smoothstep(.54,.89,a.r));
  let late=(1.-smoothstep(.275637,.601815,sun.y))*(1.-key.z);
  if(late>.01){
    let low=1.-smoothstep(0.,.36,up);
    color*=mix(vec3f(.96,.995,1.026),vec3f(1.21,1.001,.817),low*(.49+.51*side));
    color=mix(color,vec3f(1.,.936,.781),.164*pow(side,15.));
    color+=vec3f(.64,.49,.33)*smoothstep(.999947,.999993,side)+vec3f(.138,.097,.044)*pow(side,487.);
    color=mix(color,vec3f(.974,.814,.663),low*.213);
  }
  color=mix(color,mix(vec3f(.812,.864,.916),vec3f(.991,.821,.659),late),.327*(1.-smoothstep(0.,.14,st.y)));
  return color;
}`);
export const skyAt=wgslFn(`
fn lakeSkybox(ray:vec3f,sun:vec3f,turn:vec2f,t:f32,weather:vec4f,key:vec4f,dusk:vec4f,
  skyTex:texture_2d<f32>,skySampler:sampler)->vec3f{
  let up=max(0.,ray.y);
  var color=vec3f(0.);
  if(weather.y<1.){
    if(weather.x<.85){
      color=lakeClear(ray,sun,turn,t,weather,key,dusk,skyTex,skySampler);
    }
    let clouds=mix(vec3f(.702,.735,.768),vec3f(.67,.696,.727),smoothstep(.01,.35,up));
    color=mix(color,clouds,smoothstep(0.,.85,weather.x));
  }
  if(weather.y>.004){
    let night=mix(vec3f(.071,.086,.15),vec3f(.018,.028,.069),smoothstep(0.,.62,up))+vec3f(.16,.105,.062)*exp(-up*7.);
    let city=mix(vec3f(.212,.19,.178),vec3f(.125,.117,.128),smoothstep(.02,.6,up));
    color=mix(color,mix(night,city,weather.x*.94),weather.y);
  }
  return lakeFog(color,ray,weather,dusk,key.w);
}`,[clearSky,throughFog]);
const dome=wgslFn(`
fn lakeSky(ray:vec3f,sun:vec3f,turn:vec2f,t:f32,weather:vec4f,key:vec4f,dusk:vec4f,
  skyTex:texture_2d<f32>,skySampler:sampler)->vec3f{
  let up=max(0.,ray.y);
  var color=vec3f(0.);
  if(weather.y<1.){
    if(weather.x<.85){
      color=lakeClear(ray,sun,turn,t,weather,key,dusk,skyTex,skySampler);
    }
    if(weather.x>.004){
      let p=ray.xz/(up+.19)+t*vec2f(.0021,.0009);
      let folds=.58*lakeNoise(p*1.3)+.28*lakeNoise(p*3.1+vec2f(4.7))+.14*lakeNoise(p*7.3);
      let deck=mix(vec3f(.55,.585,.63),vec3f(.79,.807,.823),folds);
      color=mix(color,mix(vec3f(.702,.735,.768),deck,smoothstep(.01,.35,up)),smoothstep(0.,.85,weather.x));
    }
  }
  if(weather.y>.004){
    let side=saturate(dot(ray,sun))*step(.001,key.y);
    let q=ray*104.;
    let cell=floor(q);
    let seed=lakeHash(cell.xy+cell.z*vec2f(17.13,41.71));
    var stars=0.;
    if(seed>=.93){
      let at=cell+vec3f(.25)+.5*vec3f(lakeHash(cell.yz+vec2f(3.1)),lakeHash(cell.zx+vec2f(7.7)),lakeHash(cell.xy+vec2f(11.3)));
      stars=(1.-smoothstep(.05,.21,distance(q,at)))*(.3+.7*fract(seed*61.7));
    }
    var night=mix(vec3f(.071,.086,.15),vec3f(.018,.028,.069),smoothstep(0.,.62,up))+vec3f(.16,.105,.062)*exp(-up*7.);
    night+=vec3f(.8,.86,1.)*stars*smoothstep(.03,.24,up);
    if(side>0.){
      var disc=smoothstep(.99992,.99996,side);
      if(disc>0.){disc*=.8+.2*lakeNoise(ray.xy*230.);}
      night+=key.y*(vec3f(.92,.93,.89)*disc+vec3f(.16,.19,.25)*pow(side,900.)+vec3f(.03,.037,.055)*pow(side,24.));
    }
    if(weather.x>0.){
      let city=mix(vec3f(.212,.19,.178),vec3f(.125,.117,.128),smoothstep(.02,.6,up));
      let folds=.86+.28*lakeNoise(ray.xz/(up+.3)*2.1);
      night=mix(night,city*folds,weather.x*.94);
    }
    color=mix(color,night,weather.y);
  }
  return lakeFog(color,ray,weather,dusk,key.w);
}`,[clearSky,throughFog,noise]);
export function environment(u){
  return [live(u.sun),live(u.skyTurn),live(u.time),live(u.climate),live(u.keyLight),live(u.dusk),...pair(u.skyDome)]
}
// Window glass and polished metal use climateSkyAt. Keep the full stars,
// cloud deck and moon disc on the dome and water as in climate-shader.js.
export function reflectionSky(u,ray){
  return skyAt(ray,...environment(u))
}
export function skybox(u,ray){
  return reflectionSky(u,ray).max(0).pow(2.2)
}
export function sky(u,ray){
  return dome(ray,...environment(u)).max(0).pow(2.2)
}

// ripples.js gravityWave, evaluated at the same ring vertices as floating leaves.
export const motion=wgslFn(`
fn lakeWave(q:vec2f,radius:f32,t:f32)->vec3f{
  let k=vec3f(1.33,-1.91,-1.76);
  let l=vec3f(2.04,1.1,-2.84);
  let a=q.x*k+q.y*l-t*vec3f(4.89,4.65,5.72);
  let amplitude=vec3f(.0081,.0043,.0029)*(1.-smoothstep(5.1,13.8,radius));
  let ds=amplitude*cos(a);
  return vec3f(dot(k,ds),dot(l,ds),dot(amplitude,sin(a)));
}`);

// Mirrors paddle-wake.js and sailing-wake.js. Sailing switches the entire
// history array at runtime, so fetch each mark through the current wrapper.
const wakes=wgslFn(`
fn boatWake(p:vec2f,chop:vec2f,t:f32,boatPose:vec4f,boatState:vec2f,sailShadeU:vec4f,sailShadeV:vec4f,
  mark0:vec4f,mark1:vec4f,mark2:vec4f,mark3:vec4f)->vec4f{
  let bladeWaves=array<vec4f,4>(mark0,mark1,mark2,mark3);
  if(boatState.x<.5){return vec4f(0.);}
  var d:vec2f=p-boatPose.xy;
  var radius2:f32=dot(d,d);
  if(radius2>100.){
    // A masthead five metres up casts nearly nineteen metres of shadow
    // at golden hour. Outside the wake, test the sail silhouette only.
    if(boatState.y>1.5&&radius2<484.){return vec4f(0.,0.,0.,canvasShadow(d,chop,sailShadeU,sailShadeV));}
    return vec4f(0.);
  }
  var ahead:vec2f=boatPose.zw;
  var side:vec2f=vec2f(-ahead.y,ahead.x);
  var v:vec2f=vec2f(dot(side,d),dot(ahead,d));
  if(boatState.y>1.5){return sailingSurface(p,v,ahead,side,chop,t,boatState,boatPose,sailShadeU,sailShadeV,bladeWaves);}
  var speed:f32=boatState.y;
  var back:f32=2.28-v.y;
  var width:f32=.34*pow(clamp(back/1.856,.0,1.),.82);
  var edge:f32=abs(v.x)-width;
  var sweep:f32=smoothstep(-.12,.287,back)*(1.-smoothstep(4.36,5.1,back));
  var contact:f32=(1.-smoothstep(.022,.337,edge))*sweep;
  var slope:vec2f=vec2f(0.);var bubbles:f32=0.;
  if(back>-.2&&speed>.01){
    // The divergent limbs of a gravity wake stay within the Kelvin
    // half-angle of asin(1/3). Damp them over the length of the shell.
    var normal:vec2f=normalize(side*sign(v.x)+.353553*ahead);
    var trail:f32=abs(v.x)-.353553*back+.134*chop.x;
    var crest:f32=trail*mix(37.,17.,speed)+.76*chop.y;
    var decay:f32=exp(-abs(trail)*4.92)*smoothstep(-.12,.31,back)*(1.-smoothstep(1.7,8.,back));
    var flow:f32=sqrt(speed)*sweep;
    var curl:f32=exp(-abs(edge+.174*chop.y)*11.17);
    slope+=.159*speed*decay*normal*cos(crest);
    slope+=flow*curl*(.103*side*sign(v.x)+chop*.168);
    bubbles+=flow*curl*(.141+.391*smoothstep(.03,.54,abs(chop.x)));
    bubbles+=.158*speed*decay*smoothstep(.27,.93,sin(crest));
  }
  if(dot(d,d)<19.){for(var i=0;i<4;i++){
    var mark:vec4f=bladeWaves[i];
    var age:f32=t-mark.z;
    if(mark.w<.01||age<.0||age>2.18){continue;}
    var offset:vec2f=p-mark.xy+chop*.054;
    var radius:f32=length(offset);
    var along:f32=radius-.82*age-.103;
    var phase:f32=40.*along;
    var envelope:f32=exp(-6.2*abs(along))*(1.-smoothstep(.134,2.13,age));
    var eddy:f32=1.-smoothstep(.03,.242+.108*age,radius);
    slope+=mark.w*(.197*envelope*cos(phase)*offset/max(.004,radius)+.276*eddy*chop);
    bubbles+=mark.w*(eddy*(1.-smoothstep(.118,1.26,age))*(.326+.622*abs(chop.y))+.201*envelope*smoothstep(.16,.82,sin(phase)));
  }
  }
  return vec4f(slope,bubbles,contact);
}
fn canvasShadow(delta:vec2f,chop:vec2f,sailShadeU:vec4f,sailShadeV:vec4f)->f32{
  if(sailShadeU.w<.001){return 0.;}
  var d:vec3f=vec3f(delta,1.);
  var u:f32=dot(d,sailShadeU.xyz);
  var h:f32=dot(d,sailShadeV.xyz);
  var leech:f32=1.-u-h+.176*h*(1.-h);
  var rim:f32=min(min(u,h),leech)+.009*chop.y;
  var panel:f32=smoothstep(-sailShadeV.w,sailShadeV.w,rim);
  return sailShadeU.w*panel*(1.-smoothstep(411.,484.,dot(delta,delta)));
}
fn sailingSurface(p:vec2f,v:vec2f,f:vec2f,s:vec2f,chop:vec2f,t:f32,boatState:vec2f,boatPose:vec4f,
  sailShadeU:vec4f,sailShadeV:vec4f,bladeWaves:array<vec4f,4>)->vec4f{
  var speed:f32=boatState.y-2.;
  var aft:f32=1.63-v.y;
  var halfBeam:f32=.608*sqrt(max(0.,1.-pow(min(1.,abs((aft-1.81)*.55)),2.)));
  halfBeam*=.76+.24*smoothstep(-.1,1.48,aft);
  var edge:f32=abs(v.x)-halfBeam;
  var reach:f32=smoothstep(-.28,.15,aft)*(1.-smoothstep(3.14,3.73,aft));
  var shade:f32=reach*(1.-smoothstep(-.087,.471,edge));
  shade+=(1.-shade)*canvasShadow(p-boatPose.xy,chop,sailShadeU,sailShadeV);
  var foam:f32=0.;
  var n:vec2f=vec2f(0.);
  if(aft>-.38&&speed>.012){
    var flow:f32=sqrt(speed);
    var rim:f32=edge+.081*chop.x+.035*chop.y;
    var wave:f32=exp(-9.68*abs(rim-.087))*reach;
    var bow:f32=1.-smoothstep(.3,2.6,aft);
    var across:vec2f=s*sign(v.x);
    n+=wave*flow*(across*(.152+.111*bow)+.153*chop);
    foam+=wave*speed*(.185+.328*bow+.294*abs(chop.y));
    var trail:f32=abs(v.x)-.35355*aft-.17+.177*chop.x;
    var envelope:f32=exp(-3.96*abs(trail))*smoothstep(.13,1.31,aft)*(1.-smoothstep(3.,9.52,aft));
    var crest:f32=trail*mix(31.,15.,speed)+1.36*chop.y;
    n+=.201*speed*envelope*(across+.35355*f)*cos(crest);
    foam+=.168*speed*envelope*smoothstep(.08,.9,sin(crest));
  }
  if(aft>1.86||speed<.23){
    var lastPoint:vec2f=boatPose.xy-1.58*f;
    var outward:vec2f=s;
    var nearest:f32=6.1;
    var age:f32=0.;
    var strength:f32=0.;
    var stamp:f32=select(bladeWaves[0].z,t,speed>.055);
    for(var i=0;i<4;i++){
      var mark:vec4f=bladeWaves[i];
      if(mark.w<.02||t-mark.z>2.84){break;}
      var segment:vec2f=mark.xy-lastPoint;
      var u:f32=clamp(dot(p-lastPoint,segment)/max(.001,dot(segment,segment)),0.,1.);
      var delta:vec2f=p-lastPoint-u*segment;
      var d2:f32=dot(delta,delta);
      if(d2<nearest){
        nearest=d2;
        age=t-mix(stamp,mark.z,u);strength=mark.w;
        outward=delta*inverseSqrt(max(.001,d2));
      }
      lastPoint=mark.xy;stamp=mark.z;
    }
    if(strength>0.){
      var d:f32=sqrt(nearest)+.128*chop.y+.053*chop.x;
      var spread:f32=d-.26-.33*age;
      var fade:f32=strength*(1.-smoothstep(.05,2.18,age));
      var limb:f32=exp(-6.38*abs(spread));
      var froth:f32=(1.-smoothstep(.03,.415+.197*age,d))*(1.-smoothstep(.2,1.6,age));
      n+=fade*(.152*limb*outward*sin(31.*spread)+.372*froth*chop);
      foam+=fade*(.198*limb+froth*(.256+.451*abs(chop.x)));
    }
  }
  return vec4f(n,foam,shade);
}
`);
// Use exactly the same displaced vertices and filtered slopes for the
// visible lake and the lower-resolution ray origins (including boat wakes).
const lakeSlope=`
  let st=q*shoreUV.xy+shoreUV.zw;
  let edge=min(st,vec2f(1.)-st)/shoreUV.xy;
  let survey=textureSampleLevel(shore,ss,st,0.).r*42.5-1.;
  let measured=mix(41.5,survey,smoothstep(-12.,22.,min(edge.x,edge.y)));
  var bank=measured;
  // Only the modeled seating needs a second survey sample.
  if(q.x>=-24. && q.x<=144. && q.y>=-20. && q.y<6.){
    var line=3.2+(q.x-55.7)*.19687875;
    if(q.x>55.7){
      let along=((q.x-55.7)*(255./88.3)+.5)/256.;
      line=textureSampleLevel(seating,seats,vec2f(along,.5),0.).r*8.-2.;
    }
    let weight=smoothstep(-20.,-14.,q.y)*smoothstep(-24.,-21.,q.x)*(1.-smoothstep(142.,144.,q.x));
    bank=mix(measured,(line-q.y)*.98117,weight);
  }
  bank=max(0.,bank);
  let rot=mat2x2f(.743,.669,-.669,.743);
  let wind=textureSample(slopes,waves,q*.0116+vec2f(-.006,.003)*t).rg-vec2f(.5);
  let wave=textureSample(slopes,waves,q*.047-vec2f(.013,.016)*t+wind*.014).rg-vec2f(.5);
  let windUV=rot*q*.132-vec2f(.009,.052)*t+wave*.022;
  let chop=textureSample(slopes,waves,windUV).rg-vec2f(.5);
  let ripple=textureSample(slopes,waves,q*.337+vec2f(.053,-.081)*t+chop*.026).gr-vec2f(.5);
  let slope=wind*.16+wave*.69+transpose(rot)*chop*.54+ripple*.36;
  let wake=boatWake(q,ripple+chop+wave,t,boatPose,boatState,sailU,sailV,mark0,mark1,mark2,mark3);
  let micro=slope*(.305+.113*smoothstep(.1,7.,bank))+wake.xy-swell;
  let n=normalize(vec3f(micro.x,1.,micro.y));
`;
const localBoats=wgslFn(`
fn sailRadius(q:vec2f,a:vec4f,b:vec4f)->f32{
  let da=distance(q,a.xy)-a.z;
  let db=distance(q,b.xy)-b.z;
  return max(select(0.,1.-smoothstep(7.,16.,da),a.w>.5),select(0.,1.-smoothstep(7.,16.,db),b.w>.5));
}`);
const raySlope=wgslFn(`
fn waterFacet(p:vec3f,eye:vec3f,swell:vec2f,t:f32,
    shore:texture_2d<f32>,ss:sampler,shoreUV:vec4f,seating:texture_2d<f32>,seats:sampler,
    slopes:texture_2d<f32>,waves:sampler,boatPose:vec4f,boatState:vec2f,sailU:vec4f,sailV:vec4f,
    mark0:vec4f,mark1:vec4f,mark2:vec4f,mark3:vec4f,sail0:vec4f,sail1:vec4f)->vec4f{
  let q=p.xz;
  let d=distance(p,eye);
${lakeSlope}
  let atBow=boatState.x>.5&&d<5.1;
  let near=bank<=12.||atBow||sailRadius(q,sail0,sail1)>0.;
  let validFacet=d<=19.&&bank>0.&&near&&reflect(normalize(p-eye),n).y>=-.023;
  return vec4f(n,select(0.,1.,validFacet));
}`,[wakes,localBoats]);
function lakeMotion(m,u){
  const p=modelWorldMatrix.mul(vec4(positionGeometry,1));
  const swell=motion(p.xz,positionGeometry.xz.length(),live(u.time));
  m.positionNode=positionGeometry.add(vec3(0,swell.z,0));
  return varying(swell.xy)
}
const list=w=>w.value.map((v,i)=>uniform(v).onRenderUpdate(()=>w.value[i]));
export function waterFacet(m,u){
  return raySlope(positionWorld,cameraPosition,lakeMotion(m,u),live(u.time),
    ...pair(u.shore),live(u.shoreUV),...pair(u.seating),...pair(u.slopes),
    live(u.boatPose),live(u.boatState),live(u.sailShadeU),live(u.sailShadeV),
    ...list(u.bladeWaves),...list(u.nearSails))
}
const surface=wgslFn(`
fn mendota(visibility:f32,p:vec3f,eye:vec3f,swell:vec2f,sun:vec3f,turn:vec2f,t:f32,weather:vec4f,key:vec4f,dusk:vec4f,
  skyTex:texture_2d<f32>,skySampler:sampler,
  shore:texture_2d<f32>,ss:sampler,shoreUV:vec4f,seating:texture_2d<f32>,seats:sampler,
  depthTex:texture_2d<f32>,ds:sampler,depthUV:vec4f,
  slopes:texture_2d<f32>,waves:sampler,mirror:texture_2d<f32>,ms:sampler,mirrorVP:mat4x4f,hasMirror:f32,displayMirror:bool,
  focusTex:texture_2d<f32>,fs:sampler,bedTex:texture_2d<f32>,bs:sampler,
  boatPose:vec4f,boatState:vec2f,sailU:vec4f,sailV:vec4f,mark0:vec4f,mark1:vec4f,mark2:vec4f,mark3:vec4f,
  lamps:texture_2d<f32>,ls:sampler,lampRect:vec4f,
  sail0:vec4f,sail1:vec4f,influence:f32,pixel:vec2f,viewport:vec4f,traces:texture_2d<f32>)->vec3f{
  let q=p.xz;
  let d=distance(eye,p);
  let view=(eye-p)/max(.001,d);
  let late=(1.-smoothstep(.275637,.601815,sun.y))*(1.-key.z);
${lakeSlope}
  let ray=reflect(-view,n);
  let dx=dpdx(q);
  let dz=dpdy(q);
  let span=fwidth(ray);
  let rough=smoothstep(.038,.201,max(length(dx),length(dz)));
  let flatRay=vec3f(-view.x,view.y,-view.z);
  let skyColor=lakeSky(normalize(mix(ray,flatRay,.29*rough)),sun,turn,t,weather,key,dusk,skyTex,skySampler);
  var env=skyColor;
  if(hasMirror>.01 && d<165.){
    let base=mirrorVP*vec4f(q.x,0.,q.y,1.);
    if(base.w>.01){
      let point=base+(mirrorVP*vec4f(ray,0.))*min(8.,.236*base.w);
      let uv=point.xy/point.w*vec2f(.5,-.5)+vec2f(.5);
      let border=min(uv,vec2f(1.)-uv);
      let usable=smoothstep(.006,.075,min(border.x,border.y))*(1.-smoothstep(72.,165.,d));
      if(usable>0.){
        let reflected=textureSampleLevel(mirror,ms,uv,0.).rgb;
        // The live game's mirror is display-referred. Linear HDR preview
        // targets must be decoded once before applying the wave coverage.
        var color=reflected;
        if(!displayMirror){color=pow(max(reflected,vec3f(0.)),vec3f(1./2.2));}
        env=mix(env,color,usable*hasMirror);
      }
    }
  }
  if(influence>0.&&d<19.&&ray.y>-.023){
    let hull=boatState.x*(1.-smoothstep(2.91,5.1,d));
    let boat=max(hull,sailRadius(q,sail0,sail1)*(1.-smoothstep(13.,19.,d)));
    if(bank<12.||boat>0.){
      let weight=max(boat,(1.-smoothstep(10.,19.,d))*(1.-smoothstep(6.,12.,bank)));
      env=surfaceReflection(env,p,n,ray,influence*weight,eye,pixel,viewport,traces);
    }
  }
  let incidence=saturate(dot(n,view));
  let grazing=pow(1.-mix(incidence,saturate(view.y),.245*rough),4.57);
  let horizon=smoothstep(-.11-.22*rough,.113+.22*rough,ray.y);
  let down=smoothstep(.16,.65,view.y);
  var fres=.089+.471*grazing*(.227+.918*horizon)+down*(.036+.134*(1.-incidence));
  let uv=q*depthUV.xy+depthUV.zw;
  let delta=min(uv,vec2f(1.)-uv)/depthUV.xy;
  let water=textureSampleLevel(depthTex,ds,uv,0.).r*25.5;
  let shelf=.12+.02*min(bank,8.);
  let level=mix(shelf,max(shelf,water),smoothstep(0.,8.,bank));
  let depth=max(.04,p.y+mix(12.,level,smoothstep(-4.,32.,min(delta.x,delta.y))));
  let path=depth/(.29+.71*max(0.,view.y));
  var basin=mix(vec3f(.083,.267,.247),vec3f(.022,.197,.274),1.-exp(-path*.51));
  basin+=down*vec3f(.024,.006,-.019);
  let power=1.-key.x;
  let wet=visibility*power;
  if(bank<14.){
    var bed=vec3f(.401,.382,.288);
    let detail=(1.-smoothstep(8.,18.,d))*(1.-smoothstep(5.,12.,bank));
    if(detail>0.){
      let bent=refract(-view,n,.7502);
      let bottom=q+bent.xz*(depth/max(.49,-bent.y));
      let source=vec3f(.7502*sun.x,sqrt(.4372+.5628*sun.y*sun.y),.7502*sun.z);
      let lens=windUV+.132*(rot*(bottom+source.xz*(depth/source.y)-q));
      let light=textureSampleGrad(focusTex,fs,lens,.132*(rot*dx),.132*(rot*dz)).r-.5;
      let deposit=textureSampleGrad(focusTex,fs,bottom*.067,dx*.067,dz*.067).g-.55;
      let gravel=textureSampleGrad(bedTex,bs,bottom/3.14+vec2f(.075,-.043)*deposit,dx*.416,dz*.416);
      let tilt=gravel.ba*2.-vec2f(1.);
      let diffuse=max(0.,dot(vec3f(tilt.x,sqrt(max(.01,1.-dot(tilt,tilt))),tilt.y),source));
      let focus=1.+light*wet*(.135+.192*sun.y)*(1.-smoothstep(.47,1.89,depth));
      let mineral=mix(vec3f(.85,.953,.931),vec3f(1.126,.91,.523),gravel.g);
      let tint=vec3f(.946,.984,.955)+vec3f(.32,.19,.116)*deposit;
      bed=mix(bed,gravel.r*(.595+.513*diffuse)*focus*mineral*tint*(.853+.147*wet),detail);
    }
    basin=mix(basin,bed,.815*exp(-path*1.44)*(1.-smoothstep(10.,14.,bank)));
    fres+=detail*down*(.015+.114*smoothstep(.0012,.017,1.-n.y));
    let rim=1.-smoothstep(.001,.032,abs(bank+.54*p.y+.087*wave.x-.042));
    basin*=.79+.21*smoothstep(0.,.23,bank);
    basin+=vec3f(.047,.061,.055)*rim*(.47+.53*wet);
  }
  basin+=vec3f(.028,.048,.055)*(wind.x+wave.y*.69);
  let tone=mix(vec3f(1.),vec3f(1.21,1.23,1.25),weather.x)*mix(vec3f(1.),mix(vec3f(.5,.515,.585),vec3f(.565,.52,.485),weather.x),weather.y);
  basin=mix(basin,dot(basin,vec3f(.3,.6,.1))*vec3f(.98,1.09,1.12),.6*weather.x)*tone;
  let direct=mix(wet,smoothstep(.14,.93,wet),late);
  let sunlight=saturate(dot(sun,ray));
  basin*=mix(vec3f(1.),mix(vec3f(.71,.743,.828),vec3f(.962,.845,.749),wet),late);
  if(weather.y>.004){
    let field=textureSampleLevel(lamps,ls,(q-lampRect.xy)*lampRect.zw,0.);
    let lampPower=field.g*field.g*1.6*(1.-smoothstep(4.5,10.5,p.y-field.a*63.75));
    basin+=basin*lampPower*.8*vec3f(1.,.79,.55)*weather.y;
  }
  var color=mix(basin,env,fres);
  color*=mix(1.,.74+.26*wet/max(.02,power),smoothstep(.02,.3,power));
  let resolved=1./(1.+late*min(6.,87.*dot(span,span)));
  let core=pow(sunlight,mix(453.,1240.,late)*resolved)*resolved;
  let veil=pow(sunlight,mix(24.,49.,late));
  let tint=mix(vec3f(1.,.949,.824),vec3f(1.,.688,.323),late);
  color+=direct*tint*(core*mix(4.3,1.47,late)+veil*mix(.245,.137,late));
  let cap=abs(.72*wave.x+.54*chop.y+.52*ripple.x);
  let crest=smoothstep(.206,.384,cap)*smoothstep(.12,.31,dot(slope,vec2f(.74,.67)));
  let sparkle=smoothstep(.065,.343,abs(ripple.y-.52*chop.x));
  let foam=mix(vec3f(.81,.885,.936),vec3f(.927,.756,.546)*(.47+.97*saturate(dot(n,sun))),late)*tone;
  color+=direct*foam*(.249+.51*smoothstep(.779,.999,sunlight))*crest*(.59+.41*smoothstep(.22,5.,bank))*(1.-down*.683)*(.158+sparkle);
  color=mix(color*(1.-.389*wake.w),foam*(.742+.163*wet),clamp(wake.z,0.,.746));
  let haze=1.-exp(-max(0.,d-85.)*.00057-max(0.,d-7.)*key.w);
  let distanceTint=mix(vec3f(.379,.532,.658),vec3f(.127,.172,.213)+skyColor*.458,late);
  return mix(color,lakeAir(distanceTint,-view,weather,dusk),haze);
}`,[dome,wakes,localBoats,raySample]);

// Use the same directional shadow map as the campus. The shader applies
// visibility separately to the lake bed, crests and glints. Multiplying the
// final color would incorrectly dim the sky reflected in the water.
class LakeLighting extends LightingModel{
  constructor(shade,u,n=vec3(0,1,0)){
    super();
    this.shade=shade;this.u=u;this.n=n;
    this.visibility=float(1)
  }
  direct({lightNode}){
    if(lightNode.light.isDirectionalLight){
      this.visibility=campusShadow(lightNode,this.u,this.n)
    }
  }
  indirect(builder){
    builder.context.reflectedLight.directDiffuse.assign(this.shade(this.visibility))
  }
}

export function water(u,m,displayMirror=false){
  const swell=lakeMotion(m,u);
  const sails=u.nearSails?list(u.nearSails):[vec4(0),vec4(0)];
  const rays=u.rayReflection?.value?[rayInfluence(u,positionWorld,1),screenCoordinate,live(u.rayViewport),rayMap(u)]:
    [float(0),screenCoordinate,vec4(0),texture(u.lakeBed.value)];
  const inputs=[positionWorld,cameraPosition,swell,...environment(u),
    ...pair(u.shore),live(u.shoreUV),...pair(u.seating),...pair(u.soundings),live(u.soundingsUV),
    ...pair(u.slopes),...pair(u.reflection),live(u.mirrorVP),live(u.hasMirror),bool(displayMirror),
    ...pair(u.focusField),...pair(u.lakeBed),live(u.boatPose),live(u.boatState),live(u.sailShadeU),
    live(u.sailShadeV),...list(u.bladeWaves),...delayed(u.lampMap),live(u.lampRect),...sails,...rays];
  const shade=visibility=>surface(visibility,...inputs).max(0).pow(2.2);
  // Weather's ring mesh has no normal attribute. The GLSL visibility()
  // lookup uses world up for the normal bias even on steep wave facets.
  m.setupNormal=()=>vec3(0,1,0).transformDirection(cameraViewMatrix);
  // weather.js outputs .111 as the contact-occlusion receiver weight.
  // Keep water opaque. This channel is not blend opacity.
  m.outputNode=vec4(output.rgb,.111);
  m.setupLightingModel=()=>new LakeLighting(shade,u);
  m.setupOutgoingLight=()=>shade(float(1));
  return vec3(1)
}

// horizon.js stores atlas quadrants, tree widths and coarse tile bounds in
// the normal stream. Preserve their unnormalized values when moving the
// backdrop below streamed terrain and facing each tree toward the viewer.
const shoreVertex=wgslFn(`
fn farPosition(pos:vec3f,n:vec3f,id:f32,st:vec2f,eye:vec3f,quality:f32,bounds:vec4f)->vec3f{
  let dir=eye.xz-pos.xz;
  var dist=length(dir);
  let outside=max(bounds.xy-pos.xz,pos.xz-bounds.zw);
  var farSide=1.-smoothstep(-32.,.1,max(outside.x,outside.y));
  if(pos.x>=768. && pos.x<1024. && pos.z>0. && pos.z<512.){farSide=1.;}
  var sunk=-3.;
  var xz=pos.xz;
  var limits=vec3f(446.,704.,940.);
  if(id<.5 && n.x>0.){farSide=1.;sunk=n.x;}
  if(id>1.5 && id<2.5){
    limits=vec3f(393.,658.,892.);
    xz+=vec2f(dir.y,-dir.x)/max(.01,dist)*(st.x-.5)*n.x*2.;
  }
  if(id>2.5){
    limits=vec3f(580.,875.,1190.);
    dist=distance(eye.xz,clamp(eye.xz,n.xz,n.xz+vec2f(128.)))+22.;
    farSide=1.;
  }
  let limit=limits[u32(clamp(floor(quality+.5),0.,2.))];
  let reveal=1.-farSide*(1.-smoothstep(limit-107.,limit,dist));
  return vec3f(xz.x,mix(sunk,pos.y,reveal),xz.y);
}`);
const distant=wgslFn(`
fn farShore(pos:vec3f,eye:vec3f,baseHeight:f32,id:f32,uv:vec2f,tint:vec3f,lighting:vec3f,
   sun:vec3f,quality:f32,weather:vec4f,key:vec4f,dusk:vec4f,season:vec4f,
   palette:texture_2d_array<f32>,ps:sampler,woods:texture_2d<f32>,ws:sampler)->vec3f{
  let coord=vec2f(pos.x*.57+pos.z*.82,pos.z*.57-pos.x*.82);
  let gradX=dpdx(coord);
  let gradY=dpdy(coord);
  let dx=dpdx(uv);
  let dy=dpdy(uv);
  let grove=coord*.0179+vec2f(pos.y*.025);
  let gx=dpdx(grove);
  let gy=dpdy(grove);
  if(pos.y<0.){discard;}
  let ray=pos-eye;
  let d=length(ray);
  let dir=ray/max(1.,d);
  let power=1.-key.x;
  let late=(1.-smoothstep(.275637,.601815,sun.y))*(1.-key.z);
  let glare=pow(max(0.,dot(dir,sun)),4.)*power;
  var base=tint;
  var glow=vec3f(0.);
  if(id<2.5){
    if(id<1.5){
      let growth=textureSampleGrad(palette,ps,coord*.00279,31,gradX*.00279,gradY*.00279).r;
      let trees=textureSampleGrad(palette,ps,grove,37,gx,gy).g;
      base*=.55+.43*growth+.32*trees;
      if(id>.5){base*=.68+.32*uv.y;}
    }else{
      let leaf=textureSampleGrad(woods,ws,uv,dx,dy);
      var gaps=0.;
      if(season.x>.01){gaps=season.x*.5*smoothstep(.35,.6,lakeNoise(uv*vec2f(170.,120.)));}
      if(leaf.a<.34+gaps){discard;}
      base*=mix(leaf.rgb,leaf.rgb*vec3f(.81,.98,1.05),.58);
      base*=.92+smoothstep(.04,.74,fract(uv.y*2.))*.25;
    }
    if(season.y>=.004){
      let y=dot(base,vec3f(.38,.52,.1));
      base=mix(base,mix(vec3f(.52,.86,.27)*y,vec3f(.78,1.08,.34)*y,season.z),season.y);
    }
    base=mix(base,vec3f(.46,.41,.37)*(.45+.75*dot(base,vec3f(.33,.55,.12))),season.x);
    if(id<1.5){base=mix(base,vec3f(.79,.82,.86),.52*weather.z);}
    base*=mix(vec3f(1.),vec3f(.966,.841,.739)*(.99-.379*glare),late);
  }else{
    let fw=abs(dx)+abs(dy);
    var seed=lakeHash(floor(uv));
    var amount=0.;
    if(id<3.5){
      let pane=step(.38,fract(uv.y))*step(.15,fract(uv.x));
      let coverage=1.-smoothstep(.4,1.2,fw.y);
      base*=mix(.935,1.-pane*.169,coverage);
      seed=lakeHash(floor(uv)+vec2f(baseHeight));
      amount=mix(.22,pane,coverage);
    }else if(id<4.5 || id>5.5){
      let edge=abs(fract(uv)-vec2f(.5));
      let w=clamp(fw,vec2f(.001),vec2f(.99));
      let size=select(select(select(vec2f(.354,.46),vec2f(.475,.367),id<7.5),vec2f(.31,.352),id<6.5),vec2f(.348,.392),id<4.5);
      let glass=mix(vec2f(1.)-smoothstep(size-w*.47,size+w*.47,edge),size*2.,smoothstep(vec2f(.37),vec2f(.87),w));
      let pane=mix(vec3f(.094,.137,.179),vec3f(.343,.423,.46),seed*seed);
      if(id>6.5 && id<7.5){base*=1.32;}
      else if(id<4.5 && fract(floor(uv.x)*.25)<.125){base*=.63;}
      amount=glass.x*glass.y;
      base=mix(base,pane,amount);
    }
    if(pos.y<baseHeight){base=mix(base,vec3f(.218,.222,.163),.85);amount=0.;}
    if(weather.y>.004){
      glow=amount*step(.34,fract(seed*7.31))*mix(vec3f(.98,.67,.34),vec3f(.87,.84,.71),fract(seed*23.7))*(.62+.5*fract(seed*3.17));
    }
  }
  let lit=base*lighting+weather.y*glow;
  let airColor=mix(vec3f(.717,.808,.907),vec3f(.984,.918,.804),glare*.74);
  let sky=mix(airColor,mix(vec3f(.637,.713,.799),vec3f(.991,.762,.506),glare),late);
  let path=max(d-30.,0.);
  let lowHaze=min(.29,path*select(.00036,.00052,quality<.5))*(1.-smoothstep(870.,3420.,d));
  let haze=1.-exp(-.000143*path-lowHaze-key.w*path);
  return mix(lit,lakeAir(sky,dir,weather,dusk),haze);
}`,[noise,air]);

// Night lights and the plant atlas can arrive after the first outdoor
// draw. Bind transparent black until then. The lamp field reads green
// intensity even at (0,0), so a placeholder with real texture data leaks light.
let emptyAtlas;
function delayed(wrapper={value:null}){
  if(!emptyAtlas){
    emptyAtlas=new DataTexture(new Uint8Array(4),1,1);
    emptyAtlas.minFilter=emptyAtlas.magFilter=LinearFilter;
    emptyAtlas.needsUpdate=true
  }
  const map=texture(wrapper.value??emptyAtlas).onRenderUpdate(()=>wrapper.value??emptyAtlas);
  map.mergeable=false;
  return [map,sampler(map)]
}

export function horizon(u,src){
  const m=new MeshBasicNodeMaterial({side:src.side,fog:false});
  const normal=attribute('normal','vec3'),id=attribute('tile','float'),quality=live(u.highQuality);
  m.positionNode=shoreVertex(positionGeometry,normal,id,uv(),cameraPosition,quality,live(u.bounds));
  // Apply the block normals and tree atlas transform per vertex, before
  // interpolation. The packed blockN includes both sunny and shaded faces.
  const tint=attribute('tint','vec3'),sun=live(u.sun),late=lowSun(u);
  const ambient=mix(vec3(.695),vec3(.563,.589,.649),late);
  const direct=mix(vec3(.46),vec3(.554,.382,.224),late);
  const exposure=attribute('blockN','vec3').dot(sun).max(0).mul(live(u.keyLight).x.oneMinus());
  const base=id.greaterThan(2.5).select(tint.mul(ambient.add(direct.mul(exposure))),tint);
  const tree=id.greaterThan(1.5).and(id.lessThan(2.5));
  const st=tree.select(vec2(normal.y.mod(2),normal.y.mul(.5).floor().oneMinus()).add(uv()).mul(.5),uv());
  const lighting=climateLit(u,vec3(1),vec3(0));
  m.colorNode=distant(positionWorld,cameraPosition,normal.y,id,varying(st),varying(base),lighting,
    sun,quality,live(u.climate),live(u.keyLight),live(u.dusk),live(u.foliageYear),
    ...pair(u.palette),...delayed(u.woods)).max(0).pow(2.2);
  return m
}

// lake.js marineFinish uses negative tile IDs for materials rather than
// palette layers. Keep panel screws, plank joins and floating deck ribs
// in the original UVs, including continuous gradients across plank joins.
// Columns are the albedo, relief normal and (reflection, gloss, exponent).
const deck=wgslFn(`
fn lakeDeck(p:vec3f,normal:vec3f,tint:vec3f,uv:vec2f,id:f32,quality:f32,
  palette:texture_2d_array<f32>,ps:sampler,notices:texture_2d<f32>,ns:sampler)->mat3x3f{
  let local=p.xy+p.z*vec2f(.733,.827);
  let dx=dpdx(uv);let dy=dpdy(uv);
  let du=dpdx(local);let dv=dpdy(local);
  let w=fwidth(uv);
  let h=w.y;
  var n=normal;
  var base=tint;
  var clear=0.;var spec=0.;var rough=32.;
  var height=0.;var strength=0.;
  var cutout=false;
  if(id>0.){
    let layer=textureSampleGrad(palette,ps,uv,i32(id),dx,dy);
    cutout=layer.a<.44;
    base*=layer.rgb;
    spec=.071;rough=26.;
  }else if(id==-10.){
    base*=textureSampleGrad(notices,ns,uv,dx,dy).rgb;
    spec=.105;
  }else if(id==-6.){
    let span=abs(fract(uv.y+.5)-.5);
    let grout=(1.-smoothstep(.008,.024+h*.737,span))*(1.-smoothstep(.134,.68,h));
    let dark=lakeHash(vec2f(floor(uv.y),18.));
    let f=vec2f(.645,.126);let g=vec2f(.38,.038);
    let scratch=textureSampleGrad(palette,ps,uv*f,31,dx*f,dy*f).g;
    let weathering=textureSampleGrad(palette,ps,uv*g,44,dx*g,dy*g).r;
    let r=vec2f((.5-abs(uv.x-.5)-.037)*13.,abs(fract(uv.y)-.5)-.218);
    let screw=1.-smoothstep(.014,.043+min(.144,h),length(r));
    base*=.841+.115*dark+.125*scratch+.074*weathering-.49*grout-.55*screw*(1.-smoothstep(.08,.31,h));
    height=.15*scratch+.3*weathering-grout-.47*screw;strength=.00132;
    base*=.976+.043*scratch;
    spec=.176+grout*.12;rough=31.;
  }else if(id==-5.||id==-11.){
    let specks=textureSampleGrad(palette,ps,local*.793,31,du*.793,dv*.793).rgb;
    base*=.908+.158*specks.g+.048*specks.b;
    base*=.54+.46*smoothstep(.025,.245,p.y+specks.b*.064);
    clear=select(.12,.26,id==-11.);
    spec=select(.247,.451,id==-11.);rough=select(34.,62.,id==-11.);
  }else if(id==-9.){
    let row=floor(uv.y);
    let f=lakeHash(vec2f(row,23.));
    let section=floor(uv.x+f);
    let k=lakeHash(vec2f(139.4+section,row));
    let plankY=(23.9+49.91*floor(k*9.)+42.*fract(uv.y))/512.;
    let q=vec2f(uv.x+f+lakeHash(vec2f(row,section)),plankY);
    let frequency=vec2f(1.,42./512.);
    let wood=textureSampleGrad(palette,ps,q,44,dx*frequency,dy*frequency).rgb;
    let edge=abs(fract(uv.y+.5)-.5);
    var seam=(1.-smoothstep(.006,.021+h*.79,edge))*(1.-smoothstep(.04,.65,h));
    let dotUV=vec2f((fract(uv.x*5.61+.004*f)-.5)*4.,abs(fract(uv.y)-.5)-.283);
    let nail=(1.-smoothstep(.018,.038+.4*min(.2,h),length(dotUV)))*(1.-smoothstep(.026,.14,h));
    let cut=abs(fract(uv.x+f+.5)-.5);
    seam=max(seam,(1.-smoothstep(.0005,.0018+.76*w.x,cut))*(1.-smoothstep(.002,.021,w.x)));
    let g=vec2f(.471,.039);
    let tone=.879+.104*f+.165*textureSampleGrad(palette,ps,uv*g,31,dx*g,dy*g).g;
    base*=wood*(tone-.562*seam-.414*nail);
    height=.914*wood.r-seam-.414*nail;strength=.00179;
    spec=.088;rough=26.;
  }else if(id==-12.){
    let patina=textureSampleGrad(palette,ps,local*2.13,31,du*2.13,dv*2.13).g;
    base*=.81+.362*patina;
    base=mix(base*vec3f(.423,.549,.394),base,smoothstep(.031,.348,p.y+patina*.13));
    clear=.05;spec=.118;
  }else if(id==-17.){
    let grit=textureSampleGrad(palette,ps,local*2.4,37,du*2.4,dv*2.4).g;
    let mark=p.y+.096*textureSampleGrad(palette,ps,local*3.11,31,du*3.11,dv*3.11).b;
    let growth=smoothstep(.12,.189,mark)*(1.-smoothstep(.212,.274,mark));
    base=mix(base*vec3f(.63,.718,.63),base,smoothstep(.061,.178,mark));
    base+=vec3f(.233,.223,.166)*growth*(grit+.184);
    base*=.535+.748*grit-.2*(1.-smoothstep(.01,.055,min(uv.x,1.-uv.x)));
    clear=.073;spec=.069;
  }else if(id==-13.){
    let stripe=smoothstep(.387,.414,abs(fract(uv.x*4.+.5)-.5));
    base=mix(base,vec3f(.956,.909,.859),stripe);
    spec=.172;
  }else if(id==-8.||id==-7.){
    let grain=textureSampleGrad(palette,ps,local*2.26,31,du*2.26,dv*2.26).r;
    base*=.917+.163*grain;
    spec=select(.184,.066,id==-8.);rough=select(38.,22.,id==-8.);
  }else if(id==-19.){
    let q=vec2f(fract(uv.x),uv.y);
    let edge=min(q.x,1.-q.x);
    let contact=1.-smoothstep(.006,.025,edge);
    let rolled=smoothstep(.10,.184,q.y)*(1.-smoothstep(.766,.863,q.y));
    let d=abs(fract(uv.x*4.)-.5);
    let rib=smoothstep(.258,.329,d)*(1.-smoothstep(.376,.426,d));
    let dirt=textureSampleGrad(palette,ps,local*1.263,31,du*1.263,dv*1.263).rgb;
    let shape=rib*rolled-contact;
    let stain=smoothstep(.065,.275,p.y+dirt.g*.123);
    base*=.639+.189*stain+.224*dirt.r+.203*shape;
    base*=.741+.259*(1.-smoothstep(.641,1.,q.y));
    height=shape;strength=.009;
    clear=.126;spec=.216;rough=36.;
  }else if(id==-18.){
    let q=vec2f(abs(uv.y)-.697,abs(uv.x-.557)-.177);
    let edge=length(max(q,vec2f(0.)));
    let g=vec2f(2.17,.378);
    let patina=textureSampleGrad(palette,ps,uv*g,31,dx*g,dy*g).g;
    base*=.71+.197*smoothstep(.0,.065,edge)+.116*patina;
    spec=.081;rough=34.;
  }else if(id==-1.||id==-2.||id==-3.){
    clear=select(select(.086,.567,id==-2.),.489,id==-1.);
    spec=select(.725,.213,id==-3.);
    rough=select(111.,47.,id==-3.);
    if(id==-3.){
      let stain=textureSampleGrad(palette,ps,local*.984,31,du*.984,dv*.984).rgb;
      base*=.917+.083*stain.g+.038*stain.b;
      let wet=smoothstep(.023,.387,p.y+stain.r*.134);
      base=mix(vec3f(.62,.697,.728)*base,base,wet);
      spec*=.643+.34*stain.b;
    }
  }
  // Uniform control flow for derivatives even at boundaries between materials.
  let x=dpdx(p);let y=dpdy(p);
  let dh=vec2f(dpdx(height),dpdy(height));
  if(strength>0.&&quality>.5){
    let a=cross(y,n);let b=cross(n,x);
    let det=dot(a,x);
    let displacement=(dh.x*a+dh.y*b)*strength*sign(det);
    n=normalize(n-displacement/max(abs(det),.000001));
  }
  if(cutout){discard;}
  return mat3x3f(base,n,vec3f(clear,spec,rough));
}`,[hash]);

const boatFinish=wgslFn(`
fn lakeBoat(lit:vec3f,finish:mat3x3f,view:vec3f,uv:vec2f,id:f32,front:bool,sunlit:f32,
  sun:vec3f,turn:vec2f,t:f32,weather:vec4f,key:vec4f,dusk:vec4f,
  skyTex:texture_2d<f32>,skySampler:sampler,
  palette:texture_2d_array<f32>,ps:sampler,notices:texture_2d<f32>,ns:sampler)->vec3f{
  var color=lit;var base=finish[0];let n=finish[1];let surface=finish[2];
  let rim=1.-saturate(abs(dot(n,view)));
  let late=(1.-smoothstep(.275637,.601815,sun.y))*(1.-key.z);
  let dx=dpdx(uv);let dy=dpdy(uv);
  let h=fwidth(uv.y);
  if(id==-15.){
    let g=vec2f(1.,4.);
    let f=textureSampleGrad(palette,ps,uv*g,31,dx*g,dy*g).g;
    let seam=smoothstep(.452,.482,uv.x)*(1.-smoothstep(.514,.532,uv.x));
    let grain=sin(uv.y*42.+25.*uv.x+f*4.);
    let strap=1.-smoothstep(.017,.039+min(.2,h*2.),abs(fract(5.*uv.y+.5)-.5));
    color*=.919+.137*f+.057*grain-.142*seam;
    color=mix(color,vec3f(.117,.132,.155),strap*.693);
    color+=vec3f(.063*rim);
  }
  if(id==-4.||id==-16.){
    let g=vec2f(2.1,1.26);
    let cloth=textureSampleGrad(palette,ps,uv*g,31,dx*g,dy*g).r;
    let nearest=abs(fract(uv.y+.5)-.5);
    let seam=1.-smoothstep(.0,.024+min(h*.7,.237),nearest);
    let diffuse=abs(dot(n,sun));
    if(id==-16.){
      var sig=vec2f((uv.x-.235)*1.64,uv.y-3.88);
      let back=select(.861,.317,sig.y<0.);
      let flip=front==(sig.y<0.);
      if(flip){sig.x=1.-sig.x;}
      if(sig.x>=0.&&sig.x<=1.&&abs(sig.y)<1.){
        let scale=vec2f(select(1.64,-1.64,flip),1.)*.486;
        let ink=textureSampleGrad(notices,ns,vec2f(.507+.486*sig.x,.007+.486*fract(sig.y)),dx*scale,dy*scale).rgb;
        base*=mix(vec3f(1.),ink,back);
      }
    }
    let sailLight=mix(vec3f(.743+.367*diffuse*sunlit),
      vec3f(.584,.596,.637)+vec3f(.478,.352,.187)*diffuse*(.22+.78*sunlit),late);
    color=base*sailLight*(.931+.128*cloth-.173*seam);
    color+=vec3f(.088,.067,.049)*rim*sunlit;
  }
  let r=reflect(-view,n);
  if(surface.x>.001){
    let water=mix(vec3f(.113,.213,.277),vec3f(.099,.166,.204),late);
    let sky=lakeSkybox(r,sun,turn,t,weather,key,dusk,skyTex,skySampler);
    color=mix(color,mix(water,sky,smoothstep(-.19,.133,r.y)),surface.x*(.644+.538*rim));
  }
  let highlight=mix(vec3f(1.,.93,.88),vec3f(1.,.761,.514),late);
  return color+highlight*sunlit*surface.y*pow(max(0.,dot(sun,r)),surface.z);
}`,[skyAt]);

const boatWake=wgslFn(`
fn lakeWake(v:vec4f,waves:vec3f,t:f32,late:f32)->vec4f{
  let q=v.xy;
  let speed=abs(v.z);
  let swell=sin(53.*q.x+29.*q.y-3.9*t+waves.r*6.);
  let edge=length((q+vec2f(.051,0.))*vec2f(.279,1.))+.013*swell;
  let contact=1.-smoothstep(.122,.211,edge);
  let rings=smoothstep(.34,.97,sin(edge*209.-t*4.95+waves.b*6.17));
  let rim=(1.-smoothstep(.119,.323,edge))*rings*smoothstep(.31,.586,waves.g);
  let aft=max(.0,.42-q.x);
  let run=max(.0,aft-.72);
  let drift=.125*run*run;
  let spread=.036+.218*aft;
  let trail=abs(q.y+drift+.012*swell);
  let bow=1.-smoothstep(.016,.056,abs(trail-spread));
  let wake=1.-smoothstep(.022,.098,abs(trail-.105-.101*run));
  let churn=smoothstep(.31,.82,.5+.5*sin(run*49.-t*4.15+waves.b*5.));
  let wavy=.41+.34*waves.g+.19*swell;
  var foam=(.38*bow*wavy+.27*wake*churn*smoothstep(.0,.23,run))*
    smoothstep(.0,.39,aft)*(1.-smoothstep(.89,1.96,aft))*smoothstep(.09,1.82,speed);
  foam+=.327*rim;
  let weight=.534*contact+foam;
  let c=mix(vec3f(.024,.106,.153),mix(vec3f(.884,.936,.991),vec3f(.858,.817,.751),late),
    foam/max(.01,weight));
  return vec4f(c,v.w*min(.71,weight));
}`);

function lowSun(u){
  return live(u.sun).y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus())
}
export function marineLight(m,u,n,evaluate){
  const shade=visibility=>evaluate(visibility.mul(live(u.keyLight).x.oneMinus())).max(0).pow(2.2);
  m.setupNormal=()=>n.transformDirection(cameraViewMatrix);
  m.setupLightingModel=()=>new LakeLighting(shade,u,n);
  m.setupOutgoingLight=()=>shade(float(1));
  m.colorNode=vec3(1)
}
function vessel(m,u){
  const tile=attribute('tile','float'),id=tile.add(.5).floor();
  const p=modelWorldMatrix.mul(vec4(positionGeometry,1));
  const st=uv(),t=live(u.time),flag=tile.sub(21).abs().lessThan(.2);
  const buoy=t.mul(2.8).add(p.x.mul(.46)).add(p.z.mul(.32)).sin().mul(.021)
    .add(t.mul(1.35).add(p.x.mul(.174)).sub(p.z.mul(.811)).cos().mul(.018));
  const dy=t.mul(4).sub(st.x.mul(6)).add(st.y).sin().mul(.091).mul(st.x);
  const dz=t.mul(3).sub(st.x.mul(8)).sin().mul(.16).mul(st.x);
  const offset=flag.select(vec3(0,dy,dz),vec3(0,tile.add(14).abs().lessThan(.15).select(buoy,float(0)),0));
  m.positionNode=positionGeometry.add(modelWorldMatrixInverse.mul(vec4(offset,0)).xyz);
  const n=normalWorldGeometry;
  const atlas=[...pair(u.palette),...pair(u.notices)];
  const view=cameraPosition.sub(positionWorld).normalize();
  const finish=deck(positionWorld,n,attribute('tint','vec3'),st,id,live(u.highQuality),...atlas);
  marineLight(m,u,n,visibility=>{
    const normal=finish.element(1);
    const color=litAt(u,finish.element(0),normal,visibility);
    const paint=boatFinish(color,finish,view,st,id,frontFacing,visibility,...environment(u),...atlas);
    return fogged(u,paint,normal)
  })
}
function floating(m,u){
  const tile=attribute('tile','float'),st=uv();
  const leaf=texture(u.palette.value,st).depth(tile.toInt());
  const radius=Math.log2(u.palette.value.image.width*.029);
  const edge=texture(u.palette.value,st).depth(tile.toInt()).level(radius).a;
  const seasonal=hash(vec2(tile,positionWorld.x.mul(.5)).floor()).greaterThanEqual(live(u.foliageYear).w);
  m.maskNode=leaf.a.greaterThanEqual(.036).or(edge.greaterThanEqual(.065)).and(seasonal);
  const margin=st.min(st.oneMinus());
  const lip=edge.smoothstep(.065,.38).mul(.189).mul(margin.x.min(margin.y).smoothstep(0,.017));
  const alpha=leaf.a.smoothstep(.11,.77);
  m.opacityNode=mix(lip,float(1),alpha);
  const flat=dFdx(positionWorld).cross(dFdy(positionWorld)).normalize();
  const n=flat.y.lessThan(0).select(flat.negate(),flat);
  const view=cameraPosition.sub(positionWorld).normalize();
  const rgb=leaf.rgb.div(leaf.a.max(.21)).mul(vec3(.816,.838,.807));
  const sun=live(u.sun);
  const grad=vec2(dFdx(edge),dFdy(edge));
  const dir=cameraViewMatrix.mul(vec4(sun,0)).xy;
  const face=grad.dot(dir).div(grad.dot(grad).max(.000001).sqrt());
  marineLight(m,u,n,sh=>{
    const diffuse=litAt(u,rgb,n,sh).mul(leaf.a.smoothstep(.38,.87).mul(.28).add(.72));
    const sheen=vec3(.074,.11,.13).mul(view.dot(n).saturate().oneMinus().pow(2));
    const spec=vec3(.135,.115,.086).mul(sh).mul(view.add(sun).normalize().dot(n).saturate().pow(109));
    const rim=mix(vec3(.018,.061,.049),vec3(.84,.885,.914),face.saturate().pow(5).mul(sh));
    return climateLit(u,mix(rim,diffuse.add(sheen).add(spec),alpha),n)
  })
}
function wake(m,u){
  const t=live(u.time),st=positionWorld.xz.mul(.58).add(vec2(.083,.061).mul(t));
  const waves=texture(u.palette.value,st).depth(31).rgb;
  const foam=boatWake(attribute('trail','vec4'),waves,t,lowSun(u));
  m.maskNode=cameraPosition.y.greaterThanEqual(0);
  m.opacityNode=foam.a;
  m.colorNode=climateLit(u,foam.rgb,vec3(0),vec3(0),cameraPosition).max(0).pow(2.2)
}

export function marineMaterial(mesh,src){
  const u=src.uniforms,attrs=mesh.geometry.attributes;
  const setup=u.notices?.value&&attrs.tile?vessel:
    mesh.name==='Wake ripples'&&attrs.trail?wake:
    mesh.name==='Floating autumn leaves'&&attrs.tile?floating:null;
  if(!setup)return null;
  const m=new MeshBasicNodeMaterial({fog:false});
  for(const key of ['side','transparent','depthWrite','depthTest','polygonOffset','polygonOffsetFactor','polygonOffsetUnits'])
    m[key]=src[key];
  setup(m,u);
  return m
}
