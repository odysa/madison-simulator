// Render the original meadow.js and leaf-fall.js instance data. The TSL
// material adapter linearizes each display-space albedo on the way in.
import {attribute,cameraPosition,cameraViewMatrix,dFdx,dFdy,float,instanceColor,ivec2,
  mix,normalGeometry,output,positionGeometry,positionLocal,positionWorld,referenceAttribute,texture,
  textureLoad,uniform,uniformArray,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {SurfaceLighting,probe,surfaceLight} from './campus-daylight.js';
import {climateLit,fogged} from './campus-climate.js';

const live=w=>uniform(w.value).onRenderUpdate(()=>w.value);

// The 48 m field stores four terrain elevations per texel. Interpolate
// each of the two triangles with the same diagonal as lawn-ground.js.
function sod(u,p){
  const t=p.sub(live(u.sodCorner)).mul(.5),f=t.fract();
  const h=textureLoad(u.sodHeights.value,ivec2(t.floor()));
  const a=float(1).sub(f.x).sub(f.y);
  return a.greaterThanEqual(0).select(vec3(a,f).dot(h.xyz),vec3(f.yx.oneMinus(),a.negate()).dot(h.yzw))
}

export function turf(m,u){
  const pose=referenceAttribute('instanceMatrix','mat4');
  const center=pose.element(3).xyz,id=attribute('tile','float'),strip=id.greaterThanEqual(.5);
  const d=center.sub(cameraPosition).length();
  const reach=live(u.highQuality).mul(1.54).add(6.27).add(strip.select(float(1.17),float(0)));
  const life=d.smoothstep(reach.mul(.393),reach).oneMinus();
  const p=pose.mul(vec4(positionGeometry,1)).xyz;
  const phase=live(u.time).mul(1.78).add(p.x.mul(1.62)).add(p.z.mul(2.28));
  const air=phase.sin().add(phase.mul(2.613).sin().mul(.36));
  const snow=live(u.climate).z;
  const growth=life.mul(pose.element(1).y).mul(snow.smoothstep(.25,.8).mul(.93).oneMinus());
  const point=p.xz.add(vec2(.009,.004).mul(air).mul(uv().y.pow(2)).mul(growth));
  const ground=sod(u,point);
  const foot=strip.select(float(-.026),float(-.012));
  const height=foot.add(positionGeometry.y.sub(foot).mul(growth).mul(ground.smoothstep(.21,.59)));
  const vertex=vec3(point.x,ground.add(height),point.y);
  // Pose includes shear, vertical growth and translation. Apply it only
  // once. Instance tint belongs before the season and snow transforms.
  const tint=varying(attribute('tint','vec3').mul(referenceAttribute('instanceColor','vec3')));
  m.setupPosition=()=>{
    positionLocal.assign(life.lessThan(.063).select(center,vertex));
    instanceColor.assign(vec3(1));
    return positionLocal
  };
  const x=pose.element(0).xyz,z=pose.element(2).xyz;
  const axis=z.cross(x).normalize();
  const lean=x.xz.mul(normalGeometry.x).add(z.xz.mul(normalGeometry.z)).mul(life.mul(.57));
  const n=varying(axis.add(vec3(lean.x,0,lean.y)).normalize()).normalize();
  const lifeAt=varying(life);
  const atlas=vec2(uv().x,uv().y.mul(.887).add(4.054).sub(id).mul(.25));
  const sample=texture(u.tufts.value,atlas);
  m.maskNode=strip.not().or(varying(height).greaterThanEqual(-.003).and(sample.a.greaterThanEqual(lifeAt.mul(.061).add(.533))));
  const fiber=mix(vec3(.366,.468,.193),sample.rgb.div(sample.a.max(.1)),sample.a.smoothstep(.288,.741));
  let color=tint.mul(strip.select(fiber,vec3(1)));
  const year=live(u.foliageYear),value=color.dot(vec3(.33,.56,.11));
  const lush=mix(vec3(.62,1.12,.36),vec3(.7,1.19,.37),year.z).mul(value);
  color=mix(mix(color,lush,year.y.mul(.62)),vec3(1.12,1,.7).mul(value),year.x.mul(.85));
  m.normalNode=n.transformDirection(cameraViewMatrix);
  m.outputNode=vec4(output.rgb,.208);
  m.setupLightingModel=()=>new SurfaceLighting(u,n,(base,shade)=>{
    const sun=live(u.sun),late=sun.y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus());
    const nl=n.dot(sun).max(0),transmission=positionWorld.sub(cameraPosition).normalize().dot(sun).max(0);
    const sky=vec3(.347,.416,.539).mul(mix(vec3(1),vec3(.809,.818,.879),late));
    const lux=mix(vec3(1.47,1.274,.989),vec3(1.887,1.143,.54),late);
    const ambient=sky.mul(probe(u,n)).mul(.941).add(vec3(.055,.038,.022).mul(nl));
    const tip=uv().y.smoothstep(.139,.888);
    const bright=mix(float(1.184),tip.mul(.114).add(1.02).mul(1.105),lifeAt);
    const lit=base.mul(ambient.add(lux.mul(nl).mul(shade)).sqrt()).mul(bright);
    const glow=vec3(.058,.057,.023).mul(shade).mul(transmission.pow(2)).mul(tip.mul(.92).add(.6)).mul(lifeAt);
    return climateLit(u,lit.add(glow),vec3(0))
  });
  return mix(color,vec3(.86,.89,.93),snow.smoothstep(.35,.85))
}

// One vertex calculation for both the curled leaf and its footprint. A
// discarded instance collapses to a point before rasterization. The wake
// samples and velocity are the simulation's live six-entry ring buffer.
const foldLeaf=wgslFn(`
fn foldLeaf(q:vec2f,root:vec4f,form:vec4f,axis:vec4f,cluster:f32,eye:vec3f,sun:vec3f,
  corner:vec2f,field:texture_2d<f32>,ageMask:f32,time:f32,shadow:f32,vel:vec2f,
  a:vec4f,b:vec4f,c:vec4f,d:vec4f,e:vec4f,f:vec4f)->mat3x3f{
  let phase=axis.z;
  let fold=axis.w;
  let distanceToEye=distance(eye,root.xyz);
  let len=root.w*select(1.,1.-smoothstep(5.31,9.53,distanceToEye),cluster>1.);
  if(fract(phase*7.137)<ageMask||len<.001||(shadow>.5&&distanceToEye>17.28)){
    return mat3x3f(vec3f(0.),vec3f(0.,1.,0.),vec3f(0.));
  }
  let right=form.xy;
  let along=vec2f(-right.y,right.x);
  let fine=1.-smoothstep(2.76,5.12,distanceToEye);
  let curve=1.-smoothstep(5.16,9.23,distanceToEye);
  let tilt=.45*sin(phase);
  let twist=.37*cos(phase*2.683);
  let breath=1.+.043*sin(2.237*time+phase);
  let u=abs(q.x);
  let v=q.y;
  let wing=mix(u,u*u*.76+u*.24,fine);
  let asym=1.+sign(q.x)*(tilt+twist*v);
  let rim=fold*wing*asym*breath;
  let spine=.018+(.023+.062*abs(tilt))*v*v+.071*max(0.,v)*max(0.,v);
  var rise=len*(rim+mix(.028,spine,curve));
  let scale=len*.5;
  let span=scale*form.w;
  var base=root.xz+right*q.x*span+along*v*scale;
  let grad=2.*fold*(q.x*(1.41+fine*.57)+tilt+twist*v)/form.w;
  let slope=2.*(fold*q.x*twist+.132*v+.03);
  let g=axis.xy+grad*right+slope*along;
  var normal=normalize(vec3f(-g.x,1.,-g.y));
  if(distanceToEye<24.){
    let wakes=array<vec4f,6>(a,b,c,d,e,f);
    var wakeLift=0.;
    var flankBias=0.;
    var push=vec2f(0.);
    let side=vec2f(-vel.y,vel.x);
    for(var i=0;i<6;i++){
      let w=wakes[i];
      let age=time-w.z;
      if(age<0.||age>2.2||w.w<.5){continue;}
      let rel=root.xz-w.xy;
      let r2=dot(rel,rel);
      let reach=1.35+min(2.1,w.w*.15);
      if(r2>reach*reach*2.6){continue;}
      let env=smoothstep(0.,.08,age)*(1.-smoothstep(.36,2.15,age))*
        exp(-r2/(reach*reach*.48))*clamp(w.w*.16,0.,1.25);
      let lat=dot(rel,side);
      let sgn=select(select(-1.,1.,fract(phase*3.17)>.5),sign(lat),abs(lat)>.06);
      let outward=smoothstep(.12,.85,abs(lat));
      wakeLift+=env;
      flankBias+=env*outward;
      let dir=rel*inverseSqrt(max(.002,r2));
      push+=(side*(sgn*(1.15+.65*(1.-outward)))+dir*.32-vel*.38)*env;
    }
    if(wakeLift>.002){
      let ground=restHeight(root.xz,root,axis.xy,corner,field);
      let eyeH=max(.85,eye.y-ground);
      let flank=saturate(flankBias/wakeLift);
      let cap=min(.78,eyeH*.54)*mix(.58,1.,flank);
      let lift=min(cap,wakeLift*(.36+.56*fract(phase*1.732)));
      let spin=phase+time*(10.+7.5*fract(phase*.83));
      let vortex=vec2f(cos(spin),sin(spin));
      let drift=push*.78+vortex*(lift*.34);
      let roll=sin(spin)*min(1.65,lift*3.8);
      let pitch=cos(spin*.79+phase)*min(1.35,lift*3.);
      let cr=cos(roll);
      let sr=sin(roll);
      let cp=cos(pitch);
      let sp=sin(pitch);
      let rot=right*(q.x*span*cr)+along*(v*scale*cp);
      let vert=q.x*span*sr+v*scale*sp;
      base=root.xz+drift+rot;
      rise+=lift+max(0.,vert*.55);
      normal=normalize(normal+vec3f(right.x*sr+along.x*sp,cr*cp-1.,right.y*sr+along.y*sp));
    }
  }
  var contact=q*.5+.5;
  var lift=rise;
  if(shadow>.5){
    let thrown= -sun.xz*(rise*.77/max(.27,sun.y+dot(-sun.xz,axis.xy)));
    contact+=vec2f(dot(thrown,right)/form.w,dot(thrown,along))/len;
    base+=thrown;
    lift=.00118;
  }
  let y=restHeight(base,root,axis.xy,corner,field)+lift;
  return mat3x3f(vec3f(base.x,y,base.y),normal,vec3f(contact,rise));
}
fn restHeight(p:vec2f,root:vec4f,slope:vec2f,corner:vec2f,field:texture_2d<f32>)->f32{
  let h=root.y+dot(p-root.xz,slope);
  let inside=abs(p-(corner+24.));
  if(max(inside.x,inside.y)<23.97&&!(p.x> -24.&&p.x<144.&&p.y<40.&&p.y> -20.)){
    let t=(p-corner)*.5;
    let heights=textureLoad(field,vec2i(floor(t)),0);
    let f=fract(t);
    let a=1.-f.x-f.y;
    let ground=select(dot(vec3f(1.-f.y,1.-f.x,-a),heights.yzw),dot(vec3f(a,f),heights.xyz),a>=0.);
    if(abs(ground-h)<.058){return ground;}
  }
  return h;
}`);

export function litter(m,u,shadow){
  const root=attribute('leafOrigin','vec4'),form=attribute('form','vec4');
  const axis=attribute('axis','vec4'),tint=attribute('leafColor','vec4');
  const wake=uniformArray(u.leafWake.value);
  const folded=foldLeaf(positionGeometry.xy,root,form,axis,tint.w,cameraPosition,live(u.sun),
    live(u.sodCorner),textureLoad(u.sodHeights.value),live(u.foliageYear).w,live(u.time),
    float(shadow?1:0),live(u.leafVel),...Array.from({length:6},(_,i)=>wake.element(i))).toVar();
  m.positionNode=folded.element(0);
  const projection=varying(folded.element(2)),rise=projection.z;
  const st=positionGeometry.xy.mul(.5).add(.5),layer=form.z.round().toInt();
  const d=cameraPosition.sub(positionWorld).length();
  if(shadow){
    const level=rise.smoothstep(.002,.021).mul(.962).add(u.palette.value.image.width>256?3.81:2.81);
    const projected=texture(u.palette.value,st).depth(layer).level(level).a;
    const contact=texture(u.palette.value,projection.xy.clamp(.007,.993)).depth(layer).level(level.add(.615)).a;
    const visible=d.smoothstep(9.41,17.28).oneMinus();
    m.maskNode=projected.add(contact).mul(visible).greaterThanEqual(.014);
    const n=vec3(0,1,0);
    m.normalNode=n.transformDirection(cameraViewMatrix);
    m.setupLightingModel=()=>new SurfaceLighting(u,n,(_,shade)=>{
      const mask=shade.mul(.299).add(.152).mul(projected).add(contact.mul(.316));
      return vec3(1).sub(vec3(.973,1,1.039).mul(mask.mul(visible).min(.713)))
    });
    return vec3(1)
  }
  const leaf=texture(u.palette.value,st).depth(layer);
  const cut=float(.418).sub(d.smoothstep(5,25).mul(.106));
  const aa=uniform(0).onRenderUpdate(({renderer})=>renderer.getRenderTarget()?.samples>1?1:0);
  const w=dFdx(leaf.a).abs().add(dFdy(leaf.a).abs()).mul(.461).clamp(.055,.32);
  const cover=aa.greaterThan(.5).select(leaf.a.smoothstep(cut.sub(w).max(.018),cut.add(w)),leaf.a.step(cut));
  m.maskNode=cover.greaterThanEqual(.018);
  m.alphaToCoverage=true;
  m.outputNode=vec4(output.rgb,cover);
  const age=tint.w.fract(),albedo=leaf.rgb.div(leaf.a.max(.167)).mul(tint.rgb);
  const value=albedo.dot(vec3(.314,.584,.102));
  const dry=vec3(1.113,.787,.492).mul(value);
  const ridge=st.x.sub(.5).abs().mul(-87).exp().mul(st.y.smoothstep(.31,.983).oneMinus());
  const vein=value.add(ridge.mul(.307)),normal=varying(folded.element(1)).normalize();
  const dx=dFdx(positionWorld),dy=dFdy(positionWorld);
  const a=dy.cross(normal),b=normal.cross(dx),det=a.dot(dx);
  const strength=d.smoothstep(1.37,5.82).oneMinus().mul(.00139);
  const shift=a.mul(dFdx(vein)).add(b.mul(dFdy(vein))).mul(strength).mul(det.sign());
  const n=normal.sub(shift.div(det.abs().max(.000001))).normalize();
  m.normalNode=n.transformDirection(cameraViewMatrix);
  m.roughnessNode=age.mul(.237).add(.49);
  m.aoNode=rise.smoothstep(.0009,.021).mul(.11).add(.89);
  m.setupLightingModel=()=>new SurfaceLighting(u,n,(color,shade)=>{
    const lit=surfaceLight(u,color,n,shade,m.roughnessNode,m.aoNode,float(.36).sub(age.mul(.153)));
    const airborne=rise.smoothstep(.04,.24);
    const fwd=positionWorld.sub(cameraPosition).normalize().dot(live(u.sun)).max(0).pow(2.2);
    const glow=color.mul(vec3(1.18,.82,.28)).mul(shade).mul(fwd.mul(.55).add(.12)).mul(airborne);
    return fogged(u,lit.add(airborne.greaterThan(.01).select(glow,vec3(0))),n)
  });
  return mix(albedo,dry,age.mul(.344))
}
