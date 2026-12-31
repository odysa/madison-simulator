// fishing-rod.js and fishing-effects.js. Tackle is rendered in eye space
// with its own depth pass, but shadowing and reflections are in world space.
import {attribute,cameraProjectionMatrix,float,frontFacing,mix,modelWorldMatrix,positionGeometry,
  sampler,texture,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {netAxis,netNeck} from '../fishing-gear.js';
import {actorSurface,litActor,live,liveArray,lowSun} from './actor-lighting.js';
import {actorNormal} from './actor-reflections.js';
import {cloth} from './actor-fabric.js';
import {sleeves} from './game-kayak.js';
import {reflectionSky} from './game-lake.js';
import {litAt} from './campus-daylight.js';
import {climateLit} from './campus-climate.js';

const rigPose=wgslFn(`
fn rigPose(rest:mat3x3f,joint:f32,curve:vec2f,model:mat4x4f,rig:mat4x4f,bail:mat4x4f,shaft:mat4x4f,
  travel:f32,netAxis:vec3f,neck:vec3f)->mat3x3f{
  var p=rest[0];
  var n=rest[1];
  if(joint<.5&&p.z<-.154){
    let t=saturate((-.154-p.z)/1.68);
    let tangent=curve*t*(.74+1.89*t)/1.68;
    let advance=.432*dot(curve,curve)*t*t*t;
    let bend=curve*t*t*(.37+.63*t);
    p+=vec3f(bend,advance+dot(tangent,p.xy));
    n.z+=dot(tangent,n.xy);
  }
  var local=model;
  if(joint<5.5){local=rig;}
  if(joint>7.5){local=bail;}
  else if(joint>6.5){
    p+=netAxis*travel*smoothstep(.008,.023,dot(p-neck,netAxis));
    local=shaft;
  }
  return mat3x3f((local*vec4f(p,1.)).xyz,normalize((local*vec4f(n,0.)).xyz),vec3f(0.));
}`);

// Columns carry the base color, relief normal, material properties and
// contact terms. Keep derivatives in the same frame as the reel and net.
const finish=wgslFn(`
fn gearFinish(id:f32,vPosition:vec3f,p:vec3f,uv:vec2f,tint:vec3f,normal:vec3f,front:bool,
    captured:f32,handsA:vec3f,handsB:vec3f,L:vec3f,
    palette:texture_2d_array<f32>,tiles:sampler,swatch:texture_2d<f32>,cs:sampler)->mat4x4f{
  var albedo=tint;
  var n=normal;
  var ao=1.;
  var wear=0.;
  var alpha=1.;
  var rough=.49;
  var reflectivity=.09;
  var metal=0.;
  let cloth=(id>=9.&&id<=11.)||(id>=15.&&id<=17.);
  if(cloth){
    let fabric=clothSurface(id,vPosition,p,uv,n,albedo,palette,tiles,swatch,cs);
    albedo=fabric[0];n=fabric[1];ao=fabric[2].x;wear=fabric[2].y;
    rough=.754;reflectivity=.022;
  }else if(id==1.||id==2.){
    // Anodized aluminium, stamped stainless and fine turning marks.
    let grit=textureSample(palette,tiles,vec2f(uv.x*.66,uv.y*1.31),31).g-.5;
    let spun=sin(9136.*p.z)*(1.-smoothstep(.00016,.00074,fwidth(p.z)));
    n=actorNormal(vPosition,n,.008*spun+grit,.000081);
    rough=select(.41,.105,id==1.);
    reflectivity=select(.61,.887,id==1.);metal=1.;
    albedo*=1.+.064*spun+.07*grit;
  }else if(id==3.){
    // Turned discs of cork with darker lenticels and compressed seams.
    var grain=vec2f(uv.x*.112,p.z);
    if(p.y<-.19){grain.y=dot(p,vec3f(-.428,-.823,.354));}
    let fleck=textureSample(palette,tiles,grain*vec2f(13.,44.),31).rgb;
    let burl=textureSample(palette,tiles,grain*vec2f(6.,14.),31).rgb;
    let seam=abs(fract(grain.y*83.4+.07*fleck.g)-.5)*.01199;
    let groove=traceLine(seam,.00023,clamp(fwidth(grain.y),.00011,.003));
    let pit=smoothstep(.025,.268,.568-fleck.g);
    let grainHeight=.31*fleck.r-.47*pit-.32*groove;
    albedo*=.82+.19*burl.g+.16*fleck.r-.47*pit-.21*groove;
    n=actorNormal(vPosition,n,grainHeight,.0018);
    rough=.82;reflectivity=.034;
  }else if(id==4.||id==8.||id==6.){
    let cord=vec2f(uv.x*17.,p.z*442.);
    var twist=sin(cord.y*6.2832);
    if(id==4.){twist=sin(6.283*(cord.x+cord.y*.62))*cos(6.283*(cord.x-cord.y*.62));}
    if(id==6.){twist=sin(6.283*(1.48*cord.y+sin(uv.x*12.56)*1.74));}
    twist*=1.-smoothstep(.17,1.25,length(fwidth(cord)));
    albedo*=.968+.193*twist;
    n=actorNormal(vPosition,n,twist,.000091);
    rough=select(.216,.59,id==6.);
    reflectivity=select(.166,.042,id==6.);
  }else if(id==12.){
    let grain=vec2f(uv.x*.18,uv.y*3.);
    let fiber=textureSample(palette,tiles,grain*vec2f(18.,.63),31).r;
    albedo*=.78+.43*fiber;
    n=actorNormal(vPosition,n,fiber,.00046);
    reflectivity=.139;rough=.244;
  }else if(id==13.){
    // Soft PVC landing net. Analytic mesh openings retain subpixel
    // coverage instead of flickering when the hoop tilts into the lake.
    let knots=uv*29.;
    let grid=abs(fract(knots+.5)-.5);
    let coverage=clamp(.5+(.075-grid)/max(fwidth(knots),vec2f(.01)),vec2f(0.),vec2f(1.));
    alpha=max(coverage.x,coverage.y)*.87;
    if(alpha<.003){discard;}
    if(!front){n=-n;}
    let h=max(coverage.x,coverage.y)+.6*min(coverage.x,coverage.y);
    n=actorNormal(vPosition,n,h,.00112);
    let contact=length((p.xy+vec2f(.024,.021))*vec2f(1.,2.88))/max(.27,captured);
    ao*=.19+.81*smoothstep(.13,.61,contact);
    albedo*=.83+.17*cos(knots.x*9.42)*cos(knots.y*9.42);
    rough=.38;reflectivity=.119;
  }else{
    let grit=textureSample(palette,tiles,uv*vec2f(.61,1.7),31).r;
    rough=select(.71,.224,id==7.);
    reflectivity=select(.041,.18,id==7.);
    n=actorNormal(vPosition,n,grit,select(.00021,.000065,id==7.));
    albedo*=.932+grit*.133;
  }
  var shade=1.;
  if(!cloth){
    let a=handsA-vPosition;
    let b=handsB-vPosition;
    shade=1.-.89*max(gloveShadow(a,L),gloveShadow(b,L));
    ao*=.49+.51*smoothstep(.003,.083,min(length(a),length(b))-.031);
  }
  return mat4x4f(vec4f(albedo,alpha),vec4f(n,0.),vec4f(rough,reflectivity,metal,0.),vec4f(ao,wear,shade,0.));
}
fn gloveShadow(delta:vec3f,light:vec3f)->f32{
  let along=dot(delta,light);
  let dist=length(delta-along*light);
  return smoothstep(.0,.059,along)*(1.-smoothstep(.037,.063+.048*along,dist));
}`,[actorNormal,cloth]);

const gearLight=wgslFn(`
fn gearLight(id:f32,sh:f32,sun:vec3f,r:vec3f,late:f32,view:vec3f,world:vec3f,
    finish:mat4x4f,direct:vec3f,sky:vec3f,ripple:f32,immersion:f32)->vec4f{
  let albedo=finish[0].xyz;
  let n=finish[1].xyz;
  let rough=finish[2].x;
  let reflectivity=finish[2].y;
  let metal=finish[2].z;
  let ao=finish[3].x;
  let wear=finish[3].y;
  var alpha=finish[0].w;
  let cloth=(id>=9.&&id<=11.)||(id>=15.&&id<=17.);
  let water=mix(vec3f(.084,.143,.16),vec3f(.29,.456,.538),.49+.54*ripple);
  let trees=mix(vec3f(.135,.161,.106),vec3f(.63,.318,.097),.5+.71*ripple);
  let height=r.y+.126*ripple;
  let blur=.009+.172*rough;
  let field=mix(water,trees,smoothstep(-.027-blur,-.024+blur,height));
  let reflection=mix(field,sky,smoothstep(.054-blur,.056+blur,height));
  let F=pow(1.-saturate(dot(n,view)),4.);
  let spec=pow(saturate(dot(sun,r)),mix(308.,16.,rough));
  let warm=mix(vec3f(1.,.924,.785),vec3f(1.038,.81,.569),late);
  let mirror=mix(reflection,albedo*(.085+reflection*1.14),metal);
  let edge=select(.312,.073,cloth);
  var c=mix(direct,mirror,reflectivity+(1.-reflectivity)*edge*F);
  c+=warm*spec*sh*mix(.094,1.37,1.-rough)*(select(1.,.21*wear,cloth));
  c*=ao;
  if(immersion>.0&&(id==12.||id==13.)){
    let dip=immersion*(1.-smoothstep(-.023,.014,world.y));
    if(world.y<-.058&&immersion>.749){discard;}
    c=mix(c,.21*c+vec3f(.103,.239,.28),dip);
    if(id==13.){alpha*=1.-dip*.84;}
  }
  c/=1.+.84*max(vec3f(0.),c-.88);
  return vec4f(c,alpha);
}`);

export function tackle(src){
  const u=src.uniforms,m=actorSurface(src);
  const joint=attribute('joint','float'),tile=attribute('tile','float'),id=tile.add(.5).floor();
  const dressed=live(u.dressed),arms=liveArray(u.joints,'mat4'),rig=liveArray(u.rig,'mat4');
  const rest=sleeves(positionGeometry,attribute('normal','vec3'),tile,dressed,
    ...u.joints.value.map((_,i)=>arms.element(i)));
  const pose=rigPose(rest,joint,live(u.curve),modelWorldMatrix,rig.element(joint.round().clamp(0,5).toInt()),
    live(u.bail),live(u.shaft),live(u.shaftTravel),vec3(...netAxis),vec3(...netNeck));
  const clip=cameraProjectionMatrix.mul(vec4(pose.element(0),1));
  m.vertexNode=dressed.greaterThan(.5).and(tile.equal(10)).select(vec4(2,2,2,1),clip);
  const pos=varying(pose.element(0)),normal=varying(pose.element(1)).normalize();
  const eye=live(u.eyePose),sun=live(u.sun),hands=liveArray(u.hands,'vec3');
  const world=eye.mul(vec4(pos,1)).xyz;
  m.maskNode=live(u.floating).lessThanEqual(.5).or(world.y.greaterThanEqual(-.006));
  const palette=texture(u.palette.value),swatch=texture(u.swatch.value);
  const surface=finish(id,pos,positionGeometry,uv(),attribute('tint','vec3'),normal,frontFacing,
    live(u.captured),hands.element(0),hands.element(1),eye.transpose().mul(vec4(sun,0)).xyz,
    palette,sampler(palette),swatch,sampler(swatch)).toVar();
  const n=eye.mul(vec4(surface.element(1).xyz,0)).xyz,view=pos.negate().normalize();
  const r=eye.mul(vec4(view.negate().reflect(surface.element(1).xyz),0)).xyz;
  const ripple=palette.sample(r.xz.mul(.69).add(r.y.mul(vec2(.4,-.6)))).depth(31).r.sub(.53);
  return litActor(m,u,n,visibility=>{
    const sh=visibility.mul(surface.element(3).z);
    const direct=litAt(u,surface.element(0).xyz,n,sh,world,float(0));
    const c=gearLight(id,sh,sun,r,lowSun(u),view,world,surface,direct,reflectionSky(u,r),ripple,live(u.immersion));
    return vec4(climateLit(u,c.rgb,n,vec3(0),world),c.a)
  },true,world,eye.element(3).xyz)
}

export function filament(src){
  const m=actorSurface(src),u=src.uniforms;
  const size=live(u.screenSize),side=attribute('signSide','float');
  const project=v=>cameraProjectionMatrix.mul(vec4(v,1));
  const a=project(attribute('before','vec3')),b=project(attribute('after','vec3'));
  const v=project(positionGeometry);
  const d=b.xy.div(b.w.max(.02)).sub(a.xy.div(a.w.max(.02))).mul(size);
  const axis=d.div(d.length().max(.001));
  const breadth=mix(float(1.12),float(.807),positionGeometry.z.negate().smoothstep(.74,5));
  const shift=vec2(axis.y.negate(),axis.x).mul(breadth.mul(2).mul(side).mul(v.w)).div(size);
  m.vertexNode=vec4(v.xy.add(shift),v.zw);
  const glint=varying(axis.dot(vec2(.32,.13)).add(.54));
  const height=varying(live(u.eyePose).mul(vec4(positionGeometry,1)).y);
  const line=side.abs().smoothstep(.096,.99).oneMinus().mul(height.smoothstep(-.008,.023));
  const far=varying(positionGeometry.z.negate().smoothstep(1.2,9));
  m.maskNode=line.greaterThanEqual(.005);
  m.colorNode=mix(vec3(.159,.207,.205),vec3(.945,.986,.919),side.add(glint).sub(.49).smoothstep(-.37,.43));
  m.opacityNode=line.mul(far.mul(-.27).add(.79));
  return m
}
