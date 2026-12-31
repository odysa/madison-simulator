// In the Red Gym, intersect each sightline with nearby buildings and the
// surveyed crown profiles. Only distant panes run this fragment program.
import {bool,wgslFn} from 'three/tsl';
import {armoryProbe} from './indoor-armory.js';
import {live,pair,skyPair,roomInputs,roomMaterial,optionalAtlas} from './indoor-shared.js';

const office=wgslFn(`
fn windowOffice(point:vec3f,axis:vec3f,eyePosition:vec3f,basis:vec2f,late:f32,seconds:f32,software:bool,
  specimens:texture_2d<f32>,specimensSampler:sampler,probes:texture_2d<f32>,probesSampler:sampler,
  skyEnabled:bool,skyDome:texture_2d<f32>,skyDomeSampler:sampler,treesEnabled:bool,canopy:texture_2d<f32>,
  canopySampler:sampler,twigsEnabled:bool,sprays:texture_2d_array<f32>,spraysSampler:sampler)->vec4f{
  let eye=eyePosition;
  let n=normalize(axis);
  let d=normalize(point-eye);
  let sun=mix(vec3f(.654203,.601815,.458079),vec3f(-.863976,.275637,.421389),late);
  let footprint=max(length(dpdx(d)),length(dpdy(d)));
  var c=campus(eye,d,footprint,sun,point,basis,late,seconds,skyEnabled,skyDome,skyDomeSampler,
    treesEnabled,canopy,canopySampler,twigsEnabled,sprays,spraysSampler);
  let edge=pow(1.-abs(dot(d,n)),4.);
  let r=reflection(point,reflect(d,n),1.09,probes,probesSampler);
  // The old sash diffuses the very bright window edges. The thin grime
  // lies on the glass itself and stays fixed when the visitor turns.
  let scratch=sampleSpecimen((point.yz+point.xy)*.67,vec2f(1,0),software,specimens,specimensSampler).r-.592;
  let scatter=vec3f(.074,.092,.117)*(.834+.529*scratch);
  c=mix(c,r,.076+.284*edge)+scatter;
  return vec4f(film(c),1.);
}
${armoryProbe}
fn beyond(direction:vec3f,sun:vec3f,basis:vec2f,late:f32,seconds:f32,skyEnabled:bool,skyDome:texture_2d<f32>,
  skyDomeSampler:sampler)->vec3f{
  let d=vec3f(dot(direction.xz,vec2f(basis.x,-basis.y)),direction.y,
  dot(direction.xz,basis.yx));
  let bright=sat(dot(d,sun));
  let halo=pow(bright,27.);
  let up=max(0.,d.y);
  var sky:vec3f;
  if(skyEnabled){
    let u=mix(.247748,-.0781684,late)+atan2(d.x,-d.z)/TAU;
    let v=atan2(up*mix(1.469,.7159,late),max(.0001,length(d.xz)))*.63661977;
    let drift=.0043*sin(seconds*.0048)*(1.-smoothstep(.48,.941,bright));
    sky=textureSampleLevel(skyDome,skyDomeSampler,vec2f(u+drift,v),.71).rgb;
  }else{
    sky=mix(vec3f(.832,.863,.89),vec3f(.325,.603,.857),smoothstep(.04,.72,up));
  }
  let rim=1.-smoothstep(.0,.348,up);
  sky*=mix(vec3f(.943,1.,1.04),vec3f(1.04,1.012,.938),late);
  sky=mix(sky,vec3f(.991,.799,.611),rim*.345*late);
  sky+=halo*mix(vec3f(.214,.163,.113),vec3f(.346,.192,.141),late);
  if(d.y<0.){
    sky=mix(vec3f(.329,.475,.542),sky,smoothstep(-.044,.011,d.y));
  }
  return square(sky)*mix(2.38,1.938,late);
}
// The six broad groups of conference rooms across the Pyle Center court.
// The paired windows are set into the buff patterned masonry. The painted
// glazing bars are kept distinct from the cream masonry around each group.
fn conference(p:vec2f,pixel:f32,late:f32)->vec3f{
  let y=p.y+.18;
  let w=(61.48-14.47)/6.;
  let unit=(-p.x-14.47)/w;
  let u=fract(unit)-.5;
  let x=(u-floor(u/.281+.5)*.281)*w;
  let buff=vec3f(.798,.743,.616);
  let lintel=vec3f(.895,.855,.764);
  let sky=smoothstep(2.,13.,y);
  let lit=late*smoothstep(4.7,5.3,y);
  let daylight=mix(vec3f(.923,1.047,1.182),vec3f(1.283,.937,.662),lit);
  var c=buff;
  if(p.x< -14.47&&(y>13.675||(y>5.431&&y<6.301))){c=lintel;}
  if(y>14.44){c=vec3f(.554,.562,.51);}
  let band=smoothstep(5.882,5.914,y)*(1.-smoothstep(6.125,6.16,y));
  c*=1.-.183*band;
  let low=select(6.301,1.071,y<5.987);
  let high=select(13.675,5.431,low<2.);
  var edge=min(.112*w-abs(x),.393*w-abs(u*w));
  edge=min(edge,min(y-low,high-y));
  if(edge>0.&&p.x< -14.47){
    let cell=vec2f(unit*3.,(y-low)*3./(high-low));
    let split=min(min(abs(x),abs(fract(cell.y+.5)-.5)*(high-low)/3.),abs(y-12.378));
    let variation=hash12(floor(cell));
    let shadow=1.-smoothstep(.019,.237,high-y);
    let fret=1.-smoothstep(.013,.038+pixel*.428,split);
    var glass=mix(vec3f(.264,.328,.364),vec3f(.573,.686,.764),sky);
    glass*=.811+.296*variation;
    glass*=1.-.161*shadow;
    c=mix(glass,vec3f(.224,.212,.198),fret);
    c=mix(lintel*.791,c,smoothstep(.027,.094+pixel*.428,edge));
  }
  // The west-facing bays are in shadow before noon.
  return square(c*daylight)*(.824+.758*sky+lit*.652);
}

fn south(p:vec2f,late:f32)->vec3f{
  // The Langdon elevation of Memorial Library and the western return
  // glimpse just beyond the stair tower. Narrow pale stone fins and a
  // parapet interrupt the banding above the street level.
  let strip=fract((p.x-2.654)/2.319);
  let row=fract((p.y-3.112)/3.521);
  var c=vec3f(.783,.759,.674);
  if(p.y>3.1&&p.y<24.7){
    let left=max(.0,strip-.153);
    let fin=.5-abs(strip-.5);
    let glass=smoothstep(.201,.247,fin)*smoothstep(.181,.232,row)*(1.-smoothstep(.837,.883,row));
    var pane=mix(vec3f(.262,.367,.414),vec3f(.579,.683,.748),smoothstep(.7,20.,p.y));
    pane*=.796+.253*hash12(floor(p*vec2f(.431,.284)));
    c=mix(c,pane,glass);
    c*=1.-.191*(1.-smoothstep(.0,.087,left));
  }
  return square(c)*mix(vec3f(1.323,1.485,1.642),vec3f(1.176,.999,.879),late);
}

fn unionEast(p:vec2f,late:f32)->vec3f{
  // Memorial Union beyond the west windows. Only the upper floors and
  // cornice are visible from the floor of the drill hall.
  let cell=(p-vec2f(-53.178,3.697))/vec2f(3.816,4.103);
  let center=abs(fract(cell)-.5);
  let edge=vec2f(.171,.344)-center;
  let recess=smoothstep(.016,.046,min(edge.x,edge.y));
  let inner=smoothstep(.002,.018,center.x)*smoothstep(.002,.015,center.y);
  let cut=mix(vec3f(.729,.618,.529),vec3f(.867,.799,.695),smoothstep(15.7,16.,p.y));
  let glass=vec3f(.277,.331,.371)*(.938+.325*hash12(floor(cell)));
  var c=mix(cut,mix(cut*.693,glass,inner),recess);
  if(p.y>18.19){c=cut*(.864+.111*cos(p.y*17.2));}
  return square(c)*mix(vec3f(2.161,2.131,1.991),vec3f(.932,.829,.847),late);
}
// At the east windows the nearest tree is only a metre beyond the glass.
// Resolve individual sprays with the same authored leaves as the outdoor
// model. Two intersecting layers share the crown outline but their finer
// detail moves at different depths. The distant trees only use the atlas.
fn spray(p:vec2f,family:f32,lod:f32,lean:f32,sprays:texture_2d_array<f32>,spraysSampler:sampler)->vec4f{
  let cell=floor(p);
  let v=fract(p)-.5;
  let variety=hash12(cell+family);
  let dx=(variety-.5)*1.81+lean;
  let x=normalize(vec2f(1.,dx));
  let q=vec2f(dot(v,x),dot(v,vec2f(-x.y,x.x)));
  var clip=1.-smoothstep(.437,.5,max(abs(v.x),abs(v.y)));
  clip*=1.-smoothstep(.446,.488,max(abs(q.x),abs(q.y)));
  let id=family+floor(variety*3.);
  return textureSampleLevel(sprays,spraysSampler,q+.5,i32(id),lod)*clip;
}

fn leafEdge(p:vec2f,tangent:vec2f,pixel:f32,atlas:vec3f,sprays:texture_2d_array<f32>,spraysSampler:sampler)->vec4f{
  let family=select(select(61.,64.,atlas.y<4.5),67.,atlas.y<2.5);
  let sharp=f32(textureDimensions(sprays,0).x)*pixel;
  let lod=clamp(log2(max(.81,sharp*.69))-.33,0.,6.);
  let lean=clamp(-.086*p.x,-.46,.46);
  let a=spray(p*.688,family,lod,lean,sprays,spraysSampler);
  var q=(p-.69*tangent)*.567;
  q=vec2f(.816*q.x+.578*q.y,.816*q.y-.578*q.x);
  let b=spray(q+.517,family,max(0.,lod-.271),lean,sprays,spraysSampler);
  return a+(1.-a.a)*b;
}
// Recover the premultiplied colour of a single crown at the measured tree.
// Each sightline has its own intersection, so a building and the branches
// in front of it move apart when walking past a window.
fn tree(c:vec3f,eye:vec3f,ray:vec3f,footprint:f32,column:vec4f,atlas:vec3f,late:f32,seconds:f32,
  canopy:texture_2d<f32>,canopySampler:sampler,twigsEnabled:bool,sprays:texture_2d_array<f32>,
  spraysSampler:sampler)->vec3f{
  let delta=column.xy-eye.xz;
  let dist=length(delta);
  let right=vec2f(-delta.y,delta.x)/max(.01,dist);
  let t=dist*dist/max(.0001,dot(ray.xz,delta));
  if(t>96.){return c;}
  var q=vec2f(.5+t*dot(ray.xz,right)/(2.*atlas.z),(eye.y+t*ray.y-column.z)/(column.w-column.z));
  let margin=.5-max(abs(q.x-.5),abs(q.y-.5));
  if(margin<.001){return c;}
  let windShift=.0029*sin(seconds*.891+column.y+q.y*5.721);
  q.x+=windShift*q.y;
  let pad=smoothstep(.001,.026,margin);
  let texels=f32(textureDimensions(canopy,0).y)/8.;
  let lod=clamp(log2(max(.783,texels*footprint*t/(column.w-column.z)))-.496,0.,2.67);
  let uv=(clamp(q,vec2f(.012,.008),vec2f(.988,.992))+atlas.xy)*vec2f(.0625,.125);
  let image=textureSampleLevel(canopy,canopySampler,uv,lod);
  var tone=image.rgb/max(image.a,.041);
  var coverage=image.a;
  if(twigsEnabled){
    let pixel=footprint*t;
    if(pixel<.123&&coverage>.033){
      let crown=smoothstep(.028,.217,max(tone.r,tone.g)-tone.b);
      let seed=hash12(column.xy);
      let space=(q-.5)*vec2f(2.*atlas.z,column.w-column.z);
      let tangent=vec2f(dot(right,ray.xz),ray.y);
      let sprig=leafEdge(space+seed,tangent,pixel,atlas,sprays,spraysSampler);
      let feature=(1.-smoothstep(.057,.123,pixel))*crown;
      let holes=smoothstep(.036,.759,sprig.a);
      let shape=coverage*(.416+.647*holes)+.289*(holes-.433);
      coverage=mix(coverage,shape,feature);
      let leaf=sprig.rgb/max(sprig.a,.048);
      let illumination=clamp((luma(tone)+.093)*1.812,.4,1.24);
      let local=mix(tone*.775,leaf*illumination,holes*.794);
      tone=mix(tone,local,feature);
    }
  }
  tone=mix(tone,vec3f(luma(tone)),.073);
  tone*=.968+q.y*.229;
  var sun=square(tone)*mix(2.678,2.134,late);
  sun+=mix(vec3f(.079,.096,.107),vec3f(.091,.061,.038),late);
  return mix(c,sun,pad*smoothstep(.143,.649,coverage));
}

fn campus(eye:vec3f,ray:vec3f,footprint:f32,sun:vec3f,point:vec3f,basis:vec2f,late:f32,seconds:f32,skyEnabled:bool,
  skyDome:texture_2d<f32>,skyDomeSampler:sampler,treesEnabled:bool,canopy:texture_2d<f32>,
  canopySampler:sampler,twigsEnabled:bool,sprays:texture_2d_array<f32>,spraysSampler:sampler)->vec3f{
  var c=beyond(ray,sun,basis,late,seconds,skyEnabled,skyDome,skyDomeSampler);
  if(point.x>14.22&&point.z< -7.78){
    let x=max(ray.x,.0001);
    let roof=point+ray*((43.-point.x)/x);
    if(roof.y<18.14&&roof.z> -58.&&roof.z< -5.87){
      let join=1.-smoothstep(.023,.076,abs(fract(roof.z/.934)-.5));
      c=vec3f(.739,.708,.596)*(.914-.143*join);
      if(roof.y>18.012){c*=.71;}
    }
    let p=point+ray*((31.55-.00745*(point.z+14.47)-point.x)/max(.0001,x+.00745*ray.z));
    if(p.y<14.42&&p.z> -61.48&&p.z<2.91){
      c=conference(p.zy,footprint*length(eye-p),late);
    }
    if(treesEnabled){
      c=tree(c,eye,ray,footprint,vec4f(24.41,-35.56,-.54,7.97),vec3f(6.,1.,5.62),late,seconds,canopy,
        canopySampler,twigsEnabled,sprays,spraysSampler);
      c=tree(c,eye,ray,footprint,vec4f(24.96,-26.56,-.43,10.16),vec3f(6.,5.,6.07),late,seconds,canopy,
        canopySampler,twigsEnabled,sprays,spraysSampler);
      c=tree(c,eye,ray,footprint,vec4f(15.37,-44.71,-1.01,17.52),vec3f(6.,4.,9.48),late,seconds,canopy,
        canopySampler,twigsEnabled,sprays,spraysSampler);
      c=tree(c,eye,ray,footprint,vec4f(15.75,-20.71,-.72,16.84),vec3f(14.,4.,9.81),late,seconds,canopy,
        canopySampler,twigsEnabled,sprays,spraysSampler);
    }
  }else if(point.x< -14.22){
    let u=point+ray*((-59.93-point.x)/min(-.0001,ray.x));
    if(u.y<20.54&&u.z> -62.8&&u.z< -9.2){c=unionEast(u.zy,late);}
    let stair=point+ray*((-21.-point.x)/min(-.0001,ray.x));
    if(stair.y<9.48&&stair.z> -41.2&&stair.z< -27.1){c=vec3f(.536,.241,.142);}
  }else if(point.z> -7.08){
    let p=point+ray*((38.88-point.z)/max(.0001,ray.z));
    if(p.y<25.913&&p.x> -2.22&&p.x<80.){c=south(p.xy,late);}
    else if(p.y<.2){c=vec3f(.646,.682,.623);}
    if(treesEnabled){
      c=tree(c,eye,ray,footprint,vec4f(-6.46,28.65,-1.5,10.6),vec3f(12.,2.,6.49),late,seconds,canopy,
        canopySampler,twigsEnabled,sprays,spraysSampler);
      c=tree(c,eye,ray,footprint,vec4f(29.05,16.58,-1.57,12.77),vec3f(12.,2.,6.26),late,seconds,canopy,
        canopySampler,twigsEnabled,sprays,spraysSampler);
      c=tree(c,eye,ray,footprint,vec4f(7.55,16.72,-1.63,14.19),vec3f(4.,4.,8.09),late,seconds,canopy,
        canopySampler,twigsEnabled,sprays,spraysSampler);
      c=tree(c,eye,ray,footprint,vec4f(-6.38,9.04,-1.25,8.2),vec3f(4.,6.,4.89),late,seconds,canopy,
        canopySampler,twigsEnabled,sprays,spraysSampler);
    }
  }else{
    if(treesEnabled){
      c=tree(c,eye,ray,footprint,vec4f(7.8,-73.79,-1.67,14.61),vec3f(8.,1.,9.24),late,seconds,canopy,
        canopySampler,twigsEnabled,sprays,spraysSampler);
      c=tree(c,eye,ray,footprint,vec4f(0.,-74.57,-1.25,13.98),vec3f(8.,3.,6.73),late,seconds,canopy,
        canopySampler,twigsEnabled,sprays,spraysSampler);
      c=tree(c,eye,ray,footprint,vec4f(-11.74,-63.68,-.17,22.55),vec3f(0.,6.,11.02),late,seconds,canopy,
        canopySampler,twigsEnabled,sprays,spraysSampler);
    }
  }
  return c;
}
`);
export function armoryOutlook(src){
  const m=roomMaterial(src);
  const {u,point,axis,eyePosition,basis}=roomInputs(src);
  const {REDGYM_SKY,REDGYM_TREES,REDGYM_TWIGS}=src.defines;
  m.fragmentNode=office(point,axis,eyePosition,basis,live(u.late),live(u.seconds),bool(false),
    ...pair(u.specimens),...pair(u.probes),
    bool(!!REDGYM_SKY),...skyPair(REDGYM_SKY?u.skyDome:u.specimens),
    bool(!!REDGYM_TREES),...skyPair(REDGYM_TREES?u.canopy:u.specimens),
    bool(!!REDGYM_TWIGS),...optionalAtlas(u.sprays));
  return m
}
