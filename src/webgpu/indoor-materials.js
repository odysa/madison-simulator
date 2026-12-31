// Keep interior and exterior shading separate. Room transport, the light
// atlas, probes and signs are all authored in the room's own coordinates.
import {MeshBasicNodeMaterial,MeshStandardNodeMaterial} from 'three/webgpu';
import {attribute,cameraProjectionMatrix,highpModelViewMatrix,positionGeometry,output,sRGBTransferOETF,texture,
  uv,varying,vec2,vec4,wgslFn} from 'three/tsl';
import {live,pair,roomMaterial} from './indoor-shared.js';
import {outlook} from './indoor-outlook.js';
import {unionSurface} from './indoor-union.js';
import {armorySurface} from './indoor-armory.js';
import {librarySurface} from './indoor-library.js';

// The q0 indoor path writes straight to the WebGL canvas. Only Three's
// standard materials (the restaurant and its steam) apply the screen sRGB
// transfer, and do so *before* blending. Other presets render them into a
// linear target. Leave the originals untouched for a return to Balanced.
const screenMaterials=new WeakMap();
export function screenRoomMaterial(src){
  let m=screenMaterials.get(src);
  if(m)return m;
  if(src.isMeshStandardMaterial)m=new MeshStandardNodeMaterial();
  else if(src.isMeshBasicMaterial)m=new MeshBasicNodeMaterial();
  else return src;
  m.copy(src);
  m.outputNode=vec4(sRGBTransferOETF(output.rgb),output.a);
  screenMaterials.set(src,m);
  function release(){
    src.removeEventListener('dispose',release);
    screenMaterials.delete(src);
    m.dispose()
  }
  src.addEventListener('dispose',release);
  return m
}

const hearth=wgslFn(`
fn firelight(xy:vec2f,phase:f32,seconds:f32,specimens:texture_2d<f32>,sheet:sampler)->vec4f{
  let t=seconds+phase;
  let h=xy.y;
  let p=vec2f(2.*xy.x-1.,h);
  let v=3.5*h-2.67*t;
  var x=p.x+.081*sin(4.6*t-5.1*h)*h-.028*cos(7.12*p.x+v*3.);
  let curl=soot(vec2f(.774*x,.472*h-.541*t),specimens,sheet);
  x+=curl*(.461+h*.754);
  let y=.71*h+1.501*soot(vec2f(.284*x,1.402*h-t*.628),specimens,sheet);
  let tip=cos(12.51*x-.47*t)+.41*sin(29.*x+.29*v);
  let band=.48+.149*tip+.114*sin(t*7.59+x*14.)-.48*x*x;
  let e=band-y-.119*x*x;
  let body=smoothstep(-.054,.124,e);
  let core=smoothstep(.07,.362,e);
  let stream=smoothstep(.002,.033,h)*(1.-smoothstep(.54,.998,h));
  let fire=(.79*body+.186*smoothstep(-.014,.4,e+.347))*stream;
  let base=(1.-smoothstep(.02,.124,h))*smoothstep(-.029,.018,h);
  var hue=mix(vec3f(1.,.231,.039),vec3f(1.,.879,.397),core);
  hue=mix(hue,vec3f(1.,.958,.745),smoothstep(.322,.55,e));
  let glow=(.53+.27*sin(37.*x+t*3.161))*base;
  return vec4f(hue,clamp(fire+glow,0.,1.)*(1.-smoothstep(.55,1.,abs(p.x))));
}
fn soot(u:vec2f,specimens:texture_2d<f32>,sheet:sampler)->f32{
  let q=(vec2f(1.008,.008)+fract(u)*.984)*vec2f(.25,.5);
  return textureSampleLevel(specimens,sheet,q,1.42).g-.588;
}`);

function bloom(src,opal){
  const m=roomMaterial(src),disc=opal?uv():uv().mul(2).sub(1);
  const axis=attribute('axis','vec2');
  const size=opal?axis.x:attribute('radius','float');
  const p=highpModelViewMatrix.mul(vec4(positionGeometry,1));
  const offset=opal?size.mul(.204):size.mul(.14).min(.115);
  const xy=p.xy.add(disc.mul(size).mul(opal?1:.5));
  m.vertexNode=cameraProjectionMatrix.mul(vec4(xy,p.z.add(offset),1));
  const d=disc.dot(disc);
  if(opal){
    const tint=varying(attribute('color','vec3').mul(axis.y));
    m.fragmentNode=vec4(tint.mul(d.mul(-7).exp2().sub(.008).max(0)),1)
  }else{
    const energy=attribute('energy','vec4');
    const glow=d.mul(-27).exp2().mul(.55).add(d.mul(-5.93).exp2().mul(.47));
    const alpha=energy.a.mul(glow).mul(d.smoothstep(.53,1).oneMinus());
    m.fragmentNode=vec4(energy.rgb,alpha)
  }
  return m
}

export function indoorMaterial(mesh,src){
  const u=src.uniforms;
  if(mesh.name==='Opal light')return bloom(src,true);
  if(src.name==='Lamp glow')return bloom(src,false);
  let color;
  switch(src.name){
    case 'Union interior':
    case 'Union glass':color=unionSurface(src);break;
    case 'Armory finishes':
    case 'Armory glass':color=armorySurface(src);break;
    case 'College Library · interior finishes':
    case 'College Library · chair backs':
    case 'College Library · glazing':color=librarySurface(src);break;
    case 'College Library · directory':
      color=vec4(texture(u.map.value,vec2(uv().x,uv().y.oneMinus())).rgb.mul(.93),1);break;
    case 'Hearths':color=hearth(uv(),attribute('seed','float'),live(u.seconds),...pair(u.specimens));break;
    default:return outlook(src)
  }
  const m=roomMaterial(src);
  m.fragmentNode=color;
  return m
}
