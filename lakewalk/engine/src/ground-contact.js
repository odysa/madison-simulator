import * as T from 'three';
import {swatches} from './outdoor-materials.js';

// Cache the surveyed terrain, not the camera colour buffer. The contact
// band therefore works in mirrors and under changing light with no readback
// from the WebGL framebuffer. 96² RGBA16F = 72 KiB, snapped to 8 m.
const side=96,span=48,half=T.DataUtils.toHalfFloat;
const colors=[[88,106,62],swatches.concrete,swatches.asphalt,swatches.asphalt,
  [159,139,112],swatches.paving,[102,83,59],swatches.asphalt];
export function contactUniforms(){
  return {contactField:{value:null},contactCorner:{value:new T.Vector2(Infinity,Infinity)}}
}
export function updateContacts(stream,x,z){
  const u=stream.light.u;
  if(!u?.contactCorner||typeof document==='undefined')return;
  const left=Math.round(x/8)*8-24,top=Math.round(z/8)*8-24;
  const corner=u.contactCorner.value;
  if(corner.x===left&&corner.y===top&&!stream.contactDirty)return;
  if(!stream.contacts){
    const c=document.createElement('canvas');c.width=c.height=side;
    stream.contacts=c.getContext('2d',{willReadFrequently:true});
    const map=new T.DataTexture(new Uint16Array(side*side*4),side,side,T.RGBAFormat,T.HalfFloatType);
    map.minFilter=map.magFilter=T.LinearFilter;
    u.contactField.value=map;
    stream.contactHeights=new Float32Array(25*25)
  }
  const ctx=stream.contacts;
  ctx.clearRect(0,0,side,side);
  for(let i=Math.floor(left/128);i<=Math.floor((left+span-1)/128);i++)
    for(let j=Math.floor(top/128);j<=Math.floor((top+span-1)/128);j++){
      const t=stream.active.get('g'+i+'_'+j)?.node?.material.uniforms.groundMap.value.image;
      if(!t)continue;
      const x0=Math.max(left,128*i),z0=Math.max(top,128*j);
      const width=Math.min(left+span,128*i+128)-x0,height=Math.min(top+span,128*j+128)-z0;
      const scale=(t.width-4)/128;
      ctx.drawImage(t,2+(x0-i*128)*scale,2+(z0-j*128)*scale,width*scale,height*scale,
        (x0-left)*2,(z0-top)*2,width*2,height*2)
    }
  const source=ctx.getImageData(0,0,side,side).data,dst=u.contactField.value.image.data;
  const h=stream.contactHeights;
  for(let j=0;j<=24;j++)for(let i=0;i<=24;i++)h[j*25+i]=stream.w.altitude(left+i*2,top+j*2);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const k=4*(j*side+i),a=(j>>2)*25+(i>>2);
    const fx=((i&3)+.5)*.25,fz=((j&3)+.5)*.25,t=1-fx-fz;
    const y=t>=0?h[a]*t+h[a+1]*fx+h[a+25]*fz:
      h[a+1]*(1-fz)+h[a+25]*(1-fx)-t*h[a+26];
    const color=colors[(source[k]>>7)+2*(source[k+1]>>7)+4*(source[k+2]>>7)];
    for(let b=0;b<3;b++)dst[k+b]=half(color[b]/255);
    dst[k+3]=half(source[k+3]?y:-100)
  }
  corner.set(left,top);
  stream.contactDirty=false;u.contactField.value.needsUpdate=true
}
export const contactShader=`
uniform sampler2D contactField;
uniform vec2 contactCorner;
vec3 rooted(vec3 base,vec3 p,float height,float strength){
  vec2 uv=(p.xz-contactCorner)/48.;
  float range=length(cameraPosition.xz-p.xz);
  if(range>19.||any(greaterThan(abs(uv-.5),vec2(.485))))return base;
  vec4 field=textureLod(contactField,uv,0.);
  float band=(1.-smoothstep(.0,height,abs(p.y-field.a)))*(1.-smoothstep(13.,19.,range));
  // Soil caught in a crease changes the pigment and locally darkens it.
  // The receiving surface still owns its normals and light response.
  return mix(base,field.rgb*.84,band*strength)*(1.-.08*band);
}
`
