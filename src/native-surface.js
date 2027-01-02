import {RepeatWrapping} from 'three';
import {angle as fuguAngle,floor as fuguFloor,origin as fuguOrigin} from './fugu-plan.js';
import {BOOKSTORE_AO_BOXES,BOOKSTORE_LIGHTS,angle as bookstoreAngle,floor as bookstoreFloor,origin as bookstoreOrigin} from './bookstore-plan.js';
import {snackWGSL} from './native-snack.js';
import {riderWGSL} from './native-rider.js';
import {machineWGSL} from './native-machine.js';
import {contactWGSL} from './native-contact.js';
import {buckyWGSL} from './native-bucky.js';
import {visitorWGSL} from './native-visitors.js';
import {trafficWGSL} from './native-traffic.js';
import {waterfrontKind} from './native-waterfront.js';
import {armoryWGSL} from './armory-light.js';
import {pondWGSL} from './native-pond.js';
import {terraceWGSL} from './terrace-field.js';
import {vehicleWGSL} from './native-vehicles.js';
import {swatches} from './outdoor-materials.js';
import {architectureWGSL,streetWGSL} from './native-architecture.js';
import {outlookKinds} from './native-surface-textures.js';
import {indoorWGSL} from './native-indoor.js';
import {classifyCollege} from './native-college.js';
import {BLEACHERS} from './landmark-bleachers.js';
import {PANEL as BANNER_PANEL} from './landmark-banners.js';
import {flagClothWGSL} from './flag-cloth.js';
import {side as trailSide,pixels as trailPixels} from './trail.js';
import {hagenah} from './hagenah-site.js';
import {welcomeFountain,ALUMNI_SIGN_TILE,ALUMNI_GLOW_TILE,ALUMNI_WATERFALL_TILE} from './alumni-park-site.js';
import {roomStride} from './window-programs.js';
import {windowWGSL} from './native-windows.js';
export {createSurface} from './native-surface-textures.js';

// Depth materials intentionally disable colorWrite. The colour-pass skip
// rules must never turn their cutout geometry into an opaque rectangle.
export function depthKind(m,light){
  if(m===light.armoryDepth)return 22;
  if(m.userData?.terraceEnamel)return 24;
  if(m.map&&m.alphaTest>0)return 4;
  const u=m.uniforms;
  return u?.nature?20:u?.florets?21:u?.trees?3:0
}

// Traffic shares its uniforms between the opaque body and the transparent
// windows. The paddle shaft distinguishes the kayak from the other cockpits.
export function rayReceiverMaterial(m){
  const tag=m.userData?.raySurface,u=m.uniforms;
  if(tag==='glass'||tag==='enamel')return true;
  if(u?.ride)return u.ride.value.z>=.42&&u.shape?.value.y>.5;
  return !!(u?.rider&&u.shaft)
}

// Lighting and palette samplers are shared. Keep material-specific data
// alongside the per-draw transform, including the current streaming fade.
export function classify(material,geometry,object){
  const u=material.uniforms||{},a=geometry.attributes;
  // These have their own depth and blend state. The draw list still sorts
  // reflection and lamp cards by material.transparent.
  const outlook=object.name==='Opal light'?87:outlookKinds.get(material.name);
  if(outlook)return {kind:outlook,extra:[u.late?.value||0,+!!(u.panorama??u.skyDome)?.value,u.seconds?.value||0,+!!u.climate]};
  const library=u.illumination&&classifyCollege(material);
  if(library)return library;
  const waterfront=waterfrontKind(material,a,object);
  if(waterfront)return {kind:waterfront,waterfront:true,transparent:material.transparent};
  if(u.pantry)return {kind:64,transparent:material.transparent};
  if(u.hot&&u.source&&u.progress)return {kind:65,transparent:true};
  if(u.moves)return {kind:62,transparent:material.transparent};
  if(object.userData?.motoShadow)return {kind:63,transparent:true};
  if(u.bodies)return {kind:a.who?61:60,transparent:true};
  if(u.buckyMap)return {kind:66,extra:[u.emote?.value?.x||0,0,0,0],transparent:false};
  if(material.userData?.buckySign)return {kind:66,extra:[0,1,0,0],transparent:false};
  if(u.buckySegs)return {kind:67,transparent:true};
  if(material.colorWrite===false||a.emitter||a.leafOrigin||a.rainSeed||
     object.name==='Rain streaks'||object.name==='Lights at night'||
     (!material.depthWrite&&material.side===1&&u.skyDome&&!a.tint))return {skip:true};
  const kind=(material.userData?.raySurface==='enamel'||material.userData?.terraceEnamel)?24:u.notices?25:object.name==='Hearths'?11:
    object.name==='Alumni Park sculpture'?32:
    material.userData?.fieldWire?30:
    object.name==='Terrace tree wells and cast iron grates'?29:
    object.name==='Limestone coping and mulched beds'?26:
    object.name==='Granite seating steps and level promenades'?27:u.campusSignals?28:a.spot?15:object.name==='Terrace table and foot contacts'?16:
    object.name==='Soft interior contacts'?17:object.name==='Madison curbs and streetwork'?19:a.footprint?18:u.groundMap?1:u.tufts?2:u.nature?20:u.florets?21:u.trees?3:u.crowns?4:u.woods?5:
    u.rider?7:u.wardrobe?8:u.ride?9:u.signs||u.plates?10:a.coat?11:u.letterMask?12:u.banners?31:
    u.board||u.map||material.map||material.emissiveMap?13:a.joint?14:0;
  const fade=object.userData?.treePhase?.value||u.levelCoverage?.value||0;
  let x=u.wallBlend?.value||0,y=0,z=0;
  if(kind===1&&u.shoulders?.value){
    y=u.tileOrigin.value.x;z=u.tileOrigin.value.y
  }
  if(kind===1&&fade&&u.morphDirection?.value){
    const t=Math.abs(fade)-1;
    x=u.morphDirection.value>0?1-t:t
  }else if(kind===5){
    x=u.bounds.value.x
  }else if(kind===7){
    x=u.steering?.value||0;y=u.rolling?.value||0;z=u.braking?.value||0
    const heading=u.direction?.value
    return {kind,extra:[x,y,z,Math.atan2(heading?.y||0,heading?.x??1)],transparent:material.transparent}
  }else if(kind===12&&u.bayPlate){
    // Match the actual ready plate bound to each slot. A stale completion
    // from another street must not replace the current tenant.
    if(u.sideMap.value.image?.width)y=u.bakery.value?2:1;
    if(u.bayMap.value.image?.width)z=u.bayPlate.value
  }else if(kind===11){
    x=u.wool?0:1;
    y=u.late?.value||0;
    z=object.name==='Hearths'?3:material.transparent?1:0
  }else if(kind===20&&u.woodReach?.value){
    x=u.woodReach.value.x;y=u.woodReach.value.y
  }else if(kind===21){
    x=object.isInstancedMesh&&!object.instanceColor?1:0
  }else if(kind===10){
    return {kind,extra:[0,0,0,0],prop:u.propFade?.value||0,transparent:material.transparent}
  }else if(kind===14){
    // Pedestrian accessories and fallback figures forward their distance fade
    // as fade-out amount (0 = opaque, 1 = gone) so opaque draws skip the branch.
    const alpha=u.alpha?u.alpha.value:1;
    return {kind,extra:[0,0,0,alpha<.998?1-alpha:0],transparent:material.transparent}
  }else if(kind===28){
    const phases=u.campusSignals.value
    // Street furniture forwards its streaming dissolve radius (street.js).
    return {kind,extra:[phases.x,phases.z,phases.y,phases.w],prop:u.propFade?.value||0,transparent:material.transparent}
  }else if(kind===9){
    const paint=u.bodyColor?.value;
    x=paint?.r??paint?.x??paint?.[0]??1;y=paint?.g??paint?.y??paint?.[1]??1;z=paint?.b??paint?.z??paint?.[2]??1
  }else if((kind===0||kind===13)&&(material.isMeshStandardMaterial||material.isMeshBasicMaterial||material.userData?.bookstore||material.userData?.fugu)){
    const map=material.uniforms?.map?.value||material.map||material.emissiveMap,basic=material.isMeshBasicMaterial?1:0;
    const emMap=material.emissiveMap?1:0;
    const rx=map?Math.max(1,Math.min(15,Math.round(map.repeat.x))):1;
    const ry=map?Math.max(1,Math.min(15,Math.round(map.repeat.y))):1;
    const wrap=map&&(map.wrapS===RepeatWrapping||map.wrapT===RepeatWrapping||rx>1||ry>1)?1:0;
    const r6=Math.max(0,Math.min(63,Math.round((material.roughness??.5)*63)));
    const m6=Math.max(0,Math.min(63,Math.round((material.metalness??0)*63)));
    x=1|(basic<<1)|(emMap<<2)|(wrap<<3)|(r6<<4)|(m6<<10)|(rx<<16)|(ry<<20);
    const em=material.emissive,ei=material.emissiveIntensity??1;
    if(em&&ei>0){
      const er=em.r*ei,eg=em.g*ei,eb=em.b*ei,peak=Math.max(er,eg,eb);
      if(peak>1e-6){
        const r8=Math.round(er/peak*255),g8=Math.round(eg/peak*255),b8=Math.round(eb/peak*255);
        y=r8|(g8<<8)|(b8<<16);
        z=peak
      }
    }
  }
  return {kind,extra:[x,y,z,kind===11?0:fade],transparent:material.transparent}
}


const srgbChannel=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
const bookstoreLightPosWGSL=BOOKSTORE_LIGHTS.map(([x,y,z,,,range])=>`vec4f(${x},${y},${z},${range})`).join(',');
const bookstoreLightColWGSL=BOOKSTORE_LIGHTS.map(([,,,hex,intensity])=>{
  const r=(srgbChannel((hex>>16&255)/255)*intensity).toFixed(3);
  const g=(srgbChannel((hex>>8&255)/255)*intensity).toFixed(3);
  const b=(srgbChannel((hex&255)/255)*intensity).toFixed(3);
  return `vec3f(${r},${g},${b})`;
}).join(',');

const bookstoreAoBoxWGSL=BOOKSTORE_AO_BOXES.map(([x,z,hw,hd])=>`vec4f(${x},${z},${hw},${hd})`).join(',');

export const surfaceWGSL=`
@group(1) @binding(0) var repeating:sampler;
@group(1) @binding(1) var clamped:sampler;
@group(1) @binding(2) var colors:texture_2d_array<f32>;
@group(1) @binding(3) var relief:texture_2d_array<f32>;
@group(1) @binding(4) var closeUp:texture_2d_array<f32>;
@group(1) @binding(5) var detailSheet:texture_2d<f32>;

${armoryWGSL}
${pondWGSL}
${indoorWGSL}
${architectureWGSL}
${streetWGSL}
${vehicleWGSL}
${riderWGSL}
${snackWGSL}
${trafficWGSL}
${visitorWGSL}
${contactWGSL}
${buckyWGSL}
${machineWGSL}
${terraceWGSL}
${flagClothWGSL}
override coverEdges:bool=false;
fn bannerDrape(s:vec2f,panel:f32,t:f32)->f32{
  let loose=sin(3.14159*s.x)*sin(3.14159*s.y);
  let crease=sin(s.x*31.+panel*2.1+s.y*2.4)*.011*(.35+s.y*s.y)
    +sin(s.x*13.+s.y*5.-panel)*.012;
  return crease+loose*(.055*sin(t*.9+panel*1.3+s.y*3.)+.018*sin(t*2.3-s.x*5.+panel));
}
fn bannerPoint(source:vec3f,normal:vec3f,s:vec2f,panel:f32,t:f32)->Arm{
  let size=vec2f(${BANNER_PANEL.width},${(BANNER_PANEL.top-BANNER_PANEL.bottom).toFixed(3)});
  let right=cross(vec3f(0.,1.,0.),normal);
  let d=bannerDrape(s,panel,t);
  let e=.01;
  let across=(bannerDrape(s+vec2f(e,0.),panel,t)-d)/(e*size.x);
  let up=(bannerDrape(s+vec2f(0.,e),panel,t)-d)/(e*size.y);
  return Arm(source+normal*d,normalize(normal-right*across-vec3f(0.,up,0.)));
}
fn deform(p:vec3f,n:vec3f,tile:f32,uv:vec2f,hinge:vec3f)->vec3f {
  let k=select(i32(obj.params.x),surfaceKind,surfaceKind>=0);
  let t=frame.eyeTime.w;
  var point=p;
  if(k==1){
    point.y+=obj.extra.x*hinge.x;
  }else if(k==4||(k==5&&abs(tile-2.)<.5)){
    let delta=frame.eyeTime.xz-p.xz;
    let right=vec2f(delta.y,-delta.x)/max(.001,length(delta));
    point+=vec3f(right.x,0.,right.y)*n.x*(2.*uv.x-1.);
  }else if(k==12){
    point+=.25*obj.extra.x*hinge;
  }
  return point;
}

fn paletteAt(id:i32,uv:vec2f)->vec4f {
  return textureSample(colors,repeating,uv,clamp(id,0,75));
}
fn campusHash(p:vec2f)->f32 {
  var a=fract(p.xyx*vec3f(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
// Same two drift scales as the campus climate shader. Anchor the
// pattern to the ground so it stays still while the camera moves.
fn driftNoise(p:vec2f)->f32{
  let a=floor(p);
  let f=smoothstep(vec2f(0.),vec2f(1.),fract(p));
  return mix(mix(campusHash(a),campusHash(a+vec2f(1.,0.)),f.x),
    mix(campusHash(a+vec2f(0.,1.)),campusHash(a+1.),f.x),f.y);
}
fn snowDrift(p:vec3f)->f32{
  return .62*driftNoise(p.xz*.73)+.38*driftNoise(p.xz*3.9+p.y);
}
// climate-shader.js snowOn / snowed for exposed surfaces (with optional
// exposure factor matching exposedSurface in WebGL 2).
fn snowOnExposed(p:vec3f,up:f32,exposure:f32)->f32{
  if(frame.weather.y<.004||up<=.299||exposure<=0.){return 0.;}
  let drift=snowDrift(p);
  let slope=smoothstep(.42,.77,up+.24*(drift-.5));
  return slope*smoothstep(0.,.3,frame.weather.y*exposure*1.32-drift)*smoothstep(1.05,1.62,distance(frame.eyeTime.xyz,p));
}
fn snowOn(p:vec3f,up:f32)->f32{
  return snowOnExposed(p,up,1.);
}
fn snowed(base:vec3f,p:vec3f,up:f32,exposure:f32)->vec3f{
  let cover=snowOnExposed(p,up,exposure);
  return select(base,mix(base,vec3f(.902,.921,.951),cover),cover>0.);
}
fn seamMask(uv:vec2f,halfGap:vec2f)->f32{
  let d=.5-abs(fract(uv)-.5);
  let footprint=max(fwidth(uv),vec2f(.0001));
  let a=1.-smoothstep(halfGap-footprint*.48,halfGap+footprint*.48,d);
  return max(a.x,a.y)*(1.-smoothstep(.17,.95,max(footprint.x,footprint.y)));
}
fn lowSunFactor()->f32{
  let cool=select(frame.climate.x,1.,frame.weather.w>.5);
  return (1.-smoothstep(.275637,.601815,frame.dir.y))*(1.-cool);
}
fn climateToneColor()->vec3f{
  let tone=mix(vec3f(1.),vec3f(1.21,1.23,1.25),frame.climate.x);
  return tone*mix(vec3f(1.),mix(vec3f(.5,.515,.585),vec3f(.565,.52,.485),frame.climate.x),frame.climate.w);
}
fn surfaceAir(clear:vec3f,ray:vec3f)->vec3f{
  let cloud=frame.climate.x;
  let night=frame.climate.w;
  var air=mix(clear,vec3f(.702,.735,.768),cloud);
  air=mix(air,mix(vec3f(.082,.094,.158),vec3f(.212,.19,.178),cloud),night);
  let duskStr=saturate((1.-frame.light.b)/.55);
  if(duskStr>.001){
    let sunXZ=normalize(frame.dir.xz+vec2f(.00001));
    let side=dot(normalize(ray.xz+vec2f(.00001)),sunXZ)*.5+.5;
    let low=exp(-max(0.,ray.y)*4.6);
    let glow=mix(vec3f(.61,.36,.42),vec3f(1.,.56,.27),side*side);
    air=mix(air,glow,duskStr*low*(.18+.62*side*side)*(1.-.45*night));
  }
  return air;
}
fn campusSky(r:vec3f)->vec3f {
  let cloud=frame.climate.x;
  let night=frame.climate.w;
  let isFacade=i32(obj.params.x)==12;
  let useBaySky=isFacade&&obj.extra.z==0.&&textureDimensions(roomProbe).x>1u;
  let usePondSky=!isFacade&&frame.counts.w!=1.&&textureDimensions(pondMirror).x>1u;
  if(useBaySky||usePondSky){
    var sky=vec3f(0.);
    if(night<1.){
      if(cloud<.85){
        let late=lowSunFactor();
        let af=frame.dir.w>=13.&&frame.dir.w<20.;
        let pSun=select(vec3f(.654,.602,.458),vec3f(-.827,.208,.521),af);
        let pTurn=select(.247748,-.0781684,af);
        let pStretch=select(1.469,.7159,af);
        let s=frame.dir.xyz;
        let turned=(atan2(pSun.x,-pSun.z)-atan2(s.x,-s.z))*.1591549431;
        let stRatio=(pSun.y/max(1e-5,length(pSun.xz)))/max(1e-5,s.y/max(1e-5,length(s.xz)));
        let skyTurn=vec2f(pTurn+turned,pStretch*clamp(stRatio,.35,2.6));
        let u=skyTurn.x+atan2(r.x,-r.z)*.1591549431;
        let v=clamp(atan2(max(0.,r.y)*skyTurn.y,max(.000001,length(r.xz)))*.63661977,.001,.999);
        let drift=.0043*sin(frame.eyeTime.w*.0048)*(1.-smoothstep(.48,.941,dot(r,s)));
        var a=select(textureSampleLevel(pondMirror,repeating,vec2f(u+drift,v),.02).rgb,
          textureSampleLevel(roomProbe,repeating,vec2f(u+drift,v),.02).rgb,useBaySky);
        let vivid=1.-smoothstep(.54,.89,a.r);
        a*=mix(vec3f(1.,1.013,1.),vec3f(.879,1.014,1.058),vivid);
        a=mix(a,a*vec3f(1.16,1.22,1.14)+vec3f(.035,.055,.065),(1.-late)*vivid*.5);
        if(late>.01){
          let horizon=1.-smoothstep(.0,.36,r.y);
          let side=saturate(dot(r,s));
          let disc=smoothstep(.999947,.999993,side);
          a*=mix(vec3f(.88,.76,.74),vec3f(1.16,.88,.68),horizon*(.49+.51*side));
          a=mix(a,vec3f(1.,.88,.72),.2*pow(side,15.));
          a+=vec3f(.64,.49,.33)*disc+vec3f(.138,.097,.044)*pow(side,487.);
          a=mix(a,vec3f(.96,.76,.60),horizon*.32);
        }
        a=mix(a,mix(vec3f(.812,.864,.916),vec3f(.96,.77,.62),late),.327*(1.-smoothstep(.0,.14,v)));
        sky=mix(a,mix(vec3f(.702,.735,.768),vec3f(.67,.696,.727),smoothstep(.01,.35,r.y)),smoothstep(0.,.85,cloud));
      }else{
        sky=mix(vec3f(.702,.735,.768),vec3f(.67,.696,.727),smoothstep(.01,.35,r.y));
      }
    }
    if(night>.004){
      let up=saturate(r.y);
      let nAir=mix(vec3f(.071,.086,.15),vec3f(.018,.028,.069),smoothstep(0.,.62,up))+vec3f(.16,.105,.062)*exp(-up*7.);
      let cCloud=mix(vec3f(.212,.19,.178),vec3f(.125,.117,.128),smoothstep(.02,.6,r.y));
      sky=mix(sky,mix(nAir,cCloud,cloud*.94),night);
    }
    let duskStr=saturate((1.-frame.light.b)/.55);
    if(duskStr>.001){sky=mix(sky,surfaceAir(sky,r),duskStr);}
    let thick=1.-exp(-frame.weather.z*420./(max(0.,r.y)*2.4+.35));
    return mix(sky,surfaceAir(vec3f(.79,.83,.86),r),thick);
  }
  let daylight=mix(vec3f(.71,.79,.89),vec3f(.25,.43,.69),saturate(r.y));
  let deck=mix(daylight,vec3f(.563,.598,.625),cloud);
  return mix(vec3f(.106,.113,.123),deck,smoothstep(-.08,.2,r.y));
}
// Match the seasonal pigments in climate-shader.js. Keep the original
// variation in brightness across the survey and within each tree.
fn seasonTurf(turf:vec3f)->vec3f{
  let year=frame.foliageYear;
  let value=dot(turf,vec3f(.33,.56,.11));
  let lush=mix(vec3f(.62,1.12,.36),vec3f(.7,1.19,.37),year.z)*value;
  return mix(mix(turf,lush,.62*year.y),vec3f(1.12,1.,.7)*value,.85*year.x);
}
fn seasonCrown(pigment:vec3f)->vec3f{
  let year=frame.foliageYear;
  let green=mix(vec3f(.52,.86,.27),vec3f(.78,1.08,.34),year.z)*dot(pigment,vec3f(.38,.52,.1));
  let twig=vec3f(.46,.41,.37)*(.45+.75*dot(pigment,vec3f(.33,.55,.12)));
  return mix(mix(pigment,green,year.y),twig,year.x);
}
// The terrain material supplies the same 64 KiB growth field as
// grass-field.js in the binding otherwise reserved for room light charts.
fn meadowAt(p:vec2f,h:f32,dist:f32,detail:vec2f)->vec3f{
  let growth=textureSample(roomLight,repeating,mat2x2f(.019078,.011358,-.011358,.019078)*p)-.5;
  let fine=mat2x2f(.147231,-.085612,.085612,.147231)*p+.107*growth.rg;
  let fescue=textureSample(roomLight,repeating,fine)-.5;
  let laid=p+.137*detail+.174*growth.rg+.023*fescue.rg;
  let sod=mat2x2f(.833,.553,-.553,.833)*laid;
  let cut=paletteAt(36,sod/2.27).rgb-vec3f(.322,.379,.1);
  let stem=paletteAt(1,p/2.863).rgb-vec3f(.514,.529,.238);
  var lawn=.671*cut+.43*stem;
  let range=select(24.,50.,frame.lawnInfo.w>1.5);
  if(dist<range){
    let blades=textureSample(closeUp,repeating,sod/1.75,2);
    let rolled=blades.rgb*(.897+.168*blades.a)-vec3f(.426,.493,.241);
    lawn=mix(lawn,rolled*1.117,.829*(1.-smoothstep(11.,range,dist)));
  }
  let stress=dot(growth.rgb,vec3f(.765,.478,.227))+.413*fescue.r+.052*smoothstep(2.,14.,h)-.039;
  let straw=.134*growth.g+.497*fescue.g+.911*fescue.b;
  let faded=.091+.639*smoothstep(-.165,.374,stress)+.27*smoothstep(.013,.29,straw);
  let tone=mix(vec3f(${swatches.turf.join(',')}),vec3f(${swatches.dormant.join(',')}),faded)/255.;
  let across=.9877*p.y-.1564*p.x;
  let nap=sin(across*1.82+.931*growth.r+.057*sin(.186*dot(p,vec2f(.9877,.1564))));
  let stripe=(smoothstep(-.36,.36,nap)-.5)*.031*(1.-.56*faded)*(1.-smoothstep(.31,1.61,fwidth(across)));
  let rough=dot(growth.yzw,vec3f(.018,.069,.082))+dot(fescue,vec4f(.064,.148,.197,.238));
  let grey=dot(lawn,vec3f(.25,.65,.1));
  return max(vec3f(.023),tone+mix(vec3f(grey),lawn,.62)*.87)*(1.+stripe+rough);
}
// Match curb masks from the terrain worker. RGB selects one of eight
// surveyed substrates and alpha encodes building / tree contact shadows.
struct TerrainSample { color:vec3f, rough:f32, pores:f32, turf:f32, ao:f32, shine:f32, exposure:f32 }
fn terrainAt(i:Vary,dist:f32)->TerrainSample {
  let p=i.world.xz;
  let mask=textureSample(detailSheet,clamped,i.uv);
  let detail=paletteAt(31,p*.026).rgb-.5;
  var layers=mask.rgb;
  var trail=0.;
  var shoulder=0.;
  // ground.js omits the unpaved Temin path from the ordinary splat.
  // Terrain reuses the indoor sunlight slot for its surveyed shoulders.
  if(textureDimensions(roomSun).x==${trailSide}u){
    let field=textureSampleLevel(roomSun,clamped,((p-obj.extra.yz)*${trailPixels}.+2.)/${trailSide}.,0.).r;
    let offset=(1.-field)*4.46-2.1;
    shoulder=saturate(1.+offset/2.1);
    let patchNoise=paletteAt(31,p*.319+detail.xy*.071).g-.5;
    let crumbs=paletteAt(37,p/.941+detail.yx*.018).b-.53;
    let windrow=.221*sin(.62*p.x-.966*p.y)+.18*sin(.821*p.y+1.492*p.x);
    let brink=offset+windrow*.413+detail.r*.748+patchNoise*.632+crumbs*.368;
    let crossing=1.-smoothstep(.54,.93,mask.r+mask.g*.77)*(1.-mask.b)*smoothstep(-1.07,.85,brink);
    trail=(1.-smoothstep(-.174,.368,brink))*crossing;
    layers=mix(layers,vec3f(0.,0.,1.),trail);
  }
  let m=mix(layers,smoothstep(vec3f(.132),vec3f(.868),layers),.69*(1.-smoothstep(7.,34.,dist)));

  let uv=mat2x2f(.99984,-.018,.018,.99984)*p;
  let joint=seamMask(uv/1.98,vec2f(.004));
  var road=paletteAt(3,p/3.).rgb;
  // Poured carriageway sections from road-surface.js. Paint remains a
  // separate mask, so the road finish cannot cover crossings or lane lines.
  let johnson=p.y>520.&&p.y<563.&&p.x> -579.&&p.x<432.6;
  let university=p.y>390.&&p.y<428.&&p.x> -819.&&p.x<339.1;
  let paved=(p.x>= -495.8&&p.x< -334.6)||(p.x>= -57.&&p.x<76.9)||p.x>=207.;
  if(m.g>.01&&(johnson||(university&&paved))){
    let slab=vec2f(p.x+.02*p.y,p.y-.02*p.x)/vec2f(4.58,3.31);
    let fines=paletteAt(37,uv/2.23).rgb;
    let seam=seamMask(slab,vec2f(.0017,.0022));
    road=mix(road,fines,.77)*vec3f(1.043,1.023,1.)*(.979+.045*campusHash(floor(slab))-.28*seam);
  }
  var lawn=vec3f(0.);
  if(all(m<vec3f(.999))){lawn=seasonTurf(meadowAt(p,i.world.y,dist,detail.yx));}
  var pavement=(paletteAt(37,p/1.94).rgb+vec3f(-.061,-.034,.009))*(1.-.24*joint);
  var gravel=paletteAt(5,p/2.489).rgb;
  if(trail>.01){
    let nearby=1.-smoothstep(11.,24.,dist);
    let grain=mat2x2f(.971,.239,-.239,.971)*p/1.848+detail.rg*.052;
    let hit=textureSample(closeUp,repeating,grain,6);
    let rolled=mix(gravel,hit.rgb*(.897+.168*hit.a),.884*nearby);
    let stone=mix(rolled,paletteAt(37,p/1.94).rgb,.46-.362*nearby)*vec3f(.96,.998,1.03);
    let mottling=paletteAt(31,p*.329+detail.yz*.056).x-.5;
    let track=1.-smoothstep(.031,.169,abs(shoulder-.295));
    gravel=mix(gravel,stone*vec3f(1.223,1.147,1.026)*(1.061-.077*shoulder+.225*mottling+.048*track),trail);
  }
  let brick=paletteAt(4,uv/1.8).rgb;
  let forest=paletteAt(38,p/1.75).rgb;
  var pores=0.;
  if(dist<38.&&m.r>0.&&m.b<.4){
    let slab=textureSample(closeUp,repeating,p/1.86,5);
    let worn=slab.rgb*(1.-.24*joint);
    pores=(slab.a-.612)*m.r*(1.-m.g)*(1.-m.b)*(1.-smoothstep(3.5,11.,dist));
    pavement=mix(pavement,worn,(1.-smoothstep(10.,38.,dist))*.33);
  }
  let hard=mix(mix(lawn,pavement,m.r),mix(road,vec3f(.928,.902,.83),m.r),m.g);
  let dirt=mix(mix(gravel,brick,m.r),mix(forest,vec3f(.98,.69,.23),m.r),m.g);
  var tint=mix(hard,dirt,m.b);
  let bed=(1.-m.r)*(1.-m.g)*(1.-m.b);
  let piles=saturate((1.-mask.a)*4.1+detail.z*.72+.061)*.48*bed*(1.-smoothstep(10.,26.,dist))*(1.-frame.foliageYear.w);
  if(piles>.032){
    let uvFall=mat2x2f(.489,-.872,.872,.489)*p/1.534+detail.gb*.075;
    let fall=textureSample(closeUp,repeating,uvFall,7);
    tint=mix(tint,fall.rgb*(.619+fall.a*.634),piles*clamp(1.+(fall.a-.612)*1.89,.28,1.843));
  }
  // Match ground.js:250,294-295: apply detail modulation before snow, then
  // evaluate snow cover here so both surface() and terrainAt() unit tests
  // (tests/native-trail.mjs) observe the same winter snowpack.
  tint*=1.+.17*detail.y;
  let woodland=(1.-smoothstep(.12,.479,m.r))*smoothstep(.483,.703,m.b)*smoothstep(.478,.713,m.g);
  let cleared=max(max(m.r,m.g),trail*.62)*(1.-woodland);
  let exposure=1.-cleared*select(.79,.52,frame.climate.x>.94&&frame.weather.x<.5);
  if(frame.weather.y>.004){
    let up=select(1.,normalize(i.normal).y,dot(i.normal,i.normal)>.0001);
    let damp=frame.weather.x*exposure*smoothstep(-.1,.75,up);
    tint=snowed(tint*(1.-.27*damp),i.world,up,exposure)/(1.-.27*damp);
  }
  let clearing=smoothstep(.73,.998,mask.a+detail.z*.226);
  let turf=max(bed,woodland*clearing);
  let dirtMask=m.b>.5;
  let driveMask=m.g>.5&&!dirtMask;
  let hardMask=m.r>.5&&!driveMask&&!dirtMask;
  let shine=select(select(select(.087,.52,hardMask),.8,driveMask),.32,dirtMask);
  return TerrainSample(tint,mix(.86,.67,m.r)-.189*pores,pores,turf,mask.a,shine,exposure);
}

${windowWGSL}

fn paneFraction(id:i32,uv:vec2f)->f32{
  if(id== -1){return 1.;}
  let edge=abs(fract(uv+.5)-.5);
  let px=clamp(fwidth(uv),vec2f(.0003),vec2f(.28));
  let size=select(select(.025,.032,id== -13),.048,id== -15);
  let bars=smoothstep(max(vec2f(0.),vec2f(size)-.44*px),vec2f(size)+.44*px,edge);
  var amount=bars.x*bars.y;
  if(id== -26){
    let diag=abs(fract(vec2f(uv.x+uv.y,uv.x-uv.y)+.5)-.5);
    amount*=smoothstep(.007,.034+max(px.x,px.y)*.56,min(diag.x,diag.y));
  }
  return amount;
}
fn paneSpecular(cosine:f32,seed:f32)->f32{
  return mix(.165+.04*seed,.86,pow(max(0.,1.-max(.16,cosine)),4.));
}
fn facadeReflectedTree(outdoor:vec3f,p:vec3f,ray:vec3f,horizontal:vec2f,depth:f32)->vec3f{
  let cell=roadCell(p.xz+horizontal*depth);
  if(outsideRoad(cell)){return outdoor;}
  let tree=textureLoad(roomLight,cell,0);
  if(abs(tree.w)<1.){return outdoor;}
  let trunk=tree.xz+roadCenter(cell);
  let delta=trunk-p.xz;
  let along=dot(delta,horizontal);
  if(along<=.5){return outdoor;}
  let x=dot(delta,vec2f(-horizontal.y,horizontal.x));
  let h=abs(tree.w);
  let y=p.y+along*ray.y/max(.05,length(ray.xz))-tree.y;
  var outCol=outdoor;
  if(y<.07&&y> -1.74&&abs(x)<h*.38){
    let shade=(1.-smoothstep(.12,h*.373,abs(x)))*smoothstep(-1.747,.019,y);
    outCol*=1.-.496*shade;
  }
  let pine=tree.w<0.;
  let uv=vec2f(x/(h*select(.89,.61,pine))+.5,y/h);
  let edge=min(uv,1.-uv);
  if(min(edge.x,edge.y)<.006){return outCol;}
  let f=campusHash(floor(trunk*31.));
  let cellX=select(floor(f*2.99),3.,pine);
  let level=clamp(log2(max(.01,along*1.27/h)),.44,3.7);
  let crown=textureSampleLevel(roomPrint,clamped,(vec2f(cellX%2.,1.-floor(cellX*.5))+uv)*.5,level);
  var col=select(seasonCrown(mix(vec3f(.65,.218,.045),vec3f(.93,.66,.15),f)),vec3f(.135,.216,.17),pine);
  col*=crown.rgb*(.48+uv.y*.73);
  if(lowSunFactor()>.01){
    let through=saturate(dot(ray,frame.dir.xyz));
    col*=mix(vec3f(.932,.883,.842),vec3f(1.264,1.072,.678),through*through);
  }
  if(uv.y<.29&&crown.r<.52){col=vec3f(.115,.093,.075);}
  let edgeFade=smoothstep(.006,.036,min(edge.x,edge.y));
  let bare=select(frame.foliageYear.x,0.,pine||uv.y<.29);
  col=mix(col,vec3f(.46,.41,.37)*(.45+.75*dot(col,vec3f(.33,.55,.12))),bare)*climateToneColor();
  return mix(outCol,col,edgeFade*smoothstep(.052,.59,crown.a)*(1.-.72*bare));
}
fn facadeReflection(p:vec3f,n:vec3f,view:vec3f,detail:f32)->vec3f{
  let ray=reflect(-view,n);
  let horizontal=normalize(ray.xz+vec2f(.0001));
  let h=ray.y;
  var sky=campusSky(ray);
  let sunFacing=max(dot(ray,frame.dir.xyz),0.);
  let late=lowSunFactor();
  let glow=pow(sunFacing,12.);
  let shine=pow(sunFacing,793.);
  if(late>.01){
    let glint=.428*shine+1.06*smoothstep(.99948,.99996,sunFacing);
    sky+=vec3f(1.,.744,.409)*(.116*glow+glint);
  }else{
    sky+=vec3f(.96,.762,.55)*(.254*glow+1.48*shine);
  }
  let lake=p.z<101.&&p.x> -212.&&p.x<149.&&ray.z< -.42;
  var surf=select(vec3f(.328,.352,.253),vec3f(.226,.449,.571),lake);
  surf=mix(surf,vec3f(.485,.435,.371),smoothstep(.038,select(.317,.114,lake),-h));
  surf*=mix(vec3f(1.),select(vec3f(1.067,.927,.834),vec3f(1.113,.966,.944),lake),late);
  surf*=.86+.27*paletteAt(31,ray.xz*vec2f(1.3,1.6)/(.148+abs(h))).g;
  var outdoor=mix(surf,sky,smoothstep(.006,select(.172,.043,lake),h));
  if(textureDimensions(roomSun).x>1u&&textureDimensions(roomLight).x>1u){
    if(detail>.21&&h<.867&&h> -.412){outdoor=trafficWalls(outdoor,p,ray,horizontal);}
    if(obj.extra.y==0.&&textureDimensions(roomPrint).x>1u&&detail>.08&&h<.9&&h> -.53){
      let depthsT=array<f32,4>(26.,14.,7.,2.6);
      for(var tIdx=0;tIdx<4;tIdx++){
        if(detail<=.55&&(tIdx==0||tIdx==3)){continue;}
        outdoor=facadeReflectedTree(outdoor,p,ray,horizontal,depthsT[tIdx]);
      }
    }
  }
  return outdoor;
}
fn musicLobbyWGSL(p:vec3f,n:vec3f,view:vec3f)->vec3f{
  let d=p-vec3f(162.71,5.724,400.246);
  let right=vec2f(n.z,-n.x);
  let slope=-vec2f(dot(view.xz,right),view.y)/max(.13,dot(n,view));
  let pos=vec2f(dot(d.xz,right),d.y)+slope*dot(d,n);
  let t=clamp((8.73-pos.y)/max(.005,slope.y),.06,14.);
  let hit=pos+slope*t;
  var interior=vec3f(.32,.236,.158);
  if(t<14.){
    let q=vec2f(hit.x,t);
    let beam=smoothstep(.455,.471,abs(fract(q.x*.178)-.5));
    let grooves=q.x*8.;
    let gap=abs(fract(q*.826)-.5);
    let star=1.-smoothstep(.013,.043+min(.056,fwidth(q.x)),length(gap));
    interior*=1.-.219*fract(grooves)*(1.-smoothstep(.1,.5,fwidth(grooves)));
    interior+=vec3f(.203,.212,.196)*beam+star*vec3f(.91,.79,.58);
  }else if(hit.y<3.9){
    if(hit.y<0.){
      let depth=clamp(-pos.y/min(-.001,slope.y),0.,14.);
      let slab=vec2f(pos.x+slope.x*depth,depth)*.41;
      let seam=abs(fract(slab)-.5);
      let joint=smoothstep(.001,.009+min(.046,fwidth(slab.y)),min(seam.x,seam.y));
      interior=vec3f(.416,.332,.251)*(.797+.208*joint-.357*smoothstep(8.,14.,depth));
    }else{
      let u=abs(fract(hit.x*.24)-.5);
      let pair=step(.3,u)*step(hit.y,2.59);
      let edge=step(.314,u)*step(u,.492)*step(hit.y,2.53);
      interior=mix(vec3f(.405,.047,.117),vec3f(.094,.067,.051),pair);
      interior+=vec3f(.202,.105,.063)*edge;
      interior*=select(.46,.77+.064*hit.y,abs(hit.x)<9.6);
    }
  }
  var ledge=pos+slope*8.;
  ledge+=slope*min(5.9,.051*ledge.x*ledge.x);
  let h=ledge.y-clamp(8.8-ledge.x,-.8,0.)*4.42;
  if(t>8.&&abs(h-3.92)<.572&&abs(ledge.x)<14.){
    let rim=1.-smoothstep(.012,.044+.5*fwidth(h),abs(h-3.63));
    interior=vec3f(.427,.356,.266)+rim*vec3f(.563,.48,.369);
  }
  let post=pos+2.14*slope;
  let bar=abs(fract(post.x*.211)-.5);
  var pole=1.-smoothstep(.027,.032+.107*fwidth(post.x),bar);
  if(t>2.14){
    pole*=select(.235*smoothstep(-1.3,0.,post.y),1.,post.y>0.);
    interior=mix(interior,vec3f(.35,.046,.061)*(.708+bar*11.),pole);
  }
  return interior*(.87+.27*lowSunFactor());
}
fn behindGlassRoom(p:vec3f,n:vec3f,view:vec3f,base:vec3f,seed:f32,pane:vec2f,openingHeight:f32)->vec3f{
  if(n.z>.995&&p.z>399.78&&p.z<401.315&&p.x>147.42&&p.x<180.72&&p.y>5.67&&p.y<14.89){
    return musicLobbyWGSL(p,n,view);
  }
  if(p.x>118.61&&p.x<123.72&&p.z>103.235&&p.z<104.246&&p.y>4.977&&p.y<7.37){
    let at=(p-view*(1.228/max(.217,view.z))).xy;
    let globe=1.-smoothstep(.133,.183,length(vec2f(abs(at.x-121.24)-2.079,at.y-6.492)));
    let trim=smoothstep(.419,.474,abs(fract(at.y*2.07)-.5));
    return vec3f(.213,.192,.109)*(1.-.167*trim)+globe*vec3f(.857,.759,.513);
  }
  let right=vec2f(n.z,-n.x);
  let u=dot(p.xz,right);
  let h=openingHeight;
  let whole=h>.046;
  let sill=select(floor(p.y/3.966)*3.966+.778,p.y-(1.-pane.y)*h,whole);
  var floorY=sill-select(.772,.221,h>2.773);
  var rise=select(3.443,h+1.334,whole);
  let unionArea=p.x> -46.&&p.x<69.&&p.z>6.&&p.z<100.;
  if(unionArea&&p.y<9.54){
    floorY=select(4.256,5.47,p.x< -5.);
    if(p.z>93.&&p.x>4.&&p.x<22.){floorY=8.588;}
    else if(p.z>92.){floorY=5.211;}
    rise=max(3.544,sill+h+.49-floorY);
  }
  let slopes=-vec2f(dot(view.xz,right),view.y)/max(.138,abs(dot(view,n)));
  let y=p.y-floorY;
  let wallDepth=5.86+1.81*seed;
  let reach=select(select(wallDepth,-y/slopes.y,slopes.y< -.0002),(rise-y)/slopes.y,slopes.y>.0002);
  let t=clamp(reach,.117,wallDepth);
  let hit=vec2f(u,y)+slopes*t;
  if(t<wallDepth&&slopes.y>.003){
    let soffit=vec2f(hit.x*.856,t*1.612);
    let gap=abs(fract(soffit+.5)-.5);
    let shadow=1.-smoothstep(.0,.026+.4*fwidth(soffit.y),min(gap.x,gap.y));
    let fixture=vec2f(hit.x*.283,t*.441);
    let d=abs(fract(fixture)-.5);
    let aa=clamp(fwidth(fixture),vec2f(.002),vec2f(.115));
    let light=vec2f(1.)-smoothstep(vec2f(.139,.041)-aa,vec2f(.174,.067)+aa,d);
    let on=step(.262,campusHash(floor(fixture)));
    let lit=light.x*light.y*mix(.142,1.,on)*smoothstep(.38,1.01,t);
    var ceiling=mix(vec3f(.124,.127,.118),vec3f(.225,.211,.186),seed);
    ceiling*=.91+.079*smoothstep(.29,2.21,t)-.11*shadow;
    return ceiling+lit*vec3f(.614,.533,.392)*(.68+.288*seed);
  }
  if(t<wallDepth&&slopes.y< -.003){
    let plank=.811+.164*campusHash(vec2f(floor(hit.x*5.05),floor(t*.39)));
    return vec3f(.154,.112,.074)*plank;
  }
  let front=2.424+seed*.937;
  let work=vec2f(u,y)+slopes*front;
  let edge=1.-smoothstep(.393,.438,abs(fract(work.x*.334)-.5));
  let cabinet=(1.-smoothstep(.826,.861,work.y))*edge;
  let shelf=1.-smoothstep(.022,.055,abs(work.y-.831));
  let grain=campusHash(floor(vec2f(hit.x*.724,hit.y*3.138)));
  let panel=abs(fract(vec2f(hit.x*.378,hit.y*.269))-.5);
  let post=smoothstep(.446,.467,panel.x);
  var wall=mix(base,vec3f(.221,.188,.129),.204+.161*grain);
  wall*=1.-.371*post;
  if(seed<.376){
    let books=campusHash(floor(vec2f(hit.x*13.,hit.y*3.131)));
    let rail=1.-smoothstep(.021,.087,fract(hit.y*3.131));
    let bay=1.-smoothstep(.293,.334,panel.x);
    let spines=mix(vec3f(.094,.073,.061),vec3f(.156,.164,.163),books);
    wall=mix(wall,spines*(1.-.293*rail),bay);
  }
  let wood=vec3f(.176,.123,.081)*(.849+.139*sin(work.x*9.3));
  return mix(wall,wood,cabinet)+vec3f(.089,.071,.056)*shelf*edge;
}
fn deskMask(uv:vec2f,halfSize:vec2f,aa:f32)->f32{
  let d=abs(uv)-halfSize;
  return 1.-smoothstep(-aa,aa,max(d.x,d.y));
}
fn bayX(x:f32,pitch:f32)->f32{return (fract(x/pitch+.5)-.5)*pitch;}
fn furnishing(q:vec2f,x:f32,y:f32,w:f32,h:f32,aa:f32)->f32{
  return deskMask(q-vec2f(x,y),vec2f(w,h),aa);
}
// Exact port of src/campus-rooms.js campusRoom() for all 14 architectural window room styles.
fn campusRoomWGSL(s:f32,pIn:vec2f,slope:vec2f,height:f32,pane:vec2f,seed:f32,range:f32)->vec3f{
  let lakeview=s==1.;let armory=s==2.;
  let books=s==3.||s==4.||s==5.;
  let grainger=s==6.;let commons=s==7.;let dorm=s==8.;let bascom=s==9.;let usouth=s==10.;
  let retail=s>=11.;let coffee=s==11.;let scoop=s==12.;let store=s==13.;let tea=s==14.;
  let openHall=lakeview||armory||commons||usouth||grainger;

  var p=pIn;
  var rise=max(3.25,height+.82);
  if(lakeview&&p.y>3.9&&p.y<8.1){
    p.y-=4.26;
    rise=3.504;
  }else if(retail&&height<1.35){
    p.y=max(2.25,3.52-pane.y*height);
    rise=3.62;
  }else{
    p.y=(1.-pane.y)*height+select(.76,.14,height>2.35);
    rise=max(3.35,height+select(1.05,.72,height>2.35));
  }
  if(dorm){p.x+=seed*5.7;}

  let bayW=select(select(select(select(4.1,3.6,retail),3.3,dorm),3.9,books),4.8,openHall);
  let halfW=bayW*.5;
  let rear=select(select(select(select(select(5.6,4.9,retail),3.8,dorm),5.8,books),6.6,openHall),7.2,lakeview);
  let up=clamp(p.y,.01,rise-.01);

  let tVert=select(rear+1.,select(rise-up,up,slope.y>0.)/max(.0001,abs(slope.y)),abs(slope.y)>.0001);
  let lx=bayX(p.x,bayW);
  var tSide=rear+1.;
  var hitPier=false;
  if(abs(slope.x)>.0002){
    let dirX=-slope.x;
    let t0=(halfW-sign(dirX)*lx)/abs(dirX);
    if(t0>.04&&t0<rear){
      if(!openHall){
        tSide=t0;hitPier=true;
      }else{
        let stepT=bayW/abs(dirX);
        for(var k=0;k<3;k++){
          let tc=t0+f32(k)*stepT;
          if(tc>=rear){break;}
          if(fract(tc/2.85)<.24){tSide=tc;hitPier=true;break;}
        }
      }
    }
  }

  let tHit=min(rear,min(tVert,tSide));
  let isVert=tVert<=tSide&&tVert<rear;
  let isCeil=isVert&&slope.y<0.;
  let isFloor=isVert&&slope.y>=0.;
  let isSide=!isVert&&hitPier&&tSide<rear;

  let hit=vec2f(p.x,up)-slope*tHit;
  let hx=bayX(hit.x,bayW);
  let bay=floor(hit.x/bayW+.5);
  let vSeed=campusHash(vec2f(bay,s));
  let aa=clamp(.0011*(range+tHit)*(1.+length(slope)),.004,.095);

  let oak=vec3f(.235,.156,.098);
  let darkOak=vec3f(.138,.092,.061);
  let stone=vec3f(.285,.264,.234);
  let warmWall=vec3f(.315,.282,.236);
  let slate=vec3f(.165,.176,.186);
  let iron=vec3f(.078,.084,.088);
  let lampWarm=vec3f(1.05,.86,.58);
  let lampClean=vec3f(.96,.92,.82);
  let lampTint=select(lampWarm,mix(lampWarm,lampClean,.48),commons||grainger||books);

  let lPitchX=select(1.9,2.4,openHall);
  let lPitchZ=select(1.85,2.35,openHall);
  let lCell=vec2f(bayX(hit.x,lPitchX),bayX(tHit-1.15,lPitchZ));
  let lDist=length(lCell);
  let pool=exp(-lDist*lDist*.82)*(1.-smoothstep(18.,44.,range));

  var c=warmWall;
  if(isCeil){
    let grid=abs(vec2f(bayX(hit.x,1.42),bayX(tHit,1.34)));
    let beamW=select(.036,.068,lakeview||armory);
    let beam=1.-smoothstep(beamW-aa,beamW+aa,min(grid.x,grid.y));
    let deck=select(select(select(vec3f(.245,.236,.218),vec3f(.185,.145,.112),armory),vec3f(.145,.148,.152),commons||retail),vec3f(.215,.184,.145),lakeview);
    let rib=select(slate*.78,darkOak,lakeview||armory||usouth);
    c=mix(deck,rib,beam);
    let can=1.-smoothstep(.072-aa,.115+aa,lDist);
    let strip=deskMask(lCell,vec2f(.42,.042),aa);
    let linearStyle=select(0.,1.,commons||grainger||books);
    let fixture=mix(can,strip,linearStyle)*smoothstep(.35,.95,tHit);
    let halo=exp(-lDist*3.8)*.16*smoothstep(.35,.95,tHit);
    c+=lampTint*(fixture*.88+halo)*(1.-smoothstep(18.,46.,range));
  }else if(isFloor){
    let plank=campusHash(vec2f(floor(hit.x*4.2),floor(tHit*.65)));
    let seam=1.-smoothstep(.01,.04+aa,abs(fract(hit.x*4.2)-.5));
    let woodFloor=vec3f(.175,.124,.082)*(.86+.22*plank)*(1.-.18*seam);
    let stoneFloor=vec3f(.155,.152,.148)*(.92+.14*campusHash(floor(vec2f(hit.x,tHit)*.9)));
    c=mix(woodFloor,stoneFloor,select(.15,.82,commons||books||grainger||usouth));
    c*=.72+.36*pool;
  }else if(isSide){
    let wainscot=1.-smoothstep(1.12-aa,1.18+aa,hit.y);
    let rail=1.-smoothstep(.02,.048+aa,abs(hit.y-1.17));
    if(openHall){
      let pierCol=select(select(vec3f(.225,.222,.215),vec3f(.205,.125,.092),armory),oak,lakeview||usouth);
      let band=1.-smoothstep(.018,.045+aa,min(abs(hit.y-1.17),abs(hit.y-(rise-.32))));
      c=mix(pierCol,darkOak*.75,band*.65);
    }else{
      let sideWall=select(select(warmWall*.9,mix(warmWall,oak,.28),retail),stone,books);
      c=mix(sideWall,darkOak,wainscot*select(.35,.85,lakeview||bascom||coffee));
      c=mix(c,iron,rail*.35);
    }
    c*=.68+.34*exp(-abs(hit.y-1.65)*.38)*(.75+.25*pool);
  }else{
    let colPilaster=1.-smoothstep(.16-aa,.21+aa,halfW-abs(hx));
    let wainscot=1.-smoothstep(1.14-aa,1.20+aa,hit.y);
    let rail=1.-smoothstep(.018,.048+aa,abs(hit.y-1.19));
    let crown=smoothstep(rise-.26,rise-.16,hit.y);
    if(books){
      let shelfY=hit.y*2.85;
      let shelfRow=floor(shelfY);
      let bookX=hx*14.5+shelfRow*.37;
      let bHash=campusHash(vec2f(floor(bookX)+bay*19.,shelfRow+s*7.));
      let bTone=campusHash(vec2f(floor(bookX)*1.7,shelfRow*3.1));
      var spine=mix(vec3f(.11,.13,.15),vec3f(.31,.21,.14),bHash);
      spine=mix(spine,vec3f(.24,.11,.10),step(.78,bTone)*.65);
      spine=mix(spine,vec3f(.16,.21,.16),step(.88,fract(bHash*5.3))*.65);
      let shelfBoard=1.-smoothstep(.04,.11,fract(shelfY));
      let gap=smoothstep(.04,.14,abs(fract(bookX)-.5));
      let bookH=step(fract(shelfY),.72+.16*bTone);
      var stack=mix(darkOak*.65,spine*(.78+.28*gap),bookH*(1.-shelfBoard));
      stack=mix(stack,darkOak*.9,shelfBoard);
      let caseMask=furnishing(vec2f(hx,hit.y),0.,1.24,halfW-.28,1.22,aa);
      c=mix(stone*.92,stack,caseMask);
      c=mix(c,stone*.85,colPilaster);
    }else if(lakeview){
      c=mix(warmWall*.94,oak,wainscot);
      c=mix(c,darkOak,rail);
      let niche=furnishing(vec2f(hx,hit.y),0.,2.06,halfW-.72,.58,aa);
      let frameOut=furnishing(vec2f(hx,hit.y),0.,2.06,halfW-.64,.65,aa)-niche;
      var artGrad=mix(vec3f(.185,.155,.122),vec3f(.265,.225,.175),smoothstep(1.5,2.6,hit.y));
      artGrad*=.88+.16*sin(hx*1.8+bay*2.3);
      c=mix(c,artGrad,niche*.72);
      c=mix(c,darkOak,frameOut*.85);
      c=mix(c,oak*.82,colPilaster);
      let cove=exp(-abs(hit.y-(rise-.34))*6.5)*.22;
      c+=lampWarm*cove;
    }else if(commons||grainger||usouth){
      let wallBase=select(stone,vec3f(.215,.222,.228),commons);
      let woodBand=smoothstep(.88,.96,hit.y)*(1.-smoothstep(2.25,2.34,hit.y));
      let slat=.88+.12*sin(hx*28.);
      c=mix(wallBase,oak*slat,woodBand*select(.55,.75,commons));
      c=mix(c,slate*.72,1.-smoothstep(.82,.88,hit.y));
      c=mix(c,slate*.85,colPilaster);
      let cove=exp(-abs(hit.y-2.34)*9.)*.24+exp(-abs(hit.y-(rise-.28))*7.)*.18;
      c+=lampTint*cove;
    }else if(armory){
      let brickWall=vec3f(.245,.142,.105)*(.9+.12*campusHash(floor(vec2f(hx*3.,hit.y*6.))));
      c=mix(brickWall,darkOak,wainscot);
      let brace=abs(abs(hx)-halfW+.62*max(0.,hit.y-1.1));
      c=mix(c,iron,1.-smoothstep(.055-aa,.075+aa,brace));
      c=mix(c,darkOak*.85,colPilaster);
    }else if(retail){
      let tintWall=select(select(select(vec3f(.268,.224,.182),vec3f(.255,.225,.192),store),vec3f(.245,.268,.258),scoop),vec3f(.205,.188,.168),coffee);
      c=mix(tintWall,darkOak,wainscot*.92);
      c=mix(c,darkOak*.75,rail);
      let shelfY=hit.y*2.4;
      let shelfLine=1.-smoothstep(.04,.11,fract(shelfY));
      let itemHash=campusHash(vec2f(floor(hx*7.5+bay*11.),floor(shelfY)));
      let itemOcc=step(.28,itemHash)*step(fract(shelfY),.66)*smoothstep(1.22,1.3,hit.y)*(1.-smoothstep(2.45,2.55,hit.y));
      let itemCol=mix(vec3f(.19,.16,.13),vec3f(.34,.26,.19),fract(itemHash*4.7));
      let bayRecess=furnishing(vec2f(hx,hit.y),0.,1.9,halfW-.38,.66,aa);
      c=mix(c,mix(tintWall*.76,itemCol,itemOcc),bayRecess*.85);
      c=mix(c,darkOak*.82,shelfLine*bayRecess);
      c=mix(c,darkOak*.85,colPilaster);
      let underShelf=exp(-abs(hit.y-1.26)*8.)*.24+exp(-abs(hit.y-2.55)*7.)*.22;
      c+=lampWarm*underShelf*bayRecess;
    }else{
      c=mix(warmWall*(.88+.12*vSeed),darkOak,wainscot*select(.45,.9,bascom));
      c=mix(c,darkOak*.75,rail*select(.4,1.,bascom));
      c=mix(c,stone*.78,colPilaster*select(.45,.9,bascom));
    }
    c=mix(c,darkOak*.72,crown*.65);
    let wash=exp(-lCell.x*lCell.x*1.1)*exp(-abs(hit.y-(rise-.75))*.95);
    c+=lampTint*wash*.18;
  }

  if((retail||lakeview)&&tHit>3.15){
    let mid=vec2f(p.x,up)-slope*3.15;
    if(mid.y<1.06){
      let mask=1.-smoothstep(1.02-aa,1.02+aa,mid.y);
      let slat=.9+.1*sin(mid.x*18.);
      let die=darkOak*slat*(.68+.32*smoothstep(0.,1.02,mid.y));
      let topEdge=1.-smoothstep(.008,.038+aa,abs(mid.y-1.02));
      c=mix(c,mix(die,oak*1.18+lampWarm*.08,topEdge),mask*select(.88,.72,lakeview));
    }
  }

  if((lakeview||coffee||tea)&&tHit>1.95){
    let pend=vec2f(p.x,up)-slope*1.95;
    let px=bayX(pend.x,select(2.8,3.4,lakeview));
    let py=pend.y-(rise-.78);
    let rad=length(vec2f(px,py));
    let rod=deskMask(vec2f(px,pend.y-(rise-.38)),vec2f(.009,.38),aa);
    let shadeCap=deskMask(vec2f(px,py-.055),vec2f(.075,.024),aa);
    let orb=1.-smoothstep(.042-aa,.062+aa,rad);
    let softGlow=exp(-rad*8.5)*.22;
    let nearFade=1.-smoothstep(16.,38.,range);
    c=mix(c,iron,max(rod*.65,shadeCap*.8)*nearFade);
    c+=lampWarm*(orb*.72+softGlow)*nearFade;
  }

  let aoY=smoothstep(0.,.38,hit.y)*smoothstep(0.,.38,rise-hit.y);
  let aoZ=select(1.,smoothstep(0.,.55,rear-tHit),isVert||isSide);
  let aoX=select(smoothstep(0.,.36,halfW-abs(hx)),1.,isSide);
  let ao=(.64+.36*aoY)*(.76+.24*aoZ)*(.82+.18*aoX);
  let depthFalloff=.38+.62*exp(-tHit*.21);
  return c*ao*depthFalloff;
}
fn frameExposure(pos:vec3f,n:vec3f,coverage:f32,ordinary:f32)->f32{
  if(lowSunFactor()<.01||frame.sun.w<=0.||coverage<.052||dot(n,frame.dir.xyz)<.015){return ordinary;}
  return sliceShadow(2u,pos+n*.166,n);
}
struct GlassResult { col:vec3f, glow:vec3f }
fn glassColorParts(i:Vary,n:vec3f,view:vec3f)->GlassResult {
  // Match WebGL 2 building-glazing.js: dark room base, recessed ceiling &
  // fixtures, real wall/tree/skyDome reflections, grazing Fresnel and edge seal.
  let horizontal=vec3f(n.z,0.,-n.x);
  let eye=vec2f(dot(view,horizontal),view.y);
  let facing=saturate(abs(dot(view,n)));
  let d=max(.122,facing);
  let coord=vec2f(dot(horizontal,i.world),i.world.y);
  let style=select(0,i32(max(0.,-floor((i.uv.x+.01)/${roomStride}.))),i.tile<0.);
  let slope=eye/d;
  let id=i32(round(i.tile));
  let tenant=i32(round((i.tile-round(i.tile))*16.));
  let range=distance(frame.eyeTime.xyz,i.world);
  let detail=select(1.-smoothstep(42.,91.,range),.52*(1.-smoothstep(12.,36.,range)),frame.lawnInfo.w<.5);
  let registered=i.local.z>.01;
  let openingSeed=campusHash(floor(i.uv)+floor(n.xz*73.)+floor(dot(n,i.world)*.46));
  let lit=select(select(.451,openingSeed,id>=0),round(i.local.x*255.)/255.,registered);
  let surveyed=style==1||(style>=11&&style<=14);
  let shop=surveyed||((id== -1||id== -14)&&tenant!=0);
  let pane=select(vec2f(.5),clamp(vec2f(fract(i.uv.x),.5-.5*i.local.y/max(.01,i.local.z)),vec2f(0.),vec2f(1.)),registered);
  let height=select(0.,i.local.z,registered);

  // Subtle curved pane distortion & smudge (building-glazing.js paneNormal).
  let smudge=paletteAt(31,coord*vec2f(.68,.213)).rgb-.5;
  let regPane=step(.051,height);
  var bow=(pane-.5)*vec2f(.007,-.009)*regPane;
  bow+=.0051*smudge.rg+.0037*vec2f(lit-.5,fract(lit*4.213)-.5);
  let glassN=normalize(n+vec3f(bow.x*horizontal.x,bow.y,bow.x*horizontal.z));

  var room=mix(vec3f(.077,.088,.088),vec3f(.155,.138,.111),lit);
  room*=.834+.185*smoothstep(.012,.31,pane.y);
  var blindsOn=select(0.,1.,id== -13||id>=100);
  if(detail>.147&&abs(n.y)<.267){
    var inside=behindGlassRoom(i.world,n,view,room,lit,pane,height);
    if(style>0&&regPane>.5){
      if(surveyed&&textureDimensions(roomFabric,0).y>1u){
        let plate=max(0,style-10);
        let origin=programs[plate];
        let entry=vec2f(dot(i.world.xz-origin.xy,horizontal.xz),coord.y-origin.z);
        inside=furnishedBay(f32(plate),entry,slope,range);
      }else{
        inside=campusRoomWGSL(f32(style),coord,slope,height,pane,lit,range);
      }
      if(style!=8){blindsOn=0.;}
    }
    if(range<49.&&(id== -1||id== -14)&&(tenant!=0||obj.extra.z==3.)){
      inside=storefront(inside,i.world,n,view,tenant,range);
    }
    room=sqrt(max(vec3f(0.),mix(room*room,inside*inside,.887*smoothstep(.147,.654,detail))));
  }else if(surveyed&&textureDimensions(roomFabric,0).y>1u){
    let plate=max(0,style-10);
    let origin=programs[plate];
    let entry=vec2f(dot(i.world.xz-origin.xy,horizontal.xz),coord.y-origin.z);
    room=furnishedBay(f32(plate),entry,slope,range);
  }
  var blind=0.;
  if(blindsOn>.5&&registered&&lit>=.433){
    let amount=fract(lit*9.173);
    let drop=.124+.789*amount*amount;
    let blindDepth=.109+.045*lit;
    let behindY=pane.y+slope.y*blindDepth/max(.48,height);
    let span=clamp(.56*fwidth(behindY),.0013,.096);
    blind=1.-smoothstep(drop-span,drop+span,behindY);
    let cloth=mix(vec3f(.334,.357,.369),vec3f(.592,.562,.496),fract(lit*16.831))*(.91+.081*smudge.b+.084*pane.y);
    room=sqrt(max(vec3f(0.),mix(room*room,cloth*cloth,.96*blind)));
  }
  room*=.84+.16*smoothstep(.0,.22,pane.y);
  let vestibule=id== -1&&abs(i.world.z-39.47)<.18&&abs(i.world.x+104.405)<4.85&&i.world.y>9.4&&i.world.y<12.9;
  let daySun=(1.-frame.climate.w)*(1.-.35*frame.climate.x)*(1.-.35*lowSunFactor());
  let dayVis=mix(select(.92,.96,shop||vestibule),select(.48,.66,shop||vestibule),daySun);
  let glassAbsorb=mix(vec3f(.92,.96,.95),vec3f(1.),frame.climate.w);
  let roomView=room*dayVis*glassAbsorb;
  let outside=facadeReflection(i.world,glassN,view,detail);
  let grazing=pow(1.-facing,4.);
  let f0=select(.175+.045*lit,.145+.035*lit,shop);
  let fres=mix(f0,.86,grazing);
  let glassTint=mix(vec3f(.84,.92,.96),vec3f(.90,.92,.94),lowSunFactor());
  let mirror=outside*glassTint;
  var col=sqrt(max(vec3f(0.),roomView*roomView*(1.-fres)+mirror*mirror*fres));
  let gap=min(pane,1.-pane);
  let edge=min(gap.x,gap.y);
  let trapped=(1.-smoothstep(.0,.071,edge))*regPane;
  let seal=(1.-smoothstep(.004,.019,edge))*regPane;
  col*=1.-.164*trapped-.216*seal;
  let dust=clamp((smudge.y+.17)*.084,0.,.045);
  col+=dust*(.2+trapped)*vec3f(1.,.925,.847);
  col*=1.+.043*smudge.b;

  // Return pre-climateTone glass color and separate night room glow
  // (building-glazing.js adds climate.y * nightGlow AFTER vColor tinting & paneBlend).
  let occupancy=step(.34,fract(lit*7.31));
  let warmGlow=mix(vec3f(.98,.67,.34),vec3f(.87,.84,.71),fract(lit*23.7))*(.62+.5*fract(lit*3.17))*occupancy;
  let lamp=select(warmGlow*(.32+1.55*dot(room,vec3f(.4,.5,.1))),room*vec3f(.68,.56,.40),shop)*(1.-.35*blind);
  return GlassResult(col,lamp);
}
fn glassColor(i:Vary,n:vec3f,view:vec3f)->vec3f {
  let g=glassColorParts(i,n,view);
  let night=frame.climate.w;
  return g.col*climateToneColor()+select(vec3f(0.),night*g.glow,night>.004);
}
fn surfaceBump(pos:vec3f,n:vec3f,h:f32,strength:f32)->vec3f{
  let dx=dpdx(pos);
  let dy=dpdy(pos);
  let a=cross(dy,n);
  let b=cross(n,dx);
  let det=dot(a,dx);
  let disp=(dpdx(h)*a+dpdy(h)*b)*strength*sign(det);
  return normalize(n-disp/max(abs(det),.000001));
}
fn jointLineWGSL(d:f32,halfWidth:f32,pixel:f32)->f32{
  let a=max(.00032,.5*pixel);
  return clamp((halfWidth+a-d)/(2.*a),0.,min(1.,halfWidth/a));
}
fn stoneFace(local:vec2f,seed:f32,salt:f32,dx:vec2f,dy:vec2f)->f32{
  let row=floor(5.995*seed);
  let x=.607-.163*(row%2.);
  let pitch=vec2f(.295,.111);
  let st=vec2f(x+.043*(salt-.5),.085+row*.1661)+(local-.5)*pitch;
  return textureSampleGrad(colors,repeating,st,46,dx*pitch,dy*pitch).g-.73;
}
fn clayFace(local:vec2f,seed:f32,salt:f32,dx:vec2f,dy:vec2f)->f32{
  let row=floor(9.995*seed);
  let x=.541-.021*step(3.5,row)-(row%2.)*.137+(floor(salt*2.99)-1.)*.253;
  let pitch=vec2f(.178,.058);
  let st=vec2f(x,.956-.098*row)+(local-.5)*pitch;
  return textureSampleGrad(colors,repeating,st,39,dx*pitch,dy*pitch).g-.327;
}
struct DryWall { albedo:vec3f, weather:vec3f }
fn dryWall(id:i32,p:vec2f)->DryWall{
  let armory=id== -33||id== -34||id== -41;
  var base=vec3f(.733,.717,.691);
  if(id== -9){base=vec3f(.927);}
  else if(id== -40||id== -31||id== -54){base=vec3f(.974);}
  else if(armory){base=vec3f(.704,.430,.333);}
  else if(id==7){base=vec3f(.651,.395,.319);}
  else if(id== -35){base=vec3f(.786,.739,.668);}
  else if(id== -36){base=vec3f(.844,.812,.769);}
  else if(id==8){base=vec3f(.763,.667,.532);}
  else if(id==9){base=vec3f(.832,.784,.692);}
  let body=paletteAt(31,p*vec2f(.051,.061)).rgb-.5;
  let streak=paletteAt(31,p*vec2f(.339,.029)+body.rb*.025).b-.5;
  var wash=.204*body.g+.089*streak-.157*max(0.,-streak-.073);
  if(armory||id==7||id== -31||id== -54){
    let uv=p*vec2f(.217,.357)+body.rb*vec2f(.196,.104);
    let firing=paletteAt(7,uv).rgb-vec3f(.624,.337,.251);
    let distant=smoothstep(.012,.057,fwidth(p.y));
    let kiln=.577*firing.r+.312*firing.g+.273*firing.b;
    wash+=(.161+.929*distant)*kiln+.111*body.r-.033*distant;
    if(armory){wash-=.133*max(0.,-streak-.076);}
  }
  return DryWall(base*(1.+wash)+body.r*vec3f(.061,.032,.014),vec3f(body.r,body.g,streak));
}
fn rubbleAt(point:vec2f,base:vec3f)->vec3f {
  // High-contrast Madison sandstone rubble matching building-masonry.js.
  let dw=dryWall(9,point);
  let h=.203;
  let q=point+vec2f(0.,.071);
  let row=floor(q.y/h);
  let course=campusHash(vec2f(row,32.73));
  let width=.463*(.773+.46*course);
  let cell=vec2f(q.x/width+fract(course*8.639),q.y/h);
  let local=fract(cell);
  let gap=min(local,1.-local)*vec2f(width,h);
  let d=clamp(abs(dpdx(point))+abs(dpdy(point)),vec2f(.000001),vec2f(6.));
  let block=campusHash(floor(cell)+vec2f(68.9,91.2))-.5;
  let age=campusHash(floor(cell).yx+vec2f(91.8,19.7))-.5;
  let resolved=1.-smoothstep(.28*h,1.34*h,d.y);
  let count=1.-smoothstep(.32*width,1.28*width,d.x);
  let stained=smoothstep(-.149,.112,dw.weather.x+.68*dw.weather.z);
  let dark=1.-smoothstep(-.21,.062,block+.166*age+.31*stained);
  let tone=mix(vec3f(1.14,1.102,1.048),vec3f(.604,.643,.689),dark);
  var fired=dw.albedo*(1.+(block*.148+age*.043)*count+(course-.5)*.039)+age*count*vec3f(.012,.033,.074);
  fired*=mix(vec3f(1.),tone*(.878+.24*stained),count);
  let mortar=max(jointLineWGSL(gap.y,.0092,d.y),jointLineWGSL(gap.x,.0092,d.x)*count);
  fired=mix(fired,vec3f(.932,.919,.891),mortar);
  return mix(dw.albedo,fired,resolved)*base;
}
struct MasonrySample { albedo:vec3f, normal:vec3f, rough:f32, cavity:f32 }
fn masonrySurface(id:i32,p:vec2f,pos:vec3f,n:vec3f,uv:vec2f,tileVal:f32,tintIn:vec3f)->MasonrySample{
  let dw=dryWall(id,p);
  var albedo=dw.albedo;
  let weather=dw.weather;
  var tint=tintIn;
  let radial=id== -41;
  let armory=id== -33||id== -34||radial;
  let streetBrick=id== -54;
  let brick=armory||id==7||id== -31||streetBrick;
  if(streetBrick){albedo*=tint;tint=vec3f(1.);}
  let concrete=id==10;
  let plain=concrete||id== -40||(id== -36&&pos.y<8.61);
  let historic=id== -35||id== -36;
  let bond=fract(tileVal*4.+.0625);
  let rubble=id==9&&abs(bond-.3125)<.072;
  let mosaic=id==9&&abs(bond-.5625)<.072;
  let dx=dpdx(p);
  let dy=dpdy(p);
  let d=clamp(abs(dx)+abs(dy),vec2f(.000001),vec2f(6.));
  let pixel=max(d.x,d.y);
  var h=select(select(select(select(.512,.361,id==8),.431,id== -36),.386,id== -35),1.21,concrete);
  if(id== -9){h=.423;}else if(id== -40){h=.691;}else if(armory){h=.0687;}else if(brick){h=.0758;}
  var width=select(select(select(select(1.134,.884,id==8),.933,id== -36),.773,id== -35),2.43,concrete);
  if(id== -9){width=.916;}else if(id== -40){width=1.27;}else if(brick){width=.211;}
  if(streetBrick){h=.0677;width=.2032;}
  if(rubble){h=.203;width=.463;}
  let matrixPanel=mosaic&&campusHash(floor(uv)+vec2f(331.37,24.513))>.738;
  if(mosaic){h=.138;width=.294;albedo*=select(1.01,.75,matrixPanel);}
  let resolved=1.-smoothstep(.28*h,1.34*h,d.y);
  var height=0.;
  var cavity=.984;
  var roughness=select(.854,.766,concrete);
  let detail=1.-smoothstep(.016,.106,pixel);
  let grit=paletteAt(37,p*vec2f(1.104,1.251)).rgb;
  let salt=paletteAt(31,p*vec2f(.729,.554)).rgb-.5;
  let pore=grit.g-.612;
  var crystal=0.;
  if(resolved>.002){
    var q=p+vec2f(0.,.071);
    q+=(salt.rg+.45*pore)*select(select(select(.021,.0038,plain),.011,brick),.009,armory)*detail;
    let row=floor(q.y/h);
    let course=campusHash(vec2f(row,32.73));
    if(armory&&!radial&&(row%6.)==0.){width*=.5;}
    if(!brick&&!plain&&!mosaic){width*=.773+.46*course;}
    let shift=select(select(fract(course*8.639),.5*(row%2.),brick||mosaic),0.,plain||radial);
    let cell=vec2f(q.x/width+shift,q.y/h);
    let local=fract(cell);
    var gap=min(local,1.-local)*vec2f(width,h);
    let radius=select(select(select(.018,.0038,plain),.008,brick),.0066,armory);
    let corner=max(vec2f(radius)-gap,vec2f(0.));
    gap-=length(corner)-max(corner.x,corner.y);
    let block=campusHash(floor(cell)+vec2f(68.9,91.2))-.5;
    let age=campusHash(floor(cell).yx+vec2f(91.8,19.7))-.5;
    let grainScale=select(select(1.,.323,plain),.631,brick);
    let count=1.-smoothstep(.32*width,1.28*width,d.x);
    let varyingTone=(block*select(select(.148,.048,plain),.164,brick)+age*.043)*count;
    let band=(course-.5)*select(select(.039,.014,plain),.021,brick);
    var fired=albedo*(1.+varyingTone+band);
    fired+=age*count*grainScale*select(vec3f(.012,.033,.074),vec3f(.039,.091,.071),brick);
    if(rubble){
      let stained=smoothstep(-.149,.112,weather.x+.68*weather.z);
      let dark=1.-smoothstep(-.21,.062,block+.166*age+.31*stained);
      let tone=mix(vec3f(1.14,1.102,1.048),vec3f(.604,.643,.689),dark);
      fired*=mix(vec3f(1.),tone*(.878+.24*stained),count);
    }
    if(mosaic){
      let flake=1.-smoothstep(-.423,-.308,block);
      fired*=select(1.1-.62*flake*count,1.,matrixPanel);
    }
    if(detail>.007&&!plain&&!mosaic&&(frame.lawnInfo.w>.5||pixel<.017)){
      let scale=vec2f(width,h);
      let variant=fract((age+.5)*1.717);
      let off=fract((block+.5)*3.147);
      let field=mix(local,1.-local,step(vec2f(0.),vec2f(age,block)));
      if(brick){
        let fire=clayFace(field,variant,off,dx/scale,dy/scale)*detail;
        fired+=fire*vec3f(.239,.297,.252)*select(.917,.862,armory);
        height+=.0045*fire;
      }else{
        let chip=stoneFace(field,variant,off,dx/scale,dy/scale);
        let pitch=vec2f(.21,.119)/scale;
        let sampleAt=vec2f(.615,.834)+vec2f(.106*(off-.5),.028*(variant-.5))+(field-.5)*vec2f(.21,.119);
        let saltpan=textureSampleGrad(colors,repeating,sampleAt,9,dx*pitch,dy*pitch).g-.76;
        crystal=.337*chip+.176*saltpan;
      }
    }
    var seam=select(select(select(.0064,.0079,id== -35),.0092,rubble),.0047,plain);
    if(brick){seam=.0041;}if(armory){seam=.0027;}if(mosaic){seam=.0029;}
    seam*=1.+detail*select(1.237,.361,plain)*(salt.b+.181*pore);
    let edge=select(select(select(.011,.0043,plain),.0028,brick),.0019,armory);
    let bed=jointLineWGSL(gap.y,seam,d.y);
    let head=jointLineWGSL(gap.x,seam,d.x)*count;
    let mortar=max(bed,head);
    let rim=max(jointLineWGSL(gap.x,seam+edge,d.x)*count,jointLineWGSL(gap.y,seam+edge,d.y));
    let face=1.-rim;
    var cement=albedo*select(select(.72,.767,historic),.546,plain);
    if(id== -35){cement=vec3f(.871,.848,.79);}
    else if(rubble){cement=vec3f(.932,.919,.891);}
    else if(brick){cement=vec3f(.705,.602,.501);}
    if(armory){cement=albedo*vec3f(.811,.831,.886);}
    if(id== -31){cement=vec3f(.876);}
    if(streetBrick){cement=vec3f(.651,.552,.474);}
    fired*=1.-(rim-mortar)*select(select(.103,.161,plain),.116,brick);
    if(brick){
      let chalk=smoothstep(.096,.256,salt.b+salt.g*.241+.218*pore);
      cement+=detail*chalk*vec3f(.146,.194,.203);
      fired+=detail*chalk*(1.-.77*face)*vec3f(.064,.078,.083);
    }
    fired=mix(fired,cement,mortar);
    let crown=face*min(1.,min(gap.x,gap.y)/(edge*4.));
    let edgeDetail=1.-smoothstep(.16*edge,7.68*edge,pixel);
    height+=resolved*edgeDetail*(crown*select(select(.0061,.00168,brick),.0019,plain)-mortar*select(.0033,.00126,brick));
    cavity-=resolved*(mortar*.152+rim*.078);
    albedo=mix(albedo,fired,resolved);
  }
  if(detail>.001){
    let mineral=salt.r*.138+salt.g*.196+pore*.334+crystal;
    let bloom=smoothstep(.126,.33,salt.b+weather.y*.316+.073*pore);
    albedo*=1.+detail*mineral*select(select(.892,.733,brick),.446,plain);
    albedo+=detail*bloom*select(vec3f(.022),vec3f(.025,.034,.033),brick);
    height+=detail*(.0019*pore+.0023*salt.r+.051*crystal);
    roughness-=detail*.134*mineral;
  }
  if(armory){albedo*=.872+.128*smoothstep(4.16,5.516,pos.y+.264*weather.z);}
  if(historic){
    let under=select(abs(pos.y-19.932),min(abs(pos.y-45.928),abs(pos.y-37.018)),id== -35);
    albedo*=.897+.103*smoothstep(.05,.434,under+weather.z*.146);
  }
  var reliefN=surfaceBump(pos,n,height,detail*select(1.,.587,radial));
  reliefN=normalize(n+clamp((reliefN-n)*select(1.,2.28,streetBrick),vec3f(-.327),vec3f(.327)));
  if(streetBrick){roughness=mix(.824,roughness,.245);}
  return MasonrySample(albedo*tint,reliefN,roughness,cavity);
}
fn daylightLitWith(baseIn:vec3f,n:vec3f,point:vec3f,view:vec3f,shIn:f32,roughIn:f32,cavity:f32,glossIn:f32,dampExposure:f32,snowExposure:f32)->vec3f{
  // Exact port of WebGL 2 surface.js daylight() + climateLit() in display space.
  let rain=frame.weather.x;
  let damp=rain*dampExposure*smoothstep(-.1,.75,n.y);
  let base=snowed(baseIn*(1.-.27*damp),point,n.y,snowExposure);
  let rough=mix(roughIn,.3,.72*damp);
  let gloss=mix(glossIn,.92,.7*damp);
  let sun=frame.dir.xyz;
  let h=normalize(view+sun);
  let nv=max(.033,dot(n,view));
  let nl=max(0.,dot(n,sun));
  let nh=max(0.,dot(n,h));
  let vh=max(0.,dot(view,h));
  let r=clamp(rough,.21,.99);
  let a=r*r;
  let a2=a*a;
  let dTerm=nh*nh*(a2-1.)+1.;
  let distTerm=a2/(3.14159265*dTerm*dTerm+.00001);
  let smithTerm=.5/max(.00001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  let fTerm=.04+.96*pow(1.-vh,5.);
  let spec=distTerm*smithTerm*fTerm;
  let albedo=base*base;
  let lateDay=lowSunFactor();
  let shade=shIn*frame.sun.w;
  let sunLux=mix(vec3f(1.47,1.274,.989),vec3f(1.887,1.143,.54),lateDay);
  let skyUp=saturate(n.y*.5+.5);
  var skyIrr=mix(vec3f(.207,.211,.224),vec3f(.347,.416,.539),skyUp);
  skyIrr*=mix(vec3f(1.),vec3f(.809,.818,.879),lateDay);
  let groundLight=mix(vec3f(.069,.046,.026),vec3f(.084,.048,.023),lateDay)*(1.-skyUp)*(.48+.52*shade);
  let diffuseProbe=indirect(point,n);
  var ambient=(skyIrr*diffuseProbe+groundLight)*cavity;
  ambient+=vec3f(.058,.041,.024)*saturate(nl)*cavity;
  let diffuse=albedo*(ambient+sunLux*nl*shade*(.9+.1*cavity));
  let highlight=gloss*sunLux*min(.79,spec*2.34)*nl*shade;
  let reflected=reflect(-view,n);
  let fView=.038+(1.-r*.75)*pow(1.-nv,5.);
  let skyAmount=.23+.77*smoothstep(-.34,.81,reflected.y);
  var horizon=mix(vec3f(.122,.087,.055),vec3f(.457,.538,.633),skyAmount);
  horizon*=mix(vec3f(1.),vec3f(1.064,.943,.886),lateDay);
  let env=gloss*horizon*mix(vec3f(1.),diffuseProbe,.626)*fView*(.694-.52*r)*(.38+.62*shade)*cavity;
  var col=sqrt(max(vec3f(0.),diffuse+highlight+env));
  let night=frame.climate.w;
  col*=climateToneColor();
  if(night>.004){col+=col*localLights(point,n);}
  return col;
}
fn daylightLitExposed(baseIn:vec3f,n:vec3f,point:vec3f,view:vec3f,shIn:f32,roughIn:f32,cavity:f32,glossIn:f32,exposure:f32)->vec3f{
  return daylightLitWith(baseIn,n,point,view,shIn,roughIn,cavity,glossIn,exposure,exposure);
}
fn daylightLit(baseIn:vec3f,n:vec3f,point:vec3f,view:vec3f,shIn:f32,roughIn:f32,cavity:f32,glossIn:f32)->vec3f{
  return daylightLitWith(baseIn,n,point,view,shIn,roughIn,cavity,glossIn,1.,1.);
}
fn litAtRaw(baseIn:vec3f,n:vec3f,shIn:f32,point:vec3f)->vec3f{
  let damp=frame.weather.x*smoothstep(-.1,.75,n.y);
  let base=snowed(baseIn*(1.-.24*damp),point,n.y,1.);
  let sun=frame.dir.xyz;
  let face=dot(n,sun);
  let late=lowSunFactor();
  let sh=shIn*frame.sun.w;
  let fill=mix(vec3f(.505,.554,.64),vec3f(.481,.518,.578),late)*(.91+.131*n.y+.061*face);
  let direct=mix(vec3f(.68,.59,.475),vec3f(.795,.589,.354),late)*pow(max(0.,face),.683)*sh;
  return base*(fill*sqrt(max(vec3f(0.),indirect(point,n)))+direct);
}
fn litAtDisplay(base:vec3f,n:vec3f,shIn:f32,point:vec3f)->vec3f{
  var col=litAtRaw(base,n,shIn,point)*climateToneColor();
  if(frame.climate.w>.004){col+=col*localLights(point,n);}
  return col;
}
fn facadeFog(c:vec3f,point:vec3f,dist:f32)->vec3f{
  let ray=point-frame.eyeTime.xyz;
  let dir=ray/max(.001,dist);
  let d=max(0.,dist-7.);
  let sunSide=pow(max(0.,dot(dir,frame.dir.xyz)),5.);
  var sky=mix(vec3f(.805,.867,.918),vec3f(1.,.92,.77),sunSide*.72);
  sky=mix(sky,mix(vec3f(.746,.779,.801),vec3f(.988,.782,.579),.25+.75*sunSide),lowSunFactor());
  let baseHaze=select(.000578,.000887,frame.lawnInfo.w<.5);
  let h=saturate(1.-exp(-d*(baseHaze+frame.weather.z)));
  return mix(c,surfaceAir(sky,dir),h);
}
// The relief array slot is rebound per plant family. Use identical
// layers in both passes so foliage casts the visible leaf silhouette.
fn shootMask(tile:f32,uv:vec2f)->f32{
  if(tile>60.5&&tile<69.5&&fract(tile*4.+.0625)>.3125){
    return .07+.93*textureSample(relief,clamped,uv,i32(floor(tile+.5))-61).a;
  }
  return 1.;
}
fn gardenLeaf(tile:f32,uv:vec2f)->vec4f{
  let id=i32(floor(tile+.5));
  if(id==72||id==73){
    let floret=textureSample(relief,clamped,uv,i32(round((tile-f32(id))*16.)));
    return floret*select(1.,1.-smoothstep(.384,.501,length(uv-.5)),id==73);
  }
  if(id<40){return vec4f(1.);}
  return paletteAt(id,uv);
}
fn foliageColor(i:Vary,k:i32,id:i32)->vec4f{
  // Tile 35.25 is a tapered triangle, not a textured bough card.
  // Use screen coverage for the 18–32 m fade on the single-sample target.
  if(k==3&&i.tile>35.15&&i.tile<35.4){
    let fade=1.-smoothstep(18.,32.,distance(i.world,frame.eyeTime.xyz));
    let green=mix(vec3f(.18,.29,.12),vec3f(.34,.50,.18),i.uv.y);
    return select(vec4f(0.),vec4f(green,1.),campusHash(floor(i.pos.xy))<fade);
  }
  if(k==2){
    if(i.tile<.5){return vec4f(1.);}
    let blade=vec2f(i.uv.x,(.054+.887*i.uv.y+4.-i.tile)*.25);
    return textureSample(detailSheet,clamped,blade);
  }
  if(k==4){
    let dir=frame.eyeTime.xz-i.local.xz;
    let turn=atan2(dir.x,dir.y)*1.27323954+8.;
    let species=round(i.normal.y);
    let row=floor(.5*species);
    let a=8.*(species-2.*row);
    let sub=clamp(i.uv,vec2f(.009,.005),vec2f(.991,.995));
    let cell=vec2f(a+floor(turn%8.),7.-row);
    let uv=(cell+sub)*vec2f(.0625,.125);
    return textureSample(detailSheet,clamped,uv);
  }
  if(k==20){return textureSample(relief,repeating,i.uv,id*2);}
  if(k==21){return gardenLeaf(i.tile,i.uv);}
  if(k==5||id==30||id==31){
    let cell=select(floor(i.uv.x*4.),i.normal.y,k==5);
    let st=select(vec2f(fract(i.uv.x*4.),i.uv.y),i.uv,k==5);
    let uv=.5*(vec2f(cell%2.,1.-floor(cell*.5))+st);
    let leaf=textureSample(detailSheet,clamped,uv);
    return vec4f(leaf.rgb*leaf.a,leaf.a);
  }
  if(id<1){return vec4f(1.);}
  let rawDist=distance(i.world,frame.eyeTime.xyz);
  let d=rawDist/frame.lawnInfo.z;
  var leaf=paletteAt(id,i.uv)*mix(shootMask(i.tile,i.uv),1.,smoothstep(33.,78.,d));
  if((i.tile>39.5&&i.tile<43.5)||(i.tile>73.5&&i.tile<75.5)){
    // Fade riverbank and garden shrubs smoothly before their 16 m landscape
    // cells stream out (39 / 59 / 79 m) so ground bushes never pop abruptly.
    let q=frame.lawnInfo.w;
    let shrubEnd=select(select(75.,55.,q<1.5),35.,q<.5);
    leaf*=1.-smoothstep(shrubEnd-10.,shrubEnd,rawDist);
  }
  return leaf;
}
fn castsShadow(uv:vec2f,tile:f32)->bool{
  let k=i32(obj.params.x);
  // Keep the resting shape in cached cascades, independent of camera fade.
  if(k==3&&tile>35.15&&tile<35.4){return true;}
  let id=i32(floor(tile+.5));
  if(k==3&&tile>47.5&&tile<69.5&&frame.foliageYear.x>.5){return false;}
  if(k==4){return textureSample(detailSheet,clamped,uv).a>=.316;}
  if(k==20){return textureSample(relief,repeating,uv,id*2).a>=.43;}
  if(k==21){return gardenLeaf(tile,uv).a>=.409;}
  if(k==22){
    if(id==33||id==34||id==41){return paletteAt(id,uv).a>=.4;}
    return id!= -12;
  }
  if(k==24){return enamelMask(tile,uv)>.5;}
  return paletteAt(id,uv).a*shootMask(tile,uv)>=select(.48,.31,tile>60.);
}
fn microNormalFrom(i:Vary,n:vec3f,uv:vec2f,info:vec4f,amount:f32)->vec4f {
  let dx=dpdx(i.world);
  let dy=dpdy(i.world);
  let a=cross(dy,n);
  let b=cross(n,dx);
  let s=dpdx(uv);let t=dpdy(uv);
  let tangent=a*s.x+b*t.x;
  let bitangent=a*s.y+b*t.y;
  let unit=sign(dot(a,dx))*inverseSqrt(max(1e-14,max(dot(tangent,tangent),dot(bitangent,bitangent))));
  let tilt=amount*(2.*info.xy-1.);
  return vec4f(normalize(n+unit*(tilt.x*tangent+tilt.y*bitangent)),clamp(info.z,.25,.94));
}
fn microNormal(i:Vary,n:vec3f,uv:vec2f,layer:i32,amount:f32)->vec4f {
  return microNormalFrom(i,n,uv,textureSample(relief,repeating,uv,clamp(layer,0,23)),amount);
}
// Match RoadShadows' swept hull in vehicle space. XY are slopes of
// the light ray over the road plane, Z is the roof height, W is LOD fade.
fn sweptHull(p:vec2f,a:vec2f,b:vec2f,ext:vec2f,r:f32)->f32{
  let line=(b-a)*.5;
  let q=p-(a+b)*.5;
  let perp=vec2f(line.y,-line.x)/max(.0001,length(line));
  let d=abs(q)-abs(line)-ext;
  let edge=abs(dot(q,perp))-dot(abs(perp),ext-r)-r;
  return max(max(d.x,d.y),edge);
}
fn vehicleShade(i:Vary)->vec4f{
  let info=i.tint;
  let coach=info.z>2.;
  let ray=info.xy;
  let size=select(vec2f(.902,2.157),vec2f(1.256,5.976),coach);
  var body=sweptHull(i.uv,.211*ray,select(.853,3.076,coach)*ray,size,.161);
  if(!coach){
    body=min(body,sweptHull(i.uv+vec2f(0.,.371),.792*ray,info.z*ray,vec2f(.738,1.18),.194));
  }
  let p=abs(i.uv);
  let dp=p-select(vec2f(.806,1.35),vec2f(1.054,3.12),coach);
  let rubber=length(dp/select(vec2f(.184,.227),vec2f(.261,.334),coach));
  let tire=1.-smoothstep(.452,1.124,rubber);
  let core=length(max(p-size+vec2f(.307,.441),vec2f(0.)));
  let ambient=.594*(1.-smoothstep(.115,.672,core));
  var direct=0.;
  if(body<.069){
    let daylight=visibility(i.world,vec3f(0.,1.,0.));
    direct=.504*(.096+.904*daylight)*(1.-smoothstep(-.057,.069,body));
  }
  let coverage=(1.-(1.-ambient)*(1.-direct)*(1.-.754*tire))*i.tile;
  // The campus framebuffer blends in linear space.
  return vec4f(vec3f(.001,.001,.0016),coverage*(2.-coverage));
}
fn wellFill(d:f32,px:f32)->f32{
  return 1.-smoothstep(-px,px,d);
}
fn fuguLit(point:vec3f,n:vec3f,view:vec3f,albedo:vec3f,rough:f32,metal:f32)->vec3f{
  let c=${Math.cos(fuguAngle).toFixed(8)};
  let s=${Math.sin(fuguAngle).toFixed(8)};
  let d=point-vec3f(${fuguOrigin.x},${fuguFloor},${fuguOrigin.z});
  let p=vec3f(d.x*c+d.z*s,d.y,d.z*c-d.x*s);
  let ln=vec3f(n.x*c+n.z*s,n.y,n.z*c-n.x*s);
  let lv=vec3f(view.x*c+view.z*s,view.y,view.z*c-view.x*s);
  let diff=albedo*(1.-metal);
  // Warm AmbientLight(0xffe0c4, 0.72) + HemisphereLight(0xffd2a4, 0x3b261d, 0.58)
  let amb=vec3f(.72,.536,.397);
  let hemi=mix(vec3f(.025,.012,.007),vec3f(.58,.374,.215),.5*ln.y+.5);
  var lit=diff*(amb+hemi)*.31831;
  let r=max(.08,rough);
  let a2=r*r*r*r;
  let nv=max(.001,saturate(dot(ln,lv)));
  let f0=mix(vec3f(.04),albedo,metal);
  let pos=array<vec4f,6>(
    vec4f(.1,2.5,3.2,11.),vec4f(-1.4,2.35,7.2,11.),vec4f(1.8,2.45,7.6,9.),
    vec4f(-1.,2.35,12.6,11.),vec4f(0.,2.25,18.6,10.),vec4f(0.,1.55,19.6,6.5)
  );
  let col=array<vec3f,6>(
    vec3f(4.5,1.76,.48),vec3f(5.2,1.36,.28),vec3f(4.2,2.71,1.28),
    vec3f(5.2,1.28,.24),vec3f(4.4,3.28,1.96),vec3f(.19,1.52,2.16)
  );
  for(var idx=0;idx<6;idx++){
    let toL=pos[idx].xyz-p;
    let dist=length(toL);
    let range=pos[idx].w;
    if(dist>=range){continue;}
    let l=toL/max(.001,dist);
    let nl=saturate(dot(ln,l));
    if(nl<=0.){continue;}
    let ratio=dist/range;
    let fade=saturate(1.-ratio*ratio*ratio*ratio);
    let atten=fade*fade/pow(max(dist,.25),1.5);
    let irr=col[idx]*atten*nl;
    let h=normalize(lv+l);
    let nh=saturate(dot(ln,h));
    let denom=nh*nh*(a2-1.)+1.;
    let spec=a2/(3.14159*denom*denom);
    let fres=f0+(1.-f0)*pow(1.-saturate(dot(h,lv)),5.);
    lit+=diff*irr*.31831+min(vec3f(3.),spec*fres*irr/(.26+3.5*max(nl,nv)));
  }
  let refl=reflect(-lv,ln);
  let env=mix(vec3f(.07,.04,.025),vec3f(.34,.21,.12),smoothstep(-.3,.8,refl.y));
  let fresEnv=f0+(1.-f0)*pow(1.-nv,4.)*(1.-.65*r);
  lit+=env*fresEnv*(metal*.75+(1.-r)*.28);
  return lit;
}
fn bookstoreAO(p:vec3f,ln:vec3f)->f32{
  let edgeX=min(p.x+13.,13.-p.x);
  let edgeZ=min(p.z,20.-p.z);
  let edgeW=min(edgeX,edgeZ);
  let wallCove=mix(.68,1.,smoothstep(0.,.72,edgeW));
  let floorCove=mix(.74,1.,smoothstep(0.,.42,max(p.y,0.)));
  let ceilCove=mix(.66,1.,smoothstep(0.,.65,max(4.35-p.y,0.)));
  var ao=wallCove*mix(1.,floorCove,1.-abs(ln.y)*.45)*ceilCove;
  if(p.y> -.15&&p.y<1.15){
    let boxes=array<vec4f,${BOOKSTORE_AO_BOXES.length}>(${bookstoreAoBoxWGSL});
    let hFade=exp(-max(p.y,0.)*2.4);
    var fixShadow=1.;
    for(var i=0;i<${BOOKSTORE_AO_BOXES.length};i++){
      let q=abs(p.xz-boxes[i].xy)-boxes[i].zw;
      let d=length(max(q,vec2f(0.)));
      let insideFade=smoothstep(-.22,.48,max(q.x,q.y));
      let s=mix(.42,1.,clamp(d/.58,0.,1.)*.65+insideFade*.35);
      fixShadow=min(fixShadow,mix(1.,s,hFade));
    }
    ao*=fixShadow;
  }
  return ao;
}
fn bookstoreLit(point:vec3f,n:vec3f,view:vec3f,albedo:vec3f,rough:f32,metal:f32)->vec3f{
  let c=${Math.cos(bookstoreAngle).toFixed(8)};
  let s=${Math.sin(bookstoreAngle).toFixed(8)};
  let d=point-vec3f(${bookstoreOrigin.x},${bookstoreFloor},${bookstoreOrigin.z});
  let p=vec3f(d.x*c+d.z*s,d.y,d.z*c-d.x*s);
  let ln=vec3f(n.x*c+n.z*s,n.y,n.z*c-n.x*s);
  let lv=vec3f(view.x*c+view.z*s,view.y,view.z*c-view.x*s);
  let diff=albedo*(1.-metal);
  let ao=bookstoreAO(p,ln);
  let daylight=smoothstep(7.5,.4,p.z)*smoothstep(-.5,.6,-ln.z*.45+.55);
  let amb=vec3f(.27,.25,.23)+vec3f(.16,.19,.23)*daylight;
  let hemi=mix(vec3f(.06,.05,.045),vec3f(.32,.30,.27),.5*ln.y+.5);
  var lit=diff*(amb+hemi)*ao*.31831;
  let r=max(.08,rough);
  let a2=r*r*r*r;
  let nv=max(.001,saturate(dot(ln,lv)));
  let f0=mix(vec3f(.04),albedo,metal);
  let pos=array<vec4f,${BOOKSTORE_LIGHTS.length}>(${bookstoreLightPosWGSL});
  let col=array<vec3f,${BOOKSTORE_LIGHTS.length}>(${bookstoreLightColWGSL});
  for(var idx=0;idx<${BOOKSTORE_LIGHTS.length};idx++){
    let toL=pos[idx].xyz-p;
    let dist=length(toL);
    let range=pos[idx].w;
    if(dist>=range){continue;}
    let l=toL/max(.001,dist);
    let nl=saturate(dot(ln,l));
    if(nl<=0.){continue;}
    let spot=mix(.24,1.,smoothstep(.12,.72,l.y));
    let ratio=dist/range;
    let fade=saturate(1.-ratio*ratio*ratio*ratio);
    let atten=fade*fade/pow(max(dist,.28),1.55);
    let irr=col[idx]*atten*nl*spot*mix(.55,1.,ao);
    let h=normalize(lv+l);
    let nh=saturate(dot(ln,h));
    let denom=nh*nh*(a2-1.)+1.;
    let spec=a2/(3.14159*denom*denom);
    let fres=f0+(1.-f0)*pow(1.-saturate(dot(h,lv)),5.);
    lit+=diff*irr*.31831+min(vec3f(2.8),spec*fres*irr/(.26+3.5*max(nl,nv)));
  }
  let refl=reflect(-lv,ln);
  let env=mix(vec3f(.10,.09,.08),vec3f(.36,.33,.30),smoothstep(-.3,.8,refl.y));
  let fresEnv=f0+(1.-f0)*pow(1.-nv,4.)*(1.-.65*r);
  lit+=env*fresEnv*ao*(metal*.75+(1.-r)*.24);
  return lit;
}
override surfaceKind:i32 = -1;
fn grilleMask(id:i32,uv:vec2f)->f32{
  let x=abs(uv.x);
  let y=uv.y;
  let grille=select(0.,1.-smoothstep(.003,.011,max(abs(y-.614)-.091,x-.366-(y-.594)*.683)),id== -9);
  let inlet=1.-smoothstep(.002,.01,max(abs(y-.348)-.073,x-.513+(y-.387)*.332));
  return max(max(grille,inlet),1.-smoothstep(.246,.273,y));
}
fn vehicleGlass(id:i32)->bool{
  return id== -1||id== -8||id== -13||id== -19;
}
fn vehiclePaint(id:i32)->bool{
  return id== -2||id== -9||id== -10||id== -12;
}
fn windowGlass(id:i32)->bool{
  return id== -1||id== -13||id== -14||id== -26;
}
// A whole building can share one material. Collapse non-reflective faces
// before rasterization, using only the tile code shared by all three corners.
@vertex fn rayReceiverVertex(v:Vertex)->Vary{
  let k=i32(obj.params.x);
  let id=i32(floor(v.coat.w+.5));
  let pane=windowGlass(id)||id>=100||(id>=16&&id<=19);
  if(((k==12||k==0)&&pane)||(k==24&&v.coat.w<47.5)||
     (k==9&&(vehicleGlass(id)||vehiclePaint(id)))||(k==7&&(id==1||id==3||id==18))){
    return sceneVertex(v);
  }
  var absent:Vary;
  absent.pos=vec4f(2.,2.,2.,1.);
  return absent;
}

// Reflective pixels only. Store the facing normal and the fraction of the
// surface response due to reflection. The depth attachment locates the
// ray origin. The kayak has its own projection and uses rider-local axes.
@fragment fn rayReceiver(i:Vary)->@location(0) vec4f{
  let k=i32(obj.params.x);
  let id=i32(floor(i.tile+.5));
  let eye=select(frame.eyeTime.xyz,vec3f(0.),k==7);
  let dist=distance(eye,i.world);
  let view=(eye-i.world)/max(.0001,dist);
  let n=faceForward(normalize(i.normal),-view,i.normal);
  let grazing=1.-saturate(dot(view,n));
  var weight=0.;
  if(k==12||k==0){
    if(dist>48.){discard;}
    var glass=0.;
    if(windowGlass(id)){
      glass=paneFraction(id,i.uv);
    }else if(id>=100||(id>=16&&id<=19)){
      glass=aperture(select(id-16,(id-100)%4,id>=100),i.uv).a;
    }
    let seed=select(.5,round(i.local.x*255.)/255.,i.local.z>.01);
    weight=glass*paneSpecular(1.-grazing,seed);
  }else if(k==24){
    if(dist>14.||i.tile>47.5||enamelMask(i.tile,i.uv)<.5){discard;}
    weight=.819*(.037+.211*pow(grazing,4.))*(1.-smoothstep(6.,14.,dist));
  }else if(k==9){
    let edge=pow(grazing,3.);
    if(vehicleGlass(id)){
      weight=(.46+.49*edge)*(1.-.85*trafficSeal(id,i.uv));
      weight*=mix(select(.58,.68,id== -19),1.,edge);
    }else if(vehiclePaint(id)){
      weight=.135+.448*edge;
      if(id== -9||id== -10){weight*=1.-.91*grilleMask(id,i.uv);}
    }
    weight*=1.-smoothstep(12.,20.,dist);
  }else if(k==7){
    if(id==1){weight=.90*.84;}
    if(id==3||id==18){weight=(.094+.41*pow(grazing,4.))*select(.82,.76,id==18);}
  }
  if(weight<.009){discard;}
  return vec4f(n,weight);
}
fn surface(i:Vary,front:bool)->vec4f {
  let k=select(i32(obj.params.x),surfaceKind,surfaceKind>=0);
  let id=i32(floor(i.tile+.5));
  let point=i.world;
  let delta=select(frame.eyeTime.xyz-point,-point,frame.counts.w==2.&&!(k==8&&obj.extra.w>.5));
  let dist=max(.0001,length(delta));
  if(k==65){return wispFinish(i);}
  if(k==63){return bikeContact(i);}
  if(k==60||k==61){return visitorContact(i,k==61);}
  if(k==67){return buckyShadow(i);}
  if(k==30){
    // fieldWire uses a transparent ribbon for iron bars, nets and chain link.
    // Average the wire coverage as its period shrinks below one pixel.
    var grid=vec2f(i.uv.x+i.uv.y,i.uv.x-i.uv.y)*12.5;
    var radius=vec2f(.028);
    var fade=1.-smoothstep(18.,47.,dist);
    if(id<0){
      grid=vec2f(i.uv.x*7.,0.);
      radius=vec2f(.092,0.);
      fade=1.-smoothstep(32.,76.,dist);
    }else if(id>0){
      grid=i.uv*f32(id);
      radius=vec2f(select(.023,.034,id>15));
      fade=1.-smoothstep(29.,65.,dist);
    }
    let width=max(fwidth(grid),vec2f(.001));
    let edge=abs(fract(grid+.5)-.5);
    let line=clamp(.5+(radius-edge)/width,vec2f(0.),min(vec2f(1.),2.*radius/width));
    let coverage=mix(line,2.*radius,smoothstep(vec2f(.48),vec2f(1.),width));
    return vec4f(.115,.142,.151,(1.-(1.-coverage.x)*(1.-coverage.y))*fade);
  }
  let view=delta/dist;
  var n=normalize(i.normal);
  let clothFlag=(k==0||k==12||k==28)&&(id==21||id== -62);
  let keepNormal=(k==12||(k==0&&(u32(max(0.,obj.extra.x))&1u)==0u))&&!(id== -1||id== -13||id== -14||id== -15||id== -26);
  if(clothFlag){if(!front){n=-n;}}
  else if(!keepNormal&&dot(n,view)<0.){n=-n;}
  if(k==64){return snackFinish(i,id,n,view,front);}
  if(k==62){return machineFinish(i,id,n,view);}
  let sunDir=frame.dir.xyz;
  let cloud=frame.climate.x;
  let rain=frame.weather.x;
  let snow=frame.weather.y;
  let night=frame.climate.w;
  let day=1.-night;
  let time=frame.eyeTime.w;
  // Match skyModel at y=0 and weatherTint. The distant shore approaches
  // this value even when rain or snow completely obscures its material.
  let clearAir=mix(vec3f(.75,.83,.91),vec3f(.104,.153,.248),night);
  let deckAir=sqrt((vec3f(.4,.455,.53)+vec3f(.185*frame.climate.z-.184*frame.climate.y+.078))*
    mix(vec3f(1.),vec3f(.02,.042,.099),night));
  let grayAir=dot(deckAir,vec3f(.299,.587,.114))*.87;
  let airDusk=saturate((1.-frame.light.b)/.55);
  let stormAir=mix(deckAir,vec3f(grayAir),.53*cloud)*mix(vec3f(1.),vec3f(1.04,.81,.65),airDusk);
  let skyTint=mix(clearAir,stormAir,smoothstep(.25,.95,cloud));
  let blade=k==2||k==3||k==4||k==20||k==21;
  let cockpit=k==7;
  let wallId=select(id,(id-100)/4,id>=100);
  var color=i.tint*obj.base.rgb;
  var opacity=obj.base.a;
  let geoNormal=n;
  var visitorAo=1.;
  var visitorShift=0.;
  var rough=.81;
  var metal=0.;
  var window=0.;
  var glow=vec3f(0.);
  var map=-1;
  var soilAo=1.;
  var soilShine=.42;
  var soilExposure=1.;
  var useDaylight=false;
  var dCavity=1.;
  var dGloss=.256;
  var dAdd=vec3f(0.);
  var dMul=vec3f(1.);
  var dShScale=vec3f(0.);
  var buckySheen=vec2f(0.);
  var uv=i.uv;
  if(k==0||k==13){
    let stdFlags=u32(max(0.,obj.extra.x));
    if((stdFlags&1u)!=0u){
      let isBasic=(stdFlags&2u)!=0u;
      let hasEmMap=(stdFlags&4u)!=0u;
      let wrapRepeat=(stdFlags&8u)!=0u;
      rough=f32((stdFlags>>4u)&63u)/63.;
      metal=f32((stdFlags>>10u)&63u)/63.;
      let rep=vec2f(f32(max(1u,(stdFlags>>16u)&15u)),f32(max(1u,(stdFlags>>20u)&15u)));
      var texLin=vec3f(1.);
      if(k==13){
        let stUv=uv*rep;
        var texel:vec4f;
        if(wrapRepeat){texel=textureSample(detailSheet,repeating,stUv);}
        else{texel=textureSample(detailSheet,clamped,stUv);}
        texLin=texel.rgb*texel.rgb;
      }
      // Three.js MeshStandardMaterial / MeshBasicMaterial color & emissive are already linear.
      let albedo=obj.base.rgb*i.tint*texLin;
      let eBits=u32(max(0.,obj.extra.y));
      let emColor=vec3f(f32(eBits&255u),f32((eBits>>8u)&255u),f32((eBits>>16u)&255u))*(obj.extra.z/255.);
      let emissive=emColor*select(vec3f(1.),texLin,hasEmMap);
      if(frame.counts.w==1.){
        if(isBasic){return vec4f(max(albedo+emissive,vec3f(0.)),opacity);}
        var roomLit:vec3f;
        if(point.x<350.){roomLit=bookstoreLit(point,n,view,albedo,rough,metal);}
        else{roomLit=fuguLit(point,n,view,albedo,rough,metal);}
        return vec4f(max(roomLit+emissive,vec3f(0.)),opacity);
      }
      if(isBasic){
        let basicLit=albedo*mix(vec3f(1.),vec3f(.25,.32,.45),night)+emissive;
        let weatherHaze=frame.weather.z;
        let haze=1.-exp(-max(0.,dist-7.)*(.00114+weatherHaze));
        let stdFog=mix(sqrt(max(basicLit,vec3f(0.))),skyTint,haze);
        return vec4f(stdFog*stdFog,opacity);
      }
      var shStd=1.;
      if(frame.sun.w>0.){shStd=visibility(point,n);}
      let towards=dot(n,sunDir);
      let key=keyRadiance()*vec3f(1.083,.962,.834)*shStd;
      let overcast=mix(vec3f(1.),vec3f(1.46,1.51,1.56),cloud);
      let fill=mix(vec3f(.277,.317,.388)*overcast,vec3f(.064,.081,.140),night)*(.72+.33*saturate(n.y)+.11*towards);
      var litStd=albedo*(1.-metal)*(fill*indirect(point,n)+key*pow(saturate(towards),.74)+localLights(point,n));
      let nv=saturate(dot(n,view));
      let nl=saturate(towards);
      let halfway=normalize(view+sunDir);
      let nh=saturate(dot(n,halfway));
      let r=max(.04,rough);
      let a2=r*r*r*r;
      let denom=nh*nh*(a2-1.)+1.;
      let lobe=a2/(3.14159*denom*denom);
      let f0=mix(vec3f(.04),albedo,metal);
      let fres=f0+(1.-f0)*pow(1.-saturate(dot(halfway,view)),5.);
      let spec=min(vec3f(5.),key*lobe*fres*nl/(.26+3.5*max(nl,nv)));
      let reflection=campusSky(reflect(-view,n));
      let env=reflection*reflection*(day+.067);
      let gloss=1.-smoothstep(.05,.25,rough);
      let grazing=pow(1.-nv,4.);
      litStd+=env*(metal*.64*(.26+.74*fres)+(.14+.76*grazing)*gloss)+spec;
      if(opacity<.9){opacity=mix(opacity,min(.88,opacity+.54),grazing*gloss);}
      let weatherHaze=frame.weather.z;
      let haze=1.-exp(-max(0.,dist-7.)*(.00114+weatherHaze));
      let stdFog=mix(sqrt(max(litStd+emissive,vec3f(0.))),skyTint,haze);
      return vec4f(stdFog*stdFog,opacity);
    }
  }
  if(k==11){return vec4f(interior(i),interiorOpacity(i));}
  if(k==15){
    let a=abs(uv);
    let d=select(length(max(a-.58,vec2f(0.)))+.58,length(a),i.local.x<0.);
    let cov=(1.-smoothstep(abs(i.local.x),1.,d))*i.local.y;
    return vec4f(vec3f(.002),cov*(2.-cov));
  }else if(k==16){
    let d=uv*2.-1.;
    let mask=saturate(1.-dot(d,d));
    let cov=mask*mask*i.tile;
    return vec4f(vec3f(.002),cov*(2.-cov));
  }else if(k==17){
    // Mirror indoor-visitors.js soft contact shadow in linear framebuffer space:
    // linear alpha a*(2-a) reproduces display-space (1-a) blend attenuation.
    let d=uv*2.-1.;
    let a=.47*(1.-smoothstep(0.,1.,dot(d,d)));
    return vec4f(vec3f(.004,.001,.0004),a*(2.-a));
  }else if(k==32){
    // Mirror src/terrace-bronze.js sculptureMaterial() for the Alumni Park sculpture.
    let pSculpt=point.xy+point.z*vec2f(.48,-.71);
    let stain=paletteAt(37,pSculpt*.37).r;
    let grain=paletteAt(37,pSculpt*1.79).r;
    var albedo=color;
    var sRough=.39;
    var sMetal=.83;
    let nearby=1.-smoothstep(6.,19.,dist);
    if(id==2||id==6){
      let f=fract(uv);
      let cell=min(f,1.-f);
      let fw=max(fwidth(uv),vec2f(.001));
      let aa=max(fw.x,fw.y);
      let joint=min(cell.x,cell.y);
      let stripe=1.-abs((uv.x-4.*floor(uv.x/4.))-2.);
      let blend=mix(smoothstep(-fw.x*.55,fw.x*.55,stripe),.5,smoothstep(1.,3.,fw.x));
      let edge=(1.-smoothstep(.024,.075+.11*aa,joint))*(1.-smoothstep(.19,.85,aa));
      let tileRand=campusHash(floor(uv))-.5;
      var paint=mix(vec3f(.827,.039,.089),vec3f(1.,.965,.883),blend);
      if(id==6){paint=vec3f(.63,.064,.091);}
      paint*=.97+tileRand*.16*(1.-smoothstep(.3,.8,aa));
      albedo=albedo.r*mix(paint,vec3f(.38,.335,.296),edge*.79);
      sMetal=.095;sRough=.24+edge*.45;
    }else if(id==4){
      sMetal=0.;sRough=.83;
      albedo*=.77+.24*grain+.16*stain;
    }else if(id==3){
      let lines=uv.y*15.+.22*stain;
      let seam=pow(.5+.5*cos(lines*6.283),3.)*(1.-smoothstep(.2,.55,fwidth(lines)));
      albedo*=(1.-.48*seam)*(.48+.52*smoothstep(0.,.14,min(uv.y,1.-uv.y)));
    }else if(id==1||id==7){
      sRough=.44;
    }else if(id==5){
      sMetal=.41;sRough=.55;
    }
    var shS=1.;
    if(frame.sun.w>0.){shS=visibility(point,n);}
    let patina=smoothstep(.15,.58,grain)*.15+.85;
    let refl=reflect(-view,n);
    let fres=pow(1.-saturate(dot(view,n)),5.);
    let variation=stain+.5*grain-.66;
    albedo*=1.+.56*variation;
    let baseS=daylightLit(albedo,n,point,view,shS,sRough,1.,.45);
    let groundS=vec3f(.28,.203,.134)*(.87+.22*refl.y);
    let envS=mix(groundS,campusSky(refl),smoothstep(-.1,.38,refl.y));
    let tintS=mix(vec3f(1.),normalize(albedo+.001)*1.67,sMetal*.75);
    let sheenS=smoothstep(.024,.42,max(albedo.r,albedo.b));
    let polishS=envS*tintS*(.38*sMetal+.40*fres+.023)*(1.-sRough*.56)*patina*(.43+.57*sheenS);
    var resS=baseS+polishS*(.68+.32*nearby);
    let excessS=max(resS-vec3f(.74),vec3f(0.));
    resS-=excessS-excessS/(1.+3.85*excessS);
    let fogS=facadeFog(resS,point,dist);
    return vec4f(fogS*fogS,1.);
  }else if(k==18){
    return vehicleShade(i);
  }else if(k==19&&id==3){
    // Mirror roadside-material.js roadMask() + road-surface.js asphaltBase/slab.
    let p=point.xz;
    let detail=paletteAt(31,p*.026).rgb-.5;
    let fineStone=paletteAt(37,p/1.94).rgb;
    let asphaltUV=(p+.277*detail.rg)/3.62;
    let grit=paletteAt(45,mat2x2f(.862,.507,-.507,.862)*p/1.93+detail.rg*.036).rgb;
    var asphalt=mix(paletteAt(3,asphaltUV).rgb,grit,.471);
    asphalt*=vec3f(.954,.966,.981)*(.995+.211*detail.y+.129*detail.x);
    let nearby=1.-smoothstep(11.,24.,dist);
    if(nearby>0.){
      let hit=textureSample(closeUp,repeating,asphaltUV,3);
      let rolled=hit.rgb*(.897+.168*hit.a);
      asphalt=mix(asphalt,rolled*vec3f(1.038,1.035,1.036)*(.983+.179*detail.y+.127*detail.r),.674*nearby);
    }
    let binder=paletteAt(31,mat2x2f(.795,.607,-.607,.795)*p*.168+detail.gr*.078).rgb-.579;
    let resurfaced=smoothstep(-.097,.097,binder.y+.43*detail.x);
    asphalt+=max(.342-asphalt.g,0.)*(.241+.602*resurfaced);
    let langdonSlab=step(121.,p.y)*step(p.y,140.)*(1.-smoothstep(3.62,3.82,abs(p.x+.022*(p.y-128.)-51.82)));
    if(langdonSlab>.5){
      let stone=fineStone*vec3f(.877,.909,.974);
      asphalt=mix(mix(stone,grit*1.21,.214),vec3f(.633,.615,.59),.319)*(.99+.105*detail.y+.108*binder.r);
    }
    color=asphalt*(1.+detail.y*.17);
    rough=.76;
  }else if(k==19&&id== -12){
    // Crossing aprons and curb ramps use the same cast concrete as WebGL.
    // Filter the saw cut over the pixel footprint so it fades at a distance.
    let stone=paletteAt(37,point.xz/1.923).rgb;
    let width=max(fwidth(uv.x),.0001);
    let edge=abs(fract(uv.x+.5)-.5);
    let cut=clamp((.5*width+.0035-edge)/width,0.,min(1.,.007/width));
    color*=stone*(1.-.221*cut);
    rough=.782;
  }else if(k==19&&id<0){
    let p=point.xz;
    if(id== -1||id== -2){
      // Mirror roadside-material.js marking() for crosswalk & lane paint.
      let stone=paletteAt(45,p/1.93).rgb-.425;
      let grains=paletteAt(37,p*.916).rgb-.627;
      let close=1.-smoothstep(7.,24.,dist);
      let area=paletteAt(31,p*.32).rg-.581;
      let grit=paletteAt(31,p*2.916).rg-.581;
      let edge=select(0.,smoothstep(.43,1.02,abs(uv.y)),id== -2);
      var holes=.188*area.g+.426*grit.r+.736*stone.r+.207*grains.g-.019;
      holes+=edge*(.099+.343*grit.g+.142*area.r);
      let scar=smoothstep(.084,.273,holes)*close;
      if(holes*close>.247){discard;return vec4f(0.);}
      let dirt=.049+max(0.,.096*area.x+.154*area.y+.113*grit.r);
      var baseM=min(vec3f(.862,.855,.836),color*vec3f(.748,.734,.705));
      if(color.g<.54||color.r<.61){baseM=mix(baseM,color,.61);}
      color=baseM*(1.-dirt-.337*scar-.091*edge)*(1.+.214*grains.y+.156*stone.x);
      rough=.745;
    }else if(id== -3||id== -4||id== -5){
      let rockUV=select(select(point.xy,point.zy,abs(n.x)>.66),p,abs(n.y)>.7);
      let rock=paletteAt(37,rockUV/1.38).rgb;
      let grit=paletteAt(31,rockUV*3.867).gb-.557;
      let age=paletteAt(31,p*.697).rgb-.572;
      color=rock*color*vec3f(.987,1.014,1.051);
      let pits=clamp((.561-rock.r)*4.16+.491*grit.x,0.,1.);
      let abrasion=smoothstep(.03,.271,age.x+.443*grit.y+.072);
      color*=1.+.239*age.g+.142*age.b-.101*pits-.092*abrasion;
      if(id== -4){
        let wheel=1.-smoothstep(.006,.074,abs(uv.y-.041+.031*grit.x));
        let damage=smoothstep(.206,.346,.34*age.x+.51*grit.y+.257*pits+.228*wheel);
        color=mix(mix(color,vec3f(.942,.638,.119),.57),rock*.893,damage);
      }
      rough=.769;
    }else if((id<= -6&&id>= -9)||id== -13){
      if(id== -9&&length(uv)>.97){discard;return vec4f(0.);}
      let q=uv*vec2f(9.,7.);
      color*=.411-.19*seamMask(q,vec2f(.076));
      metal=.46;rough=.61;
    }else if(id== -10){
      let stud=length(fract(uv*17.)-.5);
      color*=.75+.34*(1.-smoothstep(.21,.34,stud));
    }else{
      let grain=paletteAt(37,p*1.61).rgb;
      color*=.769+.35*grain;
    }
  }else if(k==1){
    if(point.y<.001||(point.x>= -24.&&point.x<=144.&&point.z>= -20.&&point.z<select(40.,10.22,point.x>64.))){discard;return vec4f(0.);}
    let soil=terrainAt(i,dist);
    color=soil.color;rough=soil.rough;soilAo=soil.ao;soilShine=soil.shine;soilExposure=soil.exposure;
    if(frame.counts.w==0.){opacity=1.-.767*soil.turf;}
    // The concrete scan stores height over a 2.5 mm range. Evaluate
    // both derivatives before deciding whether this pixel is pavement.
    let dp=dpdx(point);let dq=dpdy(point);
    let a=cross(dq,n);let b=cross(n,dp);
    let det=dot(dp,a);
    let slope=a*dpdx(soil.pores)+b*dpdy(soil.pores);
    if(abs(det)>1e-9&&abs(soil.pores)>0.){
      n=normalize(n-clamp(.0025*slope/det,vec3f(-.18),vec3f(.18)));
    }
    uv=point.xz/1.94;map=2;
  }else if(k==5){
    // Exact port of src/horizon.js fragment shader (distant shore, woods, downtown skyline).
    if(point.y<0.||((id>2||point.x>obj.extra.x)&&length(delta.xz)<select(830.,1050.,id>2))){discard;return vec4f(0.);}
    let rayH=point-frame.eyeTime.xyz;
    let dH=length(rayH);
    let dirH=rayH/max(1.,dH);
    let shoreLate=lowSunFactor();
    var baseH=color;
    var hNight=vec3f(0.);
    if(i.tile<1.5){
      let coordH=vec2f(point.x*.57+point.z*.82,point.z*.57-point.x*.82);
      let grove=paletteAt(31,coordH*.00279).x;
      let treesH=paletteAt(37,coordH*.0179+point.y*.025).g;
      baseH*=.55+.43*grove+.32*treesH;
      if(i.tile>.5){baseH*=.68+.32*uv.y;}
      baseH=seasonCrown(baseH*1.08)/1.08;
      baseH=mix(baseH,vec3f(.46,.41,.37)*(.45+.75*dot(baseH,vec3f(.33,.55,.12))),frame.foliageYear.x);
      baseH=mix(baseH,vec3f(.79,.82,.86),.52*snow);
    }else if(i.tile<2.5){
      let cell=i.normal.y;
      let wUv=(vec2f(cell%2.,1.-floor(cell*.5))+uv)*.5;
      let leafH=textureSample(detailSheet,clamped,wUv);
      let gaps=select(0.,frame.foliageYear.x*.5*smoothstep(.35,.6,driftNoise(wUv*vec2f(170.,120.))),frame.foliageYear.x>.01);
      if(leafH.a<.34+gaps){discard;return vec4f(0.);}
      baseH*=mix(leafH.rgb,leafH.rgb*vec3f(.81,.98,1.05),.58);
      baseH*=.92+smoothstep(.04,.74,fract(wUv.y*2.))*.25;
      baseH=seasonCrown(baseH);
      baseH=mix(baseH,vec3f(.46,.41,.37)*(.45+.75*dot(baseH,vec3f(.33,.55,.12))),frame.foliageYear.x);
    }else{
      let faceN=normalize(cross(dpdx(point),dpdy(point)));
      let ambH=mix(vec3f(.695),vec3f(.563,.589,.649),shoreLate);
      let dirLightH=mix(vec3f(.46),vec3f(.554,.382,.224),shoreLate);
      baseH*=ambH+dirLightH*max(0.,dot(faceN,sunDir))*(1.-cloud);
      if(i.tile<3.5){
        let winH=step(.38,fract(uv.y))*step(.15,fract(uv.x));
        let amtH=1.-smoothstep(.4,1.2,fwidth(uv.y));
        baseH*=mix(.935,1.-winH*.169,amtH);
        let sH=campusHash(floor(uv)+i.normal.y);
        hNight=step(.34,fract(sH*7.31))*mix(vec3f(.98,.67,.34),vec3f(.87,.84,.71),fract(sH*23.7))*(.62+.5*fract(sH*3.17))*mix(.22,winH,amtH);
      }else if(i.tile<4.5||i.tile>5.5){
        let edgeH=abs(fract(uv)-.5);
        let fwH=clamp(fwidth(uv),vec2f(.001),vec2f(.99));
        var widthH=vec2f(.354,.46);
        if(i.tile<4.5){widthH=vec2f(.348,.392);}
        else if(i.tile<6.5){widthH=vec2f(.31,.352);}
        else if(i.tile<7.5){widthH=vec2f(.475,.367);}
        var glassH=vec2f(1.)-smoothstep(widthH-fwH*.47,widthH+fwH*.47,edgeH);
        glassH=mix(glassH,widthH*2.,smoothstep(vec2f(.37),vec2f(.87),fwH));
        let reflH=campusHash(floor(uv));
        let paneH=mix(vec3f(.094,.137,.179),vec3f(.343,.423,.46),reflH*reflH);
        if(i.tile>6.5&&i.tile<7.5){baseH*=1.32;}
        else if(i.tile<4.5&&(floor(uv.x)%4.)<.5){baseH*=.63;}
        baseH=mix(baseH,paneH,glassH.x*glassH.y);
        hNight=step(.34,fract(reflH*7.31))*mix(vec3f(.98,.67,.34),vec3f(.87,.84,.71),fract(reflH*23.7))*(.62+.5*fract(reflH*3.17))*glassH.x*glassH.y;
      }
      if(point.y<i.normal.y){baseH=mix(baseH,vec3f(.218,.222,.163),.85);hNight=vec3f(0.);}
    }
    let glareH=pow(max(0.,dot(dirH,sunDir)),4.)*frame.sun.w;
    if(i.tile<2.5){baseH*=mix(vec3f(1.),vec3f(.966,.841,.739)*(.99-.379*glareH),shoreLate);}
    var airH=mix(vec3f(.717,.808,.907),vec3f(.984,.918,.804),glareH*.74);
    airH=mix(airH,mix(vec3f(.637,.713,.799),vec3f(.991,.762,.506),glareH),shoreLate);
    let pathH=max(dH-30.,0.);
    let lightAirH=.000143*pathH;
    var lowHazeH=min(.29,pathH*select(.00036,.00052,frame.lawnInfo.w<.5));
    lowHazeH*=1.-smoothstep(870.,3420.,dH);
    let hazeAmtH=1.-exp(-lightAirH-lowHazeH-frame.weather.z*pathH);
    var litH=baseH*climateToneColor();
    if(night>.004){litH+=night*hNight;}
    let outH=mix(litH,surfaceAir(airH,dirH),hazeAmtH);
    return vec4f(outH*outH,1.);
  }else if(blade){
    let leaf=foliageColor(i,k,id);
    var cut=.42-.135*smoothstep(15.,78.,dist);
    if(k==2){cut=.55;}
    if(k==3){cut=.446-.212*smoothstep(5.,56.,dist/frame.lawnInfo.z);}
    if(k==20){cut=.366;}
    if(k==21){cut=.35;}
    // Atlas rows 14 and 15 are conifers. Thin the deciduous cards
    // in texture space so gaps stay attached to branches as we move.
    let distant=(k==4&&round(i.normal.y)<14.)||(k==3&&(id==30||id==31))||k==5;
    if(distant&&frame.foliageYear.x>.01){
      let rgb=leaf.rgb/max(.089,leaf.a);
      let value=dot(rgb,vec3f(.242,.67,.088));
      let chroma=max(rgb.r,max(rgb.g,rgb.b))-min(rgb.r,min(rgb.g,rgb.b));
      let wood=(1.-smoothstep(.091,.211,chroma))*(1.-smoothstep(.192,.363,value));
      let gaps=campusHash(floor(uv*vec2f(118.,96.)));
      cut+=frame.foliageYear.x*smoothstep(.18,.38,uv.y)*(1.-.8*wood)*(.12+.68*smoothstep(.3,.62,gaps));
    }
    if(coverEdges){
      let w=clamp(fwidth(leaf.a)*.461,.055,.32);
      opacity=smoothstep(max(.018,cut-w),cut+w,leaf.a);
    }else if(leaf.a<cut){discard;return vec4f(0.);}
    if(k==21&&(id==72||id==73)){
      // Florets store brightness, centre mask and vein relief, not RGB.
      let stamp=leaf.rgb/max(.147,leaf.a);
      let center=smoothstep(.467,.93,stamp.g);
      let ivory=smoothstep(.563,.849,color.b);
      color=mix(color,vec3f(1.,.679,.239),center*(.36+.59*ivory));
      color*=(1.-stamp.g*vec3f(.034,.252,.357)*(1.-.836*ivory))*(.128+stamp.r*.94);
    }else if(k==21&&id==5){
      // The floral mass is a support for overlapping deep green leaves.
      // Project the leaf scan on all three axes to avoid a polar seam.
      let power=n*n*n*n;
      let w=power/dot(power,vec3f(1.));
      let bed=point*1.533;
      let green=w.x*paletteAt(41,bed.yz)+w.y*paletteAt(41,bed.xz)+w.z*paletteAt(41,bed.xy);
      color*=1.17*(green.rgb+vec3f(.231,.314,.126)*(1.-green.a));
    }else if(k==21&&(id==1||id==4)){
      let s=abs(uv.x-.5);
      let f=saturate(uv.y);
      let lines=abs(fract((f-.623*s+s*s*.41)*6.42)-.5);
      let tooth=.032*sin(f*62.+sin(f*17.))+.057*(lines-.5);
      if(.494+tooth-s<.021){discard;return vec4f(0.);}
      let rib=1.-smoothstep(.005,.052,s);
      let branches=1.-smoothstep(.016,.104,lines);
      let bones=(.298*rib+.136*branches*(1.-s))*(1.-smoothstep(2.8,7.6,dist))*select(.41,1.,id==4);
      color=mix(color,vec3f(.94,.926,.762),bones);
      color*=.844+.44*paletteAt(41,point.xz*vec2f(3.83,4.17)+point.y*.974).g;
    }else if(k==21&&id==6){
      let bloom=paletteAt(73,uv);
      color=vec3f(.137,.191,.069)*(1.-bloom.a)+color*bloom.rgb*.824;
    }else{
      color*=leaf.rgb/max(.114,leaf.a);
    }
    if(k==4){color*=1.37;n=normalize(view+vec3f(0.,1.,0.));}
    if(k==2){n=normalize(.4*n+vec3f(0.,1.,0.));color*=vec3f(1.06,1.18,1.02);if(frame.counts.w==0.){opacity=.208;}}
    if(distant||(k==3&&id>=48&&id<=69)){color=seasonCrown(color);}
    let foliageTurf=k==3&&!distant&&(i.tile<47.5||i.tile>69.5)&&(i.tile<34.5||i.tile>35.5)&&i.tile>.5;
    if(k==2||(k==20&&(id==3||id==4||id==5||id==7))||foliageTurf){color=seasonTurf(color);}
    if(k==21){
      color=mix(color,vec3f(.52,.41,.29)*(.35+.75*dot(color,vec3f(.33,.52,.15))),.88*frame.foliageYear.x);
    }else{
      color=mix(color,vec3f(dot(color,vec3f(.25,.65,.1))),.17);
      if(k==3||k==4){
        let peak=max(color.r,max(color.g,color.b));
        let excess=max(0.,peak-.818);
        color*=1.-(excess*excess)/((.148+excess)*max(.001,peak));
      }
    }
    if(k==3&&id>=48){
      let vein=dot(leaf.rgb,vec3f(.2126,.7152,.0722))/max(.114,leaf.a);
      rough=mix(clamp(.568-.128*vein,.45,.56),.81,smoothstep(18.,55.,dist));
    }
  }else if(id== ${hagenah.tile}){
    let p=point.xz;
    let offset=p-vec2f(${hagenah.x},${hagenah.z});
    let radius=length(offset);
    let clock=select(0.,time,frame.wind.z>.001);
    let noise=paletteAt(31,offset*.38+vec2f(.025,-.039)*clock).rg-.5;
    let phase=radius*28.-clock*6.7+noise.y*2.4;
    let resolve=1.-smoothstep(1.,4.,fwidth(phase));
    let wave=sin(phase)+.48*sin(radius*37.-8.*clock+noise.x*5.);
    let ripple=(noise*.154+.059*wave*offset/max(radius,.25))*resolve;
    let normal=normalize(vec3f(ripple.x,1.,ripple.y));
    let reflection=campusSky(reflect(-view,normal));
    let bottom=vec3f(.334,.373,.292)*(1.+.13*noise.x);
    let pool=mix(bottom,reflection,.065+.71*pow(1.-saturate(dot(view,normal)),4.));
    let foam=(1.-smoothstep(.08,.75,abs(radius-1.08+noise.x*.42)))*smoothstep(.42,.72,noise.y+.51);
    let lit=(pool+.19*foam)*(1.-.46*smoothstep(4.08,4.31,radius));
    return vec4f(lit*lit*(day+.06+localLights(point,normal)),1.);
  }else if(id== ${welcomeFountain.tile}){
    let p=point.xz;
    let offset=p-vec2f(${welcomeFountain.x},${welcomeFountain.z});
    let radius=length(offset);
    let localY=point.y-${welcomeFountain.y.toFixed(3)};
    let radial=offset/max(radius,.12);
    let frozen=max(smoothstep(.04,.16,snow),smoothstep(.45,.75,frame.foliageYear.x));
    let clock=select(0.,time,frame.wind.z>.001)*(1.-frozen);
    let resolve=1.-smoothstep(.014,.095,max(length(dpdx(offset)),length(dpdy(offset))));
    let weatherHaze=frame.weather.z;
    let fHaze=1.-exp(-max(0.,dist-7.)*(.00114+weatherHaze));
    let rawN=normalize(i.normal);
    // Zone A: Sculpted black-granite inverted-cone underside with warm golden night uplight.
    if(rawN.y< -.05){
      let ang=atan2(offset.y,offset.x);
      let texGrain=paletteAt(37,vec2f(ang*radius,localY)*4.8).rg-.5;
      var shU=1.;
      if(frame.sun.w>0.){shU=visibility(point,rawN);}
      let darkStone=vec3f(.028,.031,.036)*(1.+.20*texGrain.r*resolve)*(.55+.45*shU);
      let nvU=saturate(dot(n,view));
      let envU=mix(vec3f(.09,.08,.07),campusSky(reflect(-view,n)),.28);
      let coneCol=mix(darkStone,envU,.08+.24*pow(1.-nvU,3.));
      let underRim=smoothstep(.20,.85,localY)*smoothstep(.85,2.0,radius);
      let edgeWarm=pow(1.-nvU,1.8);
      let warmU=vec3f(.28,.17,.06)*night*(.14*underRim+.36*edgeWarm*underRim);
      let litU=coneCol*coneCol*(day+.06+localLights(point,n))+warmU;
      let fogU=mix(sqrt(max(litU,vec3f(0.))),skyTint,fHaze);
      return vec4f(fogU*fogU,1.);
    }
    // Zone B: Recessed circular catch-basin water pool beneath the overhanging rim.
    if(localY<.20){
      let swellB=paletteAt(31,offset*1.6-radial*.35*clock).rg-.5;
      let splashRing=sin(48.*abs(radius-${(welcomeFountain.rimRadius+.12).toFixed(2)})-9.5*clock);
      let splashMask=(1.-smoothstep(.0,.28,abs(radius-${(welcomeFountain.rimRadius+.12).toFixed(2)})))*(1.-frozen);
      let slopeB=(swellB*.08+radial*(.06*splashRing*splashMask))*resolve*(1.-.9*frozen);
      let normB=normalize(vec3f(slopeB.x,1.,slopeB.y));
      let rayB=reflect(-view,normB);
      let refB=mix(vec3f(.10,.11,.13),campusSky(rayB),smoothstep(.0,.26,rayB.y));
      let basin=vec3f(.04,.045,.052);
      let fresB=mix(.14,.05,frozen)+mix(.70,.20,frozen)*pow(1.-saturate(dot(view,normB)),3.2);
      var colB=mix(basin,refB,fresB)+vec3f(.34,.38,.40)*splashMask*(.32+.28*swellB.r);
      let iceB=mix(basin*1.3+vec3f(.16,.20,.25)*fresB,vec3f(.80,.85,.90),smoothstep(.2,.85,snow)*.6);
      let surfB=mix(colB,iceB,frozen);
      let warmB=vec3f(.36,.22,.09)*night*(.35+.65*smoothstep(.65,2.15,radius));
      let litB=surfB*surfB*(day+.08+localLights(point,normB))+warmB;
      let fogB=mix(sqrt(max(litB,vec3f(0.))),skyTint,fHaze);
      return vec4f(fogB*fogB,1.);
    }
    // Zone C: Elevated carved concentric ripple top surface (4 dual-finish waves).
    let t=clamp((radius-${welcomeFountain.bezelOuter})/${(welcomeFountain.rimRadius-welcomeFountain.bezelOuter).toFixed(3)},0.,1.);
    let bandPhase=t*25.13274-.55;
    let honed=smoothstep(.04,.64,cos(bandPhase))*smoothstep(0.,.05,t)*(1.-smoothstep(.88,1.,t));
    let swell=paletteAt(31,offset*1.1-radial*.18*clock).rg-.5;
    let flowWave=sin(40.*radius-4.2*clock+1.6*swell.y)+.4*sin(64.*radius-6.1*clock+2.2*swell.x);
    let slope=(swell*.042+radial*(.026*flowWave))*resolve*(1.-.55*honed)*(1.-.92*frozen);
    let normal=normalize(n+vec3f(slope.x,0.,slope.y));
    let ray=reflect(-view,normal);
    let warmHorizon=mix(vec3f(.24,.22,.19),vec3f(.68,.63,.54),smoothstep(-.18,.12,ray.y)*smoothstep(.35,-.5,ray.x));
    let reflection=mix(warmHorizon,campusSky(ray),smoothstep(.02,.24,ray.y));
    var shW=1.;
    if(frame.sun.w>0.){shW=visibility(point,normal);}
    let texGrain=paletteAt(37,offset*5.6).rg-.5;
    let crystal=(campusHash(floor(offset*82.))-.5)*.38+(campusHash(floor(offset*168.))-.5)*.22;
    let speckle=(crystal+texGrain.r*.30)*resolve;
    let polishedBlack=vec3f(.024,.028,.034)*(1.+.22*texGrain.g*resolve);
    let honedGrey=vec3f(.265,.278,.295)*(1.+speckle);
    let granite=mix(polishedBlack,honedGrey,honed)*(.62+.38*shW);
    let nv=saturate(dot(view,normal));
    let fPolished=mix(.24,.06,frozen)+mix(.74,.22,frozen)*pow(1.-nv,2.8);
    let fHoned=mix(.06,.02,frozen)+mix(.34,.10,frozen)*pow(1.-nv,3.6);
    let fresnel=mix(fPolished,fHoned,honed);
    var wet=mix(granite,reflection,fresnel);
    let specPow=mix(260.,72.,honed);
    let specGain=mix(1.15,.30,honed)*(1.-.78*frozen);
    wet+=vec3f(.98,.94,.86)*pow(saturate(dot(ray,sunDir)),specPow)*shW*frame.sun.w*specGain;
    let weir=(1.-smoothstep(.0,.055,abs(radius-${(welcomeFountain.bezelOuter+.012).toFixed(3)})))*(1.-frozen);
    let lip=(1.-smoothstep(.0,.06,abs(radius-${(welcomeFountain.rimRadius-.02).toFixed(2)})))*(1.-frozen);
    wet+=vec3f(.30,.34,.38)*(weir*.7+lip*.35)*(.60+.40*sin(clock*4.+radius*28.));
    let frost=mix(granite*1.12+vec3f(.12,.15,.19)*fresnel,vec3f(.84,.88,.93),smoothstep(.15,.80,snow)*(.55-.35*honed));
    let surfaceCol=mix(wet,frost,frozen);
    let innerGlow=exp(-max(0.,radius-${welcomeFountain.bezelOuter})*2.2);
    let warmGlow=vec3f(.34,.21,.08)*night*(.08+.78*innerGlow);
    let litF=surfaceCol*surfaceCol*(day+.08+localLights(point,normal))+warmGlow;
    let fFog=mix(sqrt(max(litF,vec3f(0.))),skyTint,fHaze);
    return vec4f(fFog*fFog,1.);
  }else if(id== ${ALUMNI_WATERFALL_TILE}){
    // 360-deg silky translucent cascading water sheet falling from the infinity rim into the catch basin.
    let frozen=max(smoothstep(.04,.16,snow),smoothstep(.45,.75,frame.foliageYear.x));
    if(frozen>.92){discard;return vec4f(0.);}
    let clock=select(0.,time,frame.wind.z>.001)*(1.-frozen);
    let fallUv=vec2f(i.uv.x*8.,i.uv.y*2.4+clock*1.9);
    let fineUv=vec2f(i.uv.x*18.,i.uv.y*4.8+clock*3.4);
    let s1=paletteAt(31,fallUv).r;
    let s2=paletteAt(31,fineUv).g;
    let ribbon=.55+.45*sin(i.uv.x*150.79645+s1*3.8);
    let streak=clamp(.38+.42*s1+.30*s2*ribbon,0.,1.);
    let nvW=saturate(dot(n,view));
    let edge=pow(1.-nvW,2.1);
    let skyCol=campusSky(reflect(-view,n));
    // Silky clear-center, bright-edge water sheet + warm golden grazing glow at dusk/night.
    let daySheet=mix(vec3f(.74,.82,.88),skyCol+vec3f(.22,.24,.26),.45+.4*edge)*(.76+.34*streak);
    let nightSheet=vec3f(1.,.84,.58)*(.52+.58*streak)*(.72+.48*smoothstep(.85,0.,i.uv.y));
    let sheetLin=mix(daySheet*daySheet*(.48+.52*day),nightSheet*nightSheet*.85,night);
    let topFade=smoothstep(1.,.93,i.uv.y);
    let botSplash=.88+.28*smoothstep(.18,0.,i.uv.y);
    let alpha=clamp((.07+.46*edge+.14*streak*(.25+.75*edge))*botSplash*(.45+.55*topFade)*(1.-frozen),0.,.72);
    let weatherHaze=frame.weather.z;
    let wHaze=1.-exp(-max(0.,dist-7.)*(.00114+weatherHaze));
    let wFog=mix(sqrt(max(sheetLin,vec3f(0.))),skyTint,wHaze);
    return vec4f(wFog*wFog,alpha);
  }else if(cockpit){
    return vec4f(riderFinish(i,id,color,n,view),opacity);
  }else if(k==8){
    color=visitorColor(i);
    let relief=visitorSurface(i,n,dist);
    n=relief.normal;rough=relief.rough;visitorAo=relief.ao;visitorShift=relief.strandShift;
    if(obj.coach.w>.5){return vec4f(portrait(i,color,n,view,rough,visitorAo),1.);}
  }else if(k==31){
    if(i.tile> -.5){
      color=textureSample(detailSheet,clamped,uv).rgb;
      rough=.88;
    }
  }else if(k==66){
    let bucky=buckySurface(i,n,dist);
    var shB=1.;
    if(frame.sun.w>0.){shB=visibility(point,bucky.normal);}
    let colB=daylightLitExposed(bucky.color,bucky.normal,point,view,shB,bucky.rough,bucky.ao,bucky.gloss,0.)
      +buckyVelvet(bucky.color,bucky.normal,view,sunDir,shB*frame.sun.w,bucky.sheen)*climateToneColor();
    let fogB=facadeFog(colB,point,dist);
    return vec4f(fogB*fogB,1.);
  }else if(k==10){
    // Exact port of src/wayfinding.js fragment shader (street signs & campus markers).
    var baseW=color;
    var reflectedW=.06;
    if(i.tile>.5){
      let enamel=textureSample(detailSheet,clamped,uv);
      if(enamel.a<.46){discard;return vec4f(0.);}
      baseW*=enamel.rgb;
      reflectedW=select(select(.36,.24,i.tile>1.5),.51,i.tile>2.5);
    }else{
      let pW=vec2f(point.x+point.z,point.y);
      baseW*=.87+.2*paletteAt(37,pW*1.7).rgb;
      baseW*=.95+.1*paletteAt(31,pW*.43).r;
    }
    var shW=1.;
    if(frame.sun.w>0.){shW=visibility(point,n);}
    let faceW=dot(n,sunDir);
    let lateW=lowSunFactor();
    let fillW=mix(vec3f(.505,.554,.64),vec3f(.481,.518,.578),lateW)*(.91+.131*n.y+.061*faceW);
    let directW=mix(vec3f(.68,.59,.475),vec3f(.795,.589,.354),lateW)*pow(max(0.,faceW),.683)*(shW*frame.sun.w);
    let litW=baseW*(fillW+directW);
    let rimW=1.-max(0.,dot(view,n));
    var colW=mix(litW,baseW,reflectedW);
    colW+=vec3f(.066,.078,.084)*rimW*rimW;
    colW+=.14*pow(max(0.,dot(sunDir,reflect(-view,n))),54.);
    colW*=climateToneColor();
    if(night>.004){colW+=colW*localLights(point,n);}
    let fogW=facadeFog(colW,point,dist);
    return vec4f(fogW*fogW,1.);
  }else if(k==13){
    let texel=textureSample(detailSheet,clamped,uv);
    if(texel.a<.4){discard;return vec4f(0.);}
    color*=texel.rgb;
    if(id== ${ALUMNI_SIGN_TILE}){
      glow=color*color*vec3f(1.,.91,.76)*(.02+.24*night);
      rough=.46;
    }else if(id== ${ALUMNI_GLOW_TILE}){
      glow=color*color*vec3f(1.,.93,.80)*(.06+.48*night);
      rough=.28;
    }
  }else if(k==9){
    // Exact port of src/life-traffic-surface.js for cars, sedans and buses.
    let bus=obj.coach.y>0.;
    if(obj.ride.z<.998&&campusHash(floor(i.pos.xy))>obj.ride.z){discard;}
    let rawN=normalize(i.normal);
    let ray=reflect(-view,n);
    var shC=1.;
    if(frame.sun.w>0.){shC=visibility(point,n);}
    let shVis=shC*frame.sun.w;
    let F=pow(1.-saturate(abs(dot(n,view))),3.);
    let glint=max(0.,dot(ray,sunDir));
    var b=color;
    var clearcoat=0.;
    var power=72.;
    var spec=.065;
    var emission=0.;
    var opC=opacity;
    if(bus&&id== -20){b=coachPaint(uv);}
    if(bus&&(id== -11||id== -23||id== -22)){
      b=coachSign(uv,id);
      if(id== -22&&b.r<.5){discard;return vec4f(0.);}
      if(id== -11||id== -23){emission=.958;spec=.058;}
    }else if(vehicleGlass(id)){
      let seal=trafficSeal(id,uv);
      b*=.596+.11*uv.y;
      b=mix(b,vec3f(.068,.071,.074),seal);
      clearcoat=(.46+.49*F)*(1.-.85*seal);
      emission=.36;spec=.71;power=183.;
      if(id== -13||id== -19){
        let sunshade=smoothstep(.819,.94,uv.y);
        clearcoat=min(.976,clearcoat+.243-.176*sunshade);
        b=mix(b,vec3f(.03,.046,.067),sunshade);
      }
      if(obj.shape.y>.5){
        let glassOp=select(select(.466,.547,id== -19),.413+.321*smoothstep(.86,.96,uv.y),id== -13);
        opC=mix(glassOp+(1.-glassOp)*F,.996,seal);
        if(dot(rawN,view)<0.){clearcoat=.04;opC=max(.759,opC);spec=0.;}
      }
      if(bus){opC=.31;}
    }else if(vehiclePaint(id)){
      clearcoat=.135+.448*F;spec=.445;power=166.;
      b*=obj.extra.rgb;
      if(obj.shape.w>.5){emission=.065;}else{clearcoat*=.881;}
      b+=.056*pow(glint,13.)*shVis;
      if(id== -12){
        let line=.683-.169*smoothstep(-2.64,2.029,uv.x)+.195*smoothstep(1.,5.,uv.x);
        let y=uv.y-line;
        b=mix(vec3f(.089,.256,.437),b,smoothstep(-.004,.004,y));
        b=mix(b,vec3f(.194,.591,.605),1.-smoothstep(.042,.05,abs(y+.009)));
        b=mix(b,vec3f(.562,.718,.243),1.-smoothstep(.022,.031,abs(y-.087)));
        b=mix(vec3f(.074,.096,.107),b,smoothstep(.249,.274,uv.y));
        b*=.91+.09*smoothstep(.265,.628,uv.y);
      }else if(id== -9||id== -10){
        let x=abs(uv.x);
        let y=uv.y;
        let grille=select(0.,1.-smoothstep(.003,.011,max(abs(y-.614)-.091,x-.366-(y-.594)*.683)),id== -9);
        let inlet=1.-smoothstep(.002,.01,max(abs(y-.348)-.073,x-.513+(y-.387)*.332));
        let low=1.-smoothstep(.246,.273,y);
        let slats=smoothstep(.6,.873,cos(y*179.));
        let masking=max(grille,max(inlet,low));
        var fins=(.027+.069*slats+.021*sin(x*151.))*inlet;
        fins+=grille*(.019+.249*slats)+low*.091;
        b=mix(b,vec3f(.062,.067,.072)+fins,masking);
        clearcoat=mix(clearcoat,.021+.141*grille*slats,masking);
        spec*=1.-.684*masking;
        if(id== -10){b*=1.-.351*(1.-smoothstep(.009,.023,abs(y-.536)));}
      }
    }else if(id== -3){
      clearcoat=.34+.339*F;spec=.517;power=97.;
      b+=.15*pow(glint,16.)*shVis;
    }else if(id== -4||id== -17){
      let rT=uv.y*select(1.,.678,id== -17);
      if(rT>.311){b*=.702+.289*smoothstep(-.66,-.46,sin(uv.x*502.65+rT*469.));}
      else{
        b*=.92+.21*smoothstep(.632,.973,cos(rT*347.));
        let lettering=smoothstep(.253,.262,rT)*(1.-smoothstep(.273,.279,rT));
        b+=.024*lettering*step(.5,fract(uv.x*132.));
      }
      spec=.073;power=16.;
    }else if(id== -5||id== -16){
      let bar=smoothstep(.79,.86,uv.y);
      if(b.g>.32){
        let ring=1.-smoothstep(.034,.087,abs(length((uv-vec2f(.394,.44))*vec2f(select(2.4,4.9,id== -5),1.))-.315));
        let lens=1.-smoothstep(.106,.239,abs(uv.x-.317));
        b*=.398+.412*lens+.49*ring+.039*sin(163.*uv.x);
        b=mix(b,vec3f(.987,.688,.247),smoothstep(.841,.943,uv.x));
        b=mix(b,vec3f(.928,.957,1.),bar);
        emission=.29+.51*bar+.21*lens;
      }else{
        b*=.72+.17*sin(uv.y*46.)+.147*step(.42,uv.x);
        b+=vec3f(.334,.06,.019)*bar+vec3f(.39,.475,.49)*smoothstep(.36,.475,uv.y)*(1.-smoothstep(.536,.603,uv.y));
        b+=vec3f(.489,.072,.011)*obj.ride.y;
        emission=.36+.63*obj.ride.y;
      }
      clearcoat=.13+.17*F;spec=.617;power=97.;
    }else if(id== -15){
      let brake=select(0.,1.,b.g<.26)*obj.ride.y;
      b+=vec3f(.503,.064,.026)*brake;
      emission=.33+.566*brake;spec=.489;
    }else if(id== -7){
      b*=textureSample(roomLight,clamped,uv).rgb;spec=.167;
    }else if(id== -11||id== -18){
      b*=textureSample(detailSheet,clamped,uv).rgb;
      if(id== -11){emission=.958;spec=.058;}
      else{spec=.279;clearcoat=.116+.28*F;}
    }else if(id== -14){
      shC*=.216;b*=.76;spec=.029;
    }else{
      b*=.918+.13*paletteAt(31,uv).r;
    }
    let faceC=dot(n,sunDir);
    let lateC=lowSunFactor();
    let fillC=mix(vec3f(.505,.554,.64),vec3f(.481,.518,.578),lateC)*(.91+.131*n.y+.061*faceC);
    let directC=mix(vec3f(.68,.59,.475),vec3f(.795,.589,.354),lateC)*pow(max(0.,faceC),.683)*(shC*frame.sun.w);
    let litBase=b*(fillC*sqrt(max(vec3f(0.),indirect(point,n)))+directC);
    var colC=mix(litBase,b,emission);
    if(clearcoat>.001){
      let aR=atan2(ray.z,ray.x)*.63662;
      let leavesR=paletteAt(31,vec2f(aR,ray.y)*.88+.0189*point.xz).rgb;
      let skyLine=.18+(leavesR.g-.51)*.58+.083*sin(14.*aR);
      let soilR=mix(vec3f(.126,.115,.105),vec3f(.536,.538,.507),.376+leavesR.r*.316);
      let treesR=vec3f(.117,.121,.115)+vec3f(.179,.131,.05)*leavesR.b;
      let landR=mix(soilR,treesR,smoothstep(-.274,-.015,ray.y))*(.44+.53*shVis);
      let skyR=campusSky(ray)*(.676+.27*shVis);
      var surr=mix(landR,skyR,smoothstep(-.086,.072,ray.y-skyLine));
      if(obj.shape.y>.5&&obj.shape.z>.5&&ray.y> -.31&&ray.y<.83&&textureDimensions(roomSun).x>1u){
        let dirR=normalize(ray.xz+vec2f(.00001));
        let pavR=mix(soilR,skyR,smoothstep(-.047,.189,ray.y));
        var outR=trafficWalls(pavR,point,ray,dirR);
        if(frame.lawnInfo.w>.5){outR=trafficTree(outR,point,ray,dirR,17.6);}
        outR=trafficTree(outR,point,ray,dirR,8.47);
        surr=mix(surr,outR,.869);
      }
      colC=mix(colC,surr,clearcoat);
    }
    colC+=spec*pow(glint,power)*shVis*mix(vec3f(1.,.932,.82),vec3f(1.077,.827,.587),lateC);
    colC*=climateToneColor();
    if(night>.004){
      let nGlow=b*emission*select(.7,1.35,obj.ride.y>.01||b.g>.32);
      colC+=night*(nGlow+colC*localLights(point,n));
    }
    let fogC=facadeFog(colC,point,dist);
    return vec4f(fogC*fogC,opC);
  }else if(k==29){
    // terrace-wells.js stores the root opening, frame half-width and
    // individual casting age in tint. Only the UVs are local metres.
    let root=i.tint.x;
    let width=i.tint.y;
    let q=abs(uv);
    let r=length(uv);
    let cut=r-root;
    let edge=width-max(q.x,q.y);
    let corner=length(q-(width-.074));
    let px=max(.00045,.42*length(fwidth(uv)));
    let near=1.-smoothstep(.008,.033,px);
    let angle=atan2(uv.y,uv.x+.00001);
    let spoke=abs(fract(angle*12.732395)-.5)*.07854*r;
    let row=abs(cut-(width-root)*.5);
    let opening=max(.051-cut,max(.067-edge,max(.018-row,.076-corner)));
    let slot=length(vec2f(spoke,max(0.,opening)))-.0107;
    let seam=min(abs(edge-.032)-.004,min(abs(cut-.026)-.003,min(q.x,q.y)-.0036));
    let vent=mix(.233*wellFill(opening,px),wellFill(slot,px),near);
    let bolt=wellFill(corner-.017,px);
    let socket=wellFill(corner-.025,px)-bolt;
    let shade=max(max(vent,wellFill(seam,px)*near),max(socket,wellFill(edge-.013,px)));
    let wear=.57*wellFill(abs(slot)-.005,px)*near+.423*wellFill(abs(cut-.012)-.007,px)+.76*bolt;
    let grain=paletteAt(31,point.xz*1.961+point.y*.458).rgb;
    let soil=textureSample(closeUp,repeating,point.xz*1.28,4);
    let rust=smoothstep(.17,.86,grain.r*.64+soil.a*.38+i.tint.z*.34);
    let iron=mix(vec3f(.267,.245,.212),vec3f(.514,.328,.217),rust)*(.724+.536*grain.g);
    let patina=mix(iron,vec3f(.526,.479,.403),wear);
    let grate=mix(patina,vec3f(.083,.062,.045),shade);
    let dirt=wellFill(cut,px);
    let ao=(.614+.386*smoothstep(.306,root,r))*(.536+.464*smoothstep(0.,.059,-cut));
    color=mix(grate,soil.rgb*vec3f(.868,.761,.656)*ao,dirt);
    rough=mix(.591+rust*.247-.217*wear,.96,dirt);
    n=microNormal(i,n,point.xz*1.28,20,dirt*(1.-smoothstep(8.,26.,dist))*.926).xyz;
  }else if(k==27){
    let p=point.xz;
    if(id==3){
      uv=mat2x2f(.99982,-.018,.018,.99982)*p/1.817;
      let fine=mix(paletteAt(2,p*.726).rgb,textureSample(closeUp,repeating,p/1.469,5).rgb,.841);
      let sand=paletteAt(37,uv).rgb;
      let line=seamMask(uv,vec2f(.0037));
      let grout=seamMask(uv,vec2f(.0118));
      color*=mix(vec3f(.73,.718,.663),mix(sand,fine,.483),.885)*vec3f(1.047,1.039,1.021);
      color*=(.962+.068*campusHash(floor(uv)))*(1.-.32*line-.082*grout);
      map=0;
    }else{
      uv=select(p*.514,vec2f(dot(p,vec2f(.98116,.19318))*.475,point.y*.61),id==1||id==4);
      let worn=paletteAt(37,uv).rgb;
      let grain=mix(paletteAt(5,uv*.87+.181).rgb,paletteAt(10,uv*.469).rgb,.53);
      color*=mix(worn,grain,select(.33,.52,id<=2))*select(vec3f(1.048,1.044,1.028),vec3f(.918,.913,.893),id<=2);
      map=5;
    }
  }else if(k==28){
    // Exact port of src/life-enamel.js (bicycles, stop signs, parked cars, street benches, signals).
    if(id== -24||id== -25){
      let phase=select(obj.extra.xz,obj.extra.yw,id== -25);
      return vec4f(walkFace(uv,phase.x,phase.y),1.);
    }
    if(id>= -23&&id<= -20){
      return vec4f(signalFace(-id,uv,select(obj.extra.x,obj.extra.y,(-id)%2==1)),1.);
    }
    var shE=1.;
    if(frame.sun.w>0.){shE=visibility(select(point,point+n*.08,id==21),n);}
    let shVisE=shE*frame.sun.w;
    let reflE=reflect(-view,n);
    let fresE=pow(1.-saturate(dot(n,view)),3.);
    let sunHalf=max(0.,dot(n,normalize(sunDir+view)));
    var baseE=color;
    var clearE=0.;
    var specE=.039;
    var powE=21.;
    var ambE=0.;
    if(id== -1||id== -8){
      var rubber=0.;
      if(id== -8){
        let pillar=abs(uv.x+.194+.119*uv.y);
        let divider=abs(uv.x+1.19+.092*uv.y);
        rubber=max(1.-smoothstep(.053,.067,pillar),1.-smoothstep(.009,.018,divider));
        rubber=max(rubber,1.-smoothstep(.014,.061,min(uv.y,1.-uv.y)));
      }else{
        rubber=1.-smoothstep(.008,.067,min(uv.y,1.-uv.y));
      }
      baseE*=.71+.16*uv.y;
      baseE=mix(baseE,vec3f(.082,.085,.092),rubber);
      baseE+=vec3f(.016,.026,.032)*smoothstep(.09,.27,uv.y);
      clearE=(.49+.38*fresE)*(.91-.635*rubber);
      specE=.612;powE=204.;ambE=.23;
    }else if(id== -2||id== -9||id== -10){
      clearE=.117+.423*fresE;
      specE=.439;powE=141.;
      baseE+=.053*pow(sunHalf,12.)*shVisE;
      if(id== -9||id== -10){
        let x=abs(uv.x);let y=uv.y;
        let frontG=select(0.,1.,id== -9);
        let grille=frontG*(1.-smoothstep(.003,.011,max(abs(y-.614)-.091,x-.366-(y-.594)*.683)));
        let inlet=1.-smoothstep(.002,.01,max(abs(y-.348)-.073,x-.513+(y-.387)*.332));
        let low=1.-smoothstep(.246,.273,y);
        let slats=smoothstep(.6,.873,cos(y*179.));
        let masking=max(grille,max(inlet,low));
        let mesh=(.027+.069*slats+.021*sin(x*151.))*inlet+grille*(.019+.249*slats)+low*.091;
        baseE=mix(baseE,vec3f(.062,.067,.072)+mesh,masking);
        clearE=mix(clearE,.021+.141*grille*slats,masking);
        specE*=1.-.684*masking;
        if(id== -10){
          baseE*=1.-.37*(1.-smoothstep(.009,.023,abs(y-.536)));
          baseE*=1.-.21*(1.-smoothstep(.327,.376,x))*smoothstep(.531,.619,y)*(1.-smoothstep(.756,.827,y));
        }
      }
    }else if(id== -3){
      clearE=.342+.33*fresE;
      specE=.532;powE=88.;
      baseE+=.151*pow(sunHalf,16.)*shVisE;
    }else if(id== -4){
      let rT=uv.y;
      if(rT>.315){baseE*=.67+.31*smoothstep(-.66,-.46,sin(uv.x*502.65+uv.y*469.));}
      else{
        baseE*=.92+.21*smoothstep(.632,.973,cos(rT*347.));
        let letters=smoothstep(.253,.262,rT)*(1.-smoothstep(.273,.279,rT));
        baseE+=.024*letters*step(.5,fract(uv.x*132.));
      }
      specE=.071;powE=12.;
    }else if(id== -5){
      let frontL=baseE.g>.32;
      let bar=smoothstep(.786,.85,uv.y);
      let ring=1.-smoothstep(.047,.075,abs(length((uv-vec2f(.394,.44))*vec2f(4.9,1.))-.315));
      let lens=1.-smoothstep(.103,.249,abs(uv.x-.317));
      let amber=smoothstep(.788,.943,uv.x);
      if(frontL){
        baseE*=.33+.43*lens+.49*ring+.031*sin(266.*uv.x);
        baseE=mix(baseE,vec3f(.976,.67,.24),amber);
        baseE=mix(baseE,vec3f(.928,.957,1.),bar);
        ambE=.28+.51*bar;
      }else{
        baseE*=.77+.13*sin(uv.y*38.)+.147*step(.42,uv.x);
        baseE+=vec3f(.378,.079,.042)*bar+vec3f(.39,.475,.49)*smoothstep(.36,.475,uv.y)*(1.-smoothstep(.536,.603,uv.y));
        ambE=.31;
      }
      clearE=.131+.17*fresE;specE=.701;powE=94.;
    }else if(id== -26){
      baseE=select(vec3f(.568,.589,.598),textureSample(detailSheet,clamped,uv).rgb,front);
      specE=.13;powE=29.;ambE=select(0.,.19,front);
    }else if(id== -27){
      baseE*=textureSample(roomLight,clamped,uv).rgb;
      specE=.087;powE=34.;clearE=.022+.092*fresE;
    }else if(id== -7){
      baseE*=textureSample(roomSun,clamped,uv).rgb;
      specE=.176;powE=29.;
    }else if(id==12||id== -13){
      if(id==12){baseE*=mix(paletteAt(12,uv).rgb,vec3f(.807,.543,.33),.71);}
      baseE*=1.+benchGrain(uv,id== -13)*(1.-smoothstep(11.,38.,dist));
      specE=.06;powE=18.;
    }else if(id== -11){
      clearE=.08+.12*fresE;specE=.24;powE=42.;
    }else if(id>0){
      baseE*=paletteAt(id,uv).rgb;
    }else{
      baseE*=.94+.13*paletteAt(31,uv).r;
    }
    var resE=mix(litAtRaw(baseE,n,shE,point),baseE,ambE);
    if(id==21){
      var shEB=1.;
      if(frame.sun.w>0.){shEB=visibility(point-n*.08,-n);}
      resE=mix(litAtRaw(baseE,n,shE,point),litAtRaw(baseE,-n,shEB,point),.18);
    }
    if(clearE>0.){
      let skyE=campusSky(reflE);
      let gndE=mix(vec3f(.214,.202,.186),vec3f(.34,.355,.37),smoothstep(-.35,.04,reflE.y));
      let envE=mix(gndE,skyE,smoothstep(-.04,.16,reflE.y));
      resE=mix(resE,envE*(.72+.28*shVisE),clearE);
    }
    resE+=specE*pow(sunHalf,powE)*shVisE*mix(vec3f(1.,.932,.82),vec3f(1.077,.827,.587),lowSunFactor());
    resE*=climateToneColor();
    if(night>.004){resE+=resE*localLights(point,n);}
    let fogE=facadeFog(resE,point,dist);
    return vec4f(fogE*fogE,1.);
  }else if(k==24){
    // Exact port of src/enamel.js (Terrace sunburst chairs & tables).
    if(enamelMask(i.tile,uv)<.5){discard;return vec4f(0.);}
    var shT=1.;
    if(frame.sun.w>0.){shT=visibility(point,n);}
    if(i.tile>47.5){
      let leafT=paletteAt(id,uv);
      if(leafT.a<.42){discard;return vec4f(0.);}
      let veinT=surfaceBump(point,n,leafT.g,.0017);
      let litT=daylightLit(leafT.rgb*color,veinT,point,view,shT,.73,.962,.344);
      let fogT=facadeFog(litT,point,dist);
      return vec4f(fogT*fogT,1.);
    }
    let lf=1.-smoothstep(6.,14.,dist);
    let mark=point.xz*3.56+point.y*vec2f(.357,2.88);
    let dustT=paletteAt(37,mark).r;
    let microT=surfaceBump(point,n,.14*dustT,.00107*lf);
    let nT=normalize(n+clamp(microT-n,vec3f(-.273),vec3f(.273)));
    let rT=reflect(-view,nT);
    var resT=daylightLit(color,nT,point,view,shT,.367+.146*dustT,.965,.743);
    let fresT=pow(1.-saturate(dot(nT,view)),4.);
    let patinaT=paletteAt(31,mark*.293).b-.5;
    resT*=.974+.106*patinaT;
    if(dist<15.){
      resT*=.951+.079*dustT;
      let fleckT=paletteAt(37,mark*3.27).r;
      resT=mix(resT,vec3f(.294,.211,.127),smoothstep(.231,.364,.5-dustT+.114*(.5-fleckT))*lf);
      var skyT=mix(vec3f(.315,.244,.154),campusSky(rT),smoothstep(-.08,.33,rT.y));
      let radiusT=min(distance(point.xz,vec2f(51.,26.4)),distance(point.xz,vec2f(38.,27.)));
      let amountT=(1.-smoothstep(7.,15.,radiusT))*day*(1.-.72*cloud)*(1.-.68*snow);
      let bakedT=terraceField(rT,smoothstep(38.,51.,point.x));
      skyT=sqrt(max(vec3f(0.),mix(skyT*skyT,bakedT,.89*amountT)));
      let radT=skyT*(.037+.211*fresT)*(.72+shT*frame.sun.w*.28)*lf;
      resT=mix(resT,resT*(.974-.149*fresT)+radT,lf);
    }
    let fogT=facadeFog(resT,point,dist);
    return vec4f(fogT*fogT,1.);
  }else if(k==25){
    // This marine family includes sailcloth, bright stripes and gelcoat.
    if(color.r>1.&&color.g>.98&&color.b>.93){color*=.832;}
    if(id== -10){color*=textureSample(detailSheet,clamped,uv).rgb;}
    if(id== -4||id== -16){
      // The lower right quadrant of the shared pier atlas holds the UW stencil.
      if(id== -16){
        var x=(uv.x-.235)*1.64;
        let y=uv.y-3.88;
        if(front==(y<0.)){x=1.-x;}
        if(x>=0.&&x<=1.&&abs(y)<1.){
          let ink=textureSample(detailSheet,clamped,vec2f(.507+.486*x,.007+.486*fract(y))).rgb;
          color*=mix(vec3f(1.),ink,select(.861,.317,y<0.));
        }
      }
      let seam=1.-smoothstep(0.,.024+min(fwidth(uv.y)*.7,.237),abs(fract(uv.y+.5)-.5));
      color*=.931+.128*paletteAt(31,uv*vec2f(2.1,1.26)).r-.173*seam;
    }
    if(id== -4||id== -16||id== -3){
      let peak=max(color.r,max(color.g,color.b));
      color*=min(1.,.931/max(.001,peak));
      rough=select(.68,.52,id== -3);
    }
    if(id== -9){color*=cedarDeck(uv);}
    else if(id== -5||id== -11){metal=.39;rough=.43;}
    else if(id>0){color*=paletteAt(id,uv).rgb;}
  }else if(k==26){
    // Exact port of src/terrace-botany-stone.js (limestone coping, planter walls, bark, steel rail).
    let detailP=1.-smoothstep(6.,24.,dist);
    var shP=1.;
    if(frame.sun.w>0.){shP=visibility(point,n);}
    var cavP=.938;
    var roughP=.826;
    var nP=n;
    var colP=color;
    if(id==5){
      let envP=reflect(-view,nP);
      let skyP=campusSky(normalize(envP+vec3f(0.,.0001,0.)));
      let reflP=mix(vec3f(.489,.411,.308),skyP,smoothstep(-.47,.268,envP.y));
      let edgeP=pow(1.-abs(dot(nP,view)),5.);
      let brushP=paletteAt(45,point.zy*vec2f(.86,5.73)+point.x).g;
      colP*=.853+.188*brushP;
      var litP=daylightLit(colP,nP,point,view,shP,.341,.927,.884);
      let glintP=pow(max(0.,dot(envP,sunDir)),72.)*shP*frame.sun.w;
      litP=mix(litP,reflP,.231+.294*edgeP)+vec3f(.49,.443,.314)*glintP;
      let fogP=facadeFog(litP,point,dist);
      return vec4f(fogP*fogP,1.);
    }
    if(id==4){
      let bUv=mat2x2f(.91,-.34,.34,.91)*point.xz*1.411;
      let bark=textureSample(closeUp,repeating,bUv,4);
      let small=textureSample(closeUp,repeating,bUv*1.588+.139,4);
      colP*=mix(bark.rgb,small.rgb,.287)*vec3f(.956,.909,.846)*(.532+.753*bark.a);
      nP=microNormal(i,nP,bUv,20,detailP*1.17).xyz;
      cavP=.683;roughP=.92;
    }else if(id>=1){
      let faceP=id==2;
      let copingP=id==1;
      let runP=vec2f(dot(point.xz,vec2f(nP.z,-nP.x)),point.y);
      let sUv=select(runP,point.xz,abs(nP.y)>.53)*select(.708,1.012,copingP);
      let block=textureSample(closeUp,repeating,sUv,5);
      let fitted=textureSample(relief,repeating,sUv,21);
      let dust=paletteAt(37,sUv*2.418).g;
      let fleck=paletteAt(2,sUv*1.747+.352).g;
      let grit=block.a-.612;
      var mineral=mix(block.rgb,vec3f(.634,.621,.556),.124);
      mineral*=.914+(dust-.59)*.353+(fleck-.62)*.405+clamp(grit,-.23,.23)*.774;
      let bumpedP=microNormal(i,nP,sUv,21,detailP*select(1.23,1.47,copingP)).xyz;
      let grainN=surfaceBump(point,nP,dust+.212*fleck,.00141*detailP);
      nP=normalize(bumpedP+clamp(grainN-nP,vec3f(-.316),vec3f(.316)));
      var fitB=fitted.b;
      if(faceP){
        let row=floor(uv.y);
        let blockUv=uv+vec2f(.534*(row%2.),0.);
        let seam=.0026*(fleck-.63);
        let edge=abs(fract(blockUv+.5+seam)-.5);
        let px=min(vec2f(.273),fwidth(uv)*.596);
        let joint=vec2f(1.)-smoothstep(-px,px+vec2f(.0057,.029),edge);
        let mortar=max(joint.x,joint.y);
        let stain=paletteAt(11,runP*vec2f(.731,.208)).g;
        let variation=campusHash(floor(blockUv));
        mineral*=.941+.151*variation+.146*(stain-.41)-.349*mortar;
        cavP*=1.-.33*mortar;
        let lip=1.-smoothstep(.0,.418,-uv.y);
        mineral*=1.-lip*(.214+.256*stain);
      }else if(copingP){
        let quartz=paletteAt(45,mat2x2f(.618,.292,-.292,.618)*sUv+.281).g;
        let cut=quartz+.612*(fleck-.714)+.941*grit+.166*(dust-.592);
        let pocket=1.-smoothstep(.213,.442,cut);
        let silicate=mix(vec3f(.461,.476,.49),vec3f(1.03,1.024,1.016),1.-pocket);
        mineral=mix(mineral,vec3f(.658,.647,.636),.485)*silicate;
        let fractured=surfaceBump(point,nP,quartz-.246*pocket,.00437*detailP);
        nP=normalize(nP+clamp(fractured-nP,vec3f(-.372),vec3f(.372)));
        cavP*=1.-.411*pocket;
        fitB+=.158*pocket;
      }
      colP*=mineral;
      cavP*=.593+.426*fitted.a;
      roughP=fitB;
    }
    let litP=daylightLit(colP,nP,point,view,shP,roughP,cavP,.317);
    let fogP=facadeFog(litP,point,dist);
    return vec4f(fogP*fogP,1.);
  }else if(k==0||k==12||k==19){
    if(k==12&&id== -42){
      var shBay=1.;
      if(frame.sun.w>0.){shBay=visibility(point,n);}
      let bay=parkingBay(n,view,uv,i.tint,dist,sunDir,cloud,night,shBay);
      let foggedBay=facadeFog(max(bay,vec3f(0.)),point,dist);
      return vec4f(foggedBay*foggedBay,opacity);
    }
    let wall=vec2f(dot(point.xz,vec2f(n.z,-n.x)),point.y);
    let facadeDetail=select(1.-smoothstep(42.,91.,dist),.52*(1.-smoothstep(12.,36.,dist)),frame.lawnInfo.w<.5);
    if(k==12&&id== -39){
      // Rock-faced rustication (Liz Waters & Armory base): exact port of landmark-surfaces.js.
      let pS=select(vec2f(select(point.x,point.z,abs(n.x)>abs(n.z)),point.y),point.xz,abs(n.y)>.75);
      let speckle=paletteAt(31,pS*vec2f(.532,.177)).rgb;
      let cell=uv+vec2f(.5*(floor(uv.y)%2.),0.);
      let fuv=fract(cell);
      let dEdge=min(fuv,1.-fuv)*vec2f(1.18,.403);
      let cut=campusHash(floor(cell)+vec2f(14.,2.7));
      let age=campusHash(floor(cell).yx+vec2f(19.62,3.13));
      let bite=paletteAt(31,pS*vec2f(1.327,1.68)).rgb-.5;
      let border=min(dEdge.x,dEdge.y)+.071*bite.x+.018*speckle.b-.009;
      let face=smoothstep(.0,.062,border);
      let field=mix(fuv,1.-fuv,step(vec2f(.5),vec2f(cut,age)));
      let rock=stoneFace(field,cut,age,dpdx(uv),dpdy(uv));
      let fleck=paletteAt(37,pS*2.237).g-.604;
      var mottled=.491*bite.r+.244*bite.g+.214*fleck;
      mottled+=.36*(paletteAt(31,pS*vec2f(.567,1.517)+.143*bite.gb).b-.5);
      var baseS=color*(.673+.548*rock+.337*speckle.b+mottled+.136*age);
      baseS+=vec3f(.167,.181,.194)*smoothstep(.189,.311,bite.b+.087*fleck);
      baseS*=.719+.281*face;
      let reliefH=.012*face+.0067*bite.r+.016*rock+.0009*fleck;
      var normS=surfaceBump(point,n,reliefH,1.-smoothstep(6.,24.,dist));
      n=normalize(n+clamp(normS-n,vec3f(-.291),vec3f(.291)));
      color=baseS;rough=.848;dCavity=.78+.184*face;dGloss=.223;useDaylight=true;
    }else if(k==12&&id== -12){
      // The ink is a separate layer. Match inscription's legibility and
      // atlas gradients without brightening the signboard or shop interior.
      let dx=dpdx(uv);
      let dy=dpdy(uv);
      let span=(abs(dx)+abs(dy))*vec2f(8.,5.);
      let px=max(span.x,span.y);
      let scale=.71/max(1.,px*3.);
      let atlas=vec2f(1.,.4);
      let mark=textureSampleGrad(detailSheet,clamped,uv*atlas,dx*scale*atlas,dy*scale*atlas).a;
      if(mark<.28||px>.86){discard;return vec4f(0.);}
      let glint=saturate(.31+dot(normalize(sunDir+view),n));
      let ink=color*(.761+.189*glint)*(.911+.089*mark);
      glow=mix(ink*ink,color*color*vec3f(.071,.066,.129),night);
      color*=night;
    }
    if(k==12&&id<= -16&&id>= -29&&id!= -26){
      let cell=select(vec2f(f32(-id-14),1.),vec2f(f32(-id-select(22,23,id<= -27)),0.),id<= -22);
      let mask=textureSample(detailSheet,clamped,(cell+.017+fract(uv)*.966)*vec2f(.125,.08));
      if(mask.a<.285){discard;return vec4f(0.);}
      let pR=select(vec2f(select(point.x,point.z,abs(n.x)>abs(n.z)),point.y),point.xz,abs(n.y)>.75);
      let grainR=paletteAt(37,pR*.721).g;
      let colR=litAtDisplay(color*(.196+.98*mask.r)*(.842+.236*grainR),n,select(1.,visibility(point,n),frame.sun.w>0.),point);
      let fogR=facadeFog(colR,point,dist);
      return vec4f(fogR*fogR,1.);
    }
    // Architectural glazing & window apertures (building-glazing.js windowSurface).
    // Keep a single glassColorParts() call so shader compilers inline campusRoom,
    // behindGlassRoom and facadeReflection only once per fragment program.
    if(k==12&&!useDaylight&&(id== -1||id== -13||id== -14||id== -15||id== -26||id>=100||(id>=16&&id<=19))){
      var isWin=true;
      var winPane=vec4f(0.,0.,0.,1.);
      if(id>=100||(id>=16&&id<=19)){
        winPane=aperture(select(id-16,(id-100)%4,id>=100),i.uv);
        if(id<100&&winPane.a<0.){discard;return vec4f(0.);}
        if(winPane.a<0.){isWin=false;}
      }
      if(isWin){
        var g=GlassResult(vec3f(0.),vec3f(0.));
        if(id!= -15){g=glassColorParts(i,n,view);}
        var mixedW:vec3f;
        var glowW=g.glow;
        if(id== -1){
          mixedW=g.col*color;
        }else if(id>=100||(id>=16&&id<=19)){
          let shA=frameExposure(point,n,1.-winPane.a,.74);
          let frameLit=litAtRaw(winPane.rgb,n,shA,point);
          mixedW=sqrt(max(vec3f(0.),mix(frameLit*frameLit,g.col*g.col,winPane.a)));
          glowW*=winPane.a;
        }else{
          let local=fract(uv);
          let dEdge=min(local,1.-local);
          let px=clamp(fwidth(uv),vec2f(.0003),vec2f(.28));
          let barW=select(select(.025,.032,id== -13),.048,id== -15);
          let edgeG=vec2f(1.)-smoothstep(max(vec2f(0.),vec2f(barW)-.44*px),vec2f(barW)+.44*px,dEdge);
          var bar=max(edgeG.x,edgeG.y);
          if(id== -26){
            let diag=abs(fract(vec2f(uv.x+uv.y,uv.x-uv.y)+.5)-.5);
            bar=max(bar,1.-smoothstep(.007,.034+max(px.x,px.y)*.56,min(diag.x,diag.y)));
          }
          var fieldW:vec3f;
          var frameCol:vec3f;
          var shF:f32;
          if(id== -15){
            let grain=paletteAt(37,wall*1.724).rg;
            let block=mix(.5,campusHash(floor(uv)),1.-smoothstep(.12,.48,max(px.x,px.y)));
            let rim=smoothstep(.056,.223,min(dEdge.x,dEdge.y));
            fieldW=litAtRaw(vec3f(.57,.637,.594)*(.66+.34*grain.r+.11*block)*(.83+.19*rim),n,.89,point)
              +vec3f(.056,.086,.11)*smoothstep(.09,.27,grain.g);
            frameCol=vec3f(.719,.722,.661);
            shF=.88;
            glowW=vec3f(0.);
          }else{
            let fringe=vec2f(1.)-smoothstep(vec2f(barW),1.79*barW+.53*px,dEdge);
            let lip=max(fringe.x,fringe.y);
            fieldW=g.col*color*(1.-.194*lip);
            frameCol=select(vec3f(.788,.769,.676),vec3f(.165,.198,.177),id== -14||id== -26);
            shF=frameExposure(point,n,bar,.88);
            glowW*=1.-bar;
          }
          let hi=smoothstep(.0,barW,min(dEdge.x,dEdge.y));
          let frameLit=litAtRaw(frameCol*(.949+.117*hi),n,shF,point);
          mixedW=sqrt(max(vec3f(0.),mix(fieldW*fieldW,frameLit*frameLit,bar*.973)));
        }
        mixedW=mixedW*climateToneColor()+select(vec3f(0.),night*(glowW+mixedW*localLights(point,n)),night>.004);
        let fogW=facadeFog(mixedW,point,dist);
        return vec4f(fogW*fogW,1.);
      }
    }
    // Bonded architectural masonry & rubble (exact port of building-masonry.js).
    let isWallMasonry=!useDaylight&&k==12&&(wallId== -54||(((wallId>=7&&wallId<=10)||wallId== -31)&&abs(n.y)<.76)||
      (wallId== -9&&abs(n.y)<.051)||(wallId<= -33&&wallId>= -36)||wallId== -40||wallId== -41);
    if(isWallMasonry){
      let wallP=select(select(wall,point.xz,abs(n.y)>.875),uv,wallId== -34||wallId== -41);
      var mTint=color;
      if(id>=100){mTint*=.913+.087*smoothstep(.02,.314,uv.y);}
      let ms=masonrySurface(wallId,wallP,point,n,uv,i.tile,mTint);
      color=ms.albedo;n=ms.normal;rough=ms.rough;dCavity=ms.cavity;dGloss=.256;
      if(wallId== -33||wallId== -34||wallId== -41){dMul=sqrt(armoryIrradiance(point,n));}
      useDaylight=true;
    }else if(!useDaylight&&k==12&&(id== -37||id== -38)){
      let seam=id== -37;
      let flat=abs(n.y)>.99997;
      let axis=normalize(select(vec3f(n.z,0.,-n.x),vec3f(1.,0.,0.),flat));
      let slope=select(vec2f(dot(point,axis),dot(point,cross(n,axis))),point.xz,flat);
      let variation=paletteAt(31,slope*vec2f(.29,.049)).rg-.5;
      let tileGrain=paletteAt(31,slope*vec2f(1.33,.173)).gb-.5;
      let pixel=fwidth(slope);
      let pitch=select(.226,.512,seam);
      let resolve=1.-smoothstep(.21*pitch,.962*pitch,pixel.x);
      let phase=slope.x/pitch;
      let offset=fract(phase);
      let edge=min(offset,1.-offset)*pitch;
      let halfPx=max(.00032,.5*pixel.x);
      let ridge=clamp((.015+halfPx-edge)/(2.*halfPx),0.,min(1.,.015/halfPx));
      let lap=(1.-smoothstep(.018,.141,fract(slope.y/.331)))*(1.-smoothstep(.039,.234,pixel.y));
      let batch=(campusHash(vec2f(floor(phase),.63))-.5)*resolve;
      let tone=select(vec3f(.609,.681,.624)*(1.+.212*variation.x+.164*variation.y),
        vec3f(.682,.699,.704)*(1.+.148*variation.y+.06*variation.x),seam);
      color=color*tone*(1.+.128*batch+.075*tileGrain.y-resolve*ridge*select(.129,.219,seam)-lap*select(.269,.036,seam));
      let curve=select(.416*sin(6.283185*offset),.53*ridge*sign(.5-offset)+.065*tileGrain.x,seam);
      n=normalize(n+axis*(curve*resolve));
      rough=select(.633,.481,seam)+.071*tileGrain.x;dCavity=.96-.117*lap;dGloss=select(.507,.757,seam);
      useDaylight=true;
    }else if(!useDaylight&&k==12&&(id== -2||id== -3||id== -4||id== -5||id== -6||id== -7||id== -8||id== -9||id== -10||id== -11||id== -30||id== -32||id== -48||id== -49||id== -50||id== ${BLEACHERS}||(id<= -43&&id>= -45))){
      var baseL=color;
      if(id== -50){
        let footprint=fwidth(uv.x);
        if(footprint>.4){baseL*=.58;}
        else{
          if(uv.y>.055&&uv.y<.945&&abs(fract(uv.x)-.5)>.15+.26*footprint){discard;return vec4f(0.);}
          baseL*=mix(1.,.8,smoothstep(.2,.4,footprint));
        }
      }
      let pL=select(vec2f(select(point.x,point.z,abs(n.x)>abs(n.z)),point.y),point.xz,abs(n.y)>.75);
      let speckle=paletteAt(31,pL*vec2f(.532,.177)).rgb;
      if(id<= -43&&id>= -45){
        color=parkingSpandrel(id,wall,uv,baseL);
        rough=select(select(.84,.80,id== -44),.72,id== -45);dCavity=.96+.03*speckle.g;dGloss=.24;
        useDaylight=true;
      }else{
        var lightAdd=vec3f(0.);
        var milkGlow=vec3f(0.);
        let sunlitBase=mix(1.,smoothstep(.0,.148,dot(n,sunDir)),lowSunFactor());
        if(id== -2||id== -5){
          let isMetal=select(0.,1.,id== -5);
          let H=normalize(sunDir+view);
          let glint=pow(max(0.,dot(n,H)),mix(37.,26.,isMetal));
          let grazing=pow(1.-min(1.,abs(dot(n,view))),3.);
          let rTex=paletteAt(37,pL*vec2f(.76,1.51)).r;
          baseL*=.839+.193*speckle.b+.094*rTex;
          lightAdd+=mix(vec3f(.199,.214,.212),vec3f(.399,.302,.147),isMetal)*(.047+.231*grazing+glint*sunlitBase*(.622+rTex));
        }else if(id== -3||id== -6||id== -8||id== -9||id== -10){
          let stone=paletteAt(37,pL*.71).rgb;
          let pores=.676+.347*stone.g+.221*speckle.r;
          baseL*=pores;
          let grime=paletteAt(31,pL*vec2f(1.16,.088)+speckle.gb*.031).r;
          baseL*=.808+.349*grime;
          if(id== -3||id== -8){
            let trace=paletteAt(31,pL*vec2f(2.583,.405)+speckle.rg*.024).g-.5;
            let salt=smoothstep(.166,.33,trace+(speckle.b-.526)*.471);
            baseL+=vec3f(.022,.018,.014)*salt;
            baseL*=1.+trace*.133;
            if(abs(n.y)<.16){
              let edge=min(fract(uv.y),1.-fract(uv.y));
              let damp=(1.-smoothstep(.017,.167,edge))*smoothstep(.24,.78,grime);
              baseL*=1.-select(.148,.093,id== -8)*damp;
            }
          }
          if(id== -6){
            let fluteW=1.-smoothstep(.011,.049,fwidth(uv.x));
            let flutes=.5+.5*cos(uv.x*125.663706);
            baseL*=.965+fluteW*(.117*flutes-.061);
            baseL*=.816+.184*smoothstep(.0,.149,min(fract(uv.y),1.-fract(uv.y)));
          }
          if(id== -9||id== -10){
            var qJ=uv;
            if(id== -9){qJ.y*=1.83;qJ.x+=.5*(floor(qJ.y)%2.);}
            let joint=min(fract(qJ),1.-fract(qJ));
            let gap=select(joint.x,min(joint.x,joint.y*.547),id== -9);
            let px=clamp(fwidth(gap)*.6,.0005,.046);
            let grout=1.-smoothstep(.001,.0037+px,gap);
            baseL*=1.-.413*grout*min(1.,.0063/px);
            baseL*=.91+.147*campusHash(floor(qJ)+142.);
            baseL*=.823+.291*paletteAt(37,pL*1.83).r;
            if(id== -9){baseL*=.764+paletteAt(46,pL*.551).rgb*vec3f(.395,.388,.366);}
          }
        }else if(id== ${BLEACHERS}){
          let px=fwidth(uv);
          let fine=1.-smoothstep(.16,.59,px.y);
          let pairW=1.-smoothstep(.37,1.02,px.y);
          let seam=1.-smoothstep(.01,.04+px.x,abs(fract(uv.x)-.5));
          baseL*=.786+.328*cos(uv.y*6.2831853)*fine+.206*cos(uv.y*3.14159265)*pairW*(1.-fine)
            -.135*(1.-smoothstep(.09,.41,px.x))*seam;
        }else if(id== -32){
          let pitch=vec2f(pL.x*.851,pL.y*12.2);
          let sharp=1.-smoothstep(.09,.611,fwidth(pitch.y));
          let slat=.663+.65*fract(pitch.y);
          baseL*=mix(.828,slat,sharp)*(1.-.37*smoothstep(.479,.494,abs(fract(pitch.x)-.5)));
        }else if(id== -48){
          let lap=pL.y*7.3;
          let f=fract(lap);
          let px=max(fwidth(lap),.001);
          let sharp=1.-smoothstep(.12,.42,px);
          let line=clamp((.07-abs(fract(lap+.43)-.5))/px+.5,0.,1.)*min(1.,.14/px);
          baseL*=mix(.958,.971+.085*f-.31*line,sharp);
          baseL*=.945+.07*speckle.g+.045*mix(.5,campusHash(vec2f(floor(lap),7.)),sharp);
        }else if(id== -49){
          let qP=wall/vec2f(1.22,.784);
          let cellP=floor(qP);
          let eP=min(fract(qP),1.-fract(qP))*vec2f(1.22,.784);
          let pxP=max(fwidth(qP.x),fwidth(qP.y));
          let sharpP=1.-smoothstep(.06,.4,pxP);
          let jointP=1.-smoothstep(.008,.013+pxP*.7,min(eP.x,eP.y));
          baseL*=mix(1.,.93+.14*campusHash(cellP+floor(n.xz*9.)),sharpP);
          baseL*=(1.-.24*jointP*sharpP)*(.96+.07*speckle.g);
        }else if(id== -30){
          if(i.tile< -30.125){
            let widthG=max(fwidth(uv.x),.0001);
            let edgeG=abs(fract(uv.x+.5)-.5);
            let jointG=clamp((.5*widthG+.003-edgeG)/widthG,0.,min(1.,.006/widthG));
            baseL*=1.-.63*jointG;
          }
          let grainG=mat2x2f(.788,.616,-.616,.788)*pL;
          let stoneG=paletteAt(37,grainG*1.043).g;
          let flakeG=paletteAt(31,grainG*1.373).r;
          let fleckG=paletteAt(37,pL*2.54).b;
          let footG=max(length(dpdx(pL)),length(dpdy(pL)));
          let crystalG=campusHash(floor(grainG*148.+(stoneG-.536)*.817));
          let mineralG=(1.-smoothstep(.002,.015,footG))*(crystalG-.5);
          baseL*=.559+.328*stoneG+.134*flakeG+.247*fleckG+.267*mineralG;
        }else if(id== -11){
          let surfP=vec2f(point.x+point.z*.617,point.y+point.z*.284);
          let scaleP=paletteAt(37,surfP*3.718).g;
          let oxideP=paletteAt(31,surfP*vec2f(2.323,.641)).r;
          let polished=smoothstep(.356,.584,color.r);
          let verdigris=(.268+.391*smoothstep(.343,.794,oxideP))*(1.-polished);
          baseL=mix(color,vec3f(.118,.311,.281),verdigris)*(.698+.351*scaleP+.214*oxideP);
          let specP=pow(max(0.,dot(n,normalize(sunDir+view))),mix(18.,42.,polished));
          let grazP=pow(1.-min(1.,abs(dot(n,view))),2.);
          lightAdd=vec3f(.506,.369,.201)*((.021+.116*grazP)+(.132+.443*polished)*specP*sunlitBase*(.51+scaleP));
        }else if(id== -4){
          let oak=paletteAt(44,pL.yx/vec2f(1.823,.811)).rgb;
          let rayO=paletteAt(12,pL*vec2f(1.57,.18)).rgb;
          baseL*=(.616+.426*oak+.293*rayO)*(.971+.083*speckle.g);
          lightAdd+=vec3f(.054,.042,.028)*pow(1.-min(1.,abs(dot(n,view))),2.);
        }else if(id== -7){
          baseL*=.92+.08*speckle.g;
          lightAdd=vec3f(.443,.338,.188);
          milkGlow=baseL*vec3f(1.12,1.02,.88)*night;
        }
        let metalF=select(0.,1.,id== -5);
        let patinaF=select(0.,1.,id== -11);
        let polishF=patinaF*smoothstep(.368,.571,color.r);
        let coatedF=select(0.,1.,id== -2);
        rough=.816-.424*metalF-.372*patinaF-.124*polishF-.411*coatedF;
        dGloss=.213+.47*metalF+.734*patinaF+.431*coatedF;
        let grainL=dot(baseL,vec3f(.266,.613,.121))-.42;
        let chisel=select(select(select(.0023,.0037,id== -30),.0054,id== -11),.029,id== -6);
        var reliefNL=surfaceBump(point,n,grainL,chisel*facadeDetail);
        n=normalize(n+clamp(reliefNL-n,vec3f(-.23),vec3f(.23)));
        color=baseL;dCavity=.971+.022*speckle.g;dShScale=lightAdd;dAdd=milkGlow;
        useDaylight=true;
      }
    }
    if(!useDaylight){
    if(id>=100){
      color*=paletteAt(wallId,wall/3.3).rgb;
    }else if(id>0&&id<76&&(id<16||id>19)){
      if(k==19&&id>=48&&frame.foliageYear.w>.01&&campusHash(floor(point.xz*4.))<frame.foliageYear.w){discard;return vec4f(0.);}
      var matUv=uv;
      if(id==7){matUv=uv*1.31;}
      var texel=paletteAt(id,matUv);
      if(id==7){texel=vec4f(mix(texel.rgb,paletteAt(39,matUv).rgb,.237)*vec3f(.935,.828,.798),texel.a);}
      if(id==3){texel=vec4f(mix(texel.rgb,paletteAt(45,uv*1.62).rgb,.39),texel.a);}
      if(id==8||id==9){texel=vec4f(mix(texel.rgb,paletteAt(46,uv*1.1).rgb,select(.66,.547,id==8)),texel.a);}
      if(id==12){texel=vec4f(mix(texel.rgb,paletteAt(44,uv).rgb*vec3f(1.073,.987,.89),.79),texel.a);}
      if(id==15){texel=vec4f(mix(texel.rgb,paletteAt(46,uv*.89).rgb,.71),texel.a);}
      if(id==10){texel=vec4f(texel.rgb*(.68+paletteAt(37,uv*1.12).rgb*.463),texel.a);}
      if(texel.a<.4){discard;return vec4f(0.);}
      var rgbT=texel.rgb;
      if(id==27||id==30||id>=48){rgbT/=max(.4,texel.a);}
      if(id==27){rgbT*=1.15;}
      if(id>=48){rgbT*=.946;}
      if(id==11){
        let second=paletteAt(11,mat2x2f(2.88,.11,-.13,2.44)*uv).rgb;
        rgbT*=(.814+second*.515)*(.809+.265*smoothstep(.02,.42,uv.y));
      }
      color*=rgbT;
      uv=matUv;
      if(id<=15){map=id;}
    }
    if(id== -51||id== -52||id== -53){
      if(id== -51){
        let brick=wall/vec2f(.2032,.0677);
        let q=brick+vec2f(.5*(floor(brick.y)%2.),0.);
        let joint=seamMask(q,vec2f(.019,.052));
        let soot=paletteAt(31,wall*.18).b;
        let firing=(campusHash(floor(q))-.5)*(1.-smoothstep(.13,.76,fwidth(q.y)));
        color=mix(color*(.916+.18*soot+.25*firing),mix(vec3f(.62,.59,.54),color,.35),joint*.81+.05);
      }
      let cell=abs(fract(uv)-.5);
      let span=select(vec2f(.278,.319),vec2f(.438,.419),id== -53);
      let pixel=min(vec2f(.4),fwidth(uv))+.001;
      let cover=1.-smoothstep(span-pixel,span+pixel,cell);
      window=cover.x*cover.y;
    }
    }
  }
  var sh=1.;
  let shOffset=select(select(vec3f(0.),.027*n,id== -30),.11*n,k==31);
  if(frame.sun.w>0.){sh=visibility(point+shOffset,n);}
  if(k==8&&obj.extra.w>.5){sh=sliceShadow(0u,point,n);}
  if(useDaylight){
    // landmark-surfaces.js SHELTERED: no snow or rain under a roof.
    let sheltered=k==12&&id<= -2&&id>= -11&&i.tile-f32(id)>.125;
    var litD=daylightLitExposed(color,n,point,view,sh,rough,dCavity,dGloss,select(1.,0.,sheltered))*dMul;
    litD+=dShScale*(.482+.33*sh*frame.sun.w)*climateToneColor()+dAdd;
    let fogD=facadeFog(litD,point,dist);
    return vec4f(fogD*fogD,opacity);
  }
  var cavity=1.;
  if(map>=0&&dist<84.){
    let relData=textureSample(relief,repeating,uv,map);
    let relStrength=select(select(.864,.624,id==8||id==9||id==15),select(.78,1.31,id==11),id==11||id==12);
    let rel=microNormalFrom(i,n,uv,relData,relStrength*(1.-smoothstep(13.,84.,dist)));
    n=rel.xyz;
    rough=select(mix(rough,rel.w,.59),relData.b,k==0||k==12);
    cavity=select(1.,.4+.6*relData.a,k==0||k==12);
  }
  // Match WebGL 2 ground.js (k=1), roadside-material.js (k=19), quay.js (k=27),
  // and objFrag/landmark-surfaces.js (k=0, k=12 with id>=0) via daylightLitExposed / litAtDisplay
  // so dampness and snowed() apply once with exact WebGL 2 exposure rules.
  if(k==1){
    let litD=daylightLitWith(color,n,point,view,sh,rough,cavity,soilShine,soilExposure,0.)*soilAo;
    let fogD=facadeFog(litD,point,dist);
    return vec4f(fogD*fogD,opacity);
  }
  if(k==19||k==27||((k==0||k==12)&&((id>=0&&id<100)||id== -62))){
    var litD:vec3f;
    if((k==0||k==12)&&(id==21||id== -62)){
      var shCF=1.;
      var shCB=1.;
      if(frame.sun.w>0.){
        shCF=visibility(point+n*.08,n);
        shCB=visibility(point-n*.08,-n);
      }
      litD=mix(litAtDisplay(color,n,shCF,point),litAtDisplay(color,-n,shCB,point),.18);
    }else if((k==0||k==12)&&map>=0){
      let glossD=select(select(.454,.862,id==12),.246,id==11);
      litD=daylightLit(color,n,point,view,sh,rough,cavity,glossD);
    }else if((k==0||k==12)&&id>=48&&id<=60){
      let veinO=surfaceBump(point,n,dot(color,vec3f(.3,.56,.14)),.00185);
      litD=daylightLit(color,veinO,point,view,sh,.631,.925,.216);
    }else if(k==0||k==12){
      litD=litAtDisplay(color,n,sh,point);
      if(k==12&&id==0){
        let d0=select(1.-smoothstep(42.,91.,dist),.52*(1.-smoothstep(12.,36.,dist)),frame.lawnInfo.w<.5);
        if(d0>.03){
          let p0=select(vec2f(select(point.x,point.z,abs(n.x)>abs(n.z)),point.y),point.xz,abs(n.y)>.75);
          let noise0=paletteAt(31,p0*.323).rgb-.5;
          let stain0=paletteAt(31,p0*vec2f(.83,.043)+noise0.r*.045).g-.5;
          litD*=1.+d0*(.136*noise0.b+.052*noise0.g+.061*stain0);
        }
      }
    }else{
      // quay.js (k=27) has exposedSurface=1; roadside-material.js (k=19) clears
      // roadway overlays & castings only while leaving curbs/ramps/pavers exposed.
      let clearedRoad=k==19&&(id==3||id== -1||id== -2||(id<= -6&&id>= -9)||id== -11||id== -13);
      let exp19=select(1.,select(.21,.48,frame.climate.x>.94&&frame.weather.x<.5),clearedRoad);
      litD=daylightLitExposed(color,n,point,view,sh,rough,cavity,select(.317,.454,k==19),exp19);
    }
    let fogD=facadeFog(litD,point,dist);
    return vec4f(fogD*fogD,opacity);
  }
  if(k==21){
    // Exact port of src/terrace-botany.js gardenFragment: litAt() + soft wrap
    // transmission in display space so planter mums & shrubs match WebGL 2
    // in both Fall bloom and Winter snow cover.
    let shVis=sh*frame.sun.w;
    var litG=litAtRaw(color,n,sh,point);
    if(id==72||id==73){litG+=.067*color*(1.-shVis);}
    let wrap=saturate(dot(-n,sunDir));
    let warmL=mix(vec3f(1.,.949,.769),vec3f(1.,.769,.519),lowSunFactor());
    let trans=select(select(.045,.087,id==72||id==73),.221,id==2||id==3);
    litG+=color*(.064+trans*(.246+shVis*wrap)*warmL);
    litG*=climateToneColor();
    if(night>.004){litG+=litG*localLights(point,n);}
    let fogG=facadeFog(litG,point,dist);
    return vec4f(fogG*fogG,opacity);
  }
  let up=saturate(n.y);
  let wet=select(rain*up*(1.-metal),0.,k==66);
  color*=1.-.175*wet;
  rough=mix(rough,.27,wet);
  if(snow>.004&&!cockpit&&k!=8&&k!=9&&k!=14&&k!=11&&k!=66&&k!=4&&k!=31){
    if(k==2){
      // meadow.js:87 — winter grass turns snow-white alongside buried blades.
      color=mix(color,vec3f(.86,.89,.93),smoothstep(.35,.85,snow));
    }else if(k==3){
      // foliage.js:274-301 — distant deciduous cards (30..31) & broadleaf sprays
      // (48..69) take no snow; id==0 uses litAt snowed(); conifers, 3D needles
      // and riverbank/garden shrubs take .55 * snowOn(abs(n.y)+.3).
      if(id==0){
        color=snowed(color,point,n.y,1.);
      }else if(!(i.tile>29.5&&i.tile<31.5)&&!(i.tile>47.5&&i.tile<69.5)){
        color=mix(color,vec3f(.88,.9,.94),.55*snowOn(point,abs(n.y)+.3));
      }
    }else if(k==20){
      // woodland.js:58-77 — woodland plants boost n.y upward before daylight()/snowed();
      // shore stones use normal n.y with full snowed().
      let isWoodPlant=id==3||id==4||id==5||id==7;
      let snowUp=select(n.y,normalize(vec3f(n.x,abs(n.y)+.56,n.z)).y,isWoodPlant);
      color=snowed(color,point,snowUp,1.);
    }else if(k==25&&(id== -4||id== -16)){
      // lake.js:183-204 — backlit sailcloth overwrites litAt (no snow).
    }else{
      // terrace-botany.js (k=21), terrace-wells.js (k=29), lake.js piers/docks (k=25),
      // landmark-distance.js (k=12 -51..-53), and custom signs (k=13).
      color=snowed(color,point,n.y,1.);
    }
  }
  let lin=color*color;
  let towards=dot(n,sunDir);
  let key=keyRadiance()*vec3f(1.083,.962,.834)*sh;
  let overcast=mix(vec3f(1.),vec3f(1.46,1.51,1.56),cloud);
  let fill=mix(vec3f(.277,.317,.388)*overcast,vec3f(.064,.081,.140),night)*(.72+.33*up+.11*towards);
  let direct=key*pow(saturate(towards),.74);
  let skyBounce=vec3f(.0021,.0034,.0061)*night*(1.-.76*up);
  var lit=lin*(fill*indirect(point,n)+direct+localLights(point,n))+skyBounce;
  if(k==8){
    lit=visitorCinemaShade(i,color,lin,n,geoNormal,view,sunDir,sh,rough,visitorAo,visitorShift,point,
      fill*indirect(point,n),key,localLights(point,n),skyBounce,day);
  }
  if(k==31&&i.tile> -.5){
    let backSh=select(1.,visibility(point-.11*n,-n),frame.sun.w>0.);
    let backFill=mix(vec3f(.277,.317,.388)*overcast,vec3f(.064,.081,.140),night)*(.72+.33*saturate(-n.y)-.11*towards);
    let backDirect=keyRadiance()*vec3f(1.083,.962,.834)*backSh*pow(saturate(-towards),.74);
    let backLit=lin*(backFill*indirect(point,-n)+backDirect+localLights(point,-n))+skyBounce;
    lit=mix(lit,backLit,.22);
  }
  if(blade){
    lit+=lin*key*vec3f(.61,.49,.24)*saturate(-towards);
  }
  if(k!=8&&(metal>0.||wet>.02||rough<.66)){
    let halfway=normalize(view+sunDir);
    let nh=saturate(dot(n,halfway));
    let nv=saturate(dot(n,view));
    let nl=saturate(towards);
    let a2=max(.002,rough*rough*rough*rough);
    let denom=nh*nh*(a2-1.)+1.;
    let lobe=a2/(3.14159*denom*denom);
    let f0=mix(vec3f(.036),lin,metal);
    let fres=f0+(1.-f0)*pow(1.-saturate(dot(halfway,view)),5.);
    let spec=key*lobe*fres*nl/(.26+3.5*max(nl,nv));
    let reflection=campusSky(reflect(-view,n));
    let env=reflection*reflection*(day+.067);
    var reflectedLight=env*(metal*.64+.19*wet)*(.26+.74*fres);
    var highlight=min(vec3f(5.),spec);
    if(k==3&&id>=48){
      let wax=(1.-.532*rough)*(1.-smoothstep(.546,.66,rough));
      let sky=smoothstep(-.22,.91,reflect(-view,n).y);
      reflectedLight+=fill*(.174+.651*sky)*wax*(.021+.246*pow(1.-nv,5.));
      highlight=min(vec3f(.33),spec)*wax;
    }
    if(k==24&&i.tile<47.5&&dist<22.){
      let local=terraceField(reflect(-view,n),smoothstep(38.,51.,point.x));
      let radius=min(distance(point.xz,vec2f(51.,26.4)),distance(point.xz,vec2f(38.,27.)));
      let fade=(1.-smoothstep(7.,15.,radius))*(1.-smoothstep(12.,22.,dist));
      let amount=fade*day*(1.-.72*cloud)*(1.-.68*snow);
      let relight=clamp(dot(fill,vec3f(.81,1.89,.3)),.18,1.14);
      reflectedLight+=mix(env,local*relight,.89*amount)*(.037+.211*pow(1.-nv,4.))*fade;
      highlight=spec/(1.+1.58*max(spec.r,max(spec.g,spec.b)));
    }
    lit+=reflectedLight+highlight;
  }
  if(k==12&&(id== -33||id== -34||id== -41)){
    lit*=armoryIrradiance(point,n);
  }
  if(k==12&&id== -56){
    if(snow>.004){
      // WebGL mixes the sky and trees with a snow-covered bed before
      // applying the scene tone. Keep the reflection out of PBR lighting.
      let under=litAtRaw(i.tint*obj.base.rgb,geoNormal,sh,point);
      let pool=pondColor(point,view,i.pos.xy/frame.counts.xy,under*under);
      var display=sqrt(max(pool,vec3f(0.)))*climateToneColor();
      if(night>.004){display+=display*localLights(point,geoNormal);}
      let fog=facadeFog(display,point,dist);
      return vec4f(fog*fog,opacity);
    }
    lit=pondColor(point,view,i.pos.xy/frame.counts.xy,lit);
  }
  if(window>.01){
    // Distant facade ribbon glazing (-51..-53): lightweight sky reflection + night room glow.
    let fSeed=campusHash(floor(uv));
    let fSky=campusSky(reflect(-view,n));
    let fFres=mix(.14,.74,pow(1.-saturate(abs(dot(view,n))),4.));
    let fRoom=mix(vec3f(.08,.09,.09),vec3f(.16,.14,.11),fSeed);
    var pane=sqrt(max(vec3f(0.),fRoom*fRoom*(1.-fFres)+fSky*fSky*fFres))*climateToneColor();
    if(night>.004){
      let occ=step(.34,fract(fSeed*7.31));
      pane+=night*occ*(1.-snowOn(point,n.y))*mix(vec3f(.98,.67,.34),vec3f(.87,.84,.71),fract(fSeed*23.7))*(.44+.35*fract(fSeed*3.17));
    }
    lit=mix(lit,pane*pane,window);
  }
  let weatherHaze=frame.weather.z;
  let baseHaze=select(.000578,.000887,frame.lawnInfo.w<.5);
  let path=max(0.,dist-7.)*(baseHaze+weatherHaze);
  let haze=1.-exp(-path);
  let rayFog=(point-frame.eyeTime.xyz)/max(.001,dist);
  let sunSideFog=pow(max(0.,dot(rayFog,sunDir)),5.);
  var clearFog=mix(vec3f(.805,.867,.918),vec3f(1.,.92,.77),sunSideFog*.72);
  clearFog=mix(clearFog,mix(vec3f(.746,.779,.801),vec3f(.988,.782,.579),.25+.75*sunSideFog),lowSunFactor());
  let airFog=surfaceAir(clearFog,rayFog);
  let fogged=mix(sqrt(max(lit+glow,vec3f(0.))),airFog,haze);
  return vec4f(fogged*fogged,opacity);
}
`;
