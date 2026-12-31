// Small surveyed features use the shared campus palette, but their tile
// numbers select local finishes. Do not send them through the wall shader.
import {MeshStandardNodeMaterial} from 'three/webgpu';
import {attribute,cameraPosition,float,mix,normalWorldGeometry,positionWorld,sampler,
  texture,uv,vec2,vec3,wgslFn} from 'three/tsl';
import {linear,lit,live} from './actor-lighting.js';
import {SurfaceLighting,litAt,surfaceLight} from './campus-daylight.js';
import {fogged} from './campus-climate.js';
import {reflectionSky} from './game-lake.js';
import {lightingProp} from './game-lighting-props.js';
import {scannedRelief} from './game-relief.js';

const axis=normalWorldGeometry,eye=cameraPosition.sub(positionWorld);
const tint=attribute('tint','vec3'),tile=attribute('tile','float'),id=tile.add(.5).floor();

function menu(m,u){
  const ink=texture(u.board.value,uv()).rgb;
  m.colorNode=linear(ink);
  m.setupLightingModel=()=>new SurfaceLighting(u,axis,(base,shade)=>
    fogged(u,mix(lit(u,base,axis,shade),base,.296),vec3(0)));
  return m
}

// park-bridge.js packs the raised university name and the Humanities
// entrance sign into different parts of one image. The concrete itself
// remains solid even where the inscription is transparent.
function parkBridge(m,u){
  const n=axis,world=positionWorld;
  const field=world.xz.mul(.99).add(world.zx.mul(vec2(.144,-.144)));
  const plane=vec2(field.x.add(field.y.mul(.32)),mix(world.y,field.y,n.y.abs()));
  const tex=(layer,p)=>texture(u.palette.value,p).depth(layer).rgb;
  const stone=tex(37,plane.mul(.57));
  const grain=tex(37,plane.mul(.842).add(plane.yx.mul(vec2(.539,-.539))).mul(1.37)).g;
  const rain=tex(31,plane.mul(vec2(.238,.039))).r;
  const pits=grain.add(stone.r.mul(.08)).smoothstep(.28,.38).oneMinus();
  const concrete=tint.mul(mix(vec3(.8),stone,.55)).mul(vec3(1.018,1.046,1.064))
    .mul(grain.mul(.29).add(rain.mul(.206)).add(.762).sub(pits.mul(.312)));
  const nameUV=vec2(uv().x,uv().y.mul(.65).add(.335));
  const signUV=uv().mul(vec2(.67,.32)).add(vec2(.165,0));
  const ink=texture(u.inscription.value,id.equal(2).select(nameUV,signUV));
  const inside=uv().x.greaterThanEqual(0).and(uv().x.lessThanEqual(1));
  const name=mix(concrete,concrete.mul(ink.rgb),inside.select(ink.a,float(0)))
    .mul(uv().y.smoothstep(0,.18).mul(.15).add(.85));
  const ray=eye.normalize().negate().reflect(n);
  const glass=mix(tint,reflectionSky(u,ray).mul(vec3(.449,.524,.587)),ray.y.mul(.18).add(.57))
    .add(tex(31,plane.mul(.24)).mul(.076));
  const sign=mix(tint,ink.rgb,ink.a),metal=tint.mul(tex(37,plane.mul(1.58)).mul(.25).add(.844));
  const color=id.lessThan(2).select(concrete,id.equal(2).select(name,id.equal(3).select(glass,id.equal(4).select(sign,metal))));
  const glint=id.greaterThan(4).select(live(u.sun).dot(ray).max(0).pow(37).mul(.12),float(0));
  m.colorNode=linear(color);
  m.setupLightingModel=()=>new SurfaceLighting(u,n,(base,shade)=>
    fogged(u,lit(u,base,n,shade).add(glint),vec3(0)));
  return m
}

const field=`
fn featureHash(p:vec2f)->f32{
  var a=fract(p.xyx*vec3f(.1031,.103,.0973));
  a+=vec3f(dot(a,a.yzx+33.33));
  return fract((a.x+a.y)*a.z);
}
${scannedRelief}`;

// Temin's bridge uses the same metre projection on the upright and
// inclined castings, with leaf cards sharing the mesh and shadow pass.
const willow=wgslFn(`
fn teminBridge(pos:vec3f,n:vec3f,eye:vec3f,coords:vec2f,id:f32,tint:vec3f,
    palette:texture_2d_array<f32>,tiles:sampler)->mat3x3f{
  var base=tint;
  var normal=n;
  var q=pos-vec3f(-1736.4,1.35,-101.8);
  q.y-=q.x*(.00562-.000395*q.x);
  if(id>=40.){
    let leaf=textureSample(palette,tiles,coords,i32(id));
    let blade=leaf.rgb/max(.36,leaf.a);
    base*=select(blade,vec3f(.257+.987*blade.g),id==60.);
    if(id!=60.&&id>=48.){base*=.87;}
    normal=normalize(n+vec3f(0.,.19,0.));
    return mat3x3f(base,normal,vec3f(leaf.a,0.,0.));
  }
  if(id<9.){
    let a=abs(n);
    let st=select(select(q.xy,q.zy,a.x>a.z),q.xz,a.y>.712);
    let dust=vec2f(dot(st,vec2f(1.24,.63)),dot(st,vec2f(-.63,1.24)));
    let grit=textureSample(palette,tiles,dust*1.12,3).g-.342;
    let speck=textureSample(palette,tiles,st*1.83,45).g-.426;
    let patina=textureSample(palette,tiles,st*.618,31).r-.591;
    let pores=textureSample(palette,tiles,st*1.07,37).g-.622;
    var height=grit*.67+pores*.58+speck*.62;
    if(id==6.){
      let edge=smoothstep(2.29,2.94,abs(q.z)+patina*.38);
      base*=1.+.97*grit+.57*speck+.36*pores+.155*patina;
      base*=mix(vec3f(1.),vec3f(.72,.65,.57),edge);
      base*=1.-.36*smoothstep(2.76,2.91,abs(q.z));
      let tag=select(37.,51.,q.x<0.);
      let bend=.082*roughLine(q.z*2.7,tag)+.04*roughLine(q.z*11.,tag)+.021*roughLine(q.z*41.,tag);
      let seam=abs(abs(q.x)-5.911-bend-.076*q.z);
      let px=clamp(fwidth(q.x),.002,.1);
      base*=1.-.59*(1.-smoothstep(.002,.01+px,seam))*min(1.,.023/px);
      let ramp=smoothstep(5.92,7.21,abs(q.x)+.16*patina+.163*speck);
      base*=mix(vec3f(1.),select(vec3f(.561,.559,.591),vec3f(1.,.94,.82),q.x<0.),ramp);
    }else if(id==8.){
      base*=.83+.29*pores+.57*patina+.32*grit;
    }else{
      let old=step(id,2.5);
      let run=textureSample(palette,tiles,st*vec2f(3.4,.163),31).g;
      let lines=textureSample(palette,tiles,st*vec2f(.402,13.8),31).r-.591;
      let stain=smoothstep(.044,.37,patina*.69+(.58-run)*.87);
      let lime=smoothstep(.159,.241,speck+pores*.735+patina*.33+grit*.365);
      let pits=smoothstep(.124,.305,-grit+speck*.68);
      var blotch=.952+.486*patina+.62*pores-.237*stain;
      if(id==3.||id==4.){
        blotch+=.59*lines+.372*grit;
        blotch-=.122*(1.-smoothstep(.09,.37,q.y));
        if(id==4.){blotch-=.19*stain+.21*(.59-run);}
      }else{
        blotch+=1.25*grit+.97*speck-.25*pits+.05*lines;
        if(id==1.){blotch-=.144*smoothstep(.72,.866,q.y);}
      }
      if(id==7.){blotch*=.59+.40*smoothstep(-1.3,-.23,q.y);}
      if(id==5.){blotch*=.76+.23*smoothstep(.33,.47,q.y);}
      base*=blotch;
      base=mix(base,vec3f(.817,.795,.705),lime*(.211+.682*old));
      height+=.31*lime-.55*pits;
    }
    let amount=select(.00208,.00136,id==6.)*(1.-smoothstep(5.,19.,distance(pos,eye)));
    normal=raised(n,dpdx(pos),dpdy(pos),height,amount);
  }
  return mat3x3f(base,normal,vec3f(1.));
}
fn roughLine(y:f32,tag:f32)->f32{
  let p=vec2f(floor(y),tag);
  return mix(featureHash(p),featureHash(p+vec2f(1.,0.)),fract(y))-.5;
}
${field}`);

function temin(m,u){
  const map=texture(u.palette.value);
  const data=willow(positionWorld,axis,cameraPosition,uv(),id,tint,map,sampler(map)).toVar();
  const n=data.element(1),leaf=id.greaterThanEqual(40);
  m.colorNode=linear(data.element(0));
  m.maskNode=data.element(2).x.greaterThanEqual(.36);
  m.maskShadowNode=leaf.not().or(map.sample(uv()).depth(id.clamp(0,75).toInt()).a.greaterThanEqual(.39));
  m.setupLightingModel=()=>new SurfaceLighting(u,n,(base,shade)=>{
    const transmitted=n.dot(live(u.sun)).negate().max(0).mul(.29).mul(shade).add(.13);
    const bounce=leaf.select(base.mul(transmitted),vec3(0));
    return fogged(u,litAt(u,base,n,shade).add(bounce),n)
  });
  return m
}

// Alumni Park. Match terrace-bronze.js, including the two biased grain
// frequencies cut into the casting and its independently filtered glass.
const chasing=wgslFn(`
fn bronze(pos:vec3f,n:vec3f,eye:vec3f,st:vec2f,id:f32,tint:vec3f,
    palette:texture_2d_array<f32>,tiles:sampler)->mat4x4f{
  var albedo=tint;
  let p=pos.xy+pos.z*vec2f(.48,-.71);
  let stain=textureSample(palette,tiles,p*.37,37).r;
  let grain=textureSample(palette,tiles,p*1.79,37).r;
  var height=(stain-.45)*.002+(grain-.45)*.0011;
  var normal=n;
  var rough=.39f;
  var metal=.83f;
  let nearby=1.-smoothstep(6.,19.,length(eye-pos));
  if(id==2.||id==6.){
    let f=fract(st);
    let cell=min(f,1.-f);
    let fw=max(fwidth(st),vec2f(.001));
    let aa=max(fw.x,fw.y);
    let joint=min(cell.x,cell.y);
    let stripe=1.-abs(fract(st.x*.25)*4.-2.);
    let blend=mix(smoothstep(-fw.x*.55,fw.x*.55,stripe),.5,smoothstep(1.,3.,fw.x));
    let edge=(1.-smoothstep(.024,.075+.11*aa,joint))*(1.-smoothstep(.19,.85,aa));
    let tile=featureHash(floor(st))-.5;
    var paint=mix(vec3f(.827,.039,.089),vec3f(1.,.965,.883),blend);
    if(id==6.){paint=vec3f(.63,.064,.091);}
    paint*=.97+tile*.16*(1.-smoothstep(.3,.8,aa));
    albedo=albedo.r*mix(paint,vec3f(.38,.335,.296),edge*.79);
    height=.0011*smoothstep(0.,.17,joint)+.00053*tile+.00018*grain;
    height*=1.-smoothstep(.18,.66,aa);
    metal=.095;
    rough=.24+edge*.45;
  }else if(id==4.){
    metal=0.;rough=.83;
    albedo*=.77+.24*grain+.16*stain;
  }else if(id==3.){
    let lines=st.y*15.+.22*stain;
    let seam=pow(.5+.5*cos(lines*6.283),3.)*(1.-smoothstep(.2,.55,fwidth(lines)));
    height-=.00075*seam;
    albedo*=(1.-.48*seam)*(.48+.52*smoothstep(0.,.14,min(st.y,1.-st.y)));
  }else if(id==1.||id==7.){
    let at=select(st,st.yx,id==7.);
    let bend=.006*sin(32.*at.y+29.*at.x)+.009*stain;
    let q=vec2f(at.x+bend,at.y*.21);
    let rake=textureSample(palette,tiles,q*.81,37).r-.445;
    let nick=textureSample(palette,tiles,q*2.7,37).g-.445;
    let a=(q.x+.012*rake)*410.;
    let fade=1.-smoothstep(.22,.6,fwidth(q.x)*65.);
    let slope=vec2f(.083*sin(a)+.046*cos(1.63*a),.028*sin(a*.33))*fade+
      vec2f(1.39*rake+.98*nick,.58*nick-.31*rake);
    let offset=.5+nearby*clamp(slope,vec2f(-.235),vec2f(.235));
    normal=tangentMap(n,dpdx(pos),dpdy(pos),dpdx(at),dpdy(at),offset,1.);
    albedo*=1.+nearby*.78*slope.x;
    rough=.44;
  }else if(id==5.){metal=.41;rough=.55;}
  let bump=raised(normal,dpdx(pos),dpdy(pos),height,nearby);
  normal=normalize(normal+clamp(bump-normal,vec3f(-.25),vec3f(.25)));
  let patina=smoothstep(.15,.58,grain)*.15+.85;
  let variation=stain+.5*grain-.66;
  albedo*=1.+.56*variation;
  return mat4x4f(vec4f(albedo,metal),vec4f(normal,rough),vec4f(patina,variation,nearby,0.),vec4f(0.));
}
${field}`);

function sculpture(m,u){
  const map=texture(u.palette.value);
  const data=chasing(positionWorld,axis,cameraPosition,uv(),id,tint,map,sampler(map)).toVar();
  const albedo=data.element(0),surface=data.element(1),finish=data.element(2);
  const n=surface.xyz,rough=surface.w,metal=albedo.w;
  m.colorNode=linear(albedo.rgb);
  m.setupLightingModel=()=>new SurfaceLighting(u,axis,(base,shade)=>{
    const v=eye.normalize(),ray=v.negate().reflect(n);
    const color=surfaceLight(u,base,n,shade,rough.add(finish.y.mul(.13)),float(.93),float(1.04));
    const ground=vec3(.28,.203,.134).mul(ray.y.mul(.22).add(.87));
    const env=mix(ground,reflectionSky(u,ray),ray.y.smoothstep(-.1,.38));
    const hue=mix(vec3(1),base.add(.001).normalize().mul(1.67),metal.mul(.75));
    const sheen=base.r.max(base.b).smoothstep(.024,.42);
    const fresnel=v.dot(n).saturate().oneMinus().pow(5);
    const polish=env.mul(hue).mul(metal.mul(.38).add(fresnel.mul(.4)).add(.023))
      .mul(rough.mul(.56).oneMinus()).mul(finish.x).mul(sheen.mul(.57).add(.43));
    const result=color.add(polish.mul(finish.z.mul(.32).add(.68)));
    const excess=result.sub(.74).max(0);
    return fogged(u,result.sub(excess).add(excess.div(excess.mul(3.85).add(1))),n)
  });
  return m
}

const finishes=new Map([
  ['Alumni Park sculpture',sculpture],
  ['Lakeshore Path at Willow Creek',temin],
  ['North Park Street pedestrian bridge',parkBridge],
  ['Concession menus',menu]
]);

export function infrastructureMaterial(mesh,src){
  const finish=finishes.get(mesh.name);
  if(!finish)return lightingProp(mesh,src);
  const m=new MeshStandardNodeMaterial({side:src.side,fog:false,toneMapped:false});
  return finish(m,src.uniforms)
}
