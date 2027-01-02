import {patch} from './instrument.mjs';
import {wgslPBR} from './pbr.mjs';

// Only Vite's lab mode runs these substitutions. The production WGSL, bindings,
// uniform sizes, and renderer hot paths remain unchanged.
export function instrumentNative(file,source){
  if(/frame\.light\.(?:w|a)\b/.test(source))throw Error(file+' already uses light.w');
  const {edit,before,after,result}=patch(file,source);
  switch(file){
    case 'native-renderer.js':
      edit('temporal.configure(this,scene,cam);','temporal.configure(this,scene,cam,!globalThis.__lightLab.mode);');
      edit('1-.55*dusk,this.optics.u.exposure.value],j+44);','1-.55*dusk,globalThis.__lightLab.code],j+44);');
      // Rays composite into HDR. Keep them for the final image and post stages only.
      edit('const trace=rays.active&&','const trace=!globalThis.__lightLab.component&&rays.active&&');
      edit('if(outside)p.contact.render(', 'if(outside&&!globalThis.__lightLab.component)p.contact.render(');
      edit('if(outside)eye.spray.draw(','if(outside&&!globalThis.__lightLab.component)eye.spray.draw(');
      edit('this.particleInstances=p.weather.draw','this.particleInstances=globalThis.__lightLab.component?0:p.weather.draw');
      break;
    case 'native-shader.js':
      after('@group(0) @binding(0) var<uniform> frame:CameraFrame;',`
fn labMode()->i32{return select(i32(frame.light.w)%128,0,frame.counts.w==1.);}
var<private> labValue:vec3f;
var<private> labSampled:bool;
var<private> labCluster:f32;
${wgslPBR}
fn labTPM(p:vec3f,texel:vec2f)->f32{
  let jacobian=abs(determinant(mat2x2f(dpdx(texel),dpdy(texel))));
  let area=length(cross(dpdx(p),dpdy(p)));
  return select(0.,sqrt(jacobian/max(1e-16,area)),area>1e-16);
}
fn labDensity(tpm:f32,dist:f32,kind:i32)->vec3f{
  if(tpm<=0.){return vec3f(.25);}
  var budget=select(vec2f(128.,256.),vec2f(384.,512.),kind==1);
  if(kind==2){budget=vec2f(512.,768.);}
  budget=mix(budget,vec2f(64.,128.),smoothstep(4.,25.,dist));
  budget=mix(budget,vec2f(32.,64.),smoothstep(50.,65.,dist));
  let bias=log2(tpm/clamp(tpm,budget.x,budget.y));
  let ink=select(vec3f(.10,.36,.99),vec3f(1.,.18,.10),bias>0.);
  return mix(vec3f(.14,.84,.33),ink,saturate(abs(bias)));
}`);
      edit('return vec4f(sky(normalize(hit.xyz-hit.w*frame.eyeTime.xyz)),1.);',`
  let originalSky=sky(normalize(hit.xyz-hit.w*frame.eyeTime.xyz));
  switch labMode(){
    case 0,49:{return vec4f(originalSky,1.);}
    case 50:{return vec4f(labScatter,1.);}
    case 51:{return vec4f(vec3f(labCirrus),1.);}
    case 52:{return vec4f(vec3f(labCloud),1.);}
    default:{return vec4f(0.,0.,0.,1.);}
  }`);
      before('  let value=sliceShadow(k,world,normal);',`
  if(labMode()==53){
    let bands=array<vec3f,5>(vec3f(1.,.21,.15),vec3f(.22,.9,.43),vec3f(.19,.46,1.),vec3f(1.,.78,.12),vec3f(0.));
    labValue=mix(bands[k],bands[k+1u],smoothstep(begins[k],ends[k],distanceToEye));
  }`);
      after('var mask=bins[start+j];','    if(labMode()==61){labCluster+=f32(countOneBits(mask))/32.;}');
      before('  return result;',`  if(labMode()!=0){
    if(!labSampled&&result.a<.999){discard;}
    return vec4f(labValue,result.a);
  }`);
      break;
    case 'native-sky.js':
      before('fn skyModel(dir:vec3f,lakeMode:bool)->vec3f{',`
var<private> labScatter:vec3f;
var<private> labCirrus:f32;
var<private> labCloud:f32;`);
      after('  let scatter=depth.rgb*(1.+mu*mu)*1.82+depth.a*direct*mie;','  labScatter=scatter;');
      after('  radiance=mix(radiance,lit,.39*veil*(1.-.81*clearSun)*(1.-cover));','  labCirrus=.39*veil*(1.-.81*clearSun)*(1.-cover);');
      before('  return mix(radiance,radiance*remain+sum,smoothstep(.055,.29,y));','  labCloud=(1.-remain)*smoothstep(.055,.29,y);');
      edit('var<uniform> config:vec4f;','var<uniform> labPost:array<vec4f,2>;');
      edit('const uniform=d.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM','const uniform=d.createBuffer({size:32,usage:GPUBufferUsage.UNIFORM');
      edit('const values=new Float32Array(4);\n  function bind','const values=new Float32Array(8);\n  function bind');
      before('    d.queue.writeBuffer(uniform,0,values);',`    const lab=globalThis.__lightLab;
    values.set([lab.stage,lab.gain,lab.post],4);`);
      before('  var color=max(resolve(uv),vec3f(0.));',`
  let stage=i32(labPost[1].x);
  let gain=labPost[1].y;
  let view=labPost[1].z;
  if(view<0.||stage==30){
    let v=max(textureLoad(source,vec2i(p.xy),0).rgb,vec3f(0.));
    if(view< -128.){return vec4f(v,1.);}
    return vec4f(srgb(v*select(-view,gain,stage==30)),1.);
  }
  if(stage==32||stage==33){
    let v=bloomInput(textureSampleLevel(glow,linearClamp,uv,0.).rgb);
    return vec4f(srgb(select(vec3f(0.),v,config.w>0.)*gain),1.);
  }`);
      edit('let raw,glow,first,last,down,blurred,final,previous;','let raw,glow,first,last,down,blurred,final,previous,brightGroup;');
      edit('raw=glow=previous=down=', 'brightGroup=raw=glow=previous=down=');
      before('      down=bind(hdrView);','      brightGroup=bloomEnabled?bind(hdrView,first):null;');
      edit('pass(encoder,display,final,','pass(encoder,display,values[4]===32&&brightGroup?brightGroup:final,');
      after('  var color=max(resolve(uv),vec3f(0.));','  if(stage==31){return vec4f(srgb(color*gain),1.);}');
      for(const [id,start] of [[34,'  let y=luma(color);'],[35,'  color*=mix(vec3f(.951,.99,1.057),'],[36,'  var s=srgb(shoulder(color));']]){
        before(start,`  if(stage==${id}){return vec4f(srgb(color*gain),1.);}`);
      }
      before('  s+=.16*s*','  if(stage==37){return vec4f(s,1.);}');
      // Outdoor grading returns before the indoor path above. Its colors are
      // already display-referred. Capture contrast before lens falloff and noise.
      before('    c*=1.+(config.z-1.)','    if(stage==34){return vec4f(c*gain,1.);}');
      before('    let y=dot(c,vec3f(.25,.67,.08));','    if(stage==35){return vec4f(c*gain,1.);}');
      before('    s=shoulder(s);','    if(stage==36){return vec4f(s*gain,1.);}');
      after('    s=shoulder(s);','    if(stage==37){return vec4f(s,1.);}');
      before('    let lens=(uv-.5)*1.5;','    if(stage==38){return vec4f(s,1.);}');
      return result().replaceAll('config.','labPost[0].');
    case 'native-surface.js':
      after('  var rough=.81;',`  labSnow=0.;
  var labColorTPM=0.;var labNormalTPM=0.;var labRoughTPM=0.;var labKind=0;
  let inspect=labMode()>=64;
  let sheetPixels=vec2f(textureDimensions(detailSheet,0));
  let basePixels=vec2f(textureDimensions(colors,0));
  let reliefPixels=vec2f(textureDimensions(relief,0));`);
      before('fn snowed(','var<private> labSnow:f32;\n');
      after('  let cover=snowOnExposed(p,up,exposure);','  labSnow=max(labSnow,cover);');
      before('fn meadowAt(p:vec2f,h:f32,dist:f32,detail:vec2f)->vec3f{','var<private> labGround:f32;');
      after('  let range=select(24.,50.,frame.lawnInfo.w>1.5);',`
  if(labMode()==64){
    let fineSod=.829*(1.-smoothstep(11.,range,dist))>.5;
    let texel=select(sod*vec2f(textureDimensions(colors,0))/2.27,sod*vec2f(textureDimensions(closeUp,0))/1.75,fineSod);
    labGround=labTPM(vec3f(p.x,h,p.y),texel);
  }`);
      after('  let bed=(1.-m.r)*(1.-m.g)*(1.-m.b);',`  if(labMode()>=64){
    let span=select(select(1.94,3.,m.g>.5),select(select(2.489,1.8,m.r>.5),1.75,m.g>.5),m.b>.5);
    if(bed<=.5){labGround=select(labTPM(i.world,p*vec2f(textureDimensions(colors,0))/span),0.,m.r*m.g>.5);}
  }`);
      after('    let soil=terrainAt(i,dist);','    labKind=1;labColorTPM=labGround;');
      after('    let leaf=foliageColor(i,k,id);',`    if(inspect){
      var tileSize=basePixels;
      if(k==2){tileSize=select(vec2f(0.),sheetPixels*vec2f(1.,.887*.25),i.tile>=.5);}
      else if(k==4){tileSize=sheetPixels*vec2f(.0625,.125);}
      else if(k==20||(k==21&&(id==72||id==73))){tileSize=reliefPixels;}
      else if(k==21&&id<40){tileSize=vec2f(0.);}
      else if(id==30||id==31){tileSize=sheetPixels*vec2f(2.,.5);}
      else if(id<1){tileSize=vec2f(0.);}
      labColorTPM=labTPM(point,i.uv*tileSize);
    }`);
      after('    let texel=textureSample(detailSheet,clamped,uv);','    if(inspect){labColorTPM=labTPM(point,uv*sheetPixels);labKind=2;}');
      // Match the WebGL brick and grit texel scales at the masonry sample.
      before('fn masonrySurface(', 'var<private> labMasonry:f32;');
      before('  let grit=paletteAt(37,p*vec2f(1.104,1.251)).rgb;',`  if(labMode()==64){
    let scale=select(vec2f(1.104,1.251),vec2f(.217,.357),brick);
    labMasonry=labTPM(pos,p*scale*vec2f(textureDimensions(colors,0)));
  }`);
      after('      let ms=masonrySurface(wallId,wallP,point,n,uv,i.tile,mTint);','      labColorTPM=labMasonry;labKind=1;');
      after('      color*=paletteAt(wallId,wall/3.3).rgb;','      if(inspect){labColorTPM=labTPM(point,wall*basePixels/3.3);}');
      after('      let tileGrain=paletteAt(31,slope*vec2f(1.33,.173)).gb-.5;',
        '      if(inspect){labColorTPM=labTPM(point,slope*vec2f(.29,.049)*basePixels);labRoughTPM=labTPM(point,slope*vec2f(1.33,.173)*basePixels);}');
      after('      var texel=paletteAt(id,matUv);','      if(inspect){labColorTPM=labTPM(point,matUv*basePixels);}');
      // Glass now finishes before the surrounding wall. Keep the wall-normal
      // comparison opt-in and read coverage from the same opening as the game.
      after('      if(isWin){',`        if(frame.light.w>=128.&&id>=100&&abs(n.y)<.76&&wallId>=7&&wallId<=10){
          n=microNormal(i,n,wall/1.24,select(9,7,wallId==7),.71*(1.-smoothstep(13.,74.,dist))).xyz;
        }`);
      after('        let fogW=facadeFog(mixedW,point,dist);',`        if(labMode()!=0){
          labSampled=true;
          let mask=select(winPane.a,paneFraction(id,i.uv),windowGlass(id));
          switch labMode(){
            case 12:{labValue=.5+.5*n;}
            case 15:{labValue=mixedW*mixedW;}
            case 18:{labValue=g.col*g.col*mask;}
            case 22:{labValue=fogW*fogW;}
            case 60:{labValue=vec3f(min(1.,4.*length(n-geoNormal)));}
            case 62:{labValue=vec3f(select(mask,0.,id== -15));}
            case 64,65,66:{labValue=vec3f(.25);}
            default:{}
          }
        }`);
      before('  var sh=1.;',`  if(inspect&&k!=1&&map>=0&&labColorTPM==0.){labColorTPM=labTPM(point,uv*basePixels);}`);
      after('    let relData=textureSample(relief,repeating,uv,map);',
        '    if(inspect){labNormalTPM=labTPM(point,uv*reliefPixels);labRoughTPM=labNormalTPM;}');
      // The facade, terrain and object paths all return before generic lighting.
      before('  var col=sqrt(max(vec3f(0.),diffuse+highlight+env));',`  switch labMode(){
    case 1:{labValue=sunLux*frame.sun.w*nl;}
    case 3:{labValue=diffuse-albedo*ambient;}
    case 4:{labValue=ambient/max(cavity,.00001);}
    case 5:{labValue=vec3f(cavity);}
    case 6:{labValue=albedo*ambient;}
    case 8:{labValue=highlight;}
    case 9:{labValue=env;}
    case 11:{labValue=albedo;}
    case 12:{labValue=.5+.5*n;}
    case 13:{labValue=vec3f(rough);}
    case 14:{labValue=diffuseProbe;}
    case 16:{labValue=sunLux*frame.sun.w;}
    case 54:{labValue=vec3f(damp);}
    case 55:{labValue=vec3f(labSnow);}
    default:{}
  }`);
      edit('  if(night>.004){col+=col*localLights(point,n);}',`  if(night>.004){
    let lamps=col*localLights(point,n);
    if(labMode()==7){labValue=lamps*lamps;}
    col+=lamps;
  }`);
      edit('    return vec4f(fogD*fogD,opacity);',`    if(labMode()!=0){
      labSampled=true;
      switch labMode(){
        case 2:{labValue=vec3f(1.-sh);}
        case 15:{labValue=litD*litD;}
        case 22:{labValue=fogD*fogD;}
        case 24:{labValue=labRange(color*color,false);}
        case 25:{labValue=vec3f(labY(color*color));}
        case 26:{labValue=select(vec3f(0.),vec3f(1.),color>vec3f(1.));}
        case 55:{labValue=vec3f(labSnow);}
        case 60:{labValue=vec3f(min(1.,4.*length(n-geoNormal)));}
        case 61:{labValue=vec3f(min(1.,labCluster));}
        case 64,65,66:{
          let pitch=select(select(labRoughTPM,labNormalTPM,labMode()==65),labColorTPM,labMode()==64);
          labValue=labDensity(pitch,dist,labKind);
        }
        default:{}
      }
    }
    return vec4f(fogD*fogD,opacity);`,3);
      before('    return vec4f(fogG*fogG,opacity);',`    if(labMode()!=0){
      labSampled=true;
      switch labMode(){
        case 2:{labValue=vec3f(1.-sh);}
        case 11:{labValue=color*color;}
        case 12:{labValue=.5+.5*n;}
        case 15:{labValue=litG*litG;}
        case 22:{labValue=fogG*fogG;}
        case 55:{labValue=vec3f(labSnow);}
        default:{}
      }
    }`);
      after('      color=mix(color,vec3f(.86,.89,.93),smoothstep(.35,.85,snow));',
        '      labSnow=max(labSnow,smoothstep(.35,.85,snow));');
      after('        color=mix(color,vec3f(.88,.9,.94),.55*snowOn(point,abs(n.y)+.3));',
        '        labSnow=max(labSnow,.55*snowOn(point,abs(n.y)+.3));');
      edit('  var lit=lin*(fill*indirect(point,n)+direct+localLights(point,n))+skyBounce;',`
  let probe=indirect(point,n);let lamp=localLights(point,n);
  var keySpec=vec3f(0.);var skySpec=vec3f(0.);
  var paneOut=vec3f(0.);var opaque=1.;var transmission=vec3f(0.);
  var lit=lin*(fill*probe+direct+lamp)+skyBounce;`);
      after('    lit+=lin*key*vec3f(.61,.49,.24)*saturate(-towards);','    transmission=lin*key*vec3f(.61,.49,.24)*saturate(-towards);');
      after('    lit+=reflectedLight+highlight;','    keySpec=highlight;skySpec=reflectedLight;');
      after('    lit=mix(lit,pane*pane,window);','    paneOut=pane*pane*window;opaque=1.-window;');
      before('  return vec4f(fogged*fogged,opacity);',`
  let mode=labMode();
  if(mode!=0){
    labSampled=true;
    let sunPart=lin*direct;
    let skyPart=lin*fill*probe+skyBounce;
    let nearby=lin*lamp;
    let solar=keyRadiance()*vec3f(1.083,.962,.834);
    switch mode {
      case 1:{labValue=solar*pow(saturate(towards),.74);}
      case 2:{labValue=vec3f(1.-sh);}
      case 3:{labValue=sunPart*opaque;}
      case 4:{labValue=fill*probe;}
      case 5:{labValue=vec3f(1.);}
      case 6:{labValue=skyPart*opaque;}
      case 7:{labValue=nearby*opaque;}
      case 8:{labValue=keySpec*opaque;}
      case 9:{labValue=skySpec*opaque;}
      case 10:{labValue=glow;}
      case 11:{labValue=lin;}
      case 12:{labValue=.5+.5*n;}
      case 13:{labValue=vec3f(rough);}
      case 14:{labValue=probe;}
      case 15:{labValue=lit+glow;}
      case 16:{labValue=solar;}
      case 18:{labValue=paneOut;}
      case 19:{
        let sum=(sunPart+skyPart+nearby+transmission+keySpec+skySpec)*opaque+paneOut+glow;
        labValue=abs(sum-(lit+glow))*1024.;
      }
      case 20:{labValue=vec3f(metal);}
      case 21:{labValue=transmission*opaque;}
      case 22:{labValue=fogged*fogged;}
      case 23:{labValue=vec3f(1.);}
      case 24:{labValue=labRange(lin,metal>.1||window>.01||any(glow>vec3f(.001)));}
      case 25:{labValue=vec3f(labY(lin));}
      case 26:{labValue=select(vec3f(0.),vec3f(1.),lin>vec3f(1.00001));}
      case 27:{labValue=skyTint*skyTint;}
      case 28:{labValue=vec3f(haze);}
      case 29:{labValue=skyTint*skyTint*haze*haze;}
      case 54:{labValue=vec3f(wet);}
      case 55:{labValue=vec3f(labSnow);}
      case 60:{labValue=vec3f(min(1.,4.*length(n-geoNormal)));}
      case 61:{labValue=vec3f(min(1.,labCluster));}
      case 62:{labValue=vec3f(window);}
      case 64,65,66:{
        let pitch=select(select(labRoughTPM,labNormalTPM,mode==65),labColorTPM,mode==64);
        labValue=labDensity(select(pitch,0.,window>=.999),dist,labKind);
      }
      default:{}
    }
  }`);
      break;
    case 'native-water.js':{
      // Ice exits early, before any wave, foam or basin data exists.
      const output='return vec4f(color*color,select(1.,.111,frame.counts.w==0.));';
      after('    var env=sky;','    var labIcePlanar=0.;');
      after('env=mix(env,rgb,usable*lake.state.w*mirror.a*(1.-.84*snowMask));',
        '      labIcePlanar=usable*lake.state.w*mirror.a*(1.-.84*snowMask);');
      after('pow(sunAlign,22.)*(.12+.08*(1.-snowMask)));','    let labIceSpec=color-mix(litSurf,env,fres);');
      before(output+'\n  }',`if(labMode()!=0){
      let refl=env*fres;
      let body=litSurf*(1.-fres);
      let fog=skyAtmosphere(far,-view);
      var x=vec3f(0.);
      switch labMode(){
        case 2:{x=vec3f(1.-wet);}
        case 8:{x=labIceSpec*labIceSpec;}
        case 9,56:{x=refl*refl;}
        case 11:{x=surf*surf;}
        case 12:{x=.5+.5*nIce;}
        case 22:{x=color*color;}
        case 27:{x=fog*fog;}
        case 28:{x=vec3f(air);}
        case 29:{x=fog*fog*air*air;}
        case 53:{x=labValue;}
        case 55:{x=vec3f(snowMask);}
        case 57:{x=body*body;}
        case 58:{x=vec3f(fres);}
        case 63:{x=vec3f(labIcePlanar);}
        default:{}
      }
      return vec4f(x,1.);
    }`);
      before('  var env=ambient;','  var labPlanar=0.;');
      after('    env=mix(env,rgb,usable*lake.state.w*mirror.a);','    labPlanar=usable*lake.state.w*mirror.a;');
      before(output+'\n}',`if(labMode()!=0){
    let fog=far*(1.-.75*night);
    let haze=1.-exp(-max(0.,d-85.)*.00057);
    let refl=env*fres*(.74+.26*wet);
    let body=basin*(1.-fres)*(.74+.26*wet);
    let spec=direct*tint*(core*mix(4.3,1.47,late)+veil*mix(.245,.137,late));
    let crests=direct*foam*(.249+.51*glitter)*crest*(.158+sparkle)*(.59+.41*smoothstep(.22,5.,bank))*(1.-.683*down);
    var x=vec3f(0.);
    switch labMode(){
      case 2:{x=vec3f(1.-wet);}
      case 8:{x=spec*spec;}
      case 9,56:{x=refl*refl;}
      case 12:{x=.5+.5*n;}
      case 22:{x=color*color;}
      case 27:{x=fog*fog;}
      case 28:{x=vec3f(haze);}
      case 29:{x=fog*fog*haze*haze;}
      case 53:{x=labValue;}
      case 57:{x=body*body;}
      case 58:{x=vec3f(fres);}
      case 59:{x=crests*crests;}
      case 63:{x=vec3f(labPlanar);}
      default:{}
    }
    return vec4f(x,1.);
  }`);
      break;
    }
    case 'native-details.js':
      after('@fragment fn underFS(i:Leaf)->@location(0) vec4f{','  if(labMode()!=0){discard;}');
      after('@fragment fn glowFS(i:Lantern)->@location(0) vec4f{','  if(labMode()!=0){discard;}');
      before('  return vec4f(c*c*(fill+direct+localLights(i.world,n))',`  if(labMode()!=0){
    let lamp=localLights(i.world,n);
    let solar=keyRadiance()*vec3f(1.083,.962,.834);
    let base=c*c;
    let reflectance=base*(.89+.11*smoothstep(.001,.021,i.style.z));
    let transmitted=sun*vec3f(.34,.215,.091)*through*reflectance;
    let lit=base*(fill+direct+lamp)*(.89+.11*smoothstep(.001,.021,i.style.z));
    let diffuse=solar*sh*max(.0,light)*reflectance;
    var x=vec3f(0.);
    switch labMode(){
      case 1:{x=solar*max(.0,light);}
      case 2:{x=vec3f(1.-sh);}
      case 3:{x=diffuse;}
      case 4:{x=fill;}
      case 5,23:{x=vec3f(1.);}
      case 6:{x=reflectance*fill;}
      case 7:{x=reflectance*lamp;}
      case 11:{x=base;}
      case 12:{x=.5+.5*n;}
      case 14:{x=indirect(i.world,n);}
      case 15,22:{x=lit;}
      case 16:{x=solar;}
      case 19:{x=abs(diffuse+transmitted+reflectance*(fill+lamp)-lit)*1024.;}
      case 21:{x=transmitted;}
      case 24:{x=labRange(base,false);}
      case 25:{x=vec3f(labY(base));}
      case 26:{x=select(vec3f(0.),vec3f(1.),base>vec3f(1.00001));}
      case 53:{x=labValue;}
      case 55:{x=vec3f(.71*frame.weather.y*smoothstep(.5,.93,n.y));}
      case 61:{x=vec3f(min(1.,labCluster));}
      case 64:{x=labDensity(labTPM(i.world,i.uv.xy*vec2f(textureDimensions(colors,0))),i.style.y,0);}
      case 65,66:{x=vec3f(.25);}
      default:{}
    }
    return vec4f(x,alpha);
  }`);
      break;
    default:return;
  }
  return result();
}
