import {postGPU} from './post.mjs';
import {wgslPBR} from './pbr.mjs';
// V18 ships WGSL as literal shader source. These checked edits run only on
// the second entry point. Fail closed on an unknown renderer revision.
export function patchGPU(input) {
  let s=input;
  function edit(from,to) {
    if(s.split(from).length!==2)throw Error('WGSL anchor changed: '+from);
    s=s.replace(from,()=>to);
  }
  // light.w originally duplicated post exposure and is unused in V18 WGSL.
  if(/frame\.light\.(?:w|a)\b/.test(s))throw Error('light.w in use');
  edit('1-.55*d,this.optics.u.exposure.value],o+44)',
       '1-.55*d,globalThis.__lightLab.code],o+44)');
  edit('this.optics.u.exposure.value,n.settings.bloom!==!1,',
       'globalThis.__lightLab.post||this.optics.u.exposure.value,n.settings.bloom!==!1&&!globalThis.__lightLab.component,');
  edit('@group(0) @binding(0) var<uniform> frame:CameraFrame;',`@group(0) @binding(0) var<uniform> frame:CameraFrame;
fn labMode()->i32 {
  return select(i32(frame.light.w)%128,0,frame.counts.w==1.);
}
fn labGlass()->bool{return frame.light.w>=128.;}
var<private> labValue:vec3f;
var<private> labSampled:bool;
${wgslPBR}
`);
  edit('  var color=max(resolve(uv),vec3f(0.));',`  if(config.z<0.){
    let v=max(textureLoad(source,vec2i(p.xy),0).rgb,vec3f(0.));
    if(config.z< -128.){return vec4f(v,1.);}
    return vec4f(srgb(v*(-config.z)),1.);
  }
  var color=max(resolve(uv),vec3f(0.));`);
  edit('  return surface(i,front);',`  let result=surface(i,front);
  if(labMode()!=0){
    // Unknown opaque shaders occlude correctly. Do not multiply masks
    // by translucent contact geometry or bloom on top of a receiver.
    if(!labSampled && result.a<.999){discard;}
    return vec4f(labValue,result.a);
  }
  return result;`);
  edit('  var bounce=indirect(point,probeNormal)*occlusion;',`  let probeTerm=indirect(point,probeNormal);
  var bounce=probeTerm*occlusion;
  var probeFactor=probeTerm;
  var keySpec=vec3f(0.);var skySpec=vec3f(0.);var metalLocal=vec3f(0.);
  var paneOut=vec3f(0.);var opaque=1.;
  var transmission=vec3f(0.);`);
  edit('if(gym){bounce*=armoryFill(point,geom,dist);}',`if(gym){
    let gain=armoryFill(point,geom,dist);
    bounce*=gain;probeFactor*=gain;
  }`);
  edit('lit+=lin*key*vec3f(.61,.49,.24)*max(0.,abs(towards)-nl);',`let transmit=lin*key*vec3f(.61,.49,.24)*max(0.,abs(towards)-nl);
    transmission+=transmit;lit+=transmit;`);
  edit('if(floret){lit+=lin*.16*skyFill(-n.y)*bounce;}',`if(floret){
      let transmittedSky=lin*.16*skyFill(-n.y)*bounce;
      transmission+=transmittedSky;lit+=transmittedSky;
    }`);
  edit('lit+=indirectSpec+highlight+metal*lin*lamp*.62;',`keySpec=highlight;skySpec=indirectSpec;metalLocal=metal*lin*lamp*.62;
    lit+=indirectSpec+highlight+metalLocal;`);
  edit('lit=mix(lit,linearRGB(pane)*select(vec3f(1.),.56+.44*bounce,gym),window);',`let glass=linearRGB(pane)*select(vec3f(1.),.56+.44*bounce,gym);
    lit=mix(lit,glass,window);
    paneOut=glass*window;opaque=1.-window;`);
  edit('  return vec4f(fogged,opacity);',`  let mode=labMode();
  if(mode!=0){
    labSampled=true;
    let diffuse=lin*(1.-metal);
    let sunPart=diffuse*key*nl*(1.-mix(.038,.021,wet));
    let skyPart=diffuse*fill*bounce+skyBounce;
    let nearby=diffuse*lamp+metalLocal;
    switch mode {
      case 1:{labValue=solarIrradiance()*nl;}
      case 2:{labValue=vec3f(select(0.,1.-sh,frame.photo.x>0.));}
      case 3:{labValue=sunPart*opaque;}
      case 4:{labValue=fill*probeFactor;}
      case 5:{labValue=vec3f(occlusion);}
      case 6:{labValue=skyPart*opaque;}
      case 7:{labValue=nearby*opaque;}
      case 8:{labValue=keySpec*opaque;}
      case 9:{labValue=skySpec*opaque;}
      case 10:{labValue=glow;}
      case 11:{labValue=lin;}
      case 12:{labValue=.5+.5*n;}
      case 13:{labValue=vec3f(rough);}
      case 14:{labValue=probeFactor;}
      case 15:{labValue=lit+glow;}
      case 16:{labValue=solarIrradiance();}
      case 18:{labValue=paneOut;}
      case 19:{
        let sum=(sunPart+skyPart+nearby+transmission+keySpec+skySpec)*opaque+paneOut+glow;
        labValue=abs(sum-(lit+glow))*1024.;
      }
      case 20:{labValue=vec3f(metal);}
      case 21:{labValue=transmission*opaque;}
      case 22:{labValue=fogged;}
      case 23:{labValue=vec3f(1.);}
      case 24:{labValue=labRange(lin,metal>.1||window>.01||any(glow>vec3f(.001)));}
      case 25:{labValue=vec3f(labY(lin));}
      case 26:{labValue=select(vec3f(0.),vec3f(1.),lin>vec3f(1.00001));}
      default:{}
    }
  }
  return vec4f(fogged,opacity);`);
  // The first-person rig has an independent light model and world normal.
  edit('let lit=fill+key*saturate(dot(normal,frame.dir.xyz))+localLights(pos,normal);',`let cosine=saturate(dot(normal,frame.dir.xyz));
  let nearby=localLights(pos,normal);
  let lit=fill+key*cosine+nearby;`);
  for(const [expression,m,spec,env] of [
    ['linearRGB(b)*lit*(1.-metal)+spec*(linearRGB(env)*(.057+.82*day)+key*1.8*pow(glint,power))','metal','spec*key*1.8*pow(glint,power)','spec*linearRGB(env)*(.057+.82*day)'],
    ['linearRGB(b)*lit+.022*edge*fill','0.','vec3f(0.)','.022*edge*fill'],
    ['linearRGB(b)*lit+select(.012,.064,id==5)*key*pow(glint,28.)','0.','select(.012,.064,id==5)*key*pow(glint,28.)','vec3f(0.)']
  ])edit('return '+expression+';',`let value=${expression};
    if(labMode()!=0){
      labSampled=true;
      let baseLinear=linearRGB(b);
      let diffuse=baseLinear*(1.-${m});
      switch labMode(){
        case 1:{labValue=solarIrradiance()*cosine;}
        case 2:{labValue=vec3f(select(0.,1.-sh,frame.photo.x>0.));}
        case 3:{labValue=diffuse*key*cosine;}
        case 4:{labValue=fill;}
        case 5:{labValue=vec3f(1.);}
        case 6:{labValue=diffuse*fill;}
        case 7:{labValue=diffuse*nearby;}
        case 8:{labValue=${spec};}
        case 9:{labValue=${env};}
        case 11:{labValue=baseLinear;}
        case 12:{labValue=normal*.5+.5;}
        case 15,22:{labValue=value;}
        case 16:{labValue=solarIrradiance();}
        case 20:{labValue=vec3f(${m});}
        case 24:{labValue=labRange(baseLinear,${m}>.1);}
        case 25:{labValue=vec3f(labY(baseLinear));}
      case 26:{labValue=select(vec3f(0.),vec3f(1.),baseLinear>vec3f(1.00001));}
        default:{}
      }
    }
    return value;`);
  // Independent material paths. Never paint a beauty pass into a mask.
  edit('  let clip=vec4f((p.xy/frame.counts.xy-.5)*vec2f(2.,-2.),.5,1.);',`  if(labMode()!=0){return vec4f(0.,0.,0.,1.);}
  let clip=vec4f((p.xy/frame.counts.xy-.5)*vec2f(2.,-2.),.5,1.);`);
  edit('  return vec4f(linearRGB(color),1.);\n}',`  if(labMode()!=0){
    var x=vec3f(0.);
    switch labMode(){
      case 2:{x=vec3f(select(0.,1.-wet,frame.photo.x>0.));}
      case 8:{x=direct*tint*(core*mix(4.3,1.47,late)+veil*mix(.245,.137,late));}
      case 9:{x=linearRGB(env)*reflectionWeight;}
      case 12:{x=.5+.5*n;}
      case 22:{x=linearRGB(color);}
      default:{}
    }
    return vec4f(x,1.);
  }
  return vec4f(linearRGB(color),1.);
}`);
  edit('  return vec4f(linearRGB(c)*(fill+direct+localLights(i.world,n))*(.89+.11*smoothstep(.001,.021,i.style.z)),alpha);',`  let pigmentLight=linearRGB(c)*(.89+.11*smoothstep(.001,.021,i.style.z));
  let lamps=localLights(i.world,n);
  var layer=pigmentLight*(fill+direct+lamps);
  switch labMode(){
    case 0,15,22:{}
    case 1:{layer=solarIrradiance()*max(0.,light);}
    case 2:{layer=vec3f(select(0.,1.-sh,frame.photo.x>0.));}
    case 3:{layer=pigmentLight*sun*max(0.,light);}
    case 4:{layer=fill;}
    case 5:{layer=vec3f(1.);}
    case 6:{layer=pigmentLight*fill;}
    case 7:{layer=pigmentLight*lamps;}
    case 11:{layer=linearRGB(c);}
    case 24:{layer=labRange(linearRGB(c),false);}
    case 25:{layer=vec3f(labY(linearRGB(c)));}
      case 26:{layer=select(vec3f(0.),vec3f(1.),linearRGB(c)>vec3f(1.00001));}
    case 12:{layer=.5+.5*n;}
    case 14:{layer=indirect(i.world,n);}
    case 16:{layer=solarIrradiance();}
    case 21:{layer=pigmentLight*sun*vec3f(.34,.215,.091)*through;}
    default:{layer=vec3f(0.);}
  }
  return vec4f(layer,alpha);`);
  for(const name of ['underFS','glowFS']){
    const line=s.split('\n').find(x=>x.startsWith('@fragment fn '+name+'('));
    edit(line,line+'\n  if(labMode()!=0){discard;}');
  }
  edit('s&&r.spray.draw(_,n)','s&&!globalThis.__lightLab.component&&r.spray.draw(_,n)');
  edit('this.particleInstances=r.weather.draw','this.particleInstances=globalThis.__lightLab.component?0:r.weather.draw');
  postGPU(edit);
  return s;
}
