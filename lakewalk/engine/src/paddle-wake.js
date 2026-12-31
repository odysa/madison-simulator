import * as T from 'three';
import {clamp} from './geo.js';
import {sailingSurface} from './sailing-wake.js';

// Keep a short record of paddle entries in lake coordinates. The rings must
// not follow a turning or coasting boat. Only newly planted blades add energy.
export class PaddleWake{
  constructor(){
    this.marks=Array.from({length:4},()=>new T.Vector4(0,0,0,0));
    this.u={boatPose:{value:new T.Vector4()},boatState:{value:new T.Vector2()},
      bladeWaves:{value:this.marks},sailShadeU:{value:new T.Vector4()},sailShadeV:{value:new T.Vector4()}};
    this.point=new T.Vector3();
    this.previous=0;this.next=0
  }
  update(boat,t,reduced){
    const {boatPose,boatState}=this.u;
    if(!boat.afloat){
      boatState.value.set(0,0);
      return
    }
    const {direction,rider}=boat.mat.uniforms;
    const {x,z}=rider.value,c=direction.value.x,s=direction.value.y;
    boatPose.value.set(x,z,s,-c);
    boatState.value.set(1,clamp(boat.speed/6.7));
    if(reduced)return;
    const dip=boat.effort*Math.sin(boat.phase);
    const side=dip>.46?-1:dip<-.46?1:0;
    if(side&&side!==this.previous){
      boat.root.updateMatrixWorld(true);
      const p=this.point.set(.884*side,-.013,.014).applyMatrix4(boat.paddle.matrixWorld);
      const press=clamp(.25+.56*boat.effort+.19*boat.speed/6.7);
      this.marks[this.next].set(x+c*p.x-s*p.z,z+s*p.x+c*p.z,t,press);
      this.next=(this.next+1)%this.marks.length
    }
    this.previous=side
  }
}

export const wakeSurface=`
uniform vec4 boatPose;
uniform vec2 boatState;
uniform vec4 bladeWaves[4];
${sailingSurface}

// XY adds to the wind slope, Z describes aeration and W is contact shade.
// Use this exact deformation in the secondary-ray and main water shaders.
vec4 paddleSurface(vec2 p,vec2 chop,float t){
  if(boatState.x<.5)return vec4(0.);
  vec2 d=p-boatPose.xy;
  float radius2=dot(d,d);
  if(radius2>100.){
    // A masthead five metres up casts nearly nineteen metres of shadow
    // at golden hour. Outside the wake, test the sail silhouette only.
    if(boatState.y>1.5&&radius2<484.)return vec4(0.,0.,0.,canvasShadow(d,chop));
    return vec4(0.);
  }
  vec2 ahead=boatPose.zw,side=vec2(-ahead.y,ahead.x);
  vec2 v=vec2(dot(side,d),dot(ahead,d));
  if(boatState.y>1.5)return sailingSurface(p,v,ahead,side,chop,t);
  float speed=boatState.y;
  float back=2.28-v.y;
  float width=.34*pow(clamp(back/1.856,.0,1.),.82);
  float edge=abs(v.x)-width;
  float sweep=smoothstep(-.12,.287,back)*(1.-smoothstep(4.36,5.1,back));
  float contact=(1.-smoothstep(.022,.337,edge))*sweep;
  vec2 slope=vec2(0.);float bubbles=0.;
  if(back>-.2&&speed>.01){
    // The divergent limbs of a gravity wake stay within the Kelvin
    // half-angle of asin(1/3). Damp them over the length of the shell.
    vec2 normal=normalize(side*sign(v.x)+.353553*ahead);
    float trail=abs(v.x)-.353553*back+.134*chop.x;
    float crest=trail*mix(37.,17.,speed)+.76*chop.y;
    float decay=exp(-abs(trail)*4.92)*smoothstep(-.12,.31,back)*(1.-smoothstep(1.7,8.,back));
    float flow=sqrt(speed)*sweep;
    float curl=exp(-abs(edge+.174*chop.y)*11.17);
    slope+=.159*speed*decay*normal*cos(crest);
    slope+=flow*curl*(.103*side*sign(v.x)+chop*.168);
    bubbles+=flow*curl*(.141+.391*smoothstep(.03,.54,abs(chop.x)));
    bubbles+=.158*speed*decay*smoothstep(.27,.93,sin(crest));
  }
  if(dot(d,d)<19.)for(int i=0;i<4;i++){
    vec4 mark=bladeWaves[i];
    float age=t-mark.z;
    if(mark.w<.01||age<.0||age>2.18)continue;
    vec2 offset=p-mark.xy+chop*.054;
    float radius=length(offset);
    float along=radius-.82*age-.103;
    float phase=40.*along;
    float envelope=exp(-6.2*abs(along))*(1.-smoothstep(.134,2.13,age));
    float eddy=1.-smoothstep(.03,.242+.108*age,radius);
    slope+=mark.w*(.197*envelope*cos(phase)*offset/max(.004,radius)+.276*eddy*chop);
    bubbles+=mark.w*(eddy*(1.-smoothstep(.118,1.26,age))*(.326+.622*abs(chop.y))+.201*envelope*smoothstep(.16,.82,sin(phase)));
  }
  return vec4(slope,bubbles,contact);
}
`;
