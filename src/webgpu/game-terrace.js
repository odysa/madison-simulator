// Match terrace-botany.js and enamel.js. These surfaces share geometry
// with the sun-depth pass, but depth uses different alpha cutoffs.
import {MeshStandardNodeMaterial} from 'three/webgpu';
import {atan,attribute,cameraPosition,cameraViewMatrix,dFdx,dFdy,float,instanceColor,
  mix,modelWorldMatrix,normalGeometry,normalWorldGeometry,output,positionGeometry,positionLocal,
  positionWorld,referenceAttribute,sampler,texture,uniform,uv,varying,vec2,vec3,vec4,
  wgslFn} from 'three/tsl';
import {SurfaceLighting,litAt,surfaceLight} from './campus-daylight.js';
import {fogged} from './campus-climate.js';
import {reflectionSky} from './game-lake.js';
import {traceReflection,rayInfluence} from './game-rays.js';

const live=w=>uniform(w.value).onRenderUpdate(()=>w.value);
const linear=c=>c.max(0).pow(2.2);
// Preserve the characteristic stamped Terrace chairs and expanded mesh.
// Same signed distances and aperture counts as stamp.js.
export function stamp(id){
  const q=uv().sub(.5),r=q.length();
  const net=vec2(q.x.add(q.y),q.x.sub(q.y)).mul(34).fract().sub(.5).abs();
  const footprint=dFdx(uv()).length().max(dFdy(uv()).length());
  const gap=net.x.max(net.y).sub(.357).add(footprint.smoothstep(.0032,.0088).mul(.373));
  const wire=r.greaterThan(.454).select(float(1),gap).min(float(.5).sub(r));
  const small=id.greaterThan(30.5),count=small.select(float(16),float(22));
  const rays=atan(q.y,q.x.add(.000001)).mul(.15915494).mul(count);
  const d=rays.add(.5).fract().sub(.5).abs().mul(6.28318531).div(count).mul(r);
  const lo=small.select(float(.164),float(.151)),hi=small.select(float(.427),float(.463));
  const t=r.sub(lo).div(hi.sub(lo)).clamp(0,1);
  const cut=t.mul(.009).add(.016).mul(t.mul(4).mul(t.oneMinus()).max(0).pow(.708));
  const mask=d.sub(cut).max(lo.sub(r)).max(r.sub(hi));
  return id.greaterThan(31.5).select(wire,float(.499).sub(r).min(r.sub(.006)).min(mask))
}

export function emboss(n,height,amount,limit){
  const dx=dFdx(positionWorld),dy=dFdy(positionWorld);
  const a=dy.cross(n),b=n.cross(dx),det=a.dot(dx);
  const shift=a.mul(dFdx(height)).add(b.mul(dFdy(height))).mul(amount).mul(det.sign());
  const bumped=n.sub(shift.div(det.abs().max(.000001))).normalize();
  return limit?n.add(bumped.sub(n).clamp(-limit,limit)).normalize():bumped
}

function enamel(m,u){
  const id=attribute('tile','float'),tint=attribute('tint','vec3');
  const leaf=id.greaterThan(47.5),perforated=id.greaterThan(29.5);
  const map=texture(u.palette.value),sample=map.sample(uv()).depth(id.round().clamp(0,75).toInt());
  const rim=stamp(id),metal=perforated.not().or(rim.greaterThanEqual(0));
  m.maskNode=leaf.select(sample.a.greaterThanEqual(.42),metal);
  m.maskShadowNode=leaf.select(sample.a.greaterThanEqual(.45),id.greaterThanEqual(32.5).or(metal));
  const d=cameraPosition.sub(positionWorld),v=d.normalize();
  const surface=normalWorldGeometry;
  const face=surface.dot(v).lessThan(0).select(surface.negate(),surface);
  const edge=perforated.select(rim.smoothstep(.001,.007).oneMinus(),float(0));
  const paint=tint.mul(edge.mul(.198).oneMinus()).add(vec3(.058,.043,.014).mul(edge));
  const mark=positionWorld.xz.mul(3.56).add(positionWorld.y.mul(vec2(.357,2.88)));
  const dust=map.sample(mark).depth(37).r;
  const near=d.length().smoothstep(6,14).oneMinus();
  const coat=emboss(face,dust.mul(.14).sub(edge),near.mul(.00107),.273);
  const vein=emboss(face,sample.g,float(.0017));
  const n=leaf.select(vein,coat);
  m.normalNode=n.transformDirection(cameraViewMatrix);
  m.roughnessNode=leaf.select(float(.73),dust.mul(.146).add(.367));
  m.aoNode=leaf.select(float(.962),float(.965));
  m.colorNode=linear(leaf.select(sample.rgb.mul(tint),paint));
  m.setupLightingModel=()=>new SurfaceLighting(u,face,(color,shade)=>{
    const gloss=leaf.select(float(.344),float(.743));
    const raw=surfaceLight(u,color,n,shade,m.roughnessNode,m.aoNode,gloss);
    const reflected=v.negate().reflect(n);
    const sparkle=live(u.sun).dot(reflected).saturate();
    const fres=n.dot(v).saturate().oneMinus().pow(4);
    const patina=map.sample(mark.mul(.293)).depth(31).b.sub(.5);
    const aged=raw.mul(patina.mul(.106).add(.974));
    const fleck=map.sample(mark.mul(3.27)).depth(37).r;
    const wear=float(.5).sub(dust).add(float(.5).sub(fleck).mul(.114)).smoothstep(.231,.364).mul(near);
    const worn=mix(aged.mul(dust.mul(.079).add(.951)),vec3(.294,.211,.127),wear);
    const sky=mix(vec3(.315,.244,.154),reflectionSky(u,reflected),reflected.y.smoothstep(-.08,.33));
    const influence=near.mul(rayInfluence(u,positionWorld,1));
    const rays=traceReflection(u,sky,positionWorld,n,reflected,influence.mul(.819));
    const falloff=shade.mul(.28).add(.72).mul(near);
    const radiance=rays.mul(fres.mul(.211).add(.037)).mul(falloff);
    const local=worn.mul(float(.974).sub(fres.mul(.149))).add(radiance);
    const reflectedLight=mix(worn,local,influence).add(rays.mul(fres.mul(.149).add(.025)).mul(falloff).mul(influence.oneMinus()));
    const key=vec3(1,.939,.841).mul(shade).mul(sparkle.pow(112).mul(.224).add(sparkle.pow(13).mul(.036)));
    const bounce=vec3(.069,.051,.034).mul(n.y.mul(.58).add(.42)).mul(color);
    const lit=d.length().lessThan(15).select(reflectedLight,aged).add(key).add(bounce);
    const compressed=lit.div(lit.sub(.874).max(0).mul(.72).add(1));
    return fogged(u,leaf.select(raw,compressed),n)
  });
  return m
}

// Keep the LOD-0 petals, fall mums and the switchgrass in the same
// surveyed footprint. Only the bloom layers are tinted per instance.
function planting(mesh,m,u,tile){
  const stem=attribute('tint','vec3');
  let p=positionGeometry,n=normalGeometry,tint=stem;
  let bend=tile.equal(2).select(uv().y.pow(2).mul(.011),float(0));
  if(mesh.isInstancedMesh){
    const pose=referenceAttribute('instanceMatrix','mat4');
    const x=pose.element(0).xyz,y=pose.element(1).xyz,z=pose.element(2).xyz;
    const scale=vec3(x.dot(x),y.dot(y),z.dot(z)).max(.0001);
    const local=n.div(scale);
    n=x.mul(local.x).add(y.mul(local.y)).add(z.mul(local.z));
    if(mesh.instanceColor){
      const flower=tile.add(2).abs().lessThan(.1).or(tile.equal(6))
        .or(tile.greaterThan(71.5).and(tile.lessThan(73.5)));
      const pigment=referenceAttribute('instanceColor','vec3');
      tint=stem.mul(flower.select(pigment,vec3(1)));
    }else{
      const d=cameraPosition.xz.sub(pose.element(3).xz).length();
      p=p.mul(d.smoothstep(5.96,8.83).oneMinus());
    }
    bend=p.y.max(0).mul(y.y).mul(mesh.instanceColor ? .014 : .036);
    p=pose.mul(vec4(p,1)).xyz;
  }
  const time=live(u.time),phase=p.x.mul(.77).add(time.mul(1.51)).add(p.z.mul(.51));
  const sway=phase.sin().add(p.z.mul(1.41).add(time.mul(1.89)).cos().mul(.62));
  const vertex=p.add(vec3(.894,0,.447).mul(bend).mul(sway));
  m.positionNode=vertex;
  if(mesh.isInstancedMesh){
    // The matrix and optional color reference are per draw. Override the
    // generic instancing step to avoid applying either transform twice.
    const hasColor=!!mesh.instanceColor;
    m.setupPosition=()=>{
      positionLocal.assign(vertex);
      if(hasColor)instanceColor.assign(vec3(1));
      return positionLocal
    }
  }
  return {normal:varying(modelWorldMatrix.mul(vec4(n,0)).xyz).normalize(),tint:varying(tint)}
}

// Evaluate the different pigments, silhouettes and vein heights together.
// Use explicit gradients for the atlas reads in the material branches.
const botany=wgslFn(`
fn botany(pos:vec3f,n:vec3f,tint:vec3f,tile:f32,st:vec2f,fine:f32,frost:f32,aa:f32,
    palette:texture_2d_array<f32>,tiles:sampler,florets:texture_2d_array<f32>,petals:sampler)->mat4x4f{
  let id=i32(floor(tile+.5));
  let dx=dpdx(pos);
  let dy=dpdy(pos);
  let sx=dpdx(st);
  let sy=dpdy(st);
  var mask=1.;
  var cutoff=.351;
  var color=tint;
  var vein=0.;
  var gloss=0.;
  var transmission=.045;
  if(id>=40){
    var stamp=vec4f(0.);
    if(id==72||id==73){
      let layer=i32(round((tile-f32(id))*16.));
      stamp=textureSampleGrad(florets,petals,st,layer,sx,sy);
      if(id==73){stamp*=1.-smoothstep(.384,.501,length(st-.5));}
    }else{
      stamp=textureSampleGrad(palette,tiles,st,id,sx,sy);
    }
    mask=stamp.a;
    cutoff=select(.351,.346,id==72);
    let natural=stamp.rgb/max(.147,stamp.a);
    if(id==72||id==73){
      let center=smoothstep(.467,.93,natural.g);
      let ivory=smoothstep(.563,.849,tint.b);
      let petal=mix(tint,vec3f(1.,.679,.239),center*(.36+.59*ivory));
      color=petal*(1.-natural.g*vec3f(.034,.252,.357)*(1.-.836*ivory))*(.128+natural.r*.94);
      vein=natural.b*.001135;gloss=.116;transmission=.087;
    }else if(id>=48&&id<=60){
      color=natural*tint;
      vein=natural.g*.0012;gloss=.048;transmission=.027;
    }else{
      let root=smoothstep(.016,.862,st.y);
      color*=natural*(.512+.633*root);
      gloss=.047;transmission=.092*root;
    }
  }else if(id==6){
    let bloom=textureSampleGrad(palette,tiles,st,73,sx,sy);
    color=vec3f(.137,.191,.069)*(1.-bloom.a)+color*bloom.rgb*.824;
  }else if(id==5){
    var weights=n*n;
    weights*=weights;
    weights/=dot(weights,vec3f(1.));
    let p=pos*1.533;
    let green=textureSampleGrad(palette,tiles,p.yz,41,dx.yz*1.533,dy.yz*1.533)*weights.x+
      textureSampleGrad(palette,tiles,p.xz,41,dx.xz*1.533,dy.xz*1.533)*weights.y+
      textureSampleGrad(palette,tiles,p.xy,41,dx.xy*1.533,dy.xy*1.533)*weights.z;
    color*=(green.rgb+vec3f(.231,.314,.126)*(1.-green.a))*1.17;
    vein=green.g*.0014;gloss=.038;
  }else if(id==4||id==1){
    let s=abs(st.x-.5);
    let f=saturate(st.y);
    let lines=abs(fract((f-.623*s+s*s*.41)*6.42)-.5);
    let rib=1.-smoothstep(.005,.052,s);
    let branches=1.-smoothstep(.016,.104,lines);
    let detail=select(.41,1.,id==4);
    let bones=(.298*rib+.136*branches*(1.-s))*fine*detail;
    color=mix(color,vec3f(.94,.926,.762),bones);
    let scale=vec2f(3.83,4.17);
    let surface=textureSampleGrad(palette,tiles,pos.xz*scale+pos.y*.974,41,
      dx.xz*scale+dx.y*.974,dy.xz*scale+dy.y*.974).g;
    color*=.844+.44*surface;
    let tooth=.032*sin(f*62.+sin(f*17.))+.057*(lines-.5);
    mask=.494+tooth-s;cutoff=.021;
    vein=bones*.00063+surface*.00047;gloss=.075;transmission=.094;
  }else if(id==2||id==3){
    let fiber=1.-smoothstep(.045,.167,abs(st.x-.5));
    color*=1.+.179*fiber*fine;
    if(id==3){color*=1.11;}
    gloss=.057;transmission=.221;
  }
  let w=clamp(fwidth(mask)*.461,.055,.32);
  let opacity=select(step(cutoff,mask),smoothstep(max(.018,cutoff-w),cutoff+w,mask),aa>.5);
  let winter=vec3f(.52,.41,.29)*(.35+.75*dot(color,vec3f(.33,.52,.15)));
  color=mix(color,winter,.88*frost);
  let a=cross(dy,n);
  let b=cross(n,dx);
  let det=dot(a,dx);
  let shift=(dpdx(vein)*a+dpdy(vein)*b)*fine*sign(det);
  var bumped=n;
  if(fine>.001&&vein>0.){
    let candidate=normalize(n-shift/max(abs(det),.000001));
    bumped=normalize(n+clamp(candidate-n,vec3f(-.451),vec3f(.451)));
  }
  return mat4x4f(vec4f(color,opacity),vec4f(bumped,gloss),vec4f(transmission,0.,0.,0.),vec4f(0.));
}`);

function garden(mesh,m,u){
  const tile=attribute('tile','float'),id=tile.round();
  const {normal,tint}=planting(mesh,m,u,tile);
  const palette=texture(u.palette.value),florets=texture(u.florets.value);
  const flower=id.equal(72).or(id.equal(73));
  const layer=tile.sub(id).mul(16).round().clamp(0,3).toInt();
  const rays=florets.sample(uv()).depth(layer).a;
  const disk=rays.mul(uv().sub(.5).length().smoothstep(.384,.501).oneMinus());
  const foliage=palette.sample(uv()).depth(id.clamp(0,75).toInt()).a;
  const stamp=flower.select(id.equal(73).select(disk,rays),foliage);
  m.maskShadowNode=id.lessThan(40).or(stamp.greaterThanEqual(.409));
  const eye=cameraPosition.sub(positionWorld),fine=eye.length().smoothstep(2.8,7.6).oneMinus();
  const coverage=u.coverageOn?live(u.coverageOn):float(0);
  const parts=botany(positionWorld,normal,tint,tile,uv(),fine,live(u.foliageYear).x,coverage,
    palette,sampler(palette),florets,sampler(florets)).toVar();
  const paint=parts.element(0),n=parts.element(1).xyz,gloss=parts.element(1).w,transmission=parts.element(2).x;
  m.maskNode=paint.a.greaterThanEqual(id.greaterThanEqual(40).select(float(.014),float(.012)));
  m.alphaToCoverage=true;
  m.outputNode=vec4(output.rgb,paint.a);
  m.colorNode=linear(paint.rgb);
  m.normalNode=n.transformDirection(cameraViewMatrix);
  m.setupLightingModel=()=>new SurfaceLighting(u,n,(color,shade)=>{
    const sun=live(u.sun);
    const late=sun.y.smoothstep(.275637,.601815).oneMinus().mul(live(u.keyLight).z.oneMinus());
    const light=mix(vec3(1,.949,.769),vec3(1,.769,.519),late);
    const wrap=n.negate().dot(sun).saturate();
    const tip=flower.select(shade.oneMinus().mul(.067),float(0));
    const glow=light.mul(shade.mul(wrap).add(.246)).mul(transmission).add(.064).add(tip).mul(color);
    const h=sun.add(eye.normalize()).normalize();
    const shine=light.mul(n.dot(h).saturate().pow(26)).mul(gloss).mul(shade).mul(fine);
    return fogged(u,litAt(u,color,n,shade).add(glow).add(shine),n)
  });
  return m
}

export function terraceMaterial(mesh,src){
  const u=src.uniforms;
  const flowers=u.florets?.value?.isDataArrayTexture;
  if(!flowers&&src.userData?.raySurface!=='enamel'&&!src.fragmentShader.includes('float sunburst('))return null;
  const m=new MeshStandardNodeMaterial({side:src.side,fog:false,toneMapped:false});
  for(const k of ['name','shadowSide','depthTest','depthWrite','polygonOffset','polygonOffsetFactor','polygonOffsetUnits']){
    if(src[k]!==undefined)m[k]=src[k]
  }
  return flowers?garden(mesh,m,u):enamel(m,u)
}
