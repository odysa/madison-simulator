// PBR rail, ballast, ties and crossing timbers from railroad.js. Reuse
// the terrain's tessellation-free parallax and tangent-space filtering.
import {attribute,cameraPosition,modelWorldMatrix,positionGeometry,positionWorld,
  sampler,texture,uv,varying,vec2,vec3,vec4,wgslFn} from 'three/tsl';
import {actorSurface,linear,litActor,live} from './actor-lighting.js';
import {scannedRelief} from './game-relief.js';
import {surfaceLight} from './campus-daylight.js';
import {foggedEarlyBeams} from './campus-climate.js';

const finish=wgslFn(`
fn railFinish(vTile:f32,vColor:vec3f,vP:vec3f,vN:vec3f,vUv:vec2f,eye:vec3f,settings:vec2f,
    palette:texture_2d_array<f32>,tiles:sampler,relief:texture_2d_array<f32>,rs:sampler,
    scan:texture_2d_array<f32>,ss:sampler)->mat4x4f{
  let dx=dpdx(vP);let dy=dpdy(vP);
  let id=floor(vTile+.5);
  let p=vP.xz;
  let n=normalize(vN);
  let d=distance(eye,vP);
  let close=1.-smoothstep(9.,34.,d);
  let nearby=1.-smoothstep(11.,24.,d);
  var base=vColor;
  var normal=n;
  var rough=.82;var cavity=.88;var gloss=.25;
  var exposedSurface=1.;

  if(id==1.){
    // Narrow wheel-burnished steel running surface on top of the railhead.
    let streak=textureSample(palette,tiles,vec2f(vUv.x*.22,vUv.y*3.6),31).r-.5;
    let edge=smoothstep(.22,.5,abs(vUv.y-.5));
    let oxide=vec3f(.30,.23,.18);
    base=mix(vColor*(.94+.12*streak),oxide,edge*.62);
    normal=raised(n,dx,dy,streak*.45-edge*.3,.001*close);
    rough=mix(.34,.66,edge);
    cavity=.94-.16*edge;
    gloss=mix(.78,.28,edge);
    exposedSurface=.25;
  }else if(id==2.){
    // Deeply oxidized weathered iron rail web, flared foot and tie plates.
    let mottling=textureSample(palette,tiles,p*1.65,31).rgb-.5;
    let grain=textureSample(palette,tiles,p*2.4,37).rgb-.5;
    let rust=smoothstep(-.22,.28,mottling.r+.55*grain.g);
    base=mix(vColor,vColor*vec3f(1.18,.80,.62),rust)*(1.+.18*mottling.g+.14*grain.r);
    normal=raised(n,dx,dy,mottling.r+grain.b,.0022*close);
    rough=.80+.08*rust;
    cavity=.80;
    gloss=.22-.08*rust;
    exposedSurface=.45;
  }else if(id==6.){
    // Coarse cool-gray crushed granite ballast bed with organic pebble-scattered
    // outer shoulders that blend seamlessly into the campus limestone corridor.
    let lat=abs(vUv.y-.5)*2.; // 0 at track center, 1 at outer toe
    let detail=textureSample(palette,tiles,p*.14,31).rgb-.5;
    let pebble=textureSample(palette,tiles,p*1.75,37).rgb-.5;
    // Break up straight outer shoulder edges with crushed-stone silhouette noise.
    if(lat>.70){
      let ragged=lat+.26*detail.r+.18*pebble.g;
      if(ragged>.96){discard;}
    }
    let gUV=p/2.15;
    let gUV2=mat2x2f(.82,.57,-.57,.82)*p/1.18;
    let stoneA=textureSample(palette,tiles,gUV,5).rgb;
    let stoneB=textureSample(palette,tiles,gUV2,5).rgb;
    let fineStone=textureSample(palette,tiles,p/1.72,37).rgb;
    var gravel=mix(stoneA,stoneB,.46);
    var closeUV=mat2x2f(.971,.239,-.239,.971)*p/1.76+detail.rg*.045;
    if(nearby>0.){
      let trace=closeHit(scan,ss,6,closeUV,dpdx(closeUV),dpdy(closeUV),dx,dy,n,normalize(eye-vP),d,.0095,settings);
      let hit=trace[0];
      closeUV=trace[1].xy;
      gravel=mix(gravel,hit.rgb*(.82+.32*hit.a),.86*nearby);
    }
    gravel=mix(gravel,fineStone,.34-.24*nearby);
    // Desaturate toward cool salt-and-pepper crushed granite matching UW-Madison ballast,
    // brightening gently toward ground.js limestone at outer shoulder toes.
    var luma=dot(gravel,vec3f(.30,.58,.12));
    let shoulder=smoothstep(.56,.96,lat);
    let granite=mix(gravel,vec3f(luma),.44)*mix(vec3f(.78,.80,.82),vec3f(.96,.99,1.02),shoulder);
    // Enhance angular crushed-stone dark crevices and speckle contrast.
    let speckle=clamp((gravel.r-luma)*1.6+pebble.r*.42,-.24,.24);
    base=granite*(.96+.20*detail.y+.45*speckle);
    // Subtle iron-oxide / brake-dust rust patina directly along the rail lines.
    let railBand=exp(-pow(abs(lat-.46)/.10,2.));
    base=mix(base,base*vec3f(.96,.83,.74),railBand*.28);
    // Subtle oil darkening right along the track centerline.
    let centerOil=exp(-pow(lat/.22,2.));
    base*=1.-.08*centerOil*(.5+.5*detail.r);
    var micro=textureSample(relief,rs,gUV,5);
    var bumped=tangentMap(n,dx,dy,dpdx(gUV),dpdy(gUV),micro.xy,.95*close);
    if(nearby>0.){
      let rLayer=textureSampleGrad(relief,rs,closeUV,22,dpdx(closeUV),dpdy(closeUV));
      let accented=tangentMap(n,dx,dy,dpdx(closeUV),dpdy(closeUV),rLayer.xy,1.25*close);
      bumped=normalize(mix(bumped,accented,.84*nearby));
      micro=mix(micro,rLayer,.84*nearby);
    }
    normal=raised(bumped,dx,dy,dot(base,vec3f(.30,.58,.12)),.0068*close);
    rough=mix(.94,.88,shoulder);
    cavity=.44+.56*micro.a;
    gloss=.18;
  }else if(id==3.||id==4.){
    // Buried weathered creosote crossties (3) and flush silver-gray crossing planks (4).
    let wuv=select(vUv,vec2f(vUv.x,vUv.y*.22+.18),id==4.);
    let rawWood=mix(textureSample(palette,tiles,wuv,12).rgb,textureSample(palette,tiles,wuv,44).rgb*vec3f(1.03,.99,.95),.66);
    let luma=dot(rawWood,vec3f(.30,.58,.12));
    let age=textureSample(palette,tiles,p*.62,31).rgb-.5;
    let dust=textureSample(palette,tiles,p*1.55,37).rgb-.5;
    let data=textureSample(relief,rs,wuv,12);
    if(id==4.){
      // Pale sun-bleached silver-gray oak planks (matching Union South img3.png).
      let bleached=mix(rawWood,vec3f(luma*1.20),.82);
      base=vColor*bleached*(.95+.14*age.g+.10*dust.r);
      // Subtle longitudinal plank borders and transverse timber butt joints every ~2.4 m.
      let edgeSeam=1.-smoothstep(.016,.048,min(vUv.y,1.-vUv.y));
      let butt=1.-smoothstep(.008,.024,abs(fract(vUv.x*.22+.37)-.5));
      let wear=smoothstep(-.12,.38,age.r)*close;
      base*=1.-.16*edgeSeam-.22*butt*close-.06*wear;
      normal=tangentMap(n,dx,dy,dpdx(wuv),dpdy(wuv),data.xy,.44*close);
      normal=raised(normal,dx,dy,-edgeSeam*.35-butt*.55,.0016*close);
      rough=.86;
      cavity=.64+.36*data.a;
      gloss=.13;
      exposedSurface=.32;
    }else{
      // Sun-bleached, ballast-dusted weathered gray-brown ties nestled in crushed rock.
      let weathered=mix(rawWood,vec3f(luma*1.08),.68);
      base=vColor*weathered*(.93+.18*age.g+.14*dust.b);
      // Organic crushed-granite gravel scattering along tie edges and tucked ends.
      let edgeMask=1.-smoothstep(.0,.32,min(vUv.y,1.-vUv.y));
      let endMask=smoothstep(.60,.98,abs(fract(vUv.x/1.6)-.5)*2.);
      let gritPatch=smoothstep(-.18,.22,age.r+.75*dust.g);
      let spill=clamp((edgeMask*.60+endMask*.50)*(.42+.58*gritPatch),0.,.82);
      let stoneTex=textureSample(palette,tiles,p/2.0,5).rgb;
      let sLuma=dot(stoneTex,vec3f(.30,.58,.12));
      let stoneDust=mix(stoneTex,vec3f(sLuma),.45)*vec3f(.78,.80,.82);
      base=mix(base,stoneDust,spill);
      normal=tangentMap(n,dx,dy,dpdx(wuv),dpdy(wuv),data.xy,.68*close);
      rough=.92;
      cavity=.50+.50*data.a;
      gloss=.10;
      exposedSurface=.95;
    }
  }else{
    // Recessed dark flangeway slot along the inner gauge edge at crossings.
    let grit=textureSample(palette,tiles,p*1.7,37).rgb;
    base=vColor*(.80+.32*grit);
    rough=.96;
    cavity=.55;
    gloss=.04;
    exposedSurface=.28;
  }
  return mat4x4f(vec4f(base,exposedSurface),vec4f(normal,0.),vec4f(rough,cavity,gloss,0.),vec4f(0.));
}
${scannedRelief}`);

export function tracks(src){
  const u=src.uniforms,m=actorSurface(src);
  const n=varying(modelWorldMatrix.mul(vec4(attribute('normal','vec3'),0)).xyz).normalize();
  const palette=texture(u.palette.value),relief=texture(u.reliefMap.value),scan=texture(u.closeTex.value);
  const settings=vec2(live(u.highQuality),live(u.microContrast));
  const material=finish(attribute('tile','float'),attribute('tint','vec3'),positionWorld,n,uv(),
    cameraPosition,settings,palette,sampler(palette),relief,sampler(relief),scan,sampler(scan)).toVar();
  const base=material.element(0),face=material.element(1).xyz,props=material.element(2);
  return litActor(m,u,n,shade=>{
    const rgb=surfaceLight(u,base.rgb,face,shade,props.x,props.y,props.z,positionWorld,cameraPosition,base.a);
    return linear(foggedEarlyBeams(u,rgb,face))
  })
}

// Field and goal nets are two-sided, sub-pixel wires. Evaluate the fade
// at mesh vertices, preserving wire coverage on the way to the horizon.
const layout=wgslFn(`
fn fieldLayout(tile:f32,st:vec2f,d:f32)->mat3x3f{
  var grid=vec2f(st.x+st.y,st.x-st.y)*12.5;
  var radius=vec2f(.028);
  var fade=1.-smoothstep(18.,47.,d);
  if(tile<0.){
    grid=vec2f(st.x*7.,0.);
    radius=vec2f(.092,0.);
    fade=1.-smoothstep(32.,76.,d);
  }else if(tile>0.){
    grid=st*tile;
    radius=vec2f(select(.023,.034,tile>15.));
    fade=1.-smoothstep(29.,65.,d);
  }
  return mat3x3f(vec3f(grid,fade),vec3f(radius,0.),vec3f(0.));
}`);
const coverage=wgslFn(`
fn fieldCoverage(grid:vec2f,radius:vec2f,fade:f32)->f32{
  let w=max(fwidth(grid),vec2f(.001));
  let edge=abs(fract(grid+.5)-.5);
  var line=clamp(.5+(radius-edge)/w,vec2f(0.),min(vec2f(1.),2.*radius/w));
  line=mix(line,2.*radius,smoothstep(vec2f(.48),vec2f(1.),w));
  return (1.-(1.-line.x)*(1.-line.y))*fade;
}`);

export function fieldNet(src){
  const m=actorSurface(src);
  const field=layout(attribute('tile','float'),uv(),positionGeometry.sub(cameraPosition).length()).toVar();
  const st=varying(field.element(0));
  m.colorNode=linear(vec3(.115,.142,.151));
  m.opacityNode=coverage(st.xy,varying(field.element(1).xy),st.z);
  return m
}
