// College Library — matches college-material.js, including its room-space
// lighting, finish codes, six parallax-corrected probes and glazing.
import {Matrix4} from 'three/webgpu';
import {bool,float,uniform,wgslFn} from 'three/tsl';
import {roomInputs,roomMath,live,pair} from './indoor-shared.js';

const room=`
${roomMath}
fn luma(v:vec3f)->f32{return dot(v,vec3f(.23,.71,.06));}

fn insidePoint(p:vec3f,basis:vec2f)->vec3f{
  return vec3f(dot(p.xz,basis),p.y,dot(p.xz,vec2f(-basis.y,basis.x)));
}

fn displayRGB(vIn:vec3f)->vec3f{
  var v=vIn;
  let knee=.628;let range=1.-knee;
  v=max(vec3f(0.),v);
  v=min(vec3f(knee),v)+range*(1.-exp(min(vec3f(0.),(knee-v)/range)));
  return max(12.92*min(v,vec3f(.0031308)),1.055*pow(v,vec3f(.4166667))-.055);
}

fn swatch(u:vec2f,k:vec2f,specimens:texture_2d<f32>,specimensSampler:sampler)->vec3f{
  let cell=vec2f(.25,.5);
  let f=(k+.0078125+fract(u)*.984375)*cell;
  return textureSampleGrad(specimens,specimensSampler,f,dpdx(u)*cell*.984375,dpdy(u)*cell*.984375).rgb-.59216;
}
// Box projection. Wall and ceiling highlights stay fixed in room space,
// even when the camera moves from one end of a reading room to the other.
fn reflected(p:vec3f,r:vec3f,level:f32,gloss:f32,late:f32,compact:bool,upper:bool,drop:f32,probes:texture_2d<f32>,
  probesSampler:sampler,strips:texture_2d<f32>,stripsSampler:sampler)->vec3f{
  var origin:vec3f;var lo:vec2f;var hi:vec2f;var cell=vec2f(0.);
  if(upper){
    origin=vec3f(-33.5,1.6,12.4);
    lo=vec2f(-42.42,.39);hi=vec2f(-19.65,51.66);
    if(p.x> -24.25&&p.z>16.43){
      lo=vec2f(-24.25,16.43);hi=vec2f(-14.04,20.56);
      origin=vec3f(-20.4,1.6,18.6);cell=vec2f(2.,1.);
    }else if(p.x < -42.42){
      if(p.z<12.2){
        lo=vec2f(-46.2,4.51);hi=vec2f(-42.42,12.2);
        origin=vec3f(-44.6,1.6,6.4);cell=vec2f(1.);
      }else{
        lo=vec2f(-46.2,23.35);hi=vec2f(-42.42,40.52);
        origin=vec3f(-44.6,1.6,31.9);cell.y=1.;
      }
    }else if(p.z>19.){
      hi.x=-24.25;
      if(p.z>34.){origin=vec3f(-32.4,1.6,42.6);cell.x=2.;}
      else{origin=vec3f(-33.5,1.6,26.1);cell.x=1.;}
    }
  }else{
    origin=vec3f(.183,1.594,20.30);
    lo=vec2f(-14.04,9.64);hi=vec2f(15.04,22.94);
    if(p.x>19.54){
      if(p.z<15.79){
        lo=vec2f(19.62,.39);hi=vec2f(41.58,15.79);
        origin=vec3f(25.167,1.562,9.356);cell.x=2.;
      }else{
        lo=vec2f(19.62,15.78);hi=vec2f(41.58,41.04);
        origin=vec3f(33.728,1.582,26.486);cell=vec2f(2.,1.);
      }
    }else if(p.x < -19.56){
      if(p.z<16.47){
        lo=vec2f(-33.21,.39);hi=vec2f(-19.65,16.43);
        origin=vec3f(-27.87,1.589,4.72);cell=vec2f(1.);
      }else{
        lo=vec2f(-46.72,16.43);hi=vec2f(-24.25,62.46);
        origin=vec3f(-32.33,1.581,25.313);cell.y=1.;
      }
    }else if(p.z<11.811){
      lo=vec2f(-5.05,.39);hi=vec2f(14.97,11.81);
      origin=vec3f(.041,1.629,4.682);cell.x=1.;
    }else if(p.z>23.){
      lo=vec2f(-4.75,17.54);hi=vec2f(4.75,32.46);
    }
  }
  let span=mix(p.xz-lo,hi-p.xz,step(vec2f(0.),r.xz));
  let xz=max(span,vec2f(.045))/max(abs(r.xz),vec2f(.00001));
  let walls=min(xz.x,xz.y);
  let t=(select(3.181-drop-p.y,p.y,r.y<0.))/max(abs(r.y),.00001);
  let d=normalize(p+r*max(.055,min(walls,t))-origin);
  let face=vec2f(.5)+vec2f(atan2(d.x,d.z),2.*asin(clamp(d.y,-1.,1.)))/TAU;
  let safe=vec2f(.012,.024);
  var value=textureSampleLevel(probes,probesSampler,(cell+clamp(face,safe,1.-safe))/vec2f(3,2),level).rgb;
  value=square(value)*8.;
  if(!compact){
    if(r.y>.105&&t<walls&&t<18.){
      let uv=(p.xz+r.xz*t+vec2f(49.,1.))/vec2f(96.,66.);
      let lod=min(5.4,.43+log2(1.+t*gloss*.42));
      let strip=textureSampleLevel(strips,stripsSampler,uv,lod).r;
      let sharp=2.31*strip*min(1.,(18.-t)*.162);
      value+=vec3f(1.,.955,.887)*sharp;
    }
  }
  return value*mix(vec3f(1.),vec3f(.997,.909,.844),late);
}
`;

const glass=wgslFn(`
fn libraryGlass(point:vec3f,axis:vec3f,st:vec2f,tint:vec4f,chart:vec2f,eyePosition:vec3f,late:f32,
  compact:bool,upper:bool,
  drop:f32,specimens:texture_2d<f32>,specimensSampler:sampler,probes:texture_2d<f32>,probesSampler:sampler,
  illumination:texture_2d<f32>,illuminationSampler:sampler,sunlight:texture_2d<f32>,sunlightSampler:sampler,
  strips:texture_2d<f32>,stripsSampler:sampler,letters:texture_2d<f32>,lettersSampler:sampler)->vec4f{
  let n=normalize(axis);let v=normalize(eyePosition-point);
  if(upper){
    let k=i32(tint.a*255.+.5);
    if(k>=45){
      return sheer(k,n,v,point,st,tint,chart,late,compact,upper,drop,probes,probesSampler,illumination,
        illuminationSampler,sunlight,sunlightSampler,strips,stripsSampler,letters,lettersSampler);
    }
  }
  let outer=i32(tint.a*255.+.5)==21;
  let fresnel=pow(1.-sat(abs(dot(n,v))),4.);
  let dirt=swatch(st*vec2f(.771,.429),vec2f(1,0),specimens,specimensSampler);
  let r=reflect(-v,n);
  let bounce=reflected(point,r,1.041,.081,late,compact,upper,drop,probes,probesSampler,strips,stripsSampler);
  let film=displayRGB(bounce*1.183)+vec3f(.024,.047,.054)+.119*dirt;
  var alpha=(select(.096,.082,outer))+.364*fresnel+.058*dirt.g;
  alpha+=.047*smoothstep(.77,3.2,luma(bounce));
  return vec4f(clamp(film,vec3f(0.),vec3f(1.)),alpha);
}
${room}
// Lettering, blinds and frosted glass let a part of the view through.
// Each has its own baked light, like the walls behind them.
fn sheer(k:i32,n:vec3f,v:vec3f,point:vec3f,st:vec2f,tint:vec4f,chart:vec2f,late:f32,compact:bool,upper:bool,
  drop:f32,probes:texture_2d<f32>,probesSampler:sampler,illumination:texture_2d<f32>,
  illuminationSampler:sampler,sunlight:texture_2d<f32>,sunlightSampler:sampler,strips:texture_2d<f32>,
  stripsSampler:sampler,letters:texture_2d<f32>,lettersSampler:sampler)->vec4f{
  let day=square(textureSample(sunlight,sunlightSampler,chart).rgb);
  var light=square(textureSample(illumination,illuminationSampler,chart).rgb)*6.5*mix(vec3f(.955,1.008,
    1.099),vec3f(.974,1.019,1.044),sat(day.b*2.42));
  light+=mix(day.r*vec3f(5.48,5.17,4.42),day.g*vec3f(5.04,3.61,2.04),late);
  let c=square(tint.rgb)*max(light,vec3f(.014))*(.925-.075*late);
  if(k==46){return vec4f(displayRGB(c*1.4),textureSampleBias(letters,lettersSampler,st,-.6).r);}
  if(k==47){
    // Reeded glass: upright ribs over a pale, blurred room.
    let rib=.5+.5*cos(st.x*TAU/.0127);let near=1.-smoothstep(.2,.7,fwidth(st.x/.0127));
    let room=reflected(point,normalize(reflect(-v,n)+vec3f(0.,.001,0.)),4.,.8,late,compact,upper,drop,
      probes,probesSampler,strips,stripsSampler);
    return vec4f(displayRGB(c*.62+.12*room)*(1.-.13*near*rib),.8+.1*near*rib);
  }
  // Slats cover more of the glass the more steeply one looks at them.
  let pitch=.0215;
  let cover=clamp(.13+.98*abs(v.y)/max(.05,abs(dot(v,n))),0.,1.);
  let x=point.y/pitch;let aa=fwidth(x);
  let slat=1.-smoothstep(.5*cover-aa,.5*cover+aa,abs(fract(x)-.5));
  return vec4f(displayRGB(c*(1.08-.24*cover)),mix(slat,cover,smoothstep(.25,.6,aa)));
}
`);

// Only perforated chair backs use discard. Preserve early depth on the rest.
const cutouts=`
    let rim=abs(u)-.5*size+.045;
    let frame=length(max(rim,vec2f(0.)))-.045;
    if(frame>0.){discard;}
    let hole=vec2f(q.x+.5*period(floor(q.y),2.),q.y);
    if(s.y>low&&frame< -.016&&length((fract(hole)-.5)*vec2f(1.,.87))<.315*(1.-far)){discard;}
`;
const finish=perforated=>wgslFn(`
fn librarySolid(point:vec3f,axis:vec3f,st:vec2f,tint:vec4f,chart:vec2f,eyePosition:vec3f,basis:vec2f,
  late:f32,compact:bool,
  upper:bool,drop:f32,specimens:texture_2d<f32>,specimensSampler:sampler,probes:texture_2d<f32>,
  probesSampler:sampler,illumination:texture_2d<f32>,illuminationSampler:sampler,sunlight:texture_2d<f32>,
  sunlightSampler:sampler,strips:texture_2d<f32>,stripsSampler:sampler,prints:texture_2d<f32>,
  printsSampler:sampler,bindings:texture_2d<f32>,bindingsSampler:sampler,handCount:i32,cupCount:i32,
  palms0:mat4x4f,palms1:mat4x4f,axes0:mat4x4f,axes1:mat4x4f,cups:mat4x4f)->vec4f{
  let k=i32(tint.a*255.+.5);
  if(k>=23&&k<=27){
    return vec4f(displayRGB(printedLight(k,point,st,tint,drop,prints,printsSampler)),1.);
  }
  let v=normalize(eyePosition-point);var n=normalize(axis);
  if(dot(n,v)<0.){n=-n;}
  let finish=coatAt(k,tint.rgb,point,n,st,upper,specimens,specimensSampler,prints,printsSampler,
    bindings,bindingsSampler);
  if(!compact){
    n=raised(point,n,finish.bump);
  }
  let daylight=square(textureSample(sunlight,sunlightSampler,chart).rgb);
  let direct=mix(daylight.r,daylight.g,late);
  let clear=sat(daylight.b*2.42);
  let sun=mix(vec3f(5.48,5.17,4.42),vec3f(5.04,3.61,2.04),late);
  let ambient=square(textureSample(illumination,illuminationSampler,chart).rgb)*6.5;
  var white=mix(vec3f(.955,1.008,1.099),vec3f(.974,1.019,1.044),clear);
  white*=mix(vec3f(1.),vec3f(.867,.755,.643),clear*late);
  var irradiance=ambient*white+direct*sun;
  let exposure=.925-.075*late;
  irradiance*=exposure;
  // The broad backscatter at the edges of a recessed fluorescent
  // fitting is smaller than a cell in the diffuse atlas. Recover it
  // on the acoustic tiles and the pale folded lip of each luminaire.
  if(k==11){
    let v=luma(irradiance);
    irradiance=mix(irradiance,vec3f(v),.514)+vec3f(.114,.134,.149)*
    (1.-.713*smoothstep(.42,.911,v));
    if(!compact){
      let glow=textureSampleLevel(strips,stripsSampler,(point.xz+vec2f(49.,1.))/vec2f(96.,66.),1.681).r;
      irradiance+=glow*vec3f(.342,.333,.324);
    }
  }else if(k==0&&point.y>3.171-drop){
    irradiance=mix(irradiance,vec3f(.79,.768,.719),.467);
  }

  let base=square(finish.color)*mix(vec3f(1.),finish.color,.143);
  var result=base*max(irradiance,vec3f(.014))*(1.-finish.metal*.517);
  let cosA=sat(dot(v,n));
  let grazing=pow(1.-cosA,4.);
  if(finish.shine>.015||grazing>.21){
    let r=reflect(-v,n);
    let rough=clamp(finish.rough,.123,.941);
    let lod=clamp(.442+rough*6.93,1.01,4.18);
    let lightbox=reflected(point,r,lod,rough,late,compact,upper,drop,probes,probesSampler,strips,stripsSampler);
    let weight=finish.shine+grazing*(1.-rough)*.357;
    let f=mix(vec3f(1.),finish.color,finish.metal);
    let vis=smoothstep(.028,1.23,luma(irradiance));
    result+=f*weight*lightbox*(.264+.736*vis);
    if(direct>.0065){
      let sunRay=insidePoint(mix(vec3f(.654203,.601815,.458079),vec3f(-.863976,.275637,.421389),late),basis);
      let shine=pow(max(0.,dot(r,sunRay)),15.+211.*(1.-rough));
      result+=sun*f*direct*weight*shine;
    }
  }
  if(k==3||k==20||k==29){
    result+=mix(finish.color,vec3f(1.),.224)*sqrt(1.-cosA)*.026*min(irradiance,vec3f(1.));
  }
  if((handCount>0||cupCount>0)&&(k==12||k==16||k==37)&&point.y>.71&&point.y<1.103&&n.y>.89){
    result*=hands(point,handCount,cupCount,array(palms0,palms1),array(axes0,axes1),cups);
  }
  return vec4f(displayRGB(result),1.);
}
${room}
fn shaderNoise(p:vec2f)->f32{
  var v=fract(p.xyx*vec3f(.1031,.1499,.0731));
  v+=vec3f(dot(v,v.yzx+33.33));
  return fract((v.x+v.y)*v.z)-.5;
}

fn edge(x:f32,halfWidth:f32,width:f32)->f32{
  return 1.-smoothstep(halfWidth-width,halfWidth+width,x);
}

fn aaSpan(p:vec2f)->f32{
  let q=fwidth(p);
  return clamp(.55*max(q.x,q.y),.00045,.14);
}

fn toEdge(t:vec2f)->vec2f{return .5-abs(fract(t)-.5);}

fn nearEdge(t:vec2f)->f32{return min(t.x,t.y);}

fn lineCoverage(span:f32,halfWidth:f32)->f32{
  return min(1.,halfWidth/max(.0001,span));
}

fn signRGB(st:vec2f,prints:texture_2d<f32>,printsSampler:sampler)->vec3f{
  let cap=vec2f(.00312);
  let u=clamp(dpdx(st),-cap,cap);let v=clamp(dpdy(st),-cap,cap);
  return textureSampleGrad(prints,printsSampler,st,u*.912,v*.912).rgb;
}
struct Surface{
  color:vec3f,
  bump:f32,
  rough:f32,
  shine:f32,
  metal:f32,
}

fn coatAt(k:i32,rgbIn:vec3f,p:vec3f,n:vec3f,st:vec2f,upper:bool,specimens:texture_2d<f32>,
  specimensSampler:sampler,prints:texture_2d<f32>,printsSampler:sampler,bindings:texture_2d<f32>,
  bindingsSampler:sampler)->Surface{
  var rgb=rgbIn;
  var bump=0.;var rough=.736;var shine=.012;var metal=0.;
  var uv=st;
  if(k==6){
    // Eight by sixteen inch masonry. The lighter joints stack around
    // the windows and continue at the same elevation into the lobby.
    if(abs(n.y)<.73){uv=vec2f(dot(p.xz,vec2f(n.z,-n.x)),p.y);}
    var size:vec2f;var t:vec2f;
    if(upper){
      // Upstairs the courses are four inches high and shift by a third.
      size=vec2f(.3048,.1016);
      t=uv/size;
      t.x+=period(floor(t.y),3.)/3.;
    }else{
      size=vec2f(.4064,.2032);
      t=uv/size;
      t.x+=.5*period(floor(t.y),2.);
    }
    let aa=aaSpan(uv);
    var sand=swatch(uv*1.841,vec2f(1,0),specimens,specimensSampler);
    if(upper){
      sand=.46*sand+.62*swatch(uv*2.73+.37,vec2f(3,0),specimens,specimensSampler);
    }
    let id=shaderNoise(floor(t));
    let d=nearEdge(toEdge(t)*size);
    let seam=edge(d,.0041,.00191+aa)*lineCoverage(aa,.0041);
    let rim=edge(d,.0079,.00264+aa)*lineCoverage(aa,.006);
    rgb*=1.009+.054*id+.61*sand;
    rgb*=1.-.109*rim;
    rgb=mix(rgb,vec3f(.88,.835,.742)*(1.+.219*sand),.74*seam);
    bump=.0013*sand.g-.0026*(.56*seam+.44*rim);
    rough=.907;
  }else if(k==5||k==28){
    // The centre floor switches direction at every pair of quarry
    // tiles. A terracotta apron meets muted stone at the café.
    let brick=k==5;
    let t=p.xz/.3048;
    let id=floor(t);
    var turn=select(vec2f(1.,2.),vec2f(2.,1.),period(id.x+id.y,2.)<.5);
    if(!brick){turn=vec2f(1.);}
    let d=nearEdge(toEdge(t*turn)*(.3048/turn));
    let aa=aaSpan(p.xz);let w=select(.00123,.0023,brick);
    let joint=edge(d,w,.0011+aa)*lineCoverage(aa,w);
    let rim=edge(d,w+.00188,.0016+aa)*lineCoverage(aa,w+.0018);
    let index=shaderNoise(id*2.+floor(fract(t)*turn));
    let scuff=swatch(p.xz*vec2f(.687,.52),vec2f(1,0),specimens,specimensSampler);
    if(brick){
      rgb*=vec3f(1.037,1.007,.969)+.094*index;
    }else{
      let tile=mix(vec3f(.635,.478,.411),vec3f(.53,.546,.496),step(84.,id.x));
      let band=min(abs(id.x-83.),abs(id.y-49.));
      rgb=mix(rgb,mix(vec3f(.456,.478,.417),tile,step(1.,band)),.782);
      rgb*=1.+.092*index+.492*scuff;
    }
    rgb*=1.+.216*scuff-.116*rim;
    rgb=mix(rgb,vec3f(.411,.391,.358),joint*.821);
    bump=.00023*scuff.g-.00154*rim;
    rough=(select(.396,.467,brick))+scuff.g*.321;
    shine=(select(.047,.042,brick))*(1.-joint*.929);
  }else if(k==4){
    let pile=swatch(p.xz*2.86,vec2f(2,0),specimens,specimensSampler);
    let coarse=swatch(p.xz*.361,vec2f(1,0),specimens,specimensSampler);
    let band=toEdge(p.xz/.6096);
    let join=edge(nearEdge(band),.0028,aaSpan(p.xz))*lineCoverage(aaSpan(p.xz),.003);
    rgb*=1.02+.118*coarse+1.169*pile-.131*join;
    rgb+=vec3f(.047,.041,.009)*smoothstep(.14,.283,pile.g);
    if(p.x>5.29&&p.x<15.03&&p.z<11.8){
      let stripe=fract((p.z+.041)*1.13);
      let weave=smoothstep(.403,.419,stripe)*(1.-smoothstep(.71,.72,stripe));
      rgb=mix(rgb,vec3f(.466,.514,.447)+.51*pile,weave*.507);
    }
    bump=pile.g*.001132;
    rough=.972;shine=.005;
  }else if(k==11){
    let u=p.xz;
    let d=nearEdge(toEdge(u/.6096)*.6096);
    let aa=aaSpan(u);
    let channel=edge(d,.0081,aa+.0011)*lineCoverage(aa,.011);
    let groove=edge(d,.0033,aa+.0012)*lineCoverage(aa,.0033);
    let pores=swatch(u*1.733,vec2f(1,0),specimens,specimensSampler);
    let tile=shaderNoise(floor(u/.6096));
    rgb*=1.071+.039*tile+.224*pores-.161*channel+.111*groove;
    rgb*=1.-.16*step(pores.r,-.224);
    bump=-.0012*channel+.00086*pores.r;
    rough=.924;shine=.006;
  }else if(k==15){
    // Each jacket has a curved shoulder. At several metres, fade the
    // small lettering to its own average, without sampling adjacent books.
    let du=dpdx(st);let dv=dpdy(st);
    let span=max(length(du),length(dv))*2048.;
    let stepMax=vec2f(.00327);
    let jacket=textureSampleGrad(bindings,bindingsSampler,st,clamp(du,-stepMax,stepMax),
    clamp(dv,-stepMax,stepMax)).rgb;
    let local=fract(st*vec2f(32.,8.));
    let curve=(local.x-.5)*2.27;
    let aged=jacket*(.95+.064*rgb);
    rgb=mix(aged,mix(aged,rgb,.63),smoothstep(8.,36.,span));
    rgb*=.862+.138*smoothstep(0.,.086,local.y);
    bump=.00223*(1.-curve*curve);
    rough=.447+.251*smoothstep(.757,.801,local.y);
    shine=.024;
  }else if(k==14){
    rgb=signRGB(st,prints,printsSampler);
    shine=.019;rough=.531;
  }else if(k==1||k==2||k==37){
    if(k==2){uv=uv.yx;}
    let booth=k==1&&rgb.r>rgb.g*1.674;
    let cut=select(vec2f(0,0),vec2f(0,1),booth);
    let tone=swatch(uv*vec2f(.821,2.366),cut,specimens,specimensSampler);
    rgb*=1.+tone*(select(select(1.101,.886,k==37),.441,booth));
    if(booth){rgb*=vec3f(1.083,.982,.883);}
    bump=tone.r*.000612;
    rough=(select(.448,.343,k==37))+tone.g*.25;
    shine=select(select(.038,.049,booth),.052,k==37);
  }else if(k==12||k==16){
    let stone=swatch(uv*(select(1.381,2.019,k==12)),vec2f(3,0),specimens,specimensSampler);
    rgb*=1.+(select(.431,.987,k==12))*stone;
    bump=stone.g*.000274;
    shine=.054;
    rough=.344+stone.g*.12;
  }else if(k==9||k==19){
    let brush=swatch(uv*vec2f(1.36,3.33),vec2f(1,1),specimens,specimensSampler);
    rgb*=1.+.769*brush;
    bump=brush.r*.000583;
    rough=(select(.456,.297,k==9))+.83*brush.b;
    metal=select(.304,.826,k==9);
    shine=select(.082,.383,k==9);
    if(k==19&&abs(n.y)<.04){
      let d=toEdge(vec2f(p.y/.0508)).x;
      rgb*=1.-.238*edge(d,.06,fwidth(p.y)*18.)*lineCoverage(fwidth(p.y),.004);
    }
  }else if(k==20||k==29||k==3||k==13){
    let yarn=swatch(uv*2.57,vec2f(2,0),specimens,specimensSampler);
    if(k==20){
      // Two interlocking paisley curls repeat across the dark backrest.
      let printInk=swatch(uv*vec2f(1.643,1.734),vec2f(3,1),specimens,specimensSampler);
      rgb=vec3f(.127,.242,.316)+printInk*vec3f(.872,1.07,.827)+yarn*.159;
    }else{
      rgb*=1.+.826*yarn;
      if(k==29&&rgb.r>rgb.g*1.283&&abs(n.y)<.4){
        let t=vec2f(p.z,p.y);
        let u=t.x*21.;
        let wave=t.y*11.7+.398*sin(vec2f(u,-u)+vec2f(.24,.04));
        let d=nearEdge(toEdge(wave));
        let a=aaSpan(wave);
        rgb*=1.-.292*edge(d,.047,.013+a)*lineCoverage(a,.078);
        rgb+=vec3f(.089,.053,.021)*edge(d,.018,.009+a)*lineCoverage(a,.047);
      }
    }
    rough=.962;shine=.011;
    bump=yarn.g*.00112;
  }else if(k==7){
    let hide=swatch(uv*3.711,vec2f(2,1),specimens,specimensSampler);
    rgb*=1.+hide*.51;
    bump=hide.g*.000876;
    shine=.041;rough=.449+hide.b;
  }else if(k==8||k==30||k==35){
    let stepSize=select(select(.012,.018,k==35),.0032,k==30);
    let t=uv.x/stepSize;
    let ridge=(1.-smoothstep(.12,.265,abs(fract(t)-.5)))*
    (1.-smoothstep(.184,.79,fwidth(t)));
    rgb*=1.-ridge*(select(.173,.443,k==35));
    bump=-ridge*.0007;
    rough=select(.881,.366,k==35);
    shine=select(.013,.087,k==35);
  }else if(k==38){
    // Slots and small recessed fasteners in the till's moulded back.
    let panel=vec2f(.413,.308);
    let delta=abs(st-.5)*panel;
    let aa=aaSpan(delta);
    let detail=1.-smoothstep(.0018,.008,aa);
    let bay=edge(abs(delta.x-.101),.037,aa)*edge(abs(st.y-.64)*panel.y,.036,aa);
    let bevel=toEdge(st*panel/.006).y*.006;
    let slot=bay*edge(bevel,.0013,aa)*detail;
    let rim=bay*edge(abs(bevel-.0017),.00056,aa)*detail;
    let screw=length(delta-vec2f(.192,.138));
    let head=edge(screw,.0038,.0005+aa)*detail;
    let hole=edge(screw,.0015,.0004+aa)*detail;
    rgb*=1.-slot*.719+rim*.314-.389*head-.143*hole;
    rgb*=1.+.151*swatch(st*1.477,vec2f(2,1),specimens,specimensSampler);
    bump=.0011*rim-.0022*slot-.0015*head;
    shine=.026*(1.-slot);rough=.592;
  }else if(k==40){
    // Embossed cup sleeve and a pale circular stamp centred on the seam.
    let q=st-vec2f(.11938,.03372);
    let w=abs(fract(vec2f(q.x+q.y,q.x-q.y)*107.1)-.5);
    let aa=aaSpan(q);
    var rib=edge(min(w.x,w.y)*.00934,.000713,.00032+aa);
    rib*=1.-smoothstep(.0018,.0064,aa);
    let seal=edge(length(q),.0173,aa+.00072);
    let book=vec2f(abs(q.x)-.00527,q.y-.0018+.0011*cos(q.x*266.));
    let mark=edge(abs(book.x),.00472,aa+.00041)*edge(abs(book.y),.00581,aa+.00041);
    let kraft=mix(rgb*vec3f(1.017,1.122,1.213),vec3f(.939,.884,.766),seal*.864);
    rgb=kraft*(.999-.124*rib-.241*mark)+.183*swatch(st*4.774,vec2f(2,0),specimens,specimensSampler);
    bump=-.00051*rib+.00019*mark;
    rough=.856;shine=.012;
  }else if(k==41){
    // A satin enamel skim over painted round concrete supports.
    let roller=swatch(st*1.812,vec2f(1,0),specimens,specimensSampler);
    rgb*=1.+.163*roller;
    bump=.00047*roller.g;
    shine=.024;rough=.606;
  }else if(k==17||k==31||k==10){
    rough=select(.253,.537,k==10);shine=select(.061,.027,k==10);
  }else if(k==39){
    shine=.016;rough=.63;
    rgb*=1.+.288*swatch(st*2.18,vec2f(2,1),specimens,specimensSampler);
  }else if(k==32){
    rgb*=1.+.377*swatch(uv*4.86,vec2f(1,1),specimens,specimensSampler);
  }
  else if(upper&&k==42){
    // Carpet planks of a quarter by one metre, laid east to west. Worn
    // streaks run along them and pale teal fades in on some. One dark
    // teal band crosses the room.
    let size=vec2f(1.,.25);
    var t=p.xz/size;
    t.x+=.5*period(floor(t.y),2.);
    let id=floor(t);let f=fract(t);
    let a=shaderNoise(id);let b=shaderNoise(id+17.3);let aa=aaSpan(p.xz);
    var broad=swatch(vec2f(p.x*.12+a*7.,p.z*.137+b*3.),vec2f(1,1),specimens,specimensSampler).r;
    let fine=swatch(vec2f(p.x*.43-b*5.,p.z*.83+a),vec2f(1,1),specimens,specimensSampler).r;
    let pile=swatch(p.xz*2.86,vec2f(2,0),specimens,specimensSampler);
    broad+=.3*fine+.24*pile.r;
    let soft=min(.11,.02+5.*aa);
    let worn=smoothstep(-soft,soft,broad+.09*a);
    rgb=mix(mix(vec3f(.652,.64,.63),vec3f(.672,.673,.685),b+.5),vec3f(.525,.508,.515),worn);
    let along=select(1.-f.x,f.x,a<0.);
    let teal=smoothstep(-soft,soft,mix(-.16,.03,along)-broad)*step(.03,b);
    rgb=mix(rgb,vec3f(.55,.675,.71),.82*teal);
    rgb=mix(rgb,mix(vec3f(.30,.44,.49),vec3f(.22,.35,.40),worn),step(abs(p.z-45.),.99)*step(-.36,b));
    rgb*=1.01+.6*fine+.95*pile;
    rgb*=1.-.1*edge(nearEdge(toEdge(t)*size),.0016,aa)*lineCoverage(aa,.0016);
    bump=pile.g*.00112;rough=.972;shine=.005;
  }else if(upper&&k==43){
    // Chair back: one moulding, round holes above a plain lower band.
    // The backs at the tall carrels are higher and solid to the middle.
    // The holes close up at a distance, where they would only shimmer.
    let tall=step(1.5,st.x);
    let s=st-vec2f(2.*tall,0.);let size=mix(vec2f(.47,.4),vec2f(.45,.545),tall);
    let u=(s-.5)*size;let q=u/vec2f(.0196,.017);
    let aa=max(fwidth(q.x),fwidth(q.y));let far=smoothstep(.34,.72,aa);let low=mix(.2,.47,tall);

${perforated?cutouts:''}
    rgb*=1.+.22*far*step(low,s.y);
    rough=.58;shine=.02;
  }else if(upper&&k==44){
    // Plain triangles in five muted colours, drawn for the game. The
    // fabric in the library has a pattern of its own.
    let side=.098;
    var q=uv/vec2f(side,side*.866);
    q.x+=.5*q.y;
    let id=floor(q);var f=fract(q);
    let over=step(1.,f.x+f.y);
    f=mix(f,1.-f.yx,over);
    let shade=shaderNoise(id+over*7.1)+.5;
    var c=vec3f(.86,.82,.74);
    if(shade<.17){c=vec3f(.69,.36,.24);}
    else if(shade<.33){c=vec3f(.86,.62,.52);}
    else if(shade<.49){c=vec3f(.53,.69,.75);}
    else if(shade<.62){c=vec3f(.23,.42,.45);}
    else if(shade<.75){c=vec3f(.53,.52,.33);}
    let span=fwidth(q);
    let aa=max(span.x,span.y);
    c=mix(c,vec3f(.93,.9,.84),edge(min(min(f.x,f.y),1.-f.x-f.y),.025,.012+.55*aa)*lineCoverage(aa,.05));
    c=mix(c,vec3f(.655,.597,.53),smoothstep(.35,.95,aa));
    rgb=c*(1.+.6*swatch(uv*2.57,vec2f(2,0),specimens,specimensSampler));rough=.95;shine=.01;
  }
  return Surface(max(rgb,vec3f(.015)),bump,rough,shine,metal);
}

fn hands(p:vec3f,handCount:i32,cupCount:i32,palms:array<mat4x4f,2>,axes:array<mat4x4f,2>,
  cupBase:mat4x4f)->f32{
  var occlusion=0.;
  for(var i=0;i<8;i++){
    if(i>=handCount){break;}
    let base=palms[i/4][i%4];let axis=axes[i/4][i%4];
    let r=p-base.xyz;
    if(abs(r.y)>.0032||dot(r.xz,r.xz)>.222){continue;}
    let along=axis.xy;
    var u=vec2f(dot(r.xz,along),dot(r.xz,vec2f(along.y,-along.x)));
    let shell=(u-vec2f(.067,0.))/(vec2f(.124,.079)+axis.z);
    u.x-=clamp(u.x,.038,.126);
    u/=vec2f(.046,.042)+.815*axis.z;
    let press=exp(-dot(u,u)*.945)/(1.+23.*axis.z);
    let palm=exp(-dot(shell,shell)*.631);
    occlusion=max(occlusion,base.w*(.481*press+.219*palm));
  }
  for(var i=0;i<4;i++){
    if(i>=cupCount){break;}
    let a=p-cupBase[i].xyz;
    let r=dot(a.xz,a.xz);
    if(abs(a.y)>.007||r>.036){continue;}
    let base=1.-smoothstep(.000858,.00261,r);
    let penumbra=exp(-r*201.);
    occlusion=max(occlusion,cupBase[i].w*(.483*base+.276*penumbra));
  }
  return 1.-occlusion;
}
// Transform the small changes in measured height rather than a normal
// texture. This keeps the relief stable on rotated wall and table panels.
fn raised(p:vec3f,n:vec3f,amplitude:f32)->vec3f{
  let u=dpdx(p);let v=dpdy(p);
  let a=cross(v,n);let b=cross(n,u);
  let det=dot(u,a);
  var slope=(a*dpdx(amplitude)+b*dpdy(amplitude))*sign(det);
  slope/=max(1.e-9,abs(det));
  return normalize(n-slope/max(1.,length(slope)*3.4));
}

fn printedLight(k:i32,point:vec3f,st:vec2f,tint:vec4f,drop:f32,prints:texture_2d<f32>,printsSampler:sampler)->vec3f{
  var c=tint.rgb;
  if(k>=25){
    c=signRGB(st,prints,printsSampler);
    if(k==25){return square(c)*1.26+vec3f(.014,.017,.022);}
    return square(c)*(select(.934,1.14,k==26));
  }
  if(k==23){return square(c)*1.81;}
  if(point.y>3.17-drop){
    let span=st*vec2f(462.,241.);
    let smoothness=fwidth(span);
    let diffuser=.5*sin(span.x)*(1.-smoothstep(.13,1.8,smoothness.x))+
    .5*cos(span.y)*(1.-smoothstep(.13,1.8,smoothness.y));
    // Adjacent fluorescent diffusers have a narrow metal join every
    // two ceiling tiles. Integrate its width as the camera backs away.
    let d=toEdge(point.zz/1.2192).x*1.2192;
    let spread=.0007+fwidth(point.z)*.57;
    let join=edge(d,.0071,spread)*lineCoverage(spread,.0071);
    let lamp=shaderNoise(floor(point.xz/vec2f(.6096,1.2192)));
    return square(c)*(1.744+.108*lamp+.104*diffuser)*(1.-.699*join);
  }
  return square(c)*2.652;
}
`);
const solid=finish(false),chairs=finish(true);

// college-contact.js writes between draws into fixed Float32Array blocks.
// Each matrix column is one packed vec4, with a shared view into the original
// data to avoid copying or registering 20 per-draw uniform update callbacks.
function contactBlock(slot,start=0){
  const block=new Matrix4();
  block.elements=slot.value.subarray(start,start+16);
  return uniform(block)
}

export function librarySurface(src){
  const {u,point,axis,st,tint,chart,eyePosition,compact,basis}=roomInputs(src);
  const upper=!!src.defines.HCW_UPPER,surface=src.defines.HCW_PIERCED?chairs:solid;
  if(src.transparent)return glass(point,axis,st,tint,chart,eyePosition,live(u.late),compact,bool(upper),
    float(upper?.402:0),...pair(u.specimens),...pair(u.probes),
    ...pair(u.illumination),...pair(u.sunlight),
    ...pair(u.strips?.value?u.strips:u.prints),
    ...pair(u.letters?.value?u.letters:u.prints))
  return surface(point,axis,st,tint,chart,eyePosition,basis,live(u.late),compact,bool(upper),
    float(upper?.402:0),...pair(u.specimens),...pair(u.probes),
    ...pair(u.illumination),...pair(u.sunlight),
    ...pair(u.strips?.value?u.strips:u.prints),...pair(u.prints),
    ...pair(u.bindings),live(u.handCount).toInt(),live(u.cupCount).toInt(),
    contactBlock(u.handBase),contactBlock(u.handBase,16),contactBlock(u.handAxis),
    contactBlock(u.handAxis,16),contactBlock(u.cupBase))
}
