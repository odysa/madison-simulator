// Trees, shrubs and grasses share the original tiled geometry and measured
// texture fields from foliage.js. Hinged shoots collapse into their own
// leader as the projected leaves take over. Keep all distances in metres.
import {attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,float,instanceColor,mat4,mix,output,
  positionGeometry,positionLocal,positionWorld,referenceAttribute,sampler,texture,uv,varying,
  vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {DataArrayTexture,DataTexture,DoubleSide,LinearFilter,MeshBasicNodeMaterial} from 'three/webgpu';
import {shootSlope} from '../shoot.js';
import {fogged,snowOn} from './campus-climate.js';
import {litAt,probe} from './campus-daylight.js';
import {marineLight,noise} from './game-lake.js';
import {live} from './campus-uniforms.js';

// leaf-range.js. The paired branch and its projection use the same radius.
const radius=wgslFn(`
fn twigRadius(q:f32,zoom:f32,small:bool)->f32{
  let reach=select(2.+2.66*q,1.41+.744*q,small);
  return reach+min(11.6,max(0.,zoom-1.)*select(3.32,2.11,small))*select(1.,.38,q<.5);
}`);
const motion=wgslFn(`
fn windPose(position:vec3f,n:vec3f,st:vec2f,id:f32,hinge:vec3f,m:mat4x4f,instanced:bool,
    eye:vec3f,t:f32,q:f32,bare:f32,zoom:f32)->mat3x3f{
  let leafy=id>47.5&&id<69.5;
  // A zero-area primitive produces no fragments, even in the depth pass.
  if(leafy&&bare>.5){return mat3x3f(vec3f(0.),n,vec3f(.6,0.,zoom));}
  var pos=position;var normal=n;var rest=position;var anchor=position;
  let paired=id-floor(id+.5)>.125;
  if(instanced){
    let d=distance(m[3].xyz,eye);
    let r=select(11.+3.6*q,twigRadius(q,zoom,fract(id)>.3125),paired);
    let fade=1.-select(smoothstep(r-2.,r+2.,d),smoothstep(r-.481,r+1.897,d),paired);
    if(fade<.012){return mat3x3f(vec3f(0.),n,vec3f(.6,0.,zoom));}
    rest=mix(hinge,position,fade);
    pos=(m*vec4f(rest,1.)).xyz;
    let basis=mat3x3f(m[0].xyz,m[1].xyz,m[2].xyz);
    let s=vec3f(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
    normal=normalize(basis*(n/max(s,vec3f(.00001))));
    anchor=(m*vec4f(hinge,1.)).xyz;
    if(id>.5){
      let phase=dot(anchor,vec3f(4.71,2.65,6.1));
      let gust=(.64+.36*sin(dot(anchor.xz,vec2f(.832,.414))+t*1.51))*(.55+1.35*(.45+.55*gustWave(anchor,t)));
      let bend=sin(phase+t*4.29)+.41*sin(phase*.61-t*6.35);
      let flex=max(0.,(st.y-.043)*1.045);
      let twist=sin(phase*1.342+t*5.17)*(st.x-.5);
      let flutter=(bend*.0074+twist*.0091)*gust*flex*fade;
      pos+=normal*flutter;
      normal=normalize(normal+vec3f(-twist*8.,11.,-4.)*flutter);
    }
  }
  var flush=vec2f(.6,0.);
  if(leafy){
    flush.x=select(select(.72,.28+.62*st.y,id>60.5),clamp(.487+.31*rest.y+.48*rest.z,.17,.96),instanced);
    flush.y=.701*sin(dot(anchor,vec3f(.93,.63,1.104)))+.414*cos(dot(anchor,vec3f(1.22,-1.78,-.63)));
  }
  if(id<29.5||id>31.5){
    let phase=pos.x*.77+t*1.51+pos.z*.51;
    let sway=sin(phase)+.62*cos(pos.z*1.41+t*1.89);
    let blade=id>47.5&&id<60.5&&abs(fract(id)-.125)<.015;
    var wind=select(st.y,.165*max(0.,st.y-.043),blade);
    if(instanced){wind=saturate(rest.y*select(1.21,1.,paired));}
    let wave=.42+.58*gustWave(pos,t);
    pos+=vec3f(.042*sway+.038*wave,.016*sin(phase*1.59),.029*sway+.026*wave)*wind*(.52+1.28*wave);
    normal=normalize(normal+vec3f(sway*.095,0.,-sway*.075)*wave*wind);
  }
  return mat3x3f(pos,normal,vec3f(flush,zoom));
}
fn gustWave(p:vec3f,t:f32)->f32{
  let g=sin(dot(p.xz,vec2f(.048,.033))-t*.95);
  let h=sin(dot(p.xz,vec2f(-.027,.061))-t*.58+1.7);
  return smoothstep(-.55,.85,g*.65+h*.35);
}`,[radius]);

const pigment=wgslFn(`
fn plantSurface(delta:vec3f,n:vec3f,tint:vec3f,st:vec2f,id:f32,flush:vec3f,
    q:f32,year:vec4f,coverage:f32,palette:texture_2d_array<f32>,ps:sampler,woods:texture_2d<f32>,ws:sampler,
    shoots:texture_2d_array<f32>,ss:sampler,tissue:texture_2d_array<f32>,ts:sampler)->mat4x4f{
  let distant=id>29.5&&id<31.5;
  let spray=id>60.5&&id<69.5;
  let projected=spray&&fract(id+.0625)>.078125;
  let needle=id>35.15&&id<35.4;
  let pine=id>34.5&&id<35.15;
  let blade=id>47.5&&id<60.5;
  let layer=i32(floor(id+.5));
  let d=length(delta);
  let view=-delta/max(.0001,d);
  let lens=flush.z;
  let apparent=d/lens;
  // Differentiate a camera-relative coordinate for stable submillimetre
  // relief near the western shore. Use the upward Y convention of dFdy.
  let x=dpdx(delta);let y=-dpdy(delta);
  let u=dpdx(st);let v=-dpdy(st);
  let quadrant=floor(st.x*4.);
  let sub=vec2f(fract(st.x*4.),st.y);
  let treeUV=(vec2f(quadrant%2.,1.-floor(quadrant*.5))+sub)*.5;
  let tx=dpdx(treeUV);let ty=dpdy(treeUV);
  var sampleCol=vec4f(1.);
  if(distant){
    sampleCol=textureSampleGrad(woods,ws,treeUV,tx,ty);
    sampleCol.a*=1.-smoothstep(.942,1.,max(abs(sub.x-.5),abs(sub.y-.5))*2.);
  }else if(id>=.5&&!needle){
    let scale=select(1.,exp2(-.19),projected);
    sampleCol=textureSampleGrad(palette,ps,st,layer,u*scale,-v*scale);
  }
  var cut=select(select(.42,.446-.212*smoothstep(5.,56.,apparent),id>47.5),.33,distant);
  var normal=n;var thickness=.55;
  var optical=vec2f(.669,.491);
  let orient=sign(u.x*v.y-u.y*v.x);
  if(blade&&apparent<17.){
    let detail=textureSampleGrad(tissue,ts,st,layer-48,u,-v);
    let amount=1.-smoothstep(3.4,17.,apparent);
    normal=normalize(normal);
    let t=plantTangent(x*v.y-y*u.y,normal,orient);
    let b=plantTangent(y*u.x-x*v.x,normal,orient);
    let offset=(detail.rg-vec2f(.5))*2.;
    let z=sqrt(max(.157,1.-dot(offset,offset)));
    normal=normalize(normal*z+(t*offset.x+b*offset.y)*(.892*amount));
    optical=mix(optical,detail.ba,amount);
  }
  if(projected&&apparent<78.){
    let a=normalize(x*v.y-y*u.y);let b=normalize(y*u.x-x*v.x);
    let fade=1.-smoothstep(8.+lens*1.84,29.+lens*2.72,apparent);
    let detail=1.-smoothstep(33.,78.,apparent);
    let effect=textureSampleGrad(shoots,ss,st,layer-61,u,-v);
    let incline=a*(2.*effect.r-1.)+b*(2.*effect.g-1.);
    cut+=detail*.041+fade*.018;
    let surface=normalize(cross(x,y));
    let bend=${shootSlope};
    let plane=surface+a*select(-bend,bend,st.x<.5);
    let facing=abs(dot(plane,view))*inverseSqrt(1.+bend*bend);
    let aperture=smoothstep(.183,.424,facing+.095*dot(incline,view));
    let bare=effect.rgb-vec3f(.502,.502,.537);
    var wood=saturate(1.-79.*dot(bare,bare))*min(1.,4.*effect.a);
    wood*=saturate(1.-13.*dot(sampleCol,vec4f(.55,.40,.05,-.34)));
    let resolve=saturate(1.25-325.*max(dot(u,u),dot(v,v)));
    cut-=max(0.,cut-.31)*wood*resolve*fade;
    let petiole=wood*(1.-smoothstep(.059,.169,abs(st.x-.5)))*
      (1.-smoothstep(.084,.354,st.y))*smoothstep(.024,.146,sampleCol.a);
    let add=max(0.,.539*petiole-sampleCol.a)*(1.-.735*fade)*min(1.,11.*detail);
    sampleCol+=vec4f(.238,.158,.086,1.)*add;
    sampleCol*=mix(1.,aperture,detail*(1.-petiole));
    let sparse=select(0.,detail,fract(id*4.+.0625)>.3125);
    if(id-floor(id+.5)>.125){
      let small=fract(id*32.+.0625)>.25;
      let r=twigRadius(q,lens,small);
      sampleCol*=smoothstep(r-1.424,r+1.272,d);
    }
    sampleCol*=mix(1.,.07+.93*effect.a,sparse*(1.-petiole));
    normal+=incline*(orient*1.091*detail);
    optical.x=mix(.661,.461+.313*effect.b,detail);
    thickness=mix(thickness,effect.b,detail);
  }else if(spray&&apparent<51.){
    let facing=abs(dot(normalize(cross(x,y)),view));
    let fade=1.-smoothstep(8.+lens*1.84,29.+lens*2.72,apparent);
    sampleCol*=mix(1.,smoothstep(.092,.417,facing),fade);
    cut+=fade*.054;
  }
  var pineRib=0.;var pineTip=0.;
  var closePine=0.;var org=vec3f(0.);var across=vec2f(0.);
  if(needle){
    sampleCol=vec4f(mix(vec3f(.18,.29,.12),vec3f(.34,.50,.18),st.y),sampleCol.a);
    pineTip=st.y;pineRib=.5;
  }
  if(pine){
    sampleCol=vec4f(sampleCol.rgb*(vec3f(.831,.913,.853)+sampleCol.a*vec3f(.168,.095,.138)),sampleCol.a);
    cut=.572-.159*smoothstep(11.,74.,apparent);
    closePine=1.-smoothstep(12.,40.,apparent);
    org=textureSampleGrad(palette,ps,st*2.75,31,u*2.75,-v*2.75).rgb-vec3f(.5);
    if(closePine>0.){
      let face=abs(dot(normalize(cross(x,y)),view));
      sampleCol*=mix(1.,smoothstep(.08,.36,face),closePine*.78);
      let off=vec2f(st.x-.41016,st.y);
      let dir=normalize(vec2f(select(-.76,.76,off.x>=0.),.65));
      across=vec2f(-dir.y,dir.x);
      let a=dot(off,across)+org.x*.042;
      let b=dot(off,dir)+org.y*.035;
      pineRib=(sin(a*195.+b*14.+org.z*4.5)*.62+sin(a*315.-b*22.+org.x*6.2)*.38)*closePine;
      pineTip=smoothstep(.12,.85,abs(off.x)*1.9+st.y*.45)*closePine;
    }
    let fringe=smoothstep(.18,.48,sampleCol.a)*(1.-smoothstep(.58,.92,sampleCol.a));
    cut-=org.y*.055*fringe;
    if(closePine>0.){cut+=closePine*.038-pineRib*.145*fringe;}
  }
  let lum=dot(sampleCol.rgb,vec3f(.25,.67,.08))/max(.12,sampleCol.a);
  let grad=vec2f(dpdx(lum),-dpdy(lum));
  if(pine){
    if(closePine>0.){
      let a=normalize(x*v.y-y*u.y+vec3f(1e-5));let b=normalize(y*u.x-x*v.x+vec3f(1e-5));
      let tangent=normalize(a*across.x+b*across.y);
      let change=clamp((a*grad.x+b*grad.y)*12.,vec3f(-.55),vec3f(.55));
      normal=normalize(normal+tangent*(pineRib*.52)+change*closePine);
    }
    let pigment=sampleCol.rgb*mix(vec3f(.78,.88,.74),vec3f(1.),smoothstep(.35,.88,sampleCol.a));
    sampleCol=vec4f(pigment*(.89+.16*pineRib+.08*org.z*closePine),sampleCol.a);
  }
  if(distant&&year.x>.01){
    cut+=year.x*(.12+.5*smoothstep(.3,.62,lakeNoise(st*vec2f(170.,120.))));
  }
  if((id>39.5&&id<43.5)||(id>73.5&&id<75.5)){
    let end=select(select(75.,55.,q<1.5),35.,q<.5);
    sampleCol.a*=1.-smoothstep(end-10.,end,d);
  }
  let w=clamp(fwidth(sampleCol.a)*.461,.055,.32);
  var alpha=select(step(cut,sampleCol.a),smoothstep(max(.018,cut-w),cut+w,sampleCol.a),coverage>.5);
  if(needle){alpha=1.-smoothstep(18.,32.,d);}
  let broadleaf=distant||(id>47.5&&id<69.5);
  var leaf=tint*sampleCol.rgb;
  if(broadleaf&&year.y>=.004){
    let value=dot(leaf,vec3f(.38,.52,.1));
    leaf=mix(leaf,mix(vec3f(.52,.86,.27),vec3f(.78,1.08,.34),year.z)*value,year.y);
  }
  if(distant){
    leaf=mix(leaf,vec3f(.46,.41,.37)*(.45+.75*dot(leaf,vec3f(.33,.55,.12))),year.x);
    leaf*=mix(vec3f(.68,.75,.81),vec3f(1.125,1.134,.998),st.y);
    if(st.y<.29&&sampleCol.r<.5){leaf=mix(leaf,sampleCol.rgb,.73);}
  }else{
    leaf/=max(.104,sampleCol.a);
    if(!broadleaf&&(id<34.5||id>35.5)&&id>.5){
      let value=dot(leaf,vec3f(.33,.56,.11));
      let lush=mix(vec3f(.62,1.12,.36),vec3f(.7,1.19,.37),year.z)*value;
      leaf=mix(leaf,lush,.62*year.y);
      leaf=mix(leaf,vec3f(1.12,1.,.7)*value,.85*year.x);
    }
  }
  let path=select(clamp(.391+.537*flush.x,.26,.958),thickness,spray);
  return mat4x4f(vec4f(leaf,alpha),vec4f(normalize(normal),flush.y),
    vec4f(path,optical,flush.x),vec4f(pineRib,pineTip,0.,0.));
}
fn plantTangent(t:vec3f,n:vec3f,orient:f32)->vec3f{
  let v=t-n*dot(t,n);
  return v*orient*inverseSqrt(max(1.e-17,dot(v,v)));
}`,[radius,noise]);

// Thin leaves scatter light differently from masonry. Use the measured vein
// texture and projected twig thickness from leaf-optics.js and foliage.js.
const leafLight=wgslFn(`
fn leafLight(pigment:vec3f,n:vec3f,eye:vec3f,sun:vec3f,sh:f32,properties:vec4f,
             age:f32,tile:f32,d:f32,st:vec2f,late:f32,indirect:vec3f,pine:vec2f)->vec3f{
  if(tile>29.5 && tile<31.5){return pigment;}
  let travel=max(0.,-dot(eye,sun));
  let nl=dot(n,sun);
  let facing=dot(n,eye);
  if(tile<47.5 || tile>=69.5){
    let scatter=travel*travel;
    var sky=vec3f(.541,.603,.713)*(.879+.153*n.y)*sqrt(indirect);
    sky*=mix(vec3f(1.),vec3f(.838,.857,.877),late);
    let sunlit=vec3f(.769,.673,.493)*(.595+.405*nl)*(.162+.838*sh)*mix(vec3f(1.),vec3f(1.143,.913,.669),late);
    let through=vec3f(.392,.306,.146)*scatter*mix(.29,1.,sh)*mix(vec3f(1.),vec3f(1.43,1.133,.652),late);
    let sheen=max(0.,dot(normalize(eye+sun),select(-n,n,facing>0.)));
    let silver=.042*pow(max(0.,1.-abs(facing)),3.)*sh;
    var color=pigment;
    if(tile>34.5&&tile<35.4){
      let inner=select(.66+.34*smoothstep(.08,.75,abs(st.x-.41016)*1.8+st.y*.55),.58+.42*st.y,tile>35.15);
      sky*=mix(vec3f(.76,.88,1.08),vec3f(1.02,1.03,.96),inner)*inner;
      let thin=(.22+.78*scatter)*sh*(.35+.65*pine.y);
      color=mix(vec3f(dot(color,vec3f(.306,.583,.111))),color,1.12);
      color*=sky+sunlit*(.85+.30*inner)+through;
      color+=vec3f(.34,.72,.16)*color*thin*.62;
      color+=vec3f(.92,.95,.84)*(pow(sheen,34.)*.22*sh+silver*1.35)*(.55+.45*max(0.,pine.x));
      color*=1.-.08*smoothstep(35.,120.,d);
    }else{
      if(tile>47.5){color=mix(vec3f(dot(color,vec3f(.306,.583,.111))),color,.911);}
      color*=sky+sunlit+through;
      color+=vec3f(.922,.881,.787)*(pow(sheen,22.)*.122*sh+silver);
      color+=vec3f(.126,.079,.031)*scatter*sh;
      if(tile>47.5){
        color*=1.-.121*smoothstep(30.,111.,d)*smoothstep(.35,.721,dot(color,vec3f(.25,.67,.08)));
      }
    }
    if((tile>39.&&tile<44.)||tile>73.5){color*=.63+.37*smoothstep(0.,.76,st.y);}
    return color/(1.+.75*max(vec3f(0.),color-.788));
  }
  let clearPath=properties.x;
  let transmission=properties.y;
  let roughness=properties.z;
  let reach=properties.w;
  let band=.119+.19*roughness;
  let side=2.*smoothstep(-band,band,facing)-1.;
  let faceY=n.y*side;
  let nv=max(.023,abs(facing));
  let incidence=abs(nl);
  let front=.5*(incidence+nl*side);
  let back=incidence-front;
  let chroma=dot(pigment,vec3f(.316,.594,.09));
  let green=smoothstep(.632,1.121,pigment.g/(.051+pigment.r));
  let amber=smoothstep(.293,.714,pigment.g)*(1.-green);
  var color=mix(vec3f(chroma),pigment,.851+.066*amber);
  color*=vec3f(.992,.944,.917)+green*vec3f(-.129,-.096,.013);
  color*=vec3f(1.+age*.042,.988-age*(.115-.037*green),1.-age*.061);
  color+=vec3f(.008,.012,.019);
  color/=1.+.54*max(vec3f(0.),color-.868);
  let albedo=color*color;
  let aperture=clamp(.48+.42*clearPath+.168*reach,.33,1.);
  let skyFactor=saturate(.341+.246*faceY+.355*abs(n.y));
  var sky=mix(vec3f(.156,.177,.213),vec3f(.297,.348,.459),skyFactor);
  sky*=mix(vec3f(1.),vec3f(.832,.843,.897),late);
  let ambient=sky*indirect*aperture*aperture+vec3f(.048,.037,.017)*(.871-.557*faceY)*aperture;
  let source=mix(vec3f(1.57,1.333,1.012),vec3f(1.929,1.096,.519),late);
  let entry=sh*(.416+.643*clearPath);
  let edge=.083+.061*transmission;
  let diffuse=albedo*(ambient+source*(edge+front*.806)*entry);
  let f2=travel*travel;
  let phase=.702+.421*f2+.819*f2*f2*f2*f2;
  let through=back*(.039+transmission*1.31)*phase;
  let filtered=mix(albedo*color,albedo,.751);
  let transmitted=filtered*vec3f(1.191,1.064,.607)*source*(entry*through)
      +source*albedo*(.059*travel*aperture*transmission);
  let rough=clamp(.279+.426*roughness,.366,.719);
  let a2=rough*rough*rough*rough;
  let h=(eye+sun)*inverseSqrt(max(.000001,dot(eye+sun,eye+sun)));
  let nh=saturate(dot(n,h)*sign(nl));
  let fres=.027+.973*pow(1.-saturate(dot(eye,h)),5.);
  let denom=nh*nh*(a2-1.)+1.;
  let distribution=a2/(3.14159265*denom*denom+.00001);
  let smith=.5/max(.00001,incidence*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(incidence*incidence*(1.-a2)+a2));
  let wax=(1.-.532*roughness)*aperture;
  let direct=source*(entry*front*min(.33,distribution*smith*fres*1.927)*wax);
  let reflected=smoothstep(-.22,.91,reflect(-eye,n).y);
  let fresnel=.021+.246*pow(max(0.,1.-nv),5.);
  let sheen=sky*indirect*(.174+.651*reflected)*(wax*fresnel);
  return sqrt(max(vec3f(0.),diffuse+transmitted+direct+sheen))*(1.-.063*smoothstep(32.,105.,d));
}`);

function fallback(depth=0){
  const data=new Uint8Array((depth||1)*4);
  const image=depth?new DataArrayTexture(data,1,1,depth):new DataTexture(data,1,1);
  image.minFilter=image.magFilter=LinearFilter;image.needsUpdate=true;
  return image
}
// Materials can be created before plantDetails attaches the optical maps.
// The material cache replaces the pair when the real textures arrive.
const emptyTree=fallback(),emptyShoot=fallback(9),emptyTissue=fallback(13);
export function leafSurface(m,u,base,hinged=false){
  const st=uv(),tile=attribute('tile','float'),quality=live(u.highQuality),season=live(u.foliageYear);
  const model=hinged?referenceAttribute('instanceMatrix','mat4'):mat4(1);
  const hinge=hinged?attribute('hinge','vec3'):positionGeometry;
  const lens=cameraProjectionMatrix.element(1).y.mul(.625).clamp(1,8);
  const pose=motion(positionGeometry,attribute('normal','vec3'),st,tile,hinge,model,hinged,
    cameraPosition,live(u.time),quality,season.x,lens);
  m.positionNode=pose.element(0);
  const needle=tile.greaterThan(35.15).and(tile.lessThan(35.4));
  if(!hinged){
    // Clip a distant needle by depth alone. A tip that crosses 32.5 m
    // must keep its XY, W and wind pose or the blade stretches across
    // the scene. Convert the source clip Z from [-W,W] to [0,W].
    const clip=cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(positionLocal,1));
    const perspective=cameraProjectionMatrix.element(3).w.lessThan(.5);
    const offset=positionLocal.sub(cameraPosition);
    const clipped=needle.and(perspective).and(offset.dot(offset).greaterThan(1056.25));
    const beyond=clip.w.abs().add(clip.w.add(1).mul(.5));
    m.vertexNode=vec4(clip.xy,clipped.select(beyond,clip.z),clip.w)
  }
  m.shadowSide=DoubleSide;m.alphaToCoverage=true;
  const palette=texture(u.palette.value),woods=texture(u.trees?.value??emptyTree);
  const shoots=texture(u.shoots?.value??emptyShoot),tissue=texture(u.tissue?.value??emptyTissue);
  const branch=varying(pose.element(1)),flush=varying(pose.element(2));
  const delta=varying(pose.element(0).sub(cameraPosition)),distance=delta.length();
  const alpha=u.coverageOn?live(u.coverageOn):float(0);
  const tinted=hinged?base.mul(instanceColor):base;
  const surface=pigment(delta,branch,tinted,st,tile,flush,quality,season,alpha,
    palette,sampler(palette),woods,sampler(woods),shoots,sampler(shoots),tissue,sampler(tissue));
  const plant=surface.element(0),normal=surface.element(1),n=normal.xyz;
  m.maskNode=plant.a.greaterThanEqual(.018);
  m.outputNode=vec4(output.rgb,plant.a);

  // The packed shadow pass is much cheaper than the color pass. It keeps
  // the same wind pose and partial shedding, with the source depth cut.
  const id=tile.add(.5).floor();
  const layer=palette.sample(st).depth(id.clamp(0,75).toInt());
  const mask=shoots.sample(st).depth(id.sub(61).clamp(0,8).toInt()).a;
  const sparse=tile.greaterThan(60.5).and(tile.lessThan(69.5)).and(tile.mul(4).add(.0625).fract().greaterThan(.3125));
  const shadow=needle.select(float(1),layer.a).mul(sparse.select(mask.mul(.93).add(.07),float(1)));
  m.maskShadowNode=shadow.greaterThanEqual(tile.greaterThan(60).select(float(.31),float(.48)));

  const sun=live(u.sun),c=branch.dot(sun);
  const tree=tile.greaterThan(47.5).and(tile.lessThan(69.5));
  const receiver=tree.select(branch.mul(c).add(sun.mul(c.abs().oneMinus())),n);
  const stem=tile.lessThan(.5),snowNormal=vec3(n.x,n.y.abs().add(.3),n.z);
  const snow=mix(plant.rgb,vec3(.88,.9,.94),snowOn(u,snowNormal).mul(.55));
  const baseColor=tree.or(stem).or(tile.greaterThan(29.5).and(tile.lessThan(31.5))).select(plant.rgb,snow);
  const late=sun.y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus());
  marineLight(m,u,receiver,shade=>{
    const light=leafLight(baseColor,n,delta.normalize().negate(),sun,shade,surface.element(2),
      normal.w,tile,distance,st,late,probe(u,n),surface.element(3).xy);
    return fogged(u,stem.select(litAt(u,plant.rgb,n,shade),light),stem.select(n,vec3(0)))
  });
  return vec3(1)
}

// Drift in foliage.js gives all nine vertices of an airborne leaf the
// same rest position. Its normal packs fall height, radius and rate.
// Rebuild the curling blade and its two-sided normal after the wind step.
const driftPose=wgslFn(`
fn fallingBlade(root:vec3f,info:vec3f,st:vec2f,eye:vec3f,clock:f32)->mat3x3f{
  let phase=root.z*1.41+root.x*2.45;
  let t=clock*(.73+info.z*.25);
  let f=fract(phase*.19+t/info.x);
  let g1=sin(dot(root.xz,vec2f(.048,.033))-clock*.95);
  let g2=sin(dot(root.xz,vec2f(-.027,.061))-clock*.58+1.7);
  let gust=smoothstep(-.4,.85,g1*.65+g2*.35);
  var p=root;
  p.x+=sin(t*2.1+phase)*(.572+.35*gust)+f*info.x*(.28+.24*gust);
  p.z+=cos(t*1.57+phase)*(.36+.25*gust)+f*info.x*(.125+.16*gust);
  p.y+=info.x*(1.-f)+sin(t*3.+phase)*(.12+.06*gust);
  let a=phase+t*(2.73+1.4*gust);
  let b=sin(t*3.8+phase)*1.318+.46;
  let d=distance(eye,p);
  let size=info.y*smoothstep(.67,1.48,d)*(1.-smoothstep(16.,24.,d))*
    smoothstep(0.,.077,f)*(1.-smoothstep(.922,1.,f));
  let u=vec3f(cos(a),0.,sin(a));
  let v=vec3f(-sin(a)*sin(b),cos(b),cos(a)*sin(b));
  let w=cross(u,v);
  let bend=.312+.128*sin(phase+5.41*t);
  let twist=.347*cos(phase-2.653*t);
  let curl=st.x*st.x*bend-st.y*st.y*.184+st.x*st.y*twist;
  p+=size*(u*st.x+v*st.y+w*curl);
  let face=normalize(w-u*(2.*bend*st.x+twist*st.y)-v*(twist*st.x-.368*st.y));
  return mat3x3f(p,face,vec3f(0.));
}`);

const driftLight=wgslFn(`
fn airborneLight(leaf:vec4f,tint:vec3f,normal:vec3f,view:vec3f,sun:vec3f,late:f32,sh:f32)->vec3f{
  let face=normalize(normal);
  let n=select(-face,face,dot(view,face)>0.);
  let nl=dot(n,sun);
  let fwd=max(0.,-dot(view,sun));
  let c=leaf.rgb*tint/max(.15,leaf.a);
  let sky=vec3f(.559,.611,.686)*(.889+.15*abs(n.y));
  var forward=vec3f(.867,.715,.528)*(.35+.65*abs(nl));
  forward+=vec3f(.385,.279,.141)*pow(fwd,3.)*max(0.,-nl);
  var lit=c*(sky*(1.-.117*late)+forward*sh*mix(vec3f(1.),vec3f(1.102,.921,.656),late));
  lit+=pow(max(0.,dot(normalize(view+sun),n)),26.)*sh*vec3f(.173,.152,.129);
  let glow=mix(c*c,c,.55)*vec3f(1.36,1.02,.42)*sh*(.14+.62*pow(fwd,2.1))*(.45+.55*max(0.,-nl));
  let fres=pow(1.-saturate(dot(view,n)),3.);
  return sqrt(max(vec3f(0.),lit*lit+glow))+sky*(.09*fres);
}`);

export function driftMaterial(src){
  const u=src.uniforms;
  if(!u.coverageOn||!src.vertexShader.includes('vId=tile;vPos=p;'))return null;
  const m=new MeshBasicNodeMaterial({side:src.side,fog:false,alphaToCoverage:true});
  const st=uv(),tile=attribute('tile','float'),tint=attribute('tint','vec3');
  const pose=driftPose(positionGeometry,attribute('normal','vec3'),st.sub(.5),cameraPosition,live(u.time));
  m.positionNode=pose.element(0);
  m.vertexNode=cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(positionLocal,1));
  const face=varying(pose.element(1)),cut=float(.396);
  const leaf=texture(u.palette.value,st).depth(tile.round().toInt()).toVar();
  const w=leaf.a.fwidth().mul(.461).clamp(.055,.32);
  // The source updates coverage to exactly 0 or 1 per render target.
  // Keep the one palette lookup shared by coverage and transmitted color.
  const alpha=mix(leaf.a.step(cut),leaf.a.smoothstep(cut.sub(w).max(.018),cut.add(w)),live(u.coverageOn));
  m.maskNode=alpha.greaterThanEqual(.018);
  m.outputNode=vec4(output.rgb,alpha);
  const sun=live(u.sun),view=cameraPosition.sub(positionWorld).normalize();
  const late=sun.y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus());
  marineLight(m,u,vec3(0,1,0),shade=>fogged(u,driftLight(leaf,tint,face,view,sun,late,shade),vec3(0)));
  return m
}
