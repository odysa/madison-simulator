import {gymViewWGSL} from './native-gym-view.js';
import {hoursWGSL} from './window-hours.js';
import {frameWGSL} from './native-shader.js';
import {enamelWGSL} from './native-architecture.js';
import {vertexBuffers} from './native-mesh.js';
import * as library from './college-plan.js';
import * as union from './rathskeller-plan.js';

// Window scenery is its own small scene. It has no exterior shadow pass,
// weather or buildings beyond the geometry supplied by each interior.
export async function createOutlook(device,layout,alpha,count){
  const module=device.createShaderModule({label:'Interior outlook',code:outlookWGSL});
  const info=await module.getCompilationInfo();
  const errors=info.messages.filter(m=>m.type==='error');
  if(errors.length)throw Error(errors.map(m=>m.lineNum+' '+m.message).join('\n'));
  const pipeline=(vertex,fragment,depthWriteEnabled,blend)=>device.createRenderPipelineAsync({
    label:'Interior '+fragment,layout,multisample:{count},
    vertex:{module,entryPoint:vertex,buffers:vertexBuffers},
    fragment:{module,entryPoint:fragment,targets:[{format:'rgba16float',blend}]},
    depthStencil:{format:'depth24plus',depthCompare:'less-equal',depthWriteEnabled}
  });
  const [horizon,grounds,trees,sails,reflections,lamps,gym]=await Promise.all([
    pipeline('skyVertex','horizon',false),pipeline('landVertex','grounds',true),
    pipeline('treeVertex','leaves',true),pipeline('sailVertex','sails',true),
    pipeline('sailVertex','reflections',false,alpha),pipeline('glowVertex','lamps',false,
      {color:{srcFactor:'one',dstFactor:'one'},alpha:alpha.alpha}),
    pipeline('landVertex','armoryWindows',true)
  ]);
  return {80:horizon,81:grounds,82:trees,83:grounds,84:trees,85:sails,86:reflections,87:lamps,88:gym}
}

const axes=({origin,floor,angle})=>
  'vec4f('+[origin.x,floor,origin.z,angle].map(n=>n.toFixed(8)).join(',')+')';

export const outlookWGSL=`diagnostic(off, derivative_uniformity);
${frameWGSL}
struct Model {model:mat4x4f, base:vec4f, params:vec4f, extra:vec4f}
@group(0) @binding(1) var<uniform> obj:Model;
${hoursWGSL}
@group(1) @binding(0) var repeating:sampler;
@group(1) @binding(1) var clamped:sampler;
@group(1) @binding(2) var palette:texture_2d_array<f32>;
@group(1) @binding(5) var specimens:texture_2d<f32>;
@group(1) @binding(6) var survey:texture_2d<f32>;
@group(1) @binding(7) var panorama:texture_2d<f32>;
@group(1) @binding(11) var table:texture_2d<f32>;
struct Vertex {
  @location(0) p:vec3f, @location(1) uv:vec2f, @location(2) n:vec4f,
  @location(3) coat:vec4f, @location(4) hinge:vec4f
}
struct View {
  @builtin(position) clip:vec4f, @location(0) p:vec3f,
  @location(1) uv:vec2f, @location(2) coat:vec4f,
  @location(3) axis:vec4f, @location(4) warp:vec4f
}
fn project(p:vec3f)->vec4f{
  let q=frame.vp*obj.model*vec4f(p,1.);
  return vec4f(q.xy,min((q.z+q.w)*.5,q.w*.9999985),q.w);
}
fn localPoint(pos:vec3f)->vec3f{
  let room=select(${axes(union)},${axes(library)},obj.params.x>=83.);
  let basis=vec2f(cos(room.w),sin(room.w));
  let p=pos-room.xyz;
  return vec3f(dot(p.xz,basis),p.y,dot(p.xz,vec2f(-basis.y,basis.x)));
}
fn within(p:vec3f)->bool{
  if(p.y< -.034||p.y>7.44||p.z<.39||p.x>41.58){return false;}
  if((p.z<32.46&&p.x> -46.72)||(p.z<41.04&&p.x>19.62)){return true;}
  if(p.z>62.46||p.x> -33.04){return false;}
  return p.x>select(-42.42,-46.72,p.z<40.52||(p.z>51.87&&p.z<59.26));
}
// Invert the baked-film indoor transfer (knee 0.62 + sRGB) for Union/Red Gym
// and use hoursWGSL develop() for College Library so display-authored window
// scenery round-trips through post-processing with zero luminance drift.
fn filmInv(c:vec3f)->vec3f{
  let s=clamp(c,vec3f(0.),vec3f(.9995));
  let v=select(pow((s+vec3f(.055))/1.055,vec3f(2.4)),s/12.92,s<=vec3f(.04045));
  let knee=vec3f(.62);
  return select(v,knee-(vec3f(1.)-knee)*log(max(vec3f(1e-4),(vec3f(1.)-v)/(vec3f(1.)-knee))),v>knee);
}
fn linear(c:vec3f)->vec4f{return vec4f(ink(c),1.);}
fn ink(c:vec3f)->vec3f{return select(filmInv(c),develop(c),obj.extra.w>.5);}
fn haze(color:vec3f,dist:f32,ray:vec3f)->vec3f{
  let fog=hourAir(mix(vec3f(.76,.841,.935),vec3f(.894,.791,.668),obj.extra.x),vec3f(ray.x,0.,ray.z));
  return mix(color,fog,min(.561,max(0.,dist-16.)*.00178));
}

@vertex fn glowVertex(v:Vertex)->View{
  let radius=v.hinge.x;
  // Take the camera right, up and backward unit vectors directly from
  // the rows of the perspective matrix, retaining the lens shift.
  let rows=transpose(frame.vp);
  let back=-normalize(rows[3].xyz);
  let right=normalize(rows[0].xyz-back*dot(rows[0].xyz,back));
  let up=normalize(rows[1].xyz-back*dot(rows[1].xyz,back));
  let p=(obj.model*vec4f(v.p,1.)).xyz+radius*(v.uv.x*right+v.uv.y*up+back*.204);
  let q=frame.vp*vec4f(p,1.);
  return View(vec4f(q.xy,(q.z+q.w)*.5,q.w),p,v.uv,v.coat*v.hinge.y,v.n,v.hinge);
}
@fragment fn lamps(i:View)->@location(0) vec4f{
  let glow=max(0.,exp2(-7.*dot(i.uv,i.uv))-.008);
  return vec4f(i.coat.rgb*glow,1.);
}

@vertex fn skyVertex(v:Vertex)->View{
  let q=frame.vp*vec4f(v.p,0.);
  return View(q.xyww,v.p,v.uv,v.coat,v.n,v.hinge);
}
fn daylight(d:vec3f)->vec3f{
  let late=obj.extra.x;
  let h=atan2(max(0.,d.y)*mix(1.469,.7159,late),max(.00001,length(d.xz)))*.63661977;
  let side=saturate(dot(d,frame.dir.xyz));
  var c=mix(vec3f(.753,.829,.923),vec3f(.27,.561,.809),smoothstep(.03,.61,h));
  if(obj.extra.y>.5){
    let u=atan2(d.x,-d.z)*.1591549431+mix(.247748,-.07816840,late);
    let drift=.0043*sin(obj.extra.z*.0048)*(1.-smoothstep(.48,.941,side));
    c=textureSampleLevel(panorama,repeating,vec2f(u+drift,clamp(h,.001,.999)),.47).rgb;
    c*=mix(vec3f(1.,1.012,1.),vec3f(.887,1.013,1.058),1.-smoothstep(.52,.91,c.r));
  }
  c=mix(c,mix(vec3f(.821,.892,.967),vec3f(.996,.84,.681),late),.381*(1.-smoothstep(0.,.131,h)));
  return hourAir(c+(vec3f(.297,.229,.137)*pow(side,51.)+vec3f(.963,.813,.528)*pow(side,819.))*hourSun(),d);
}
fn scan(uv:vec2f,cell:vec2f)->vec3f{
  let pitch=vec2f(.25,.5);
  return textureSampleGrad(specimens,repeating,(cell+.008+fract(uv)*.984)*pitch,dpdx(uv)*pitch,dpdy(uv)*pitch).rgb;
}
fn ripple(uv:vec2f)->f32{return scan(uv,vec2f(1.,0.)).g-.592;}
@fragment fn horizon(i:View)->@location(0) vec4f{
  let d=normalize(i.p);
  let bearing=.5+atan2(d.x,-d.z)*.1591549431;
  let field=textureSampleLevel(survey,repeating,vec2f(bearing,.5),0.).rgb;
  let coarse=sin(1367.*bearing)+.716*cos(4865.*bearing)+.441*sin(8149.*bearing);
  let top=field.r*.088496+coarse*.00109;
  let bottom=-field.b*.02672;
  let air=daylight(d);
  var view=air+hourStars(d);
  if(d.y<bottom+.002){
    let path=min(7200.,frame.eyeTime.y/max(.0007,-d.y));
    let p=d.xz*path+frame.eyeTime.xz;
    let frozen=smoothstep(.5,.95,frame.foliageYear.x*obj.extra.w);
    var water:vec3f;
    if(frozen>.5){
      let drift=ripple(p*vec2f(.012,.038))*.55+ripple(p*vec2f(.055,.14))*.45+.5;
      let snowPatch=smoothstep(.18,.78,drift+frame.weather.y*.38-.15);
      let ice=mix(vec3f(.28,.44,.58),vec3f(.84,.89,.95),snowPatch);
      let sky=daylight(normalize(vec3f(d.x,-d.y+.08,d.z)));
      water=mix(hourTint(ice),sky*.85,(.12+.32*saturate(1.+d.y*3.))*(1.-.82*snowPatch));
      water=mix(water,air,.32*smoothstep(140.,1450.,path));
    }else{
      let phase=obj.extra.z*vec2f(.072,.145);
      let f=ripple(p*vec2f(.017,.062)-phase*.134);
      let g=ripple(p*vec2f(.047,.138)+phase*.16);
      let n=.74*f+.56*g+.039*sin(p.y*3.4+f*41.+obj.extra.z);
      let sky=daylight(normalize(vec3f(d.x,-d.y+n*.553+.142,d.z)));
      let deep=hourTint(mix(vec3f(.105,.303,.369),vec3f(.206,.332,.344),obj.extra.x));
      water=mix(sky*.767,deep,saturate(.387-.84*d.y+n*1.27));
      water+=vec3f(.651,.722,.69)*pow(saturate(n*3.28),3.)*(1.-.93*hourNight());
      water=mix(water,air,.25*smoothstep(117.,1321.,path));
    }
    view=mix(view,water,1.-smoothstep(bottom-.0009,bottom+.0001,d.y));
  }
  if(d.y<top+.0017&&d.y>bottom-.0016){
    let wood=1.-smoothstep(bottom,top,d.y);
    var color=mix(vec3f(.284,.344,.364),vec3f(.215,.282,.254),wood)+.012*coarse;
    color=mix(hourTint(color),air,.232+.471*field.g);
    view=mix(view,color,smoothstep(bottom-.0013,bottom,d.y)*(1.-smoothstep(top,top+.0017,d.y)));
  }
  return linear(min(vec3f(1.),view*mix(1.114,1.,hourNight())+vec3f(.042,.057,.076)*(1.-hourNight())));
}

// Register the two neighbouring views at the measured fork of each tree.
// The trunk mesh has a separate silhouette below the split.
@vertex fn treeVertex(v:Vertex)->View{
  let delta=frame.eyeTime.xz-v.p.xz;
  let front=delta/max(.0001,length(delta));
  let right=vec2f(front.y,-front.x);
  let t=atan2(front.x,front.y)*1.27323954+8.;
  let slot=floor(t);
  let axis=vec2f(cos(slot*.78539816),-sin(slot*.78539816));
  let next=vec2f(axis.x+axis.y,axis.y-axis.x)*.70710678;
  let near=step(1.,v.coat.w);
  let model=textureLoad(table,vec2i(i32(v.n.y+.5),0),0).xyz;
  let dx=dot(vec2f(v.n.z,v.coat.w-2.*near),right);
  let lean=vec4f(dot(model.xy,axis)-dx,dot(model.xy,next)-dx,max(.17,model.z),dx);
  let cell=(v.n.y%2.)*8.+(slot%8.);
  let region=vec4f(cell,7.-floor(v.n.y*.5),t-slot,near);
  let sway=select(right*.053*sin(v.p.x*.513+obj.extra.z*.68+v.p.z*.321),
    vec2f(.029,.017)*sin(v.p.x*.38+v.p.z*.53+obj.extra.z*.787),obj.params.x==84.);
  let off=right*v.n.x*(2.*v.uv.x-1.)+sway*v.uv.y;
  let p=v.p+vec3f(off.x,0.,off.y);
  return View(project(p),p,v.uv,v.coat,region,lean);
}
// Street trees a few steps from the desks, as in college-outlook.js.
fn single(p:vec2f)->vec3f{
  let k=vec2f(168.,204.);
  let q=p*k;
  let c=floor(q);
  var best=vec3f(0.,0.,.7);
  var top=0.;
  for(var j=-1;j<2;j++){for(var i=-1;i<2;i++){
    let id=c+vec2f(f32(i),f32(j));
    let a=hourHash(id);let b=hourHash(id+31.7);let h=fract(a*7.3+b*3.1);
    let d=q-id-.1-.8*vec2f(a,b);
    let t=a*19.+b*7.;
    let e=vec2f(d.x*cos(t)+d.y*sin(t),d.y*cos(t)-d.x*sin(t));
    let side=abs(e.y)/max(.001,.46*(1.-e.x*e.x));
    if(abs(e.x)<1.&&side<1.&&h>top){top=h;best=vec3f(-d/k,.86+.3*b+.07*sign(e.y)-.1*side);}
  }}
  return best;
}
fn leaf(cell:vec2f,uv:vec2f,library:bool,near:f32,du:vec2f,dv:vec2f)->vec4f{
  let lower=select(vec2f(.011,.007),vec2f(.009,.005),library);
  let st=clamp(uv,lower,1.-lower);
  let k=vec2f(.0625,.125);
  if(near>.01){return textureSampleGrad(specimens,clamped,(cell+st)*k,du*k*.72,dv*k*.72);}
  return textureSampleBias(specimens,clamped,(cell+st)*vec2f(.0625,.125),select(-.686,-.47,library));
}
@fragment fn leaves(i:View)->@location(0) vec4f{
  let library=obj.params.x==84.;
  let p=localPoint(i.p);
  let q=i.uv;
  let split=i.warp.z;
  let fork=smoothstep(.014,split,q.y);
  let cover=smoothstep(split-.012,split+.31,q.y);
  let center=abs(q.x-.5-i.warp.w*fork);
  let spread=1.-abs(q.x*2.-1.);
  if(library){
    if(within(p)||(i.axis.w>.1&&q.y<.216)||spread<.019){discard;}
  }else{
    if(p.x>14.15&&p.x<55.12&&p.z> -25.56&&p.z< -1.71&&p.y<3.62){discard;}
    if(i.axis.w>.1&&q.y<split*(.913-2.48*min(.221,center))){discard;}
  }
  let cell=floor(i.axis.xy+.5);
  let next=cell+vec2f(select(1.,-7.,(cell.x%8.)>6.5),0.);
  let bend=clamp(i.warp.xy,vec2f(-.058),vec2f(.058))*fork*(1.-.431*cover);
  let shift=bend*smoothstep(.023,.341,spread)+.046*cover*spread*vec2f(i.axis.z,i.axis.z-1.);
  let du=dpdx(q);let dv=dpdy(q);
  let near=select(0.,cover*(1.-smoothstep(.16,.5,fwidth(q.y)*226.)),library);
  var twig=q;
  var shade=1.;
  if(near>.01){
    let bark=leaf(cell,q+vec2f(shift.x,0.),library,near,du,dv);
    let close=near*smoothstep(.13,.23,max(bark.r,max(bark.g,bark.b))-min(bark.r,min(bark.g,bark.b))+max(0.,.15-bark.a)*2.);
    let s=single(q);twig+=s.xy*close;shade=mix(1.,s.z,close);
  }
  let a=leaf(cell,twig+vec2f(shift.x,0.),library,near,du,dv);
  let b=leaf(next,twig+vec2f(shift.y,0.),library,near,du,dv);
  let region=select(.107*sin(38.*q.x),.123*sin(dot(q,vec2f(31.,14.))),library)*sin(q.y*27.);
  let texel=mix(a,b,smoothstep(.178,.822,i.axis.z+region*cover));
  if(texel.a<select(.269+.146*cover,.327,library)){discard;}
  var rgb=texel.rgb/texel.a*i.coat.rgb;
  let dist=distance(i.p,frame.eyeTime.xyz);
  if(library){
    rgb*=shade*(.901+.237*smoothstep(.055,.812,q.y));
    let lamps=textureSampleLevel(survey,clamped,(i.p.xz+vec2f(218.,56.))/vec2f(216.,184.),0.).a*(1.-smoothstep(3.,10.,i.p.y-3.));
    return linear(haze(hourSurface(rgb*1.086+vec3f(.024,.027,.034),rgb,lamps),dist,i.p-frame.eyeTime.xyz));
  }
  rgb=mix(vec3f(dot(rgb,vec3f(.24,.68,.08))),rgb,.942)*(.728+.397*q.y);
  rgb=mix(rgb,vec3f(.741,.777,.813),min(.446,.00133*dist));
  return linear(rgb*1.13+vec3f(.031,.039,.046));
}
fn turn(p:vec2f,a:f32)->vec2f{
  let c=cos(a);let s=sin(a);
  return vec2f(c*p.x-s*p.y,s*p.x+c*p.y);
}
fn orient(p:vec3f,yaw:f32,heel:f32,trim:f32)->vec3f{
  let xy=turn(p.xy,trim);
  let yz=turn(vec2f(xy.y,p.z),heel);
  let xz=turn(vec2f(xy.x,yz.y),-yaw);
  return vec3f(xz.x,yz.x,xz.y);
}
@vertex fn sailVertex(v:Vertex)->View{
  var t=obj.extra.z;
  var pos=v.p;
  var axis=v.n.xyz;
  if(v.coat.w<0.){
    t-=v.coat.w;
    pos.y+=.021*sin(t*1.42);
  }else{
    let k=i32(v.coat.w+.5);
    let berth=textureLoad(table,vec2i(k,0),0);
    let delta=textureLoad(table,vec2i(k,1),0).xyz;
    t+=delta.x;
    let angle=obj.extra.z*delta.z+delta.x;
    let c=cos(angle);let s=.52*sin(angle);
    let drift=delta.y*turn(vec2f(sin(angle),.52*c),-berth.w);
    let yaw=berth.w+select(0.,atan2(s,c),delta.y>.1);
    let heel=select(0.,.041+.036*delta.z*delta.y*length(vec2f(s,c)),delta.y>.1)+.033*sin(t*1.07);
    let trim=.018*cos(t*1.34);
    let at=berth.xy+drift;
    pos=orient(pos,yaw,heel,trim)+vec3f(at.x,.033*sin(t*1.62)+.023*sin(t*2.71),at.y);
    axis=orient(axis,yaw,heel,trim);
  }
  if(obj.params.x==86.){
    pos.y=-abs(pos.y);
    pos+=vec3f(.072,0.,.093)*sin(1.732*t+.732*pos.x+3.121*pos.z)*max(-pos.y,.2);
  }
  return View(project(pos),pos,v.uv,v.coat,vec4f(axis,0.),v.hinge);
}
@fragment fn reflections(i:View)->@location(0) vec4f{
  let d=i.p-frame.eyeTime.xyz;
  let water=frame.eyeTime.xz-d.xz*frame.eyeTime.y/d.y;
  let chop=sin(water.x*2.71+water.y*6.37-1.428*obj.extra.z)+
    .72*cos(water.x*1.023+water.y*14.448+2.546*obj.extra.z);
  if(i.coat.r<.001){
    let edge=abs(i.uv.y-.5);
    let curl=1.-smoothstep(.038,.174,abs(edge-.408+.037*chop));
    let stern=(1.-smoothstep(.05,.322,i.uv.x))*(1.-smoothstep(.037,.381,edge));
    let foam=max(curl*(1.-i.uv.x),stern)*(.267+.152*chop);
    return vec4f(ink(hourTint(vec3f(.926,.934,.871))),max(0.,foam));
  }
  let alpha=.297*(1.-smoothstep(1.,12.,-i.p.y))*(1.+.41*chop);
  let c=hourTint(i.coat.rgb);
  return vec4f(ink(c),alpha);
}
fn face(axis:vec3f,v:vec3f)->vec3f{return normalize(select(axis,-axis,dot(axis,v)<0.));}
@fragment fn sails(i:View)->@location(0) vec4f{
  if(i.p.y< -.013){discard;}
  let d=i.p-frame.eyeTime.xyz;
  let v=-normalize(d);
  let n=face(i.axis.xyz,v);
  let sun=mix(vec3f(1.,.941,.829),vec3f(1.127,.79,.48),obj.extra.x)*hourSun();
  let incidence=dot(n,frame.dir.xyz);
  let through=mix(max(0.,incidence),abs(incidence),smoothstep(1.72,4.528,i.p.y)*.562);
  var color=i.coat.rgb*(vec3f(.691,.736,.812)+(.116+.681*through)*sun);
  color+=sun*.227*pow(max(0.,dot(reflect(-v,n),frame.dir.xyz)),42.);
  color*=.728+.317*smoothstep(-.06,.52,i.p.y);
  let air=hourAir(mix(vec3f(.834,.91,.992),vec3f(.932,.854,.791),obj.extra.x),vec3f(d.x,0.,d.z));
  return linear(mix(hourTint(color),air,min(.391,length(d)*.00078)));
}

@vertex fn landVertex(v:Vertex)->View{
  return View(project(v.p),v.p,v.uv,v.coat,v.n,v.hinge);
}
${gymViewWGSL}
fn paletteAt(id:i32,uv:vec2f)->vec4f{return textureSample(palette,repeating,uv,id);}
${enamelWGSL}
fn facing(p:vec3f,a:vec2f,b:vec2f,top:f32)->f32{
  let sun=frame.dir.xyz;
  let lo=(a-p.xz)/sun.xz;
  let hi=(b-p.xz)/sun.xz;
  let start=min(lo,hi);
  let end=max(lo,hi);
  let gap=max(max(start.x,start.y),.01);
  let limit=min(min(end.x,end.y),(top-p.y)/sun.y);
  return smoothstep(-.094,.338,limit-gap);
}
// The share of a surface that shines by itself after dark.
var<private> shine:f32=0.;
fn pane(n:vec3f,v:vec3f,q:vec2f,at:vec3f)->vec3f{
  let f=abs(fract(q)-.5);
  let bar=smoothstep(.442,.489,max(f.x,f.y));
  let blue=mix(vec3f(.199,.226,.238),vec3f(.49,.574,.642),saturate(reflect(-v,n).y+.214));
  shine=(1.-bar)*hourNight();
  return mix(hourPane(blue,floor(q)+floor(at.xz*.021),fract(q.y)),vec3f(.204,.194,.166),bar);
}
fn terrace(i:View,id:i32,n:vec3f,v:vec3f,dist:f32)->vec3f{
  let p=i.p;let q=i.uv;
  var col=i.coat.rgb;
  let coord=(p.xz+vec2f(25.,0.))/vec2f(160.,76.);
  let shadows=textureSampleLevel(survey,clamped,coord,0.);
  let cutout=(id>=72&&id<=75)||(id>=40&&id<=43);
  if(cutout){
    let cut=textureSampleBias(palette,repeating,q,id,-.48);
    if(cut.a<.334){discard;}
    col*=cut.rgb/cut.a;
  }else if(id>=30&&id<=32){
    if(enamelMask(i.coat.w,q)<.5){discard;}
  }else if(id>=200&&id<=207){
    let grime=scan(p.xz*.431,vec2f(1.,0.));
    if(id==207){
      let turf=col*vec3f(.559,.633,.386)*(.371+.829*grime);
      let soil=vec3f(.257,.198,.114)*(.544+.718*grime);
      let stone=vec3f(.767,.718,.625)*(.699+.387*grime);
      let cover=select(shadows.a,1.,p.x<71.39||p.x>134.97||p.z>75.98);
      col=mix(mix(stone,soil,smoothstep(.09,.39,cover)),turf,smoothstep(.54,.927,cover));
    }else if(id==206){
      let m=fract(q);
      col*=.886+.211*grime;
      if(m.x>.162&&m.x<.91&&m.y>.28&&m.y<.831){col=vec3f(.26,.31,.32);}
    }else{
      let joint=abs(fract(mat2x2f(.997,-.017,.017,.997)*p.xz/1.817)-.5);
      col*=vec3f(.847,.816,.763)*(.676+.486*grime)*(1.-.153*smoothstep(.491,.498,max(joint.x,joint.y)));
    }
  }else if(id==11){
    let u=vec2f(q.x*2.,p.y*.318);
    let grain=scan(u,vec2f(2.,0.)).r;
    let stripe=scan(u.yx*vec2f(.681,2.32),vec2f(0.)).g;
    col=vec3f(.35,.29,.229)*(.072+grain*.931+stripe*.688);
  }else if(id==18||id==19||(id<= -13&&id>= -15)||id== -1){
    col=pane(n,v,q,p);
  }else if(id<0||id==46){
    let weather=scan(vec2f(p.x+p.z,p.y)*.242,vec2f(1.,0.)).g;
    if(id== -33||id== -34||id== -41){col*=vec3f(.626,.411,.319);}
    if(id== -36||id== -9||id==46){col*=vec3f(.843,.824,.796);}
    col*=.717+.427*weather;
  }
  let late=obj.extra.x;
  let edge=abs(coord-.5);
  let inside=1.-smoothstep(.492,.5,max(edge.x,edge.y));
  var sh=mix(1.,mix(shadows.r,shadows.g,late),inside);
  let ao=1.-(1.-shadows.b)*(.738*inside);
  let direct=max(select(0.,.45,cutout),dot(n,frame.dir.xyz));
  if(p.y<7.7&&p.z>0.){
    let old=facing(p,vec2f(-8.,57.),vec2f(28.,79.),19.8);
    let lounge=facing(p,vec2f(26.17,39.84),vec2f(69.55,54.33),8.493);
    let wing=facing(p,vec2f(32.41,51.663),vec2f(63.64,68.),19.11);
    let roof=facing(p,vec2f(20.567,7.967),vec2f(32.125,13.89),8.173);
    sh*=1.-.87*max(max(old,lounge),max(wing,roof));
    if(id==207&&p.x<126.){sh*=.676+.324*smoothstep(.388,.804,scan(p.xz*.087,vec2f(1.,0.)).g);}
    sh*=.581+.419*smoothstep(.066,.516,scan(p.xz*.189,vec2f(2.,0.)).r);
  }
  let sun=mix(vec3f(.787,.671,.527),vec3f(.994,.626,.375),late);
  let air=mix(vec3f(.661,.693,.759),vec3f(.611,.598,.579),late);
  col*=(air*(.852+.134*n.y)+sun*sh*direct)*ao;
  col+=mix(vec3f(.024,.035,.052),vec3f(.047,.035,.025),late)+
    sun*.117*pow(max(0.,dot(reflect(-v,n),frame.dir.xyz)),54.)*sh;
  return mix(col*1.117,mix(vec3f(.749,.832,.931),vec3f(.878,.792,.676),late),min(.616,.00149*dist));
}
fn pigment(uv:vec2f)->vec3f{return scan(uv,vec2f(1.,0.))-.592;}
fn paving(at:vec2f,dust:vec3f,size:f32)->vec3f{
  let f=abs(fract(at/size)-.5);
  let joint=1.-smoothstep(.001,.015,.5-max(f.x,f.y));
  return (1.+.486*dust-.249*joint)*vec3f(.757,.734,.676);
}
fn landscape(p:vec3f,grit:vec3f)->vec3f{
  let park=abs(p.x+48.+.0114*(p.z-22.)+max(23.-p.z,0.)*.181);
  var drive=abs(p.z-81.168-.018*(p.x+104.));
  if(p.x< -148.){drive=select(abs(length(p.xz-vec2f(-148.,68.))-11.92),abs(p.x+159.73),p.z<68.);}
  let road=min(max(park,9.-p.z),max(drive,29.-p.z));
  let asphalt=vec3f(.374,.374,.38)*(1.+grit*.531);
  if(road<4.11){
    return mix(asphalt,vec3f(.956,.761,.411),1.-smoothstep(.034,.127,abs(road-.125)));
  }
  if(p.z>6.&&p.z<11.5&&abs(p.x+48.)<7.9){return asphalt;}
  if(road<5.96||(p.x> -53.&&p.x< -36.&&p.z>6.&&p.z<93.)){return paving(p.xz,grit,1.627);}
  if(p.z<1.4&&p.x> -134.&&p.x< -61.){
    let shore=abs(p.z+20.4-.242*(p.x+72.6));
    let service=select(abs(p.z+10.9-.824*(p.x+99.2))*.773,abs(p.z+6.-.017*(p.x+91.)),p.x> -91.);
    let walk=select(abs(p.z+11.5-.812*(p.x+93.8))*.776,abs(p.z+9.88-.026*(p.x+90.)),p.x> -90.);
    if(shore<2.08){return asphalt*vec3f(1.19,1.151,1.148);}
    if(service<2.33){return asphalt;}
    if(walk<1.13&&p.x> -111.){return paving(p.xz,grit,2.323);}
    if(abs(p.z-.63)<1.102&&p.x> -86.3){return paving(p.xz,grit,1.69);}
  }
  if(p.z< -24.&&p.y<1.21){return vec3f(.378,.361,.297)*(1.+grit*.641);}
  if(p.z>32.&&p.z<81.&&p.x> -154.&&p.x< -64.&&p.y<11.11){return paving(p.xz,grit,1.556);}
  if(abs(p.z-4.79-.017*(p.x+86.3))<1.15&&p.x> -146.){return paving(p.xz,grit,2.81);}
  let moss=paletteAt(0,p.xz*.274).rgb;
  let turf=mix(vec3f(.462,.542,.271),moss*vec3f(.69,.778,.536),.672);
  return turf*(.811+grit*.667);
}
fn parkStreet(i:View,k:i32,normal:vec3f,v:vec3f,dist:f32)->vec3f{
  let pos=i.p;
  let p=localPoint(pos);
  if(within(p)||pos.y< -.035){discard;}
  let st=i.uv;
  var n=normal;
  var rgb=i.coat.rgb;
  let u=select(vec2f(dot(pos.xz,vec2f(n.z,-n.x)),pos.y),pos.xz,abs(n.y)>.72);
  let grain=pigment(u*.421);
  if(k==207){
    rgb=landscape(pos,grain);
  }else if(k==200||k== -9||k== -10){
    rgb=paving(p.xz,grain,1.216);
  }else if(k==202||k== -3||k== -36){
    let lines=abs(fract(u/vec2f(2.441,1.216))-.5);
    let seam=smoothstep(.492,.499,max(lines.x,lines.y));
    rgb*=1.+grain*.537-.148*seam;
    rgb*=1.+.324*pigment(u*vec2f(4.219,.243));
  }else if(k==214){
    let wall=vec2f(select(p.x,p.z,p.x< -50.419),p.y);
    var t=wall/vec2f(1.211,.483);
    let lime=pigment(wall*vec2f(.841,1.03));
    t.x+=fract(floor(t.y)*.5);
    let edge=(.5-abs(fract(t)-.5))*vec2f(1.211,.483);
    let seam=1.-smoothstep(.0025,.008,min(edge.x,edge.y));
    let stone=sin(dot(floor(t),vec2f(11.347,17.23)));
    let streak=pigment(wall*vec2f(.711,.08)).b;
    let damp=smoothstep(.23,1.71,p.y+streak*.737);
    rgb*=1.+.704*lime+.059*stone-.224*seam+.561*streak;
    rgb*=mix(vec3f(.563,.613,.439),vec3f(.952,.972,.963),damp);
    rgb*=.843+.157*smoothstep(.016,.061,abs(fract(wall.x/3.177)-.5));
  }else if(k==215){
    var l=st*2.-1.;
    l.x+=.179*l.y;
    let t=atan2(l.x,l.y+.001);
    let r=.824+.217*cos(3.*t)+.091*cos(7.*t)+.035*sin(t*22.);
    if(length(l)>r){discard;}
    rgb*=1.+.079*l.y+.061*(1.-smoothstep(.016,.071,abs(l.x)))+.69*grain;
  }else if(k==216){
    rgb*=1.+.253*cos(pos.y*331.);
  }else if(k==217){
    let width=fwidth(st.y);
    let timber=paletteAt(44,st*vec2f(1.,.098)).rgb;
    let seams=(1.-smoothstep(.012,.033+.46*width,abs(fract(st.y+.5)-.5)))*
      (1.-smoothstep(.131,.914,width));
    rgb*=timber*(.913+.42*pigment(st*vec2f(.5,.034)).r-.253*seams);
  }else if(k==203){
    rgb*=1.+1.79*(scan(p.xz*1.868,vec2f(3.,0.))-.592);
  }else if(k==204){
    let q=fract(st);
    if(q.x>.26&&q.x<.763&&q.y>.221&&q.y<.823){rgb=pane(n,v,q*vec2f(4.,3.),pos);}
    else{rgb*=1.+grain*.433;}
  }else if(k==205||k==18||k==19||k== -1||(k<= -13&&k>= -15)){
    rgb=pane(n,v,st,pos);
  }else if(k==218){
    shine=hourNight();rgb=mix(rgb,vec3f(1.3,1.17,.9),shine);
  }else if(k==212){
    return vec3f(.994,.969,.901);
  }else if(k== -38){
    let along=normalize(vec3f(n.z,0.,-n.x)+vec3f(.000001));
    let q=vec2f(dot(pos,along),dot(pos,cross(n,along)))/vec2f(.226,.331);
    let aa=fwidth(q);
    let lap=(1.-smoothstep(.031,.18,fract(q.y)))*(1.-smoothstep(.32,.84,aa.y));
    let ridge=1.-smoothstep(.21,.91,aa.x);
    rgb*=vec3f(.424,.46,.481)*(1.+grain*.597-.189*lap-.066*ridge*cos(q.x*6.2831));
    n=normalize(n+.324*ridge*sin(q.x*6.2831)*along);
  }else if(k==13){
    rgb*=vec3f(.469,.483,.559)*(1.+grain*.482);
  }else if(k==7||k== -41){
    rgb*=paletteAt(7,u*.464).rgb*vec3f(.953,.864,.799);
  }else if(k==11){
    rgb*=1.+pigment(st*vec2f(.71,.61)).r*1.47;
  }
  let late=obj.extra.x;
  let shadow=textureSampleLevel(survey,clamped,(pos.xz+vec2f(218.,56.))/vec2f(216.,184.),0.);
  var exposed=select(shadow.g,shadow.r,frame.dir.x>0.)*hourSun();
  var ambient=1.-.53*(1.-shadow.b);
  if(pos.z> -42.&&pos.y<24.54){
    let hall=facing(pos,vec2f(-151.6,6.),vec2f(-62.3,39.12),26.12);
    let left=facing(pos,vec2f(-152.,38.81),vec2f(-116.02,68.67),37.31);
    let right=facing(pos,vec2f(-90.38,39.32),vec2f(-62.3,55.42),26.42);
    let south=facing(pos,vec2f(-113.47,93.86),vec2f(-73.5,111.81),32.76);
    let side=facing(pos,vec2f(-43.09,12.08),vec2f(-10.21,67.5),23.62);
    exposed*=1.-.863*max(side,max(max(hall,south),max(left,right)));
    if(p.z>32.42&&p.z<67.38&&p.x> -11.18&&p.x<17.53&&p.y<11.){
      let cover=1.-smoothstep(36.6,40.68,p.z);
      let west=1.-smoothstep(-9.312,-6.924,p.x);
      let east=smoothstep(7.533,11.628,p.x-max(0.,p.z-42.83));
      let canopy=select(8.16,3.823,p.y<3.823);
      let projected=p.xz+frame.dir.xz*((canopy-p.y)/frame.dir.y);
      let under=step(p.y,canopy)*(1.-smoothstep(38.19,38.52,projected.y))*
        (1.-smoothstep(10.86,11.19,abs(projected.x-.82)));
      ambient*=1.-.282*max(cover,.641*max(west,east));
      exposed*=1.-.887*under;
    }
  }
  if(p.z>21.&&p.z<69.59&&p.x< -42.284&&p.x> -51.7&&p.y<5.381){
    exposed*=.153+.847*smoothstep(3.32,5.39,p.y);
    ambient*=.848+.152*smoothstep(.611,4.22,p.y);
  }
  let sky=mix(vec3f(.674,.711,.777),vec3f(.627,.628,.63),late);
  let solar=mix(vec3f(.836,.73,.57),vec3f(1.038,.685,.409),late);
  let own=rgb;
  let lamps=shadow.a*(1.-smoothstep(2.5,8.5,pos.y-3.))*(.62+.38*abs(n.y));
  rgb*=sky*(.886+.111*n.y)*ambient+.857*solar*exposed*saturate(dot(n,frame.dir.xyz));
  rgb+=vec3f(.034,.043,.057)*ambient;
  rgb+=solar*exposed*.142*pow(max(0.,dot(reflect(-v,n),frame.dir.xyz)),52.);
  rgb*=1.132;
  rgb=min(rgb,vec3f(.821))+.179*(1.-exp(min(vec3f(0.),(.821-rgb)/.179)));
  return haze(mix(hourSurface(rgb,own,lamps),own,shine),dist,-v);
}
@fragment fn grounds(i:View)->@location(0) vec4f{
  let k=i32(floor(i.coat.w+.5));
  let v=normalize(frame.eyeTime.xyz-i.p);
  let n=face(i.axis.xyz,v);
  let dist=distance(frame.eyeTime.xyz,i.p);
  if(obj.params.x==83.){return linear(parkStreet(i,k,n,v,dist));}
  return linear(terrace(i,k,n,v,dist));
}
`;
