import {frameWGSL} from './native-shader.js';
import {roomProbeWGSL,upperWGSL} from './native-indoor.js';
import {hoursWGSL} from './window-hours.js';
import {vertexBuffers} from './native-mesh.js';
import {origin,angle,floor,height} from './college-plan.js';
import {storey,ceiling} from './college-upper-plan.js';

// The finishes of College Library, line by line as in college-material.js.
// A module of its own keeps the large campus shader from growing.
export const collegeKinds={solid:90,pierced:91,glass:92};
const kinds={'College Library · interior finishes':90,'College Library · chair backs':91,'College Library · glazing':92};
export function classifyCollege(material){
  const kind=kinds[material.name],u=material.uniforms;
  return kind&&{kind,extra:[u.late.value,u.letters?1:0,u.strips.value?1:0,1]}
}

export async function createCollegeRoom(device,layout,alpha,count){
  const module=device.createShaderModule({label:'College Library',code:collegeWGSL});
  const info=await module.getCompilationInfo();
  const errors=info.messages.filter(m=>m.type==='error');
  if(errors.length)throw Error(errors.map(m=>m.lineNum+' '+m.message).join('\n'));
  const pipeline=(entryPoint,blend)=>device.createRenderPipelineAsync({
    label:'College '+entryPoint,layout,multisample:{count},
    vertex:{module,entryPoint:'room',buffers:vertexBuffers},
    fragment:{module,entryPoint,targets:[{format:'rgba16float',blend}]},
    depthStencil:{format:'depth24plus',depthCompare:'less-equal',depthWriteEnabled:!blend}
  });
  const [solid,pierced,glass]=await Promise.all([pipeline('solid'),pipeline('pierced'),pipeline('glass',alpha)]);
  return {90:solid,91:pierced,92:glass}
}

export const collegeWGSL=`diagnostic(off, derivative_uniformity);
${frameWGSL}
struct Model {model:mat4x4f, base:vec4f, params:vec4f, extra:vec4f}
@group(0) @binding(1) var<uniform> obj:Model;
@group(1) @binding(1) var clamped:sampler;
// The ceiling lights from above, in the place of the outdoor details.
@group(1) @binding(4) var strips:texture_2d_array<f32>;
@group(1) @binding(5) var specimens:texture_2d<f32>;
@group(1) @binding(6) var illumination:texture_2d<f32>;
@group(1) @binding(7) var sunlight:texture_2d<f32>;
@group(1) @binding(8) var prints:texture_2d<f32>;
@group(1) @binding(9) var roomProbe:texture_2d<f32>;
@group(1) @binding(10) var bindings:texture_2d<f32>;
@group(1) @binding(12) var letters:texture_2d<f32>;
struct Vertex {
  @location(0) p:vec3f, @location(1) uv:vec2f, @location(2) n:vec4f,
  @location(3) coat:vec4f, @location(4) chart:vec4f
}
struct Vary {
  @builtin(position) pos:vec4f, @location(0) point:vec3f, @location(1) axis:vec3f,
  @location(2) st:vec2f, @location(3) tint:vec4f, @location(4) chart:vec2f
}
@vertex fn room(v:Vertex)->Vary{
  let c=frame.vp*obj.model*vec4f(v.p,1.);
  return Vary(vec4f(c.xy,.5*(c.z+c.w),c.w),v.p,v.n.xyz,v.uv,v.coat,
    v.chart.xy);
}
// Where the baked light of this point is in its sheet.
fn lightAt(chart:vec2f)->vec2f{return (chart+.5)/vec2f(textureDimensions(illumination));}
${hoursWGSL}
${roomProbeWGSL}
fn sat(x:f32)->f32{return clamp(x,0.,1.);}
fn luma(v:vec3f)->f32{return dot(v,vec3f(.23,.71,.06));}
fn square(v:vec3f)->vec3f{return v*v;}
fn upstairs()->bool{return obj.extra.y>.5;}
fn drop()->f32{return select(0.,${(height-ceiling).toFixed(3)},upstairs());}
fn lateDay()->f32{return obj.extra.x*(1.-hourNight());}
fn eye()->vec3f{
  let p=frame.eyeTime.xyz-vec3f(${origin.x.toFixed(6)},${floor.toFixed(6)}+select(0.,${storey.toFixed(6)},upstairs()),${origin.z.toFixed(6)});
  let b=vec2f(${Math.cos(angle).toFixed(9)},${Math.sin(angle).toFixed(9)});
  return vec3f(dot(p.xz,b),p.y,dot(p.xz,vec2f(-b.y,b.x)));
}
fn displayRGB(value:vec3f)->vec3f{
  let range=1.-.628;
  let c=max(value,vec3f(0.));
  let v=min(vec3f(.628),c)+range*(1.-exp(min(vec3f(0.),(.628-c)/range)));
  return max(12.92*min(v,vec3f(.0031308)),1.055*pow(v,vec3f(.4166667))-.055);
}
fn swatch(u:vec2f,k:vec2f)->vec3f{
  let cell=vec2f(.25,.5);
  let f=(k+.0078125+fract(u)*.984375)*cell;
  return textureSampleGrad(specimens,clamped,f,dpdx(u)*cell*.984375,dpdy(u)*cell*.984375).rgb-.59216;
}
fn stripAt(xz:vec2f,lod:f32)->f32{
  return obj.extra.z*textureSampleLevel(strips,clamped,(xz+vec2f(49.,1.))/vec2f(96.,66.),0,lod).r;
}
fn reflected(p:vec3f,r:vec3f,level:f32,gloss:f32)->vec3f{
  let upper=upstairs();
  let box=roomBoxAt(select(2,3,upper),p);
  var value=roomReflection(select(2,3,upper),p,r,level);
  value=hourReflection(value,r.y);
  let margin=select(p-box.lo,box.hi-p,r>=vec3f(0.));
  let walls=min(max(margin.x,.045)/max(abs(r.x),.00001),max(margin.z,.045)/max(abs(r.z),.00001));
  let t=margin.y/max(abs(r.y),.00001);
  if(r.y>.105&&t<walls&&t<18.){
    let strip=stripAt(p.xz+r.xz*t,min(5.4,.43+log2(1.+t*gloss*.42)));
    value+=vec3f(1.,.955,.887)*2.31*strip*min(1.,(18.-t)*.162);
  }
  return value*mix(vec3f(1.),vec3f(.997,.909,.844),lateDay());
}
fn shaderNoise(p:vec2f)->f32{
  var v=fract(p.xyx*vec3f(.1031,.1499,.0731));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z)-.5;
}
fn edge(x:f32,reach:f32,width:f32)->f32{return 1.-smoothstep(reach-width,reach+width,x);}
fn aaSpan(p:vec2f)->f32{let q=fwidth(p);return clamp(.55*max(q.x,q.y),.00045,.14);}
fn toEdge(t:vec2f)->vec2f{return .5-abs(fract(t)-.5);}
fn nearEdge(t:vec2f)->f32{return min(t.x,t.y);}
fn lineCoverage(span:f32,reach:f32)->f32{return min(1.,reach/max(.0001,span));}
fn signRGB(st:vec2f)->vec3f{
  let cap=vec2f(.00312);
  return textureSampleGrad(prints,clamped,st,clamp(dpdx(st),-cap,cap)*.912,clamp(dpdy(st),-cap,cap)*.912).rgb;
}
${upperWGSL}
struct Surface{color:vec3f,bump:f32,rough:f32,shine:f32,metal:f32}
fn coatAt(k:i32,tint:vec3f,st:vec2f,p:vec3f,n:vec3f)->Surface{
  var rgb=tint;
  var bump=0.;var rough=.736;var shine=.012;var metal=0.;
  var uv=st;
  let upper=upstairs();
  if(k==6){
    if(abs(n.y)<.73){uv=vec2f(dot(p.xz,vec2f(n.z,-n.x)),p.y);}
    let size=select(vec2f(.4064,.2032),vec2f(.3048,.1016),upper);
    var t=uv/size;
    t.x+=select(fract(floor(t.y)*.5),fract(floor(t.y)/3.),upper);
    let aa=aaSpan(uv);
    var sand=swatch(uv*1.841,vec2f(1.,0.));
    if(upper){sand=.46*sand+.62*swatch(uv*2.73+.37,vec2f(3.,0.));}
    let d=nearEdge(toEdge(t)*size);
    var seam=edge(d,.0041,.00191+aa)*lineCoverage(aa,.0041);
    var rim=edge(d,.0079,.00264+aa)*lineCoverage(aa,.006);
    if(!upper){
      let away=smoothstep(.0008,.0026,aa);
      seam=mix(seam,edge(d,.0041,.00191+aa)*lineCoverage(aa,.0095),away);
      rim*=1.-away;
    }
    rgb*=1.009+.054*shaderNoise(floor(t))+.61*sand;
    rgb*=1.-.109*rim;
    rgb=mix(rgb,vec3f(.88,.835,.742)*(1.+.219*sand),.74*seam);
    bump=.0013*sand.g-.0026*(.56*seam+.44*rim);
    rough=.907;
  }else if(k==5||k==28){
    let brick=k==5;
    let t=p.xz/.3048;
    let id=floor(t);
    var turn=select(vec2f(1.,2.),vec2f(2.,1.),fract((id.x+id.y)*.5)<.25);
    if(!brick){turn=vec2f(1.);}
    let d=nearEdge(toEdge(t*turn)*(.3048/turn));
    let aa=aaSpan(p.xz);
    let w=select(.00123,.0023,brick);
    let joint=edge(d,w,.0011+aa)*lineCoverage(aa,select(.0034,.0041,brick));
    let rim=edge(d,w+.00188,.0016+aa)*lineCoverage(aa,w+.0018);
    let index=shaderNoise(id*2.+floor(fract(t)*turn));
    let scuff=swatch(p.xz*vec2f(.687,.52),vec2f(1.,0.));
    if(brick){
      rgb*=vec3f(1.037,1.007,.969)+.094*index;
    }else{
      let tile=mix(vec3f(.635,.478,.411),vec3f(.53,.546,.496),step(84.,id.x));
      let border=min(abs(id.x-83.),abs(id.y-49.));
      rgb=mix(rgb,mix(vec3f(.456,.478,.417),tile,step(1.,border)),.782);
      rgb*=1.+.092*index+.492*scuff;
    }
    rgb*=1.+.216*scuff-.116*rim;
    rgb=mix(rgb,vec3f(.411,.391,.358),joint*.821);
    bump=.00023*scuff.g-.00154*rim;
    rough=select(.396,.467,brick)+scuff.g*.321;
    shine=select(.047,.042,brick)*(1.-joint*.929);
  }else if(k==4){
    let pile=swatch(p.xz*2.86,vec2f(2.,0.));
    let coarse=swatch(p.xz*.361,vec2f(1.,0.));
    let aa=aaSpan(p.xz);
    let join=edge(nearEdge(toEdge(p.xz/.6096)),.0028,aa)*lineCoverage(aa,.003);
    rgb*=1.02+.118*coarse+1.169*pile-.131*join;
    rgb+=vec3f(.047,.041,.009)*smoothstep(.14,.283,pile.g);
    if(!upper&&p.x>5.29&&p.x<15.03&&p.z<11.8){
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
    let pores=swatch(u*1.733,vec2f(1.,0.));
    rgb*=1.071+.039*shaderNoise(floor(u/.6096))+.224*pores-.161*channel+.111*groove;
    rgb*=1.-.16*step(pores.r,-.224);
    bump=-.0012*channel+.00086*pores.r;
    rough=.924;shine=.006;
  }else if(k==15){
    let du=dpdx(st);let dv=dpdy(st);
    let span=max(length(du),length(dv))*2048.;
    let cap=vec2f(.00327);
    let jacket=textureSampleGrad(bindings,clamped,st,clamp(du,-cap,cap),clamp(dv,-cap,cap)).rgb;
    let local=fract(st*vec2f(32.,8.));
    let curve=(local.x-.5)*2.27;
    let aged=jacket*(.95+.064*rgb);
    rgb=mix(aged,mix(aged,rgb,.63),smoothstep(8.,36.,span));
    rgb*=.862+.138*smoothstep(0.,.086,local.y);
    bump=.00223*(1.-curve*curve);
    rough=.447+.251*smoothstep(.757,.801,local.y);
    shine=.024;
  }else if(k==14){
    rgb=signRGB(st);
    shine=.019;rough=.531;
  }else if(k==1||k==2||k==37){
    if(k==2){uv=uv.yx;}
    let booth=k==1&&rgb.r>rgb.g*1.674;
    let tone=swatch(uv*vec2f(.821,2.366),vec2f(0.,select(0.,1.,booth)));
    rgb*=1.+tone*select(select(1.101,.886,k==37),.441,booth);
    if(booth){rgb*=vec3f(1.083,.982,.883);}
    bump=tone.r*.000612;
    rough=select(.448,.343,k==37)+tone.g*.25;
    shine=select(select(.038,.049,booth),.052,k==37);
  }else if(k==12||k==16){
    let stone=swatch(uv*select(1.381,2.019,k==12),vec2f(3.,0.));
    rgb*=1.+select(.431,.987,k==12)*stone;
    bump=stone.g*.000274;
    shine=.054;
    rough=.344+stone.g*.12;
  }else if(k==9||k==19){
    let brush=swatch(uv*vec2f(1.36,3.33),vec2f(1.));
    rgb*=1.+.769*brush;
    bump=brush.r*.000583;
    rough=select(.456,.297,k==9)+.83*brush.b;
    metal=select(.304,.826,k==9);
    shine=select(.082,.383,k==9);
    if(k==19&&abs(n.y)<.04){
      let aa=fwidth(p.y);
      rgb*=1.-.238*edge(toEdge(vec2f(p.y/.0508)).x,.06,aa*18.)*lineCoverage(aa,.004);
    }
  }else if(k==20||k==29||k==3||k==13){
    let yarn=swatch(uv*2.57,vec2f(2.,0.));
    if(k==20){
      // Two interlocking paisley curls repeat across the dark backrest.
      let ink=swatch(uv*vec2f(1.643,1.734),vec2f(3.,1.));
      rgb=vec3f(.127,.242,.316)+ink*vec3f(.872,1.07,.827)+yarn*.159;
    }else{
      rgb*=1.+.826*yarn;
      if(k==29&&rgb.r>rgb.g*1.283&&abs(n.y)<.4){
        let u=p.z*21.;
        let wave=p.y*11.7+.398*sin(vec2f(u,-u)+vec2f(.24,.04));
        let d=nearEdge(toEdge(wave));
        let a=aaSpan(wave);
        rgb*=1.-.292*edge(d,.047,.013+a)*lineCoverage(a,.078);
        rgb+=vec3f(.089,.053,.021)*edge(d,.018,.009+a)*lineCoverage(a,.047);
      }
    }
    rough=.962;shine=.011;
    bump=yarn.g*.00112;
  }else if(k==7){
    let hide=swatch(uv*3.711,vec2f(2.,1.));
    rgb*=1.+hide*.51;
    bump=hide.g*.000876;
    shine=.041;rough=.449+hide.b;
  }else if(k==8||k==30||k==35){
    let t=uv.x/select(select(.012,.018,k==35),.0032,k==30);
    let ridge=(1.-smoothstep(.12,.265,abs(fract(t)-.5)))*(1.-smoothstep(.184,.79,fwidth(t)));
    rgb*=1.-ridge*select(.173,.443,k==35);
    bump=-ridge*.0007;
    rough=select(.881,.366,k==35);
    shine=select(.013,.087,k==35);
  }else if(k==38){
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
    rgb*=1.+.151*swatch(st*1.477,vec2f(2.,1.));
    bump=.0011*rim-.0022*slot-.0015*head;
    shine=.026*(1.-slot);rough=.592;
  }else if(k==40){
    let q=st-vec2f(.11938,.03372);
    let w=abs(fract(vec2f(q.x+q.y,q.x-q.y)*107.1)-.5);
    let aa=aaSpan(q);
    let rib=edge(min(w.x,w.y)*.00934,.000713,.00032+aa)*(1.-smoothstep(.0018,.0064,aa));
    let seal=edge(length(q),.0173,aa+.00072);
    let book=vec2f(abs(q.x)-.00527,q.y-.0018+.0011*cos(q.x*266.));
    let mark=edge(abs(book.x),.00472,aa+.00041)*edge(abs(book.y),.00581,aa+.00041);
    let kraft=mix(rgb*vec3f(1.017,1.122,1.213),vec3f(.939,.884,.766),seal*.864);
    rgb=kraft*(.999-.124*rib-.241*mark)+.183*swatch(st*4.774,vec2f(2.,0.));
    bump=-.00051*rib+.00019*mark;
    rough=.856;shine=.012;
  }else if(k==41){
    let roller=swatch(st*1.812,vec2f(1.,0.));
    rgb*=1.+.163*roller;
    bump=.00047*roller.g;
    shine=.024;rough=.606;
  }else if(k==17||k==31||k==10){
    rough=select(.253,.537,k==10);shine=select(.061,.027,k==10);
  }else if(k==39){
    shine=.016;rough=.63;
    rgb*=1.+.288*swatch(st*2.18,vec2f(2.,1.));
  }else if(k==32){
    rgb*=1.+.377*swatch(uv*4.86,vec2f(1.));
  }else if(upper&&k==42){
    rgb=upperCarpet(p.xz);
    bump=swatch(p.xz*2.86,vec2f(2.,0.)).g*.00112;rough=.972;shine=.005;
  }else if(upper&&k==43){
    rough=.58;shine=.02;
  }else if(upper&&k==44){
    rgb=upperKites(uv);rough=.95;shine=.01;
  }
  return Surface(max(rgb,vec3f(.015)),bump,rough,shine,metal);
}
fn raised(p:vec3f,n:vec3f,amplitude:f32)->vec3f{
  let u=dpdx(p);let v=dpdy(p);
  let a=cross(v,n);let b=cross(n,u);
  let det=dot(u,a);
  let slope=(a*dpdx(amplitude)+b*dpdy(amplitude))*sign(det)/max(1.e-9,abs(det));
  return normalize(n-slope/max(1.,length(slope)*3.4));
}
fn printedLight(i:Vary,k:i32)->vec3f{
  let c=i.tint.rgb;
  if(k>=25){
    let s=square(signRGB(i.st));
    if(k==25){return s*1.26+vec3f(.014,.017,.022);}
    return s*select(.934,1.14,k==26);
  }
  if(k==23){return square(c)*1.81;}
  if(i.point.y>3.17-drop()){
    let span=i.st*vec2f(462.,241.);
    let w=fwidth(span);
    let diffuser=.5*sin(span.x)*(1.-smoothstep(.13,1.8,w.x))+.5*cos(span.y)*(1.-smoothstep(.13,1.8,w.y));
    let d=toEdge(i.point.zz/1.2192).x*1.2192;
    let spread=.0007+fwidth(i.point.z)*.57;
    let join=edge(d,.0071,spread)*lineCoverage(spread,.0071);
    let lamp=shaderNoise(floor(i.point.xz/vec2f(.6096,1.2192)));
    return square(c)*(1.744+.108*lamp+.104*diffuser)*(1.-.699*join);
  }
  return square(c)*2.652;
}
struct Lit{color:vec3f,direct:f32}
fn irradianceAt(at:vec2f)->Lit{
  let chart=lightAt(at);
  let day=square(textureSampleLevel(sunlight,clamped,chart,0.).rgb);
  let late=obj.extra.x;
  let direct=dot(day.rg,hourPatches());
  let clear=sat(day.b*2.42)*(1.-hourNight());
  let ambient=hourAmbient(square(textureSampleLevel(illumination,clamped,chart,0.).rgb)*6.5,day.b);
  let sun=mix(vec3f(5.48,5.17,4.42),vec3f(5.04,3.61,2.04),late);
  let white=mix(vec3f(.955,1.008,1.099),vec3f(.974,1.019,1.044),clear)*mix(vec3f(1.),vec3f(.867,.755,.643),clear*late);
  return Lit((ambient*white+direct*sun)*(.925-.075*lateDay()),direct);
}
fn finish(i:Vary)->vec4f{
  let k=i32(i.tint.a*255.+.5);
  if(k>=23&&k<=27){return vec4f(develop(displayRGB(printedLight(i,k))),1.);}
  let v=normalize(eye()-i.point);
  var n=normalize(i.axis);
  if(dot(n,v)<0.){n=-n;}
  let coat=coatAt(k,i.tint.rgb,i.st,i.point,n);
  if(obj.extra.z>.5){n=raised(i.point,n,coat.bump);}
  let light=irradianceAt(i.chart);
  var irradiance=light.color;
  if(k==11){
    let y=luma(irradiance);
    irradiance=mix(irradiance,vec3f(y),.514)+vec3f(.114,.134,.149)*(1.-.713*smoothstep(.42,.911,y));
    irradiance+=stripAt(i.point.xz,1.681)*vec3f(.342,.333,.324);
  }else if(k==0&&i.point.y>3.171-drop()){
    irradiance=mix(irradiance,vec3f(.79,.768,.719),.467);
  }
  var result=square(coat.color)*mix(vec3f(1.),coat.color,.143)*max(irradiance,vec3f(.014))*(1.-coat.metal*.517);
  let cosA=sat(dot(v,n));
  let grazing=pow(1.-cosA,4.);
  if(coat.shine>.015||grazing>.21){
    let r=reflect(-v,n);
    let rough=clamp(coat.rough,.123,.941);
    let lightbox=reflected(i.point,r,clamp(.442+rough*6.93,1.01,4.18),rough);
    let weight=coat.shine+grazing*(1.-rough)*.357;
    let f=mix(vec3f(1.),coat.color,coat.metal);
    result+=f*weight*lightbox*(.264+.736*smoothstep(.028,1.23,luma(irradiance)));
    if(light.direct>.0065){
      let b=vec2f(${Math.cos(angle).toFixed(9)},${Math.sin(angle).toFixed(9)});
      let ray=vec3f(dot(frame.dir.xz,b),frame.dir.y,dot(frame.dir.xz,vec2f(-b.y,b.x)));
      let glint=pow(max(0.,dot(r,ray)),15.+211.*(1.-rough));
      result+=mix(vec3f(5.48,5.17,4.42),vec3f(5.04,3.61,2.04),obj.extra.x)*f*light.direct*weight*glint;
    }
  }
  if(k==3||k==20||k==29){
    result+=mix(coat.color,vec3f(1.),.224)*sqrt(1.-cosA)*.026*min(irradiance,vec3f(1.));
  }
  return vec4f(develop(displayRGB(result)),1.);
}
@fragment fn solid(i:Vary)->@location(0) vec4f{return finish(i);}
@fragment fn pierced(i:Vary)->@location(0) vec4f{
  let back=upperMesh(i.st);
  let c=finish(Vary(i.pos,i.point,i.axis,i.st,vec4f(i.tint.rgb*back.x,i.tint.a),i.chart));
  if(back.y<0.){discard;}
  return c;
}
// Lettering, blinds and reeded glass let a part of the view through.
fn sheer(i:Vary,k:i32,n:vec3f,v:vec3f)->vec4f{
  let c=square(i.tint.rgb)*max(irradianceAt(i.chart).color,vec3f(.014));
  if(k==46){return vec4f(displayRGB(c*1.4),textureSampleBias(letters,clamped,i.st,-.6).r);}
  if(k==47){
    let t=i.st.x/.0127;
    let ribs=(1.-smoothstep(.2,.7,fwidth(t)))*(.5+.5*cos(t*6.28318530718));
    let room=reflected(i.point,normalize(reflect(-v,n)+vec3f(0.,.001,0.)),4.,.8);
    return vec4f(displayRGB(c*.62+.12*room)*(1.-.13*ribs),.8+.1*ribs);
  }
  let cover=clamp(.13+.98*abs(v.y)/max(.05,abs(dot(v,n))),0.,1.);
  let x=i.point.y/.0215;
  let aa=fwidth(x);
  let slat=1.-smoothstep(.5*cover-aa,.5*cover+aa,abs(fract(x)-.5));
  return vec4f(displayRGB(c*(1.08-.24*cover)),mix(slat,cover,smoothstep(.25,.6,aa)));
}
@fragment fn glass(i:Vary)->@location(0) vec4f{
  let n=normalize(i.axis);
  let v=normalize(eye()-i.point);
  let k=i32(i.tint.a*255.+.5);
  if(k>=45){
    let c=sheer(i,k,n,v);
    return vec4f(develop(c.rgb),c.a);
  }
  let outer=k==21;
  let fresnel=pow(1.-sat(abs(dot(n,v))),4.);
  let dirt=swatch(i.st*vec2f(.771,.429),vec2f(1.,0.));
  let bounce=reflected(i.point,reflect(-v,n),1.041,.081);
  let film=clamp(displayRGB(bounce*1.183)+vec3f(.024,.047,.054)+.119*dirt,vec3f(0.),vec3f(1.));
  var alpha=select(.096,.082,outer)+.364*fresnel+.058*dirt.g+.047*smoothstep(.77,3.2,luma(bounce));
  var color=film;
  var view=vec2f(.2,.78);
  if(outer){
    // After dark a window is a mirror. What is bright inside covers the view.
    let mirror=displayRGB(mix(vec3f(luma(bounce)),bounce,.35)*(.075+.7*fresnel));
    let cover=clamp(luma(mirror),.16,.92);
    color=mix(color,min(mirror/cover,vec3f(1.)),hourNight());
    alpha=mix(alpha,cover,hourNight());
    view=mix(view,vec2f(.04,.3),hourNight());
  }
  // WebGL 2 blends display colors and this target is linear. Find the linear
  // blend that gives the same picture for a dark and for a bright view.
  let low=develop(mix(vec3f(view.x),color,alpha));
  let high=develop(mix(vec3f(view.y),color,alpha));
  let ends=develop(vec3f(view.y))-develop(vec3f(view.x));
  let through=clamp(luma(high-low)/luma(ends),.01,.99);
  color=max(low-through*develop(vec3f(view.x)),vec3f(0.))/(1.-through);
  return vec4f(color,1.-through);
}
`;
