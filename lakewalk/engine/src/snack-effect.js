import * as T from 'three';
import {material} from './light.js';

// Wisps follow the open cup. The few crumbs released at the mouth keep
// their launch point in the eye frame while the main hand pulls away.
const vertex=`
uniform float elapsed,progress,hot;
uniform vec3 source;
varying vec2 ribbon;
varying float tone;
void main(){
  vec3 p=source;
  if(hot>0.){
    float a=position.z;
    float v=position.y;
    float phase=elapsed*1.327+3.79*a-4.117*v;
    float d=.007+.018*v;
    p.x+=.012*(a-1.5)+sin(phase)*(.003+.017*v)+position.x*d;
    p.y+=v*.123;
    p.z+=.011*cos(phase+.16*a);
    tone=.54+.46*sin(phase-.719*v);
    ribbon=position.xy;
  }else{
    float i=position.z;
    float t=progress*.337;
    float speed=.073+.097*fract(i*.761);
    float a=2.39996*i;
    p+=vec3(t*(.124+speed*cos(a)),t*(.173+speed*sin(a)-t*4.905),-.033-t*speed);
    p.xy+=position.xy*(.00051+.00113*fract(.764*i));
    tone=.437+.551*fract(i*.313);
    ribbon=position.xy;
  }
  gl_Position=projectionMatrix*vec4(p,1.);
}`;
const fragment=`
uniform float progress,hot;
varying vec2 ribbon;
varying float tone;
void main(){
  if(hot>0.){
    float strand=pow(max(0.,1.-ribbon.x*ribbon.x),2.6);
    float fade=smoothstep(.0,.139,ribbon.y)*(1.-smoothstep(.21,1.,ribbon.y));
    gl_FragColor=vec4(.993,.946,.889,.109*hot*tone*strand*fade);
  }else{
    gl_FragColor=vec4(tone*vec3(.996,.648,.277),.939*(1.-smoothstep(.34,.891,progress)));
  }
}`;
function geometry(){
  const positions=[],indices=[];
  for(let i=0;i<4;i++)for(let k=0;k<=14;k++){
    const first=positions.length/3;
    positions.push(-1,k/14,i,1,k/14,i);
    if(k)indices.push(first-2,first-1,first,first,first-1,first+1)
  }
  const wisps=indices.length;
  for(let i=0;i<11;i++){
    const first=positions.length/3;
    positions.push(-1.12,.316,i,.863,.732,i,.173,-1.,i);
    indices.push(first,first+1,first+2)
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);geo.userData.wisps=wisps;
  return geo
}

export class SnackEffect{
  constructor(){
    this.u={source:{value:new T.Vector3()},elapsed:{value:0},progress:{value:0},hot:{value:0}};
    this.mesh=new T.Mesh(geometry(),material(this.u,vertex,fragment,
      {transparent:true,depthWrite:false,forceSinglePass:true}));
    this.mesh.name='Steam and crumbs';this.mesh.frustumCulled=false;
    this.mesh.renderOrder=2
  }
  update(rig,frozen,reduced){
    const {u,mesh}=this,{geometry:geo}=mesh;
    const count=geo.userData.wisps;
    const heat=rig.spec.steam,crumbs=rig.crumb>0&&rig.crumb<.91;
    mesh.visible=!reduced&&(!!heat||crumbs);
    if(!mesh.visible)return;
    if(heat){
      geo.setDrawRange(0,count);
      if(rig.spec.liquid){
        u.hot.value=heat*(1.-rig.lift);
        if(u.hot.value<.011){mesh.visible=false;return}
        const [bottom,y]=rig.spec.liquid;
        u.source.value.set(0,(y-(y-bottom)*rig.level)*.001+.007,0).applyMatrix4(rig.poses[0])
      }else{
        u.hot.value=heat;
        u.source.value.set(0,.017-.0398*rig.level,0).applyMatrix4(rig.poses[3])
      }
      u.elapsed.value=frozen?1.762:rig.life
    }else{
      geo.setDrawRange(count,geo.index.count-count);
      u.hot.value=0;
      u.source.value.set(.014,-.088,-.148);
      u.progress.value=rig.crumb
    }
  }
  dispose(){this.mesh.geometry.dispose();this.mesh.material.dispose()}
}
