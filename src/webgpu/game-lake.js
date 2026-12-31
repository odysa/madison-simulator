// Keep the surveyed texture fields from Weather. The game uses display-space
// lighting, so only convert at the boundary of the linear HDR render target.
import {cameraPosition,modelWorldMatrix,positionGeometry,positionWorld,sampler,texture,uniform,varying,vec3,vec4,wgslFn} from 'three/tsl';

const live=w=>uniform(w.value).onRenderUpdate(()=>w.value);
function pair(w){
  const t=texture(w.value);
  return [t,sampler(t)]
}

// light.js and climate-shader.js. Keep the same calibrated panorama rotation
// in the main camera, the inverted camera and the facet reflections.
const air=wgslFn(`
fn lakeAir(clear:vec3f,ray:vec3f,weather:vec4f,dusk:vec4f)->vec3f{
  let cloud=mix(clear,vec3f(.702,.735,.768),weather.x);
  let night=mix(cloud,mix(vec3f(.082,.094,.158),vec3f(.212,.19,.178),weather.x),weather.y);
  let side=dot(normalize(ray.xz+vec2f(.00001)),dusk.xy)*.5+.5;
  let glow=mix(vec3f(.61,.36,.42),vec3f(1.,.56,.27),side*side);
  return mix(night,glow,dusk.z*exp(-max(0.,ray.y)*4.6)*(.18+.62*side*side)*(1.-.45*weather.y));
}`);
const hash=wgslFn(`
fn lakeHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.1030,.0973));
  a+=vec3f(dot(a,a.yzx+vec3f(33.33)));
  return fract((a.x+a.y)*a.z);
}`);
const noise=wgslFn(`
fn lakeNoise(p:vec2f)->f32{
  let i=floor(p);
  let f=smoothstep(vec2f(0.),vec2f(1.),fract(p));
  return mix(mix(lakeHash(i),lakeHash(i+vec2f(1.,0.)),f.x),
    mix(lakeHash(i+vec2f(0.,1.)),lakeHash(i+vec2f(1.)),f.x),f.y);
}`,[hash]);
const dome=wgslFn(`
fn lakeSky(ray:vec3f,sun:vec3f,turn:vec2f,t:f32,weather:vec4f,key:vec4f,dusk:vec4f,
  skyTex:texture_2d<f32>,skySampler:sampler)->vec3f{
  let facing=dot(ray,sun);
  let side=saturate(facing);
  let up=max(0.,ray.y);
  var color=vec3f(0.);
  if(weather.y<1.){
    if(weather.x<.85){
      let drift=.0043*sin(t*.0048)*(1.-smoothstep(.48,.941,facing));
      let st=vec2f(turn.x+atan2(ray.x,-ray.z)*.1591549431+drift,
        atan2(up*turn.y,max(.000001,length(ray.xz)))*.63661977);
      let a=textureSampleLevel(skyTex,skySampler,st,.02).rgb;
      color=a*mix(vec3f(1.,1.013,1.),vec3f(.879,1.014,1.058),1.-smoothstep(.54,.89,a.r));
      let late=(1.-smoothstep(.275637,.601815,sun.y))*(1.-key.z);
      if(late>.01){
        let low=1.-smoothstep(0.,.36,up);
        color*=mix(vec3f(.96,.995,1.026),vec3f(1.21,1.001,.817),low*(.49+.51*side));
        color=mix(color,vec3f(1.,.936,.781),.164*pow(side,15.));
        color+=vec3f(.64,.49,.33)*smoothstep(.999947,.999993,side)+vec3f(.138,.097,.044)*pow(side,487.);
        color=mix(color,vec3f(.974,.814,.663),low*.213);
      }
      color=mix(color,mix(vec3f(.812,.864,.916),vec3f(.991,.821,.659),late),.327*(1.-smoothstep(0.,.14,st.y)));
    }
    if(weather.x>.004){
      let p=ray.xz/(up+.19)+t*vec2f(.0021,.0009);
      let folds=.58*lakeNoise(p*1.3)+.28*lakeNoise(p*3.1+vec2f(4.7))+.14*lakeNoise(p*7.3);
      let deck=mix(vec3f(.55,.585,.63),vec3f(.79,.807,.823),folds);
      color=mix(color,mix(vec3f(.702,.735,.768),deck,smoothstep(.01,.35,up)),smoothstep(0.,.85,weather.x));
    }
  }
  if(weather.y>.004){
    let q=ray*104.;
    let cell=floor(q);
    let seed=lakeHash(cell.xy+cell.z*vec2f(17.13,41.71));
    let at=cell+vec3f(.25)+.5*vec3f(lakeHash(cell.yz+vec2f(3.1)),lakeHash(cell.zx+vec2f(7.7)),lakeHash(cell.xy+vec2f(11.3)));
    let stars=step(.93,seed)*(1.-smoothstep(.05,.21,distance(q,at)))*(.3+.7*fract(seed*61.7));
    var night=mix(vec3f(.071,.086,.15),vec3f(.018,.028,.069),smoothstep(0.,.62,up))+vec3f(.16,.105,.062)*exp(-up*7.);
    night+=vec3f(.8,.86,1.)*stars*smoothstep(.03,.24,up);
    night+=key.y*(vec3f(.92,.93,.89)*smoothstep(.99992,.99996,side)*(.8+.2*lakeNoise(ray.xy*230.))
      +vec3f(.16,.19,.25)*pow(side,900.)+vec3f(.03,.037,.055)*pow(side,24.));
    let city=mix(vec3f(.212,.19,.178),vec3f(.125,.117,.128),smoothstep(.02,.6,up));
    let folds=.86+.28*lakeNoise(ray.xz/(up+.3)*2.1);
    color=mix(color,mix(night,city*folds,weather.x*.94),weather.y);
  }
  color=mix(color,lakeAir(color,ray,weather,dusk),dusk.z);
  let fog=1.-exp(-key.w*420./(up*2.4+.35));
  return mix(color,lakeAir(vec3f(.79,.83,.86),ray,weather,dusk),fog);
}`,[air,noise]);
function environment(u){
  return [live(u.sun),live(u.skyTurn),live(u.time),live(u.climate),live(u.keyLight),live(u.dusk),...pair(u.skyDome)]
}
export function sky(u,ray){
  return dome(ray,...environment(u)).max(0).pow(2.2)
}

// ripples.js gravityWave, evaluated at the same ring vertices as floating leaves.
const motion=wgslFn(`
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
const surface=wgslFn(`
fn mendota(p:vec3f,eye:vec3f,swell:vec2f,sun:vec3f,turn:vec2f,t:f32,weather:vec4f,key:vec4f,dusk:vec4f,
  skyTex:texture_2d<f32>,skySampler:sampler,
  shore:texture_2d<f32>,ss:sampler,shoreUV:vec4f,seating:texture_2d<f32>,seats:sampler,
  depthTex:texture_2d<f32>,ds:sampler,depthUV:vec4f,
  slopes:texture_2d<f32>,waves:sampler,mirror:texture_2d<f32>,ms:sampler,mirrorVP:mat4x4f,hasMirror:f32,
  focusTex:texture_2d<f32>,fs:sampler,bedTex:texture_2d<f32>,bs:sampler,
  boatPose:vec4f,boatState:vec2f,sailU:vec4f,sailV:vec4f,mark0:vec4f,mark1:vec4f,mark2:vec4f,mark3:vec4f,
  lamps:texture_2d<f32>,ls:sampler,lampRect:vec4f)->vec3f{
  let q=p.xz;
  let d=distance(eye,p);
  let view=(eye-p)/max(.001,d);
  let late=(1.-smoothstep(.275637,.601815,sun.y))*(1.-key.z);
  let st=q*shoreUV.xy+shoreUV.zw;
  let edge=min(st,vec2f(1.)-st)/shoreUV.xy;
  let survey=textureSampleLevel(shore,ss,st,0.).r*42.5-1.;
  let measured=mix(41.5,survey,smoothstep(-12.,22.,min(edge.x,edge.y)));
  let along=((q.x-55.7)*(255./88.3)+.5)/256.;
  let line=select(textureSampleLevel(seating,seats,vec2f(along,.5),0.).r*8.-2.,3.2+(q.x-55.7)*.19687875,q.x<=55.7);
  let edgeWeight=smoothstep(-20.,-14.,q.y)*smoothstep(-24.,-21.,q.x)*(1.-smoothstep(142.,144.,q.x))*(1.-step(6.,q.y));
  let bank=max(0.,mix(measured,(line-q.y)*.98117,edgeWeight));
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
  let ray=reflect(-view,n);
  let dx=dpdx(q);
  let dz=dpdy(q);
  let span=fwidth(ray);
  let rough=smoothstep(.038,.201,max(length(dx),length(dz)));
  let flatRay=vec3f(-view.x,view.y,-view.z);
  let skyColor=lakeSky(normalize(mix(ray,flatRay,.29*rough)),sun,turn,t,weather,key,dusk,skyTex,skySampler);
  var env=skyColor;
  let base=mirrorVP*vec4f(q.x,0.,q.y,1.);
  if(hasMirror>.01 && d<165. && base.w>.01){
    let point=base+(mirrorVP*vec4f(ray,0.))*min(8.,.236*base.w);
    let uv=point.xy/point.w*vec2f(.5,-.5)+vec2f(.5);
    let border=min(uv,vec2f(1.)-uv);
    let usable=smoothstep(.006,.075,min(border.x,border.y))*(1.-smoothstep(72.,165.,d));
    let reflected=textureSampleLevel(mirror,ms,uv,0.).rgb;
    env=mix(env,pow(max(reflected,vec3f(0.)),vec3f(1./2.2)),usable*hasMirror);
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
  let wet=1.-key.x;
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
    let power=field.g*field.g*1.6*(1.-smoothstep(4.5,10.5,p.y-field.a*63.75));
    basin+=basin*power*.8*vec3f(1.,.79,.55)*weather.y;
  }
  var color=mix(basin,env,fres);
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
}`,[dome,wakes]);

export function water(u,m){
  const p=modelWorldMatrix.mul(vec4(positionGeometry,1));
  const swell=motion(p.xz,positionGeometry.xz.length(),live(u.time));
  m.positionNode=positionGeometry.add(vec3(0,swell.z,0));
  // NightLights only paints the field after dusk. Give it an independent
  // binding from the first draw so a day-to-night transition can replace it.
  const lamps=texture(u.lampMap.value??u.lakeBed.value).onRenderUpdate(()=>u.lampMap.value??u.lakeBed.value);
  lamps.mergeable=false;
  const marks=u.bladeWaves.value.map((v,i)=>uniform(v).onRenderUpdate(()=>u.bladeWaves.value[i]));
  return surface(positionWorld,cameraPosition,varying(swell.xy),...environment(u),
    ...pair(u.shore),live(u.shoreUV),...pair(u.seating),...pair(u.soundings),live(u.soundingsUV),
    ...pair(u.slopes),...pair(u.reflection),live(u.mirrorVP),live(u.hasMirror),
    ...pair(u.focusField),...pair(u.lakeBed),live(u.boatPose),live(u.boatState),live(u.sailShadeU),
    live(u.sailShadeV),...marks,lamps,sampler(lamps),live(u.lampRect)).max(0).pow(2.2)
}
