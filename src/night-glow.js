import * as T from 'three';
import {common,material} from './light.js';

export const GLOWS=260;
// Light scattered by the eye and the air around each source. Fog spreads it.
const vertex=`
attribute vec4 source;
attribute vec3 tint;
uniform vec4 keyLight;
varying vec2 st;
varying vec3 color,point;
void main(){
  st=position.xy*2.;color=tint;
  vec3 toEye=cameraPosition-source.xyz;
  float d=length(toEye);
  // Clear the glass and housing the light comes from.
  point=source.xyz+toEye/max(d,.01)*min(.45,.3*d);
  float size=max(source.w*(1.+min(1.5,keyLight.w*130.)),d*.007);
  vec4 view=viewMatrix*vec4(point,1.);
  view.xy+=position.xy*2.*size;
  color*=smoothstep(.5,2.4,d);
  gl_Position=cameraPosition.y<0.?vec4(2.,2.,2.,1.):projectionMatrix*view;
}`;
const fragment=common+`
varying vec2 st;
varying vec3 color,point;
void main(){
  float r=length(st);
  if(r>1.)discard;
  float edge=1.-r;
  float core=exp(-r*r*68.)*1.25,halo=edge*edge*edge*(.24+min(.15,keyLight.w*11.));
  float air=exp(-max(0.,distance(cameraPosition,point)-7.)*(haze+keyLight.w)*.62);
  gl_FragColor=vec4((color*halo+mix(color,vec3(1.,.94,.82),.48)*core)*air*climate.y,0.);
}`;

export class NightGlow{
  constructor(scene,light){
    const quad=new T.PlaneGeometry(1,1),geometry=this.geometry=new T.InstancedBufferGeometry();
    geometry.setAttribute('position',quad.attributes.position);geometry.setIndex(quad.index);
    this.source=new T.InstancedBufferAttribute(new Float32Array(GLOWS*4),4).setUsage(T.DynamicDrawUsage);
    this.tint=new T.InstancedBufferAttribute(new Float32Array(GLOWS*3),3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('source',this.source);geometry.setAttribute('tint',this.tint);
    // Alpha in the picture holds each surface's share of contact shadow.
    const mat=material(light.u,vertex,fragment,{transparent:true,depthWrite:false,blending:T.CustomBlending,
      blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor});
    const mesh=this.mesh=new T.Mesh(geometry,mat);
    mesh.name='Lights at night';mesh.frustumCulled=false;mesh.renderOrder=97;mesh.visible=false;
    scene.add(mesh)
  }
  // Each glow is [x,y,z,size,[r,g,b],strength].
  show(glows){
    const count=Math.min(GLOWS,glows.length);
    for(let i=0;i<count;i++){
      const [x,y,z,size,[r,g,b],power]=glows[i];
      this.source.setXYZW(i,x,y,z,size);this.tint.setXYZ(i,r*power,g*power,b*power)
    }
    this.geometry.instanceCount=count;this.mesh.visible=count>0;
    this.source.needsUpdate=this.tint.needsUpdate=true
  }
}
