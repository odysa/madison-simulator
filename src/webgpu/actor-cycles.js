// First-person bicycles. Keep geometry local to the overlay camera but
// light it at the rider's actual heading and height on the campus.
import {attribute,float,modelNormalMatrix,modelWorldMatrix,positionGeometry,positionWorld,
  sampler,samplerComparison,texture,uniformArray,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {actorSurface,litActor,lit,live,lowSun} from './actor-lighting.js';
import {leg} from './actor-fabric.js';
import {actorNormal} from './actor-reflections.js';
import {air,reflectionSky} from './game-lake.js';
import {climateLit} from './campus-climate.js';

const bicyclePose=wgslFn(`
fn bicycleControls(pos:vec3f,normal:vec3f,id:f32,lever:f32,
  braking:f32,steering:f32,rolling:f32,dressed:f32)->mat3x3f{
  var p=pos;
  var n=normal;
  if(abs(lever)>.5){
    let effort=braking*select(1.,smoothstep(.707,.785,-p.z),id==9.);
    let turn=bicycleTurn(-.191*lever*effort);
    let hinge=vec2f(.24*lever,-.802);
    p=vec3f(hinge+turn*(p.xz-hinge),p.y).xzy;
    p.y-=effort*.011*smoothstep(.24,.38,abs(pos.x));
    n=vec3f(turn*n.xz,n.y).xzy;
  }
  if(id==10.){
    let reach=smoothstep(-.556,-.065,p.z);
    p.x-=steering*reach*.264;
    p.y-=braking*reach*.018;
    n=vec3f(bicycleTurn(-steering*.506*reach)*n.xz,n.y).xzy;
  }
  if(dressed>.5&&id==11.){
    p+=vec3f(.086*sign(p.x),-.59,.8)*.025*smoothstep(-.6,-.566,pos.z);
  }
  if(id==12.||id==13.){
    let hub=vec2f(-.753,-.98);
    p=vec3f(p.x,hub+bicycleTurn(rolling)*(p.yz-hub));
    n=vec3f(n.x,bicycleTurn(rolling)*n.yz);
  }
  if(id==14.){
    let headset=vec2f(0.,-.721);
    p=vec3f(headset+bicycleTurn(-steering)*(p.xz-headset),p.y).xzy;
    n=vec3f(bicycleTurn(-steering)*n.xz,n.y).xzy;
  }
  return mat3x3f(p,n,vec3f(0.));
}
fn bicycleTurn(a:f32)->mat2x2f{
  return mat2x2f(cos(a),-sin(a),sin(a),cos(a));
}`);

const contact=wgslFn(`
fn recumbentContact(vPosition:vec3f,vNormal:vec3f,tile:f32,dir:vec2f,sun:vec3f,bike:mat4x4f,
  hipL:vec3f,kneeL:vec3f,ankleL:vec3f,hipR:vec3f,kneeR:vec3f,ankleR:vec3f,
  bracket:vec3f,crank:vec3f,chainStart:vec3f,chainTail:vec3f)->vec2f{
  let ray=vec3f(dot(dir,sun.xz),sun.y,dot(vec2f(-dir.y,dir.x),sun.xz));
  let r=mat3x3f(bike[0].xyz,bike[1].xyz,bike[2].xyz);
  let scale2=vec3f(dot(r[0],r[0]),dot(r[1],r[1]),dot(r[2],r[2]));
  let p=transpose(r)*(vPosition-bike[3].xyz)/scale2;
  let n=normalize(transpose(r)*vNormal);
  let light=normalize(transpose(r)*ray/scale2);
  let a=riderLimb(hipL,kneeL,.072,light,p,n);
  let b=riderLimb(kneeL,ankleL,.047,light,p,n);
  let c=riderLimb(hipR,kneeR,.072,light,p,n);
  let d=riderLimb(kneeR,ankleR,.047,light,p,n);
  var cover=max(a,b)+max(c,d);
  if(abs(p.x)<.113&&p.z<-.53&&(tile<10.||tile>=25.)){
    let pivot=bracket+vec3f(select(.083,-.083,p.x<0.),0.,0.);
    let travel=crank.yz-bracket.yz;
    let bolt=pivot+vec3f(0.,select(-travel,travel,p.x<0.));
    let span=vec3f(.073,0.,0.);
    let hub=riderLimb(bracket-span,bracket+span,.0217,light,p,n);
    let arm=riderLimb(pivot,bolt,.012,light,p,n);
    let boom=select(riderLimb(bracket,vec3f(0.,-.489,-.56),.0263,light,p,n),vec2f(0.),tile==26.);
    let chain=select(riderLimb(chainStart,chainTail,.0051,light,p,n),vec2f(0.),tile==25.);
    let mechanism=max(max(boom,hub),max(arm,.77*chain));
    cover+=mechanism*vec2f(.87,1.21);
  }
  return 1.-min(cover,vec2f(1.))*vec2f(.894,.596);
}
fn riderLimb(a:vec3f,b:vec3f,radius:f32,light:vec3f,pos:vec3f,n:vec3f)->vec2f{
  let line=b-a;
  let start=a-pos;
  let extent=dot(line,line);
  let along=dot(line,start);
  let nearest=start+line*saturate(-along/max(.00001,extent));
  let r2=radius*radius;
  let d2=dot(nearest,nearest);
  let ao=r2/(r2+d2)*saturate(.292+.817*dot(n,nearest)*inverseSqrt(d2+.00001));
  let height=dot(start,light);
  let rise=dot(line,light);
  let t=saturate((height*rise-along)/max(.00001,extent-rise*rise));
  let p=start+t*line;
  let h=height+t*rise;
  let offset=dot(p,p)-h*h;
  let shade=smoothstep(.39*radius,1.74*radius,h)*(1.-smoothstep(.31*r2,2.15*r2,offset));
  return vec2f(shade,ao);
}`);

// recumbent.js closeShade: fixed 5-tap receiver avoids blocker-pixel
// discontinuities as the near knee and ankle swing past the camera.
const closeShade=wgslFn(`
fn cycleShadow(pos:vec3f,n:vec3f,sun:vec3f,quality:f32,on:f32,matrix:mat4x4f,
  depth:texture_depth_2d,cmp:sampler_comparison,power:f32)->f32{
  if(on<.5){return 1.;}
  let q=(matrix*vec4f(pos+n*.014,1.)).xyz*vec3f(.5,-.5,1.)+vec3f(.5,.5,0.);
  let z=q.z-.000119-.000236*(1.-max(0.,dot(n,sun)));
  let middle=textureSampleCompareLevel(depth,cmp,q.xy,z);
  if(quality<.5){return middle*power;}
  let v=vec2f(.917,-.446)*max(.000459,.834/f32(textureDimensions(depth).x));
  let w=vec2f(-v.y,v.x);
  let taps=textureSampleCompareLevel(depth,cmp,q.xy+v,z)+textureSampleCompareLevel(depth,cmp,q.xy-v,z)
    +textureSampleCompareLevel(depth,cmp,q.xy+w,z)+textureSampleCompareLevel(depth,cmp,q.xy-w,z);
  return (.272*middle+.182*taps)*power;
}`);

const cycleSurface=wgslFn(`
fn bicycleSurface(id:f32,p:vec3f,local:vec3f,uv:vec2f,normal:vec3f,tint:vec3f,recumbent:bool,links:f32,
  palette:texture_2d_array<f32>,tiles:sampler,swatch:texture_2d<f32>,fs:sampler)->mat3x3f{
  var albedo=tint;
  var n=normal;
  var ao=1.;
  var wear=0.;
  if(recumbent){
    if(id==18.){return skinSurface(id,p,local,uv,n,tint,palette,tiles,swatch,fs);}
    if(id==10.||id==19.){return knitSurface(id,p,local,uv,n,tint,palette,tiles,swatch,fs);}
    if(id>=20.&&id<=24.){return shoeSurface(id,p,local,uv,n,tint,palette,tiles,swatch,fs);}
  }else if((id>=9.&&id<=11.)||(id>=15.&&id<=17.)){
    return clothSurface(id,p,local,uv,n,tint,palette,tiles,swatch,fs);
  }
  if(id==26.){
    let q=vec2f(86.-abs((uv.x-.5)*172.),uv.y*1378.);
    let px=max(.23,.55*length(fwidth(q)));
    let taper=1.-smoothstep(1051.,1256.,q.y);
    let panel=q.x-11.5-.0049*q.y;
    let trim=traceLine(panel,.79,px)*taper;
    let gloss=edgeAA(panel+1.2,px);
    let band=traceLine(q.y+1.4*q.x-1081.,5.3,px);
    let flake=textureSample(palette,tiles,uv*vec2f(2.,12.),31).rgb-.5;
    albedo*=1.-.18*gloss+.166*flake.r;
    albedo=mix(albedo,vec3f(.857,.845,.786),.784*trim+.682*band);
    n=actorNormal(p,n,flake.g-.36*trim,.000147);
  }else if(id==25.){
    let t=uv.y-links;
    let cover=1.-smoothstep(.379,.962,fwidth(t));
    let edge=abs(fract(t)-.5)*2.;
    let joint=smoothstep(.516,.898,edge);
    let roller=1.-smoothstep(.058,.343,edge);
    albedo*=.916+cover*(.637*roller-.492*joint);
    n=actorNormal(p,n,cover*(.25*roller-.53*joint),.00136);
  }else if(id==5.){
    let hide=textureSample(palette,tiles,vec2f(.938*uv.y,.92*uv.x),47).rgb;
    let q=vec2f((uv.x-.149)*.134,uv.y*.149);
    let fw=min(vec2f(.0026),fwidth(q));
    let seam=1.-smoothstep(.00044,.00129+fw.x*.57,abs(q.x));
    let border=1.-smoothstep(.00022,.00086+fw.x*.47,abs(abs(q.x)-.0051));
    let turn=abs(fract(uv.y*11.5)-.5);
    let curve=(turn-.25)*.0121+.000327*sin(uv.y*49.);
    let lace=1.-smoothstep(.00046,.00103+.58*fw.x,abs(q.x-curve));
    let inset=smoothstep(.018,.052,uv.y)*(1.-smoothstep(.95,.981,uv.y));
    let lumen=vec2f(abs(q.x)-.00324,min(turn,.5-turn)*.01298);
    let hole=1.-smoothstep(.00049,.00153+fw.x*.421,length(lumen));
    let bevel=abs(abs(uv.y-.5)-.433);
    let piping=1.-smoothstep(.001,.008+fw.y*3.,bevel);
    let patina=textureSample(palette,tiles,uv*vec2f(.811,1.31),31).g;
    let relief=.641*hide.g-.49*seam+.354*lace-.254*hole-.278*piping;
    n=actorNormal(p,n,relief,.00067);
    albedo*=hide*(.774+.486*patina);
    albedo*=1.-.551*seam-.199*border-.396*hole-.273*piping;
    albedo=mix(albedo,vec3f(.805,.631,.408),lace*inset*.852);
    ao=.769+.231*inset;
    wear=.32+.518*hide.r;
  }else if(id==1.||id==2.||id==7.||id==8.){
    let grain=textureSample(palette,tiles,uv*vec2f(.973,3.91),31).rgb;
    let ridge=select(0.,sin(113.0973*uv.x),id==8.);
    wear=.378*grain.r+.321*grain.g+.227*grain.b;
    let depth=select(select(.0000774,.000156,id==7.),.00041,id==8.);
    let depth2=select(select(.00008,.00015,id==7.),.0004,id==8.);
    n=actorNormal(p,n,wear+.376*ridge,select(depth,depth2,recumbent));
    albedo*=.94+.109*wear+.119*ridge;
    if(id==2.&&!recumbent){albedo*=vec3f(1.,1.019,1.076);}
  }else if(id==12.){
    let t=uv.x*select(87.,76.,recumbent)+sin(uv.y*12.5664)*select(.183,.18,recumbent);
    let knurl=sin(6.283185*t)*(1.-smoothstep(.152,.718,fwidth(t)));
    albedo*=select(.901+.178*knurl,.90+.18*knurl,recumbent);
    n=actorNormal(p,n,knurl,select(.00026,.00025,recumbent));
  }else{
    let fleck=textureSample(palette,tiles,uv*vec2f(select(1.69,1.7,recumbent),3.7),31).r;
    albedo*=select(.913+.149*fleck,.92+.14*fleck,recumbent);
    n=actorNormal(p,n,fleck,select(.000121,.00012,recumbent));
  }
  return mat3x3f(albedo,n,vec3f(ao,wear,0.));
}`,[actorNormal,leg]);

const finish=wgslFn(`
fn cyclePaint(id:f32,recumbent:bool,local:vec3f,view:vec3f,n:vec3f,worldN:vec3f,r:vec3f,
  sun:vec3f,late:f32,direction:vec2f,contact:vec2f,sh:f32,diffuse:vec3f,
  mat:mat3x3f,noise:vec3f,cloud:vec3f,summer:vec3f)->vec3f{
  let albedo=mat[0];
  var ao=mat[2].x*contact.y;
  let wear=mat[2].y;
  let fres=pow(1.-saturate(dot(view,n)),4.);
  let a=saturate(dot(sun,r));
  let tint=mix(vec3f(1.,.89,.756),vec3f(1.075,.805,.549),late);
  var c=diffuse;
  let metal=id==1.||id==2.||id==7.||id==8.||id==25.;
  let coated=id==3.||id==14.||id==26.;
  if(metal||coated||id==4.){
    let satin=select(select(select(.415,.154,id==1.),.521,id==2.),.812,id==7.);
    let brushed=select(select(select(.42,.15,id==1.),.52,id==2.),.78,id==7.);
    let softness=select(select(select(.738,.72,recumbent),select(.273,.26,recumbent),coated),select(satin,brushed,recumbent),metal);
    let t=r.y+.051*(noise.r-.5);
    let sky=mix(cloud,summer,.126+softness*.183);
    var road=mix(vec3f(.191,.159,.124),vec3f(.736,.697,.629),.75*sh+.19*noise.r);
    road*=.831+.197*noise.b;
    if(!recumbent){road*=mix(vec3f(1.),mix(vec3f(.93,.931,.951),vec3f(1.063,.948,.763),sh),late);}
    var band=mix(road,vec3f(.084,.091,.104),smoothstep(-.493,-.072,t));
    let top=.048+.2*noise.g+.166*(1.-sh);
    let trees=mix(vec3f(.108,.101,.08),vec3f(.735,.372,.094),smoothstep(.389,.759,noise.r));
    band=mix(band,trees,smoothstep(-.034,.061,t));
    let width=.017+softness*.104;
    var env=mix(band,sky,smoothstep(top-width,top+width,t));
    let q=vec2f(dot(r.xz,direction),dot(r.xz,vec2f(-direction.y,direction.x)));
    let side=abs(q.x);
    if(recumbent){
      let back=smoothstep(.55,.9,q.y);
      let jersey=1.-smoothstep(.21,.65,side);
      let frame=1.-smoothstep(.027,.121,side);
      let accent=mix(vec3f(.135,.142,.157),vec3f(.448,.095,.117),.83*frame);
      env=mix(env,accent*(.84+.29*noise.b),back*jersey*.71);
    }else{
      let rider=smoothstep(.24,.73,q.y)*(1.-smoothstep(-.22,.51,t));
      let sleeves=smoothstep(.152,.411,side)*(1.-smoothstep(.675,.85,side));
      let bike=(1.-smoothstep(.089,.188,side))*(1.-smoothstep(-.54,-.237,t))*(1.-smoothstep(.016,.123,abs(local.x)));
      let fabric=vec3f(.097,.128,.161)*(.73+.58*noise.g);
      env=mix(env,fabric,rider*(.169+.713*sleeves));
      env=mix(env,vec3f(.391,.11,.107),.684*bike*rider);
    }
    if(metal){
      let glint=.189*pow(a,17.)+.843*pow(a,101.+348.*(1.-softness));
      let chrome=albedo*(.049+env*1.116)*(.74+.26*contact.x);
      c=mix(c,chrome,select(.931-.287*softness,.93-.28*softness,recumbent));
      let spec=select(vec3f(1.),vec3f(1.,.84,.559),!recumbent&&id==2.);
      c+=spec*tint*(glint*sh+fres*select(.123,.12,recumbent));
      if(!recumbent&&id==2.){c+=spec*sh*.187*pow(a,38.);}
    }else if(coated){
      let gloss=select(.733*pow(a,127.),.438*pow(a,169.)+.077*pow(a,27.),recumbent);
      c=mix(c,env,select(.12,.092,recumbent)+.47*fres)+tint*sh*gloss;
    }else{
      c+=env*select(.071+.213*fres,.07+.20*fres,recumbent)+tint*sh*select(.151*pow(a,84.),.15*pow(a,80.),recumbent);
    }
  }else if(recumbent&&id==18.){
    let wrapped=saturate((dot(worldN,sun)+.42)/1.42);
    c+=albedo*vec3f(.137,.062,.046)*wrapped*(.436+.564*sh);
    let gloss=.041*pow(a,18.)+.044*pow(a,118.-93.*wear);
    c+=tint*(gloss*sh+.044*fres*(.73+.27*n.y));
  }else if(recumbent&&(id==10.||id==19.||(id>=20.&&id<=24.))){
    c+=vec3f(.67,.76,.84)*(.014+.096*fres)*(.63+.37*n.y);
    c+=tint*wear*sh*(.149*pow(a,27.)+.096*pow(a,8.));
  }else if(!recumbent&&id==5.){
    c+=vec3f(.135,.092,.054)*sh*pow(a,28.)*wear;
    c+=vec3f(.151,.107,.061)*fres;
  }else if(!recumbent&&((id>=9.&&id<=11.)||(id>=15.&&id<=17.))){
    c+=vec3f(.671,.757,.837)*(.019+.13*fres)*(.63+.37*n.y);
    c+=tint*wear*sh*(.224*pow(a,23.)+.113*pow(a,6.));
  }else{
    c+=select(vec3f(.91,.91,.975)*(.041*pow(a,33.)+.069*fres),vec3f(.91,.91,.97)*(.04*pow(a,30.)+.065*fres),recumbent);
  }
  if(!recumbent){
    let grip=abs(local.x);
    let hood=smoothstep(.213,.237,grip)*(1.-smoothstep(.241,.268,grip));
    let bell=length((local-vec3f(-.196,-.159,-.744))*vec3f(1.,.6,1.));
    let socket=1.-smoothstep(.028,.046,bell);
    ao*=1.-.136*hood;
    if(id==5.){ao*=1.-.493*(1.-smoothstep(.038,.06,abs(grip-.345)));}
    ao*=1.-.31*socket*(1.-smoothstep(-.159,-.137,local.y));
    ao*=.873+.127*smoothstep(.025,.059,grip);
  }
  c*=select(ao,max(.138,ao),recumbent);
  return c/(1.+max(vec3f(0.),c-.87)*.87);
}`);

export const reflectionFill=wgslFn(`
fn softSkyRider(r:vec3f,late:f32,c:vec4f,key:vec4f,dusk:vec4f)->vec3f{
  let up=max(0.,r.y);
  let clear=mix(vec3f(.731,.806,.901),vec3f(.841,.762,.655),late);
  let clouds=mix(vec3f(.702,.735,.768),vec3f(.67,.696,.727),smoothstep(.01,.35,up));
  var color=mix(clear,clouds,smoothstep(0.,.85,c.x));
  if(c.y>.004){
    let night=mix(vec3f(.071,.086,.15),vec3f(.018,.028,.069),smoothstep(0.,.62,up))+vec3f(.16,.105,.062)*exp(-up*7.);
    let city=mix(vec3f(.212,.19,.178),vec3f(.125,.117,.128),smoothstep(.02,.6,up));
    color=mix(color,mix(night,city,c.x*.94),c.y);
  }
  color=mix(color,lakeAir(color,r,c,dusk),dusk.z);
  let fog=1.-exp(-key.w*420./(up*2.4+.35));
  return mix(color,lakeAir(vec3f(.79,.83,.86),r,c,dusk),fog);
}`,[air]);
export const softSky=(u,r,late)=>reflectionFill(r,late,live(u.climate),live(u.keyLight),live(u.dusk));
export const orient=(d,v)=>vec3(d.x.mul(v.x).sub(d.y.mul(v.z)),v.y,d.y.mul(v.x).add(d.x.mul(v.z)));

export function cycleMaterial(src,recumbent){
  const m=actorSurface(src),u=src.uniforms,d=live(u.direction),sun=live(u.sun),rider=live(u.rider);
  const tile=attribute('tile','float'),id=tile.round(),tint=attribute('tint','vec3');
  let normal=attribute('normal','vec3'),local=positionGeometry,cover=vec2(1);
  if(!recumbent){
    const dressed=live(u.dressed);
    const pose=bicyclePose(local,normal,tile,attribute('lever','float'),live(u.braking),live(u.steering),
      live(u.rolling),dressed).toVar();
    m.positionNode=pose.element(0);
    m.maskNode=id.notEqual(10).or(dressed.lessThanEqual(.5));
    local=varying(pose.element(0));
    normal=pose.element(1)
  }
  const vertexNormal=modelNormalMatrix.mul(normal).normalize(),n=varying(vertexNormal).normalize();
  if(recumbent){
    const joints=uniformArray(u.joints.value,'vec3');
    cover=varying(contact(modelWorldMatrix.mul(vec4(positionGeometry,1)).xyz,vertexNormal,
      tile,d,sun,live(u.bikeFrame),...u.joints.value.map((_,i)=>joints.element(i)),
      live(u.bracket),live(u.crankTip),live(u.chainStart),live(u.chainTail)))
  }
  const view=positionWorld.negate().normalize();
  const pos=rider.add(orient(d,positionWorld)).sub(vec3(0,.206,0));
  const palette=texture(u.palette.value),swatch=texture(u.swatch.value);
  const surface=cycleSurface(id,positionWorld,local,uv(),n,tint,recumbent,recumbent?live(u.links):float(0),
    palette,sampler(palette),swatch,sampler(swatch)).toVar();
  const normalAt=orient(d,surface.element(1)),r=orient(d,view).negate().reflect(normalAt);
  const noise=palette.sample(r.xz.mul(1.13).add(r.y.mul(.165))).depth(31).rgb;
  const sky=reflectionSky(u,r),late=lowSun(u),receiver=orient(d,n);
  const shade=visibility=>{
    const sh=visibility.mul(cover.x);
    const direct=lit(u,surface.element(0),normalAt,sh);
    const color=finish(id,recumbent,local,view,surface.element(1),normalAt,r,sun,late,d,cover,sh,
      direct,surface,noise,sky,softSky(u,r,late));
    return climateLit(u,color,normalAt,vec3(0),pos)
  };
  if(recumbent&&u.shadows?.value&&u.sunVP?.value){
    const depth=texture(u.shadows.value).onRenderUpdate(()=>u.shadows.value);
    depth.mergeable=false;
    m.colorNode=shade(closeShade(pos,receiver,sun,live(u.highQuality),live(u.shadeOn),
      live(u.sunVP),depth,samplerComparison(depth),live(u.keyLight).x.oneMinus()));
    return m
  }
  return litActor(m,u,receiver,shade,false,pos,rider)
}
