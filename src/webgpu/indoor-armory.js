// Red Gym — matches redgym-material.js, including its room-space
// lighting, finish codes, six parallax-corrected probes and glazing.
import {bool,wgslFn} from 'three/tsl';
import {roomInputs,roomMath,live,pair,probeLight,masonry} from './indoor-shared.js';

export const armoryProbe=`
${roomMath}
${probeLight}
// A software rasterizer handles explicit mip selection much better than
// general anisotropic gradients. Preserve the continuous derivatives over
// tile edges. Adjacent wood strips must not bleed into the surface samples.
fn grain(map:texture_2d<f32>,mapSampler:sampler,uv:vec2f,dxIn:vec2f,dyIn:vec2f,software:bool)->vec3f{
  var dx=dxIn;
  var dy=dyIn;
  if(software){
    let size=vec2f(textureDimensions(map,0));
    dx*=size;
    dy*=size;
    let radius=max(dot(dx,dx),dot(dy,dy));
    return textureSampleLevel(map,mapSampler,uv,max(.0,.5*log2(max(radius,.0001))-.143)).rgb;
  }else{
    return textureSampleGrad(map,mapSampler,uv,dx,dy).rgb;
  }
}

fn sampleSpecimen(q:vec2f,cell:vec2f,software:bool,specimens:texture_2d<f32>,specimensSampler:sampler)->vec3f{
  let d=vec2f(.25,.5);
  let coord=(cell+vec2f(.0078125)+fract(q)*.984375)*d;
  return grain(specimens,specimensSampler,coord,dpdx(q)*d*.984375,dpdy(q)*d*.984375,software);
}

fn weave(q:vec2f,cell:vec2f,software:bool,specimens:texture_2d<f32>,
  specimensSampler:sampler)->vec3f{return sampleSpecimen(q,cell,software,specimens,
  specimensSampler)*1.68874;}
// Reserve the grain of the printed paper and metallic flake for hardware
// rendering. Retain the larger-scale wood and masonry on software.
fn textile(q:vec2f,cell:vec2f,software:bool,specimens:texture_2d<f32>,specimensSampler:sampler)->vec3f{
  if(software){
    return vec3f(1.);
  }else{
    return weave(q,cell,software,specimens,specimensSampler);
  }
}
// Parallax-corrected reflection volumes for both levels of the headhouse,
// the first gallery, the MSC and the remaining gallery. Keep centres aligned
// with the six Embree probes in tests/redgym-bake.mjs.
fn reflection(p:vec3f,ray:vec3f,level:f32,probes:texture_2d<f32>,probesSampler:sampler)->vec3f{
  var center=vec3f(-5.437,1.62,-4.534);var lo=vec3f(-9.31,0.,-7.12);var hi=vec3f(.99,4.52,-1.047);
  var tile=vec2f(0.);
  if(p.z< -7.778&&p.y>4.03){
    if(p.x>3.38&&p.z> -27.828&&p.z< -17.96){
      tile=vec2f(1.);
      center=vec3f(8.681,6.273,-22.894);
      lo=vec3f(3.38,4.74,-27.66);hi=vec3f(14.4,10.6,-18.);
    }else if(p.z> -18.056){
      tile.y=1.;
      center=vec3f(.35,6.296,-15.196);
      lo=vec3f(-3.46,4.74,-18.06);hi=vec3f(3.406,8.66,-7.78);
    }else{
      tile=vec2f(2.,1.);
      center=vec3f(.081,6.281,-33.158);
      lo=vec3f(-3.48,4.74,-43.19);hi=vec3f(3.42,15.04,-18.04);
    }
  }else if(p.x>.994){
    tile.x=1.;
    center=vec3f(6.434,3.983,-4.047);
    lo=vec3f(.99,1.8,-7.08);hi=vec3f(8.108,9.79,-1.047);
  }else if(p.y>4.693){
    tile.x=2.;
    center=vec3f(-1.74,6.34,-4.681);
    lo=vec3f(-4.19,4.74,-7.08);hi=vec3f(.99,9.79,-1.047);
  }
  return hitProbe(p,ray,level,probes,probesSampler,center,lo,hi,tile);
}
`;

const glass=wgslFn(`
fn armoryGlass(point:vec3f,axis:vec3f,st:vec2f,tint:vec4f,eyePosition:vec3f,software:bool,specimens:texture_2d<f32>,
  specimensSampler:sampler,probes:texture_2d<f32>,probesSampler:sampler)->vec4f{
  let n=normalize(axis);
  let v=normalize(eyePosition-point);
  if(tint.r<.246){
    // Fine charcoal netting stretched over a curved chair frame. Blend
    // the weave to its measured area fraction beyond the adjacent table.
    let warp=st*vec2f(311.,392.);
    let strands=cos(warp.x*TAU)*cos(warp.y*TAU);
    let strength=1.-smoothstep(.115,.67,max(fwidth(warp.x),fwidth(warp.y)));
    let edge=pow(1.-clamp(abs(dot(n,v)),0.,1.),2.);
    return vec4f(tint.rgb*.61,.714+.184*edge+.116*strands*strength);
  }
  let r=reflect(-v,n);
  let grazing=pow(1.-abs(dot(v,n)),4.);
  let haze=sampleSpecimen(st*vec2f(.77,.68),vec2f(1,0),software,specimens,specimensSampler).r-.591;
  let smoked=1.-smoothstep(.436,.764,tint.g);
  var transom=1.-smoothstep(.036,.167,abs(point.z+27.658));
  transom*=smoothstep(3.359,3.568,point.x);
  let art=smoothstep(.844,.918,tint.r);
  let env=reflection(point,r,.916+smoked*.387,probes,probesSampler);
  var c=film(env*vec3f(.918,1.,1.085)*(1.174-.611*smoked));
  c+=vec3f(.095,.123,.149)*(.451+haze);
  var alpha=(.172+.406*grazing+haze*.058+.345*smoked)*(1.-.456*art);
  c*=1.-transom*.389;
  alpha=mix(alpha,.631+.21*grazing,transom);
  return vec4f(c*mix(vec3f(1.),tint.rgb,.264),alpha);
}
${armoryProbe}
`);

const solid=wgslFn(`
fn armorySolid(point:vec3f,axis:vec3f,st:vec2f,tint:vec4f,chart:vec2f,eyePosition:vec3f,late:f32,
  seconds:f32,compact:bool,
  software:bool,specimens:texture_2d<f32>,specimensSampler:sampler,probes:texture_2d<f32>,
  probesSampler:sampler,baked:texture_2d<f32>,bakedSampler:sampler,glazing:texture_2d<f32>,
  glazingSampler:sampler,paintings:texture_2d<f32>,paintingsSampler:sampler,wool:texture_2d<f32>,
  woolSampler:sampler)->vec4f{
  let code=i32(tint.a*255.+.5);
  if(code>=23&&code<=27){
    return vec4f(film(emission(code,point,axis,st,tint,eyePosition,paintings,paintingsSampler)),1.);
  }
  var n=normalize(axis);
  let v=normalize(eyePosition-point);
  if(dot(v,n)<0.){n=-n;}
  let mat=surface(code,tint.rgb,n,point,st,late,seconds,compact,software,specimens,specimensSampler,
    paintings,paintingsSampler,wool,woolSampler);
  if(!compact){
    n=embossed(point,n,mat.relief);
  }
  let ambient=square(textureSample(baked,bakedSampler,chart).rgb)*6.5;
  let daylight=square(textureSample(glazing,glazingSampler,chart).rgb);
  let skylight=sat(daylight.z*2.727);
  let solar=mix(daylight.x,daylight.y,late);
  let stair=smoothstep(-8.166,-7.058,point.z);
  let gallery=1.-smoothstep(-18.523,-17.329,point.z);
  let dusk=late*skylight;
  var white=mix(vec3f(.933,1.019,1.142),vec3f(.837,.986,1.256),stair);
  white=mix(white,vec3f(.973,1.,1.038),skylight);
  white*=mix(vec3f(1.),vec3f(.692,.614,.546),dusk);
  let sun=mix(vec3f(4.78,4.45,3.82),vec3f(4.546,3.115,1.847),late);
  let direct=solar*sun;
  let exposure=1.111-stair*.291+gallery*.062;
  var light=(ambient*white+direct)*exposure*(.989-late*(.034+.056*gallery));
  // Luminous clerestories and the old screens reflect the pale daylight
  // outside even on the shaded side of the window reveals.
  if((code==5||code==15)&&point.y>6.817&&abs(point.x)>13.4){
    light+=vec3f(.113,.164,.262)*skylight*(1.-late*.427);
  }
  let pigment=mix(square(mat.base),square(mat.base)*mat.base,.157);
  var rgb=pigment*max(light,vec3f(.009))*(1.-mat.metal*.478);
  let nv=sat(dot(n,v));
  let fresnel=pow(1.-nv,4.);
  if(mat.polish>.02||fresnel>.426){
    let ray=reflect(-v,n);
    let mip=clamp(.46+6.3*mat.rough,1.,4.);
    var env=reflection(point,ray,mip,probes,probesSampler)*vec3f(.956,.991,1.071);
    env*=mix(vec3f(1.),vec3f(.934,.798,.671),late);
    let strength=mat.polish+fresnel*(1.-mat.rough)*.331;
    var shine=env*strength*mix(vec3f(1.),mat.base,mat.metal);
    if(!compact){
      shine+=gloss(ray,code,mat.rough,point)*.269;
    }
    let occlusion=smoothstep(.056,1.372,luma(light));
    rgb+=shine*(.251+.749*occlusion);
  }
  var color=film(rgb);
  let lum=luma(color);
  color=mix(vec3f(lum),color,1.-.052*stair-.029*gallery);
  color*=1.-(.197+.089*stair)*(1.-smoothstep(.069,.583,lum));
  return vec4f(color,1.);
}
${armoryProbe}
${masonry}

fn finger(p:vec2f,phase:f32,len:f32,width:f32,blur:f32)->f32{
  let u=vec2f(sin(phase),cos(phase));
  let delta=p-u*clamp(dot(p,u),-.087,len);
  return 1.-smoothstep(width,width+blur,length(delta));
}

fn clockFace(p:vec2f,late:f32,seconds:f32,paintings:texture_2d<f32>,paintingsSampler:sampler)->vec3f{
  let at=vec2f(1850.,1108.)+vec2f(120.,-120.)*p;
  var c=textureSample(paintings,paintingsSampler,at/2048.).rgb;
  let minute=seconds/60.+mix(20.,10.,late);
  let hr=mix(10.,16.,late)+minute/60.;
  let blur=clamp(length(fwidth(p))*.521,.008,.058);
  let h=finger(p,hr*TAU/12.,.509,.034,blur);
  let m=finger(p,minute*TAU/60.,.693,.017,blur);
  let s=finger(p,floor(seconds)*TAU/60.,.741,.007,blur);
  c=mix(c,vec3f(.112,.109,.107),max(h,m));
  return mix(c,vec3f(.724,.171,.074),s*.923);
}

fn brickwork(a:vec2f,cIn:vec3f,code:i32,point:vec3f,software:bool,specimens:texture_2d<f32>,
  specimensSampler:sampler)->Surface{
  var c=cIn;
  let painted=code==5;
  let w=vec2f(.216,.0746);
  var unit=a/w;
  var arc=0.;
  // Put the joints through the centres of the two round-headed openings.
  if(code==38&&point.y>2.17&&point.y<4.631){
    let front=point.z> -3.;
    let q=point.xy+vec2f(select(1.714,5.712,front),-2.173);
    let radius=select(1.253,2.314,front);
    let radial=length(q)-radius;
    if(abs(radial-.067)<.081&&
    (abs(point.z+2.)<.437||abs(point.z+7.425)<.434)){
      let t=atan2(max(.0001,q.y),q.x)/TAU;
      let sector=select(49.,93.,front);
      unit=vec2f(radial/.189+.193,t*(sector*2.));
      arc=1.;
    }
  }
  let span=fwidth(unit);
  if(arc<.5){unit.x+=.5*period(floor(unit.y),2.);}
  let fx=joint(unit.x,.018,span.x);let fy=joint(unit.y,.049,span.y);
  let jointLine=max(fx,fy);
  let face=hash12(floor(unit))-.5;
  let wash=weave(a*vec2f(.837,.992),vec2f(1,0),software,specimens,specimensSampler);
  let patina=weave(a.yx*vec2f(.183,.239)+.415,vec2f(1,0),software,specimens,specimensSampler);
  let coarse=patina.g-1.;
  let pore=wash.g-1.;
  let variation=face*(1.-smoothstep(.55,1.74,span.y));
  c*=1.+pore*(select(.353,.174,painted))+coarse*.189;
  c*=1.+variation*(select(.165,.079,painted));
  if(painted){c*=vec3f(1.006,1.014,1.024);}
  else {c*=vec3f(1.016,1.028,1.076);}
  let filled=select(0.,.287*smoothstep(-8.15,-7.33,point.z),painted);
  c*=mix(vec3f(1.),select(vec3f(.845,.819,.793),vec3f(.884,.873,.86),painted),jointLine*(1.-filled));
  let shoulder=max(joint(unit.x,.032,span.x),joint(unit.y,.082,span.y));
  var relief=(pore*.471+coarse*.301+variation*.522)*.00132;
  relief-=(jointLine*.548+shoulder*.452)*(select(.00207,.00121,painted));
  return Surface(c,relief,.827,.009,0.);
}

fn timber(a:vec2f,cIn:vec3f,n:vec3f,code:i32,point:vec3f,compact:bool,software:bool,specimens:texture_2d<f32>,
  specimensSampler:sampler)->Surface{
  var c=cIn;
  let floorboard=code==19&&n.y>.921;
  let casing=code==12||code==29;
  var polish=select(.036,.066,casing);
  var rough=select(.365,.239,casing);
  var depth=0.;
  // Orient long-grain and cross-grain independently of UV unwraps. Strip
  // boards change length, oxidation and grain offset in adjacent courses.
  var q=select(a,a.yx,code==2||code==29);
  if(floorboard){q=select(point.xz,point.zx,point.z< -7.781);}
  // Mill the grain along each rail or stile. Vary sheets between
  // parallel planes without cutting diagonally across a vertical panel.
  let plane=step(vec3f(.999),abs(n));
  let sheet=hash12(vec2f(floor(dot(point,plane)*411.+.5),f32(code)));
  q+=vec2f(3.807,2.143)*sheet;
  let dx=dpdx(q);let dy=dpdy(q);
  if(floorboard||code==13){
    let board=select(.0645,.143,code==13);
    let limit=abs(dx)+abs(dy);
    let plank=floor(q.y/board);
    let seed=hash12(vec2f(plank,.719));
    let len=select(mix(1.179,2.282,seed),4.672,code==13);
    let along=q.x/len+seed*3.981;
    let part=hash12(vec2f(floor(along),plank));
    let edge=joint(q.y/board,.012,limit.y/board);
    let end=joint(along,.00068,limit.x/len);
    let line=max(edge,end);
    let wear=(seed-.5)*.124+(part-.5)*.148;
    q+=vec2f(seed,part)*5.649;
    depth-=line*.000923;
    c*=1.-.417*line+wear;
    if(floorboard){
      c*=vec3f(.996,1.085,1.192);
      rough=.224+.114*seed;
      polish=.065-.019*part;
    }else{
      c*=vec3f(.918,.924,.935);
      rough=.736;
      polish=.012;
    }
  }else{
    // Stair treads are cut across the direction of travel.
    if(n.y>.967&&point.x>.8&&point.x<5.244&&point.z> -7.112){q=q.yx;}
    if(n.y<.921&&code==19){c*=.661;}
    if(code==28){c*=vec3f(.99,1.079,1.041);}
  }
  let scale=select(select(vec2f(.705,1.93),vec2f(.446,1.488),floorboard),vec2f(.289,.486),code==13);
  let tile=select(vec2f(0),vec2f(2,1),code==28||floorboard||code==13);
  let s=scale*vec2f(.25,.5)*.984375;
  let uv=(tile+.0078125+fract(q*scale)*.984375)*vec2f(.25,.5);
  let coarse=grain(specimens,specimensSampler,uv,dx*s,dy*s,software)*1.69;
  var pores=coarse.r-1.;
  if(!compact&&!software){
    let fine=sampleSpecimen(a*vec2f(1.74,4.821),vec2f(2,1),software,specimens,specimensSampler).r-.59;
    pores+=fine*.512;
  }
  let amount=select(select(select(.798,.743,casing),1.132,floorboard),.632,code==13);
  c*=1.+vec3f(.949,1.,1.034)*amount*pores;
  // Stain remains in the hairline pores underneath the varnish.
  c*=vec3f(.987,1.032,1.088);
  depth+=pores*(select(.000334,.000198,casing));
  return Surface(c,depth,rough,polish,0.);
}

fn carpet(p:vec2f,cIn:vec3f,point:vec3f,software:bool,specimens:texture_2d<f32>,specimensSampler:sampler,
  wool:texture_2d<f32>,woolSampler:sampler)->Surface{
  var c=cIn;
  let q=p/.6096;
  let tile=floor(q);
  let dx=dpdx(q);let dy=dpdy(q);
  let turn=period(tile.x+tile.y,2.);
  let variation=hash12(tile);
  let seam=panel(q,vec2f(1.));
  let wear=variation-.5;
  let u=mix(q,q.yx,turn);
  let fiber=grain(wool,woolSampler,u+vec2f(variation,wear*1.819),mix(dx,dx.yx,turn),mix(dy,dy.yx,turn),software);
  var dye=fiber*vec3f(1.728,1.919,2.202);
  var stripe=(turn-.5)*.103;
  if(point.x<3.376){
    // The west reading bay has a more linear fine taupe weave.
    let bars=sampleSpecimen(p.yx*vec2f(.88,3.169),vec2f(2,1),software,specimens,specimensSampler).r-.592;
    dye*=vec3f(1.073,1.001,1.05)*(1.+1.047*bars);
    stripe*=.327;
  }
  let fleck=(dye.r-1.)*.001296;
  c*=dye*vec3f(.969,.937,.854);
  c*=1.-.125*seam+.103*wear+stripe;
  return Surface(c,fleck-seam*.000863,.944,.007,0.);
}

fn surface(code:i32,cIn:vec3f,n:vec3f,point:vec3f,st:vec2f,late:f32,seconds:f32,compact:bool,software:bool,
  specimens:texture_2d<f32>,specimensSampler:sampler,paintings:texture_2d<f32>,paintingsSampler:sampler,
  wool:texture_2d<f32>,woolSampler:sampler)->Surface{
  var c=cIn;
  let a=wall(point,n);
  if(code==5||code==38||code==4){return brickwork(a,c,code,point,software,specimens,specimensSampler);}
  if(code==1||code==2||code==12||code==13||code==19||code==28||code==29){
    return timber(a,c,n,code,point,compact,software,specimens,specimensSampler);
  }
  if(code==6){return carpet(a,c,point,software,specimens,specimensSampler,wool,woolSampler);}
  var relief=0.;var rough=.749;var polish=.016;var metal=0.;
  if(code==3||code==9||code==16||code==18||code==30||code==34){
    let grit=textile(st*vec2f(2.1,4.3),vec2f(1,1),software,specimens,specimensSampler).r-1.;
    c*=1.+.373*grit;
    relief=grit*.000121;
    if(code==30){
      // Paired 30 mm handmade rivet heads down each of the rolled
      // arch members. Filter the silhouette before it becomes subpixel.
      let span=.154;
      let p=vec2f(abs(st.x)-.083,fract(st.y/span+.51)*span-.5*span);
      let d=length(p);
      let visibility=1.-smoothstep(.009,.071,length(fwidth(st)));
      let bolt=(1.-smoothstep(.012,.018,d))*visibility;
      let lip=(1.-smoothstep(.017,.022,d))*visibility;
      relief+=bolt*.0098;
      c*=1.-.376*lip+bolt*(.349+.178*p.y/.018);
    }
    if(code==34||code==30){
      let paint=textile(a*.825,vec2f(1,0),software,specimens,specimensSampler).r-1.;
      c*=1.+.15*paint;
      rough=.421;polish=.083;metal=.248;
    }else{
      rough=select(select(select(.318,.493,code==16),.232,code==9),.212,code==3);
      polish=select(select(.31,.346,code==9),.093,code==16);
      metal=select(.79,.319,code==16);
    }
  }else if(code==14||code==20||code==40){
    if(code==40){c=clockFace(st,late,seconds,paintings,paintingsSampler);}
    else{c=textureSample(paintings,paintingsSampler,st).rgb;}
    let pulp=textile(a*4.4,vec2f(1,0),software,specimens,specimensSampler).b-1.;
    c*=.997+.147*pulp;
    relief=pulp*.000081;
    polish=select(.011,.058,code==40);
    rough=select(.817,.261,code==40);
  }else if(code==36){
    let reed=cos(a.x*412.)*(1.-smoothstep(.005,.017,fwidth(a.x)));
    c*=1.+.079*reed;
    relief=reed*.000101;
    rough=.352;polish=.172;
  }else if(code==35){
    let u=(select(a.y,a.x,abs(n.y)>.63))/.031;
    let fin=joint(u,.145,fwidth(u));
    c*=1.-.303*fin;
    relief=-.00131*fin;
    rough=.523;polish=.041;
  }else if(code==11||code==32||code==7||code==31||code==39){
    var v=weave(a*vec2f(4.661,3.862),vec2f(1,0),software,specimens,specimensSampler).g-1.;
    if(code==7){
      v=weave(a*vec2f(2.84,2.183),vec2f(1,1),software,specimens,specimensSampler).r-1.;
      rough=.472;polish=.049;
    }
    if(code==31){
      let rib=joint(a.x/.0195,.149,fwidth(a.x)/.0195);
      c*=1.-.32*rib;
      relief-=.001255*rib;
    }
    if(code==11){
      v*=.592;
      if(c.r<.315){
        rough=.523;polish=.037;
      }
    }
    if(code==32&&point.y>8.45){v*=.519;}
    c*=1.+.691*v;
    relief+=v*.000969;
  }else if(code==8||code==15||code==0){
    let v=textile(a*1.121,vec2f(1,0),software,specimens,specimensSampler).g-1.;
    c*=1.+(select(.46,.218,code==0))*v;
    relief=v*.000722;
  }else if(code==17||code==37||code==10){
    let v=textile(a*.748,vec2f(1,1),software,specimens,specimensSampler).r-1.;
    c*=1.+v*.207;
    // Dormant screen, vitreous enamel and painted metal.
    let screen=code==17&&c.g<.105;
    relief=select(v*.000163,0.,screen);
    rough=select(select(.328,.467,code==10),.172,screen);
    polish=select(select(.051,.037,code==10),.062,screen);
  }else if(code==33){
    // A 21 mm anti-slip inlay covers only a fraction of a pixel when
    // descending the far flight. Bring its colour towards the underlying
    // oak by that coverage so it won't flicker as each nosing passes.
    if(point.z> -7.081&&n.y>.921){
      let cover=.021/max(.021,fwidth(point.x));
      c=mix(vec3f(.646,.451,.291),c,.184+.816*cover);
    }
    relief=.000318*(textile(a*1.79,vec2f(1,0),software,specimens,specimensSampler).r-1.);
    polish=.028;rough=.684;
  }
  return Surface(c,relief,rough,polish,metal);
}

fn emission(code:i32,point:vec3f,axis:vec3f,st:vec2f,tint:vec4f,eyePosition:vec3f,paintings:texture_2d<f32>,
  paintingsSampler:sampler)->vec3f{
  if(code==26||code==27){
    let face=textureSample(paintings,paintingsSampler,st).rgb;
    return square(face)*(select(.96,1.267,code==26));
  }
  let c=square(tint.rgb);
  if(code==24){
    let n=normalize(axis);
    let f=abs(dot(n,normalize(eyePosition-point)));
    return c*(.813+.943*f-.237*n.y);
  }
  return c*(select(1.97,3.72,code==23));
}
// A slender reflection of the late sky or the small opal pendant on
// varnished slats survives below the resolution of the panoramic probe.
fn gloss(d:vec3f,code:i32,rough:f32,point:vec3f)->vec3f{
  if(code!=19||d.y<.056){return vec3f(0.);}
  var c=vec3f(0.);
  let y=point.y;
  var z=point.z;
  let first=z> -7.773;
  var loc=vec3f(-.22,7.686,-12.863);
  if(first){
    if(y<.5){
      loc=select(vec3f(-1.804,3.671,-4.795),vec3f(-5.624,3.667,-4.073),point.x< -3.63);
    }else if(y<3.9){
      loc=vec3f(6.655,7.703,-4.966);
    }else{
      loc=vec3f(-1.694,8.029,-4.188);
    }
  }else{
    if(z< -17.65){return c;}
    let q=point.z+d.z*((loc.y-y)/d.y);
    loc.z=select(select(-16.214,-12.863,q> -14.591),-9.378,q> -11.017);
  }
  let h=(loc.y-y)/d.y;
  if(h>0.&&h<12.){
    let q=point.xz+h*d.xz-loc.xz;
    let blur=.182+.118*rough*h;
    let shine=exp2(-2.3*dot(q,q)/(blur*blur));
    c+=vec3f(1.33,.918,.612)*shine*min(1.,3.2/h);
  }
  if(y>2.2&&d.z>.12&&first){
    let p=point.xy+d.xy*((-1.13-point.z)/d.z);
    let a=vec2f(p.x-7.112,max(0.,p.y-6.621));
    let b=vec2f(p.x-2.824,max(0.,p.y-8.081));
    let east=(1.-smoothstep(.841,1.21,length(a)))*smoothstep(4.91,5.38,p.y);
    let west=(1.-smoothstep(.841,1.21,length(b)))*smoothstep(6.41,6.84,p.y);
    c+=vec3f(.351,.412,.513)*max(east,west);
  }
  return c;
}
`);

export function armorySurface(src){
  const {u,point,axis,st,tint,chart,eyePosition,compact}=roomInputs(src,true);
  const software=bool(!!src.defines.REDGYM_SOFTWARE);
  if(src.transparent)return glass(point,axis,st,tint,eyePosition,software,...pair(u.specimens),...pair(u.probes))
  return solid(point,axis,st,tint,chart,eyePosition,live(u.late),live(u.seconds),compact,
    software,...pair(u.specimens),...pair(u.probes),...pair(u.baked),
    ...pair(u.glazing),...pair(u.paintings),...pair(u.wool))
}
