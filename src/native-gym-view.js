import {roomProbeWGSL} from './native-indoor.js';
import {angle,origin,floor} from './redgym-plan.js';

// Parallax from the drill hall windows. All intersection distances are
// in the building's local metres, including the placement of tree trunks.
export const gymViewWGSL=`
@group(1) @binding(9) var roomProbe:texture_2d<f32>;
${roomProbeWGSL}
fn gymHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
fn gymSky(direction:vec3f)->vec3f{
  let basis=vec2f(cos(${angle}),sin(${angle}));
  let d=vec3f(dot(direction.xz,vec2f(basis.x,-basis.y)),direction.y,dot(direction.xz,basis.yx));
  let late=obj.extra.x;
  let bright=saturate(dot(d,mix(vec3f(.654203,.601815,.458079),vec3f(-.863976,.275637,.421389),late)));
  let up=max(0.,d.y);
  var sky=mix(vec3f(.832,.863,.89),vec3f(.325,.603,.857),smoothstep(.04,.72,up));
  if(obj.extra.y>.5){
    let u=mix(.247748,-.0781684,late)+atan2(d.x,-d.z)*.159154943;
    let v=atan2(up*mix(1.469,.7159,late),max(.0001,length(d.xz)))*.63661977;
    let drift=.0043*sin(obj.extra.z*.0048)*(1.-smoothstep(.48,.941,bright));
    sky=textureSampleLevel(panorama,repeating,vec2f(u+drift,clamp(v,.001,.999)),.71).rgb;
  }
  sky*=mix(vec3f(.943,1.,1.04),vec3f(1.04,1.012,.938),late);
  sky=mix(sky,vec3f(.991,.799,.611),(1.-smoothstep(0.,.348,up))*.345*late);
  sky+=pow(bright,27.)*mix(vec3f(.214,.163,.113),vec3f(.346,.192,.141),late);
  if(d.y<0.){sky=mix(vec3f(.329,.475,.542),sky,smoothstep(-.044,.011,d.y));}
  return sky*sky*mix(2.38,1.938,late);
}
fn conference(p:vec2f,pixel:f32)->vec3f{
  let y=p.y+.18;
  let w=(61.48-14.47)/6.;
  let unit=(-p.x-14.47)/w;
  let u=fract(unit)-.5;
  let x=(u-floor(u/.281+.5)*.281)*w;
  let lintel=vec3f(.895,.855,.764);
  let sky=smoothstep(2.,13.,y);
  let lit=obj.extra.x*smoothstep(4.7,5.3,y);
  let day=mix(vec3f(.923,1.047,1.182),vec3f(1.283,.937,.662),lit);
  var c=vec3f(.798,.743,.616);
  if(p.x< -14.47&&(y>13.675||(y>5.431&&y<6.301))){c=lintel;}
  if(y>14.44){c=vec3f(.554,.562,.51);}
  c*=1.-.183*smoothstep(5.882,5.914,y)*(1.-smoothstep(6.125,6.16,y));
  let low=select(6.301,1.071,y<5.987);
  let high=select(13.675,5.431,low<2.);
  let edge=min(min(.112*w-abs(x),.393*w-abs(u*w)),min(y-low,high-y));
  if(edge>0.&&p.x< -14.47){
    let cell=vec2f(unit*3.,(y-low)*3./(high-low));
    let split=min(min(abs(x),abs(fract(cell.y+.5)-.5)*(high-low)/3.),abs(y-12.378));
    let shadow=1.-smoothstep(.019,.237,high-y);
    let fret=1.-smoothstep(.013,.038+pixel*.428,split);
    var glass=mix(vec3f(.264,.328,.364),vec3f(.573,.686,.764),sky);
    glass*=(.811+.296*gymHash(floor(cell)))*(1.-.161*shadow);
    c=mix(glass,vec3f(.224,.212,.198),fret);
    c=mix(lintel*.791,c,smoothstep(.027,.094+pixel*.428,edge));
  }
  c*=day;
  return c*c*(.824+.758*sky+lit*.652);
}
fn south(p:vec2f)->vec3f{
  let strip=fract((p.x-2.654)/2.319);
  let row=fract((p.y-3.112)/3.521);
  var c=vec3f(.783,.759,.674);
  if(p.y>3.1&&p.y<24.7){
    let fin=.5-abs(strip-.5);
    let glass=smoothstep(.201,.247,fin)*smoothstep(.181,.232,row)*(1.-smoothstep(.837,.883,row));
    var paneColor=mix(vec3f(.262,.367,.414),vec3f(.579,.683,.748),smoothstep(.7,20.,p.y));
    paneColor*=.796+.253*gymHash(floor(p*vec2f(.431,.284)));
    c=mix(c,paneColor,glass)*(1.-.191*(1.-smoothstep(.0,.087,max(0.,strip-.153))));
  }
  return c*c*mix(vec3f(1.323,1.485,1.642),vec3f(1.176,.999,.879),obj.extra.x);
}
fn unionEast(p:vec2f)->vec3f{
  let cell=(p-vec2f(-53.178,3.697))/vec2f(3.816,4.103);
  let center=abs(fract(cell)-.5);
  let edge=vec2f(.171,.344)-center;
  let recess=smoothstep(.016,.046,min(edge.x,edge.y));
  let inner=smoothstep(.002,.018,center.x)*smoothstep(.002,.015,center.y);
  let cut=mix(vec3f(.729,.618,.529),vec3f(.867,.799,.695),smoothstep(15.7,16.,p.y));
  let glass=vec3f(.277,.331,.371)*(.938+.325*gymHash(floor(cell)));
  var c=mix(cut,mix(cut*.693,glass,inner),recess);
  if(p.y>18.19){c=cut*(.864+.111*cos(p.y*17.2));}
  return c*c*mix(vec3f(2.161,2.131,1.991),vec3f(.932,.829,.847),obj.extra.x);
}
fn spray(p:vec2f,family:f32,lod:f32,lean:f32)->vec4f{
  let v=fract(p)-.5;
  let variety=gymHash(floor(p)+family);
  let x=normalize(vec2f(1.,(variety-.5)*1.81+lean));
  let q=vec2f(dot(v,x),dot(v,vec2f(-x.y,x.x)));
  let clip=(1.-smoothstep(.437,.5,max(abs(v.x),abs(v.y))))*
    (1.-smoothstep(.446,.488,max(abs(q.x),abs(q.y))));
  return textureSampleLevel(palette,clamped,q+.5,i32(family+floor(variety*3.)),lod)*clip;
}
fn leafEdge(p:vec2f,tangent:vec2f,pixel:f32,atlas:vec3f)->vec4f{
  let family=select(select(61.,64.,atlas.y<4.5),67.,atlas.y<2.5);
  let sharp=f32(textureDimensions(palette,0).x)*pixel;
  let lod=clamp(log2(max(.81,sharp*.69))-.33,0.,6.);
  let lean=clamp(-.086*p.x,-.46,.46);
  let a=spray(p*.688,family,lod,lean);
  let q=(p-.69*tangent)*.567;
  let b=spray(vec2f(.816*q.x+.578*q.y,.816*q.y-.578*q.x)+.517,family,max(0.,lod-.271),lean);
  return a+(1.-a.a)*b;
}
fn tree(c:vec3f,eye:vec3f,ray:vec3f,footprint:f32,column:vec4f,atlas:vec3f)->vec3f{
  let delta=column.xy-eye.xz;
  let right=vec2f(-delta.y,delta.x)/max(.01,length(delta));
  let t=dot(delta,delta)/max(.0001,dot(ray.xz,delta));
  if(t>96.||textureDimensions(survey).x<=1u){return c;}
  var q=vec2f(.5+t*dot(ray.xz,right)/(2.*atlas.z),(eye.y+t*ray.y-column.z)/(column.w-column.z));
  let margin=.5-max(abs(q.x-.5),abs(q.y-.5));
  if(margin<.001){return c;}
  q.x+=.0029*sin(obj.extra.z*.891+column.y+q.y*5.721)*q.y;
  let pad=smoothstep(.001,.026,margin);
  let texels=f32(textureDimensions(survey).y)/8.;
  let lod=clamp(log2(max(.783,texels*footprint*t/(column.w-column.z)))-.496,0.,2.67);
  let uv=(clamp(q,vec2f(.012,.008),vec2f(.988,.992))+atlas.xy)*vec2f(.0625,.125);
  let image=textureSampleLevel(survey,clamped,uv,lod);
  var tone=image.rgb/max(image.a,.041);
  var coverage=image.a;
  let pixel=footprint*t;
  let weights=vec3f(.234,.704,.062);
  if(pixel<.123&&coverage>.033&&textureNumLayers(palette)>69u){
    let crown=smoothstep(.028,.217,max(tone.r,tone.g)-tone.b);
    let space=(q-.5)*vec2f(2.*atlas.z,column.w-column.z);
    let tangent=vec2f(dot(right,ray.xz),ray.y);
    let sprig=leafEdge(space+gymHash(column.xy),tangent,pixel,atlas);
    let feature=(1.-smoothstep(.057,.123,pixel))*crown;
    let holes=smoothstep(.036,.759,sprig.a);
    coverage=mix(coverage,coverage*(.416+.647*holes)+.289*(holes-.433),feature);
    let leafTone=sprig.rgb/max(sprig.a,.048);
    let illumination=clamp((dot(weights,tone)+.093)*1.812,.4,1.24);
    tone=mix(tone,mix(tone*.775,leafTone*illumination,holes*.794),feature);
  }
  tone=mix(tone,vec3f(dot(weights,tone)),.073)*(.968+q.y*.229);
  let sun=tone*tone*mix(2.678,2.134,obj.extra.x)+mix(vec3f(.079,.096,.107),vec3f(.091,.061,.038),obj.extra.x);
  return mix(c,sun,pad*smoothstep(.143,.649,coverage));
}
fn campus(point:vec3f,eye:vec3f,ray:vec3f,footprint:f32)->vec3f{
  var c=gymSky(ray);
  if(point.x>14.22&&point.z< -7.78){
    let x=max(ray.x,.0001);
    let roof=point+ray*((43.-point.x)/x);
    if(roof.y<18.14&&roof.z> -58.&&roof.z< -5.87){
      let joint=1.-smoothstep(.023,.076,abs(fract(roof.z/.934)-.5));
      c=vec3f(.739,.708,.596)*(.914-.143*joint);
      if(roof.y>18.012){c*=.71;}
    }
    let p=point+ray*((31.55-.00745*(point.z+14.47)-point.x)/max(.0001,x+.00745*ray.z));
    if(p.y<14.42&&p.z> -61.48&&p.z<2.91){c=conference(p.zy,footprint*length(eye-p));}
    c=tree(c,eye,ray,footprint,vec4f(24.41,-35.56,-.54,7.97),vec3f(6.,1.,5.62));
    c=tree(c,eye,ray,footprint,vec4f(24.96,-26.56,-.43,10.16),vec3f(6.,5.,6.07));
    c=tree(c,eye,ray,footprint,vec4f(15.37,-44.71,-1.01,17.52),vec3f(6.,4.,9.48));
    c=tree(c,eye,ray,footprint,vec4f(15.75,-20.71,-.72,16.84),vec3f(14.,4.,9.81));
  }else if(point.x< -14.22){
    let west=point+ray*((-59.93-point.x)/min(-.0001,ray.x));
    if(west.y<20.54&&west.z> -62.8&&west.z< -9.2){c=unionEast(west.zy);}
    let stair=point+ray*((-21.-point.x)/min(-.0001,ray.x));
    if(stair.y<9.48&&stair.z> -41.2&&stair.z< -27.1){c=vec3f(.536,.241,.142);}
  }else if(point.z> -7.08){
    let p=point+ray*((38.88-point.z)/max(.0001,ray.z));
    if(p.y<25.913&&p.x> -2.22&&p.x<80.){c=south(p.xy);}
    else if(p.y<.2){c=vec3f(.646,.682,.623);}
    c=tree(c,eye,ray,footprint,vec4f(-6.46,28.65,-1.5,10.6),vec3f(12.,2.,6.49));
    c=tree(c,eye,ray,footprint,vec4f(29.05,16.58,-1.57,12.77),vec3f(12.,2.,6.26));
    c=tree(c,eye,ray,footprint,vec4f(7.55,16.72,-1.63,14.19),vec3f(4.,4.,8.09));
    c=tree(c,eye,ray,footprint,vec4f(-6.38,9.04,-1.25,8.2),vec3f(4.,6.,4.89));
  }else{
    c=tree(c,eye,ray,footprint,vec4f(7.8,-73.79,-1.67,14.61),vec3f(8.,1.,9.24));
    c=tree(c,eye,ray,footprint,vec4f(0.,-74.57,-1.25,13.98),vec3f(8.,3.,6.73));
    c=tree(c,eye,ray,footprint,vec4f(-11.74,-63.68,-.17,22.55),vec3f(0.,6.,11.02));
  }
  return c;
}
@fragment fn armoryWindows(i:View)->@location(0) vec4f{
  let p=frame.eyeTime.xyz-vec3f(${origin.x},${floor},${origin.z});
  let basis=vec2f(cos(${angle}),sin(${angle}));
  let eye=vec3f(dot(basis,p.xz),p.y,dot(vec2f(-basis.y,basis.x),p.xz));
  let n=normalize(i.axis.xyz);
  let d=normalize(i.p-eye);
  let footprint=max(length(dpdx(d)),length(dpdy(d)));
  let c=campus(i.p,eye,d,footprint);
  let edge=pow(1.-saturate(abs(dot(d,n))),4.);
  let r=roomReflection(0,i.p,reflect(d,n),1.09);
  let scratch=scan((i.p.yz+i.p.xy)*.67,vec2f(1.,0.)).r-.592;
  let scatter=vec3f(.074,.092,.117)*(.834+.529*scratch);
  return vec4f(mix(c,r,.076+.284*edge)+scatter,1.);
}
`;
