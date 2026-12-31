// The view from the motorcycle's seat: dash, bars, mirrors, clear screen, tank
// and gloved hands, drawn over the finished picture like the other cockpits.
//   const seat=new MotorcycleCockpit(light,engine,bike,await bike.load(),mirrors); // see motorcycle-garage.js
//   seat.wear(id);                                       // sleeves, see characters.js
//   seat.render(renderer,camera,player,dt,photo,reduced);   // every frame
//   seat.raising=1;                                      // there at once
// It reads player.state, speed, turn and distance, and from player.ride the
// lean and look in degrees (right is positive) and the posted limit in mph.
// The machine keeps the axes of motorcycle-shape.js and is turned to face away
// from the camera. Three draws: everything solid, the sleeves, the clear screen
// of a motorcycle that has one.
import * as T from 'three';
import {Shape,mirror,steering,about} from './motorcycle-shape.js';
import {decor,mirrorFinish,shady} from './motorcycle-surface.js';
import {throttleHand} from './cockpit-gloves.js';
import {CharacterLimbs} from './character-limbs.js';
import {race} from './life-visitor-material.js';
import {clothSwatch,textiles} from './cockpit-fabric.js';
import {Dash} from './motorcycle-dash.js';
import {mirrorVertex,mirrorFragment} from './motorcycle-mirrors.js';
import {common,material,relief} from './light.js';
import {vec,unit,plus} from './mesh.js';
import {RAD,clamp,mix,wrap} from './geo.js';

const V=T.Vector3,ease=t=>t*t*(3-2*t);
// Fabric keeps the numbers of cockpit-gloves.js. The machine's come after.
const machine=32;

// Solid parts in one mesh. Each vertex knows its surface and how far it goes
// along with the bars, the brake lever and the throttle, one byte each.
export function seatMesh({bar,elbow,shoulder,grip:{centre,back}},model){
  const m=new Shape(),follow=[],twist=[],levers=[],fingers=[];
  const part=(make,bars=0)=>{
    const from=m.tile.length;make();
    for(let i=from;i<m.tile.length;i++){m.tile[i]+=machine;follow[i]=bars}
  };
  part(()=>model.fixed(m));
  part(()=>model.steered(m,levers),1);
  for(const s of [1,-1]){
    const from=m.tile.length;
    const [bent,top]=[elbow,shoulder].map(([x,y,z])=>[-s*x,y,z]);
    throttleHand(m,s,fingers,bar,bent,top);
    const wrist=bar(s,[0,-14,88]),arm=vec(wrist,top),long=arm.reduce((a,v)=>a+v*v,0);
    for(let i=from;i<m.tile.length;i++){
      // The cuff goes with the bars, the elbow a little. The shoulder stays.
      const p=[0,1,2].map(k=>m.pos[3*i+k]),t=vec(wrist,p).reduce((a,v,k)=>a+v*arm[k],0)/long;
      follow[i]=m.tile[i]===10||m.tile[i]===11?1-ease(clamp((t-.03)/.62)):1;
      twist[i]=s>0?follow[i]:0
    }
  }
  // The right lever is the brake. The finger on it comes along, and stays on
  // it while the rest of the hand rolls the throttle.
  const squeeze=m.tile.map((_,i)=>+levers.some(([from,to,s])=>s<0&&i>=from&&i<to));
  const reach=(i,s)=>{
    const p=[0,1,2].map(k=>m.pos[3*i+k]-(k?centre[k]:-s*centre[0]));
    return clamp((-26-1000*(-s*p[0]*back[0]+p[1]*back[1]+p[2]*back[2]))/26)
  };
  for(const [from,to,s] of fingers)if(s>0)for(let i=from;i<to;i++){
    const k=ease(reach(i,s));squeeze[i]=k;twist[i]*=1-k
  }
  const g=m.build(),n=m.tile.length,rig=new Uint8Array(4*n);
  for(let i=0;i<n;i++)[m.tile[i],follow[i],squeeze[i],twist[i]].forEach((v,k)=>rig[4*i+k]=k?Math.round(255*(v||0)):v);
  g.deleteAttribute('tile');g.deleteAttribute('joint');
  g.setAttribute('rig',new T.BufferAttribute(rig,4));
  return g
}
export function screenMesh(bike,model){
  const m=new Shape();
  model.screen(m,2);
  const g=m.build();g.deleteAttribute('tile');g.deleteAttribute('joint');return g
}

const varyings=`
varying vec3 vPosition,vNormal,vLocal,vTint;
varying vec2 vUv;
varying float part;`;
const vertex=varyings+`
attribute vec3 tint;
#ifndef PANE
attribute vec4 rig;
uniform mat4 bars,brake,throttle;
uniform vec3 dressed;
uniform float cuff;${mirrorVertex}
#endif
void main(){
  vec4 p=vec4(position,1.);vec3 n=normal;
#ifndef PANE
  part=rig.x;
  if(part==47.)n=mirrorNormal(position);
  if(dressed.z!=0.){
    // A character's own sleeves replace the jacket. Its cuffs reach over them.
    if(rig.x==10.){gl_Position=vec4(2.,2.,2.,1.);return;}
    if(rig.x==11.)p.xyz+=vec3(-sign(p.x),1.,1.)*dressed*(1.-smoothstep(cuff-.0365,cuff-.0035,p.z));
  }
  vec3 go=rig.yzw/255.;
  p=mix(p,throttle*p,go.z);n=mix(n,mat3(throttle)*n,go.z);
  p=mix(p,brake*p,go.y);n=mix(n,mat3(brake)*n,go.y);
  p=mix(p,bars*p,go.x);n=mix(n,mat3(bars)*n,go.x);
#else
  part=0.;
#endif
  vPosition=(modelMatrix*p).xyz;
  vNormal=normalize(transpose(mat3(viewMatrix))*normalMatrix*n);
  // The fabrics expect the grip at the height it has on the bicycle.
  vLocal=position-vec3(0.,1.151,0.);
  vUv=uv;vTint=tint;
  gl_Position=projectionMatrix*viewMatrix*vec4(vPosition,1.);
}`;
const scene=`uniform vec3 rider;
#define VIEW_EYE rider
`+common+relief+varyings+`
uniform vec2 direction;
vec3 toWorld(vec3 p){
  vec2 a=direction;
  return vec3(a.x*p.x-a.y*p.z,p.y,a.y*p.x+a.x*p.z);
}
// What glossy parts see: the street, a line of trees and the sky. No shapes
// of a rider here, they belong to the bicycle.
// How fast the surface turns away from one pixel to the next. Thin round
// levers would else show the horizon and the clouds as grains and teeth.
float spread=0.;
vec3 around(vec3 r,float sh,float satin){
  vec3 noise=tex(31.,r.xz*1.13+.165*r.y).rgb;
  float t=r.y+.051*(noise.r-.5),late=lowSun();
  vec3 sky=mix(skybox(r),climateSkyAt(mix(vec3(.731,.806,.901),vec3(.841,.762,.655),late),r),min(1.,.126+satin*satin*.874+3.*spread));
  vec3 road=mix(vec3(.170,.160,.150),vec3(.62,.60,.565),.75*sh+.19*noise.r);
  vec3 trees=mix(vec3(.108,.101,.08),vec3(.50,.33,.13),smoothstep(.389,.759,noise.r));
  vec3 land=mix(road,vec3(.084,.091,.104),smoothstep(-.493,-.072,t));
  land=mix(land,trees,smoothstep(-.034,.061,t));
  float top=.048+.2*noise.g+.166*(1.-sh),soft=.017+satin*.104+spread;
  return mix(land,sky,smoothstep(top-soft,top+soft,t));
}
// Bare metal is gray under a blue sky as well.
vec3 silver(vec3 c){return mix(c,vec3(dot(c,vec3(.3,.59,.11))),.72);}
vec3 glare(){return mix(vec3(1.,.89,.756),vec3(1.075,.805,.549),lowSun());}`;
const fragment=({paint,gauge})=>scene+textiles+shady+decor+mirrorFinish+paint+mirrorFragment+`
uniform sampler2D dash;
uniform vec2 canvas,shade;
uniform float revs,pace; // thousands a minute, and mph
`+gauge+`
// Painted, for when there is no picture of the real street.
// The street behind: seams in the asphalt run away from the mirror between two
// curbs. No lane lines, they would be wrong on half of the streets.
vec3 behind(vec3 r,float sh){
  // Crowns of different heights, with light and shade in the leaves.
  float turn=atan(r.z,r.x),crown=tex(31.,vec2(turn*1.27,.31)).g;
  vec2 leaf=tex(31.,vec2(turn*3.1,r.y*2.6)).rg;
  vec3 air=mix(skybox(r),climateSkyAt(mix(vec3(.731,.806,.901),vec3(.841,.762,.655),lowSun()),r),.25);
  vec3 wood=bareTwigs(seasonLeaf(mix(vec3(.17,.19,.10),vec3(.55,.33,.12),smoothstep(.38,.66,.55*crown+.45*leaf.g))));
  wood*=(.42+.9*leaf.r)*smoothstep(-.05,.05,r.y)*(.62+.38*sh);
  float ridge=.05+.17*crown+.05*(leaf.g-.5);
  // Widths of lines are taken before the early way out, they are undefined after it.
  vec2 step_=r.xz*(1.12/max(.012,-r.y)),g=rider.xz+step_;
  float side=dot(step_,direction),far=clamp(length(step_)/70.,0.,1.);
  float along=dot(g,vec2(-direction.y,direction.x))/7.3,wide=max(.03,1.6*fwidth(along)),px=max(.02,fwidth(side));
  if(r.y>-.012)return mix(wood,air,smoothstep(ridge-.012,ridge+.012,r.y));
  vec3 grit=tex(31.,g*.31).rgb;
  float seam=(1.-smoothstep(.0,wide,abs(fract(along)-.5)))*(.03/wide);
  vec3 lane=vec3(.31,.31,.32)*(.80+.34*grit.g)*(1.-.75*seam)*(.55+.45*sh);
  float edge=abs(side+1.2)-4.6;
  lane=mix(lane,vec3(.52,.51,.48)*(.6+.4*sh),smoothstep(-px,px,edge));
  vec3 verge=mix(vec3(.21,.23,.13),vec3(.43,.35,.17),grit.r)*(.6+.4*sh);
  vec3 c=mix(lane,verge,smoothstep(.45-px,.45+px,edge));
  return mix(c,mix(wood,air,.35),far*far);
}
void main(){
  float id=floor(part+.5);
  vec3 n=normalize(vNormal),view=normalize(-vPosition),albedo=vTint,at=vLocal+vec3(0.,1.151,0.);
  bool lining=!gl_FrontFacing;
  if(lining)n=-n;
  spread=min(.35,.9*length(fwidth(n)));
  vec2 uv=vUv;
  vec3 pos=rider+toWorld(vPosition)-vec3(0.,.2,0.);
  float sh=visibility(pos,toWorld(n)),ao=1.,wear=0.;
  bool cloth=id<32.;
  id-=32.;
  if(cloth){
    clothSurface(id+32.,n,albedo,ao,wear);
  }else if(id==1.){
    albedo=livery(albedo,at);
    float fleck=tex(31.,at.xz*7.).g;
    n=surfaceNormal(vPosition,n,fleck,.00006);
  }else if(id==6.){
    albedo=lamp(albedo,uv,at).rgb;
  }else if(id==2.){
    // Moulded plastic with a fine leather grain.
    vec3 grain=tex(47.,at.xz*5.+at.y*3.).rgb;
    n=surfaceNormal(vPosition,n,grain.g,.00030);
    albedo*=.86+.28*grain.r;
  }else if(id==4.){
    // The grip: a collar, slotted on some, then four pads cut apart at a slant,
    // each with one long slot on every side.
    float slot=1.;
    #ifdef OWN_COLLAR
      slot=smoothstep(.10,.16,abs(fract(uv.x*OWN_COLLAR)-.5));
    #endif
    float a=uv.x*6.2832,k=(uv.y-.15)/.215+.13*sin(a+1.),pad=floor(k);
    float dash=smoothstep(.02,.05,abs(fract(uv.x*3.+sign(at.x)*(.20-.30*(fract(k)-.5)))-.5));
    dash=max(dash,smoothstep(.30,.34,abs(fract(k)-.5)));
    float collar=1.-step(.13,uv.y),fade=1.-smoothstep(.012,.05,max(fwidth(uv.y),.3*fwidth(uv.x)));
    float knob=mix(dash*smoothstep(.02,.07,abs(fract(k+.5)-.5)),slot,collar);
    n=surfaceNormal(vPosition,n,knob*fade,.0011);
    albedo*=.80+.50*mix(.85,knob,fade);
    // Darker where the palm closes round it.
    ao=1.-.30*smoothstep(.02,.10,uv.y)*(1.-smoothstep(.90,.98,uv.y));
  }else if(id==5.||id==3.||id==14.){
    vec3 grain=tex(31.,uv*vec2(.973,3.91)).rgb;
    wear=.378*grain.r+.321*grain.g+.227*grain.b;
    n=surfaceNormal(vPosition,n,wear,(id==5.?.00010:.00022)*smoothstep(.1,.4,albedo.g)*(1.-smoothstep(.04,.16,spread)));
    albedo*=.92+.16*wear;
  }
  if(lining){albedo=vec3(.10,.10,.106);ao=.8;}
  vec3 N=toWorld(n),r=reflect(-toWorld(view),N);
  float fres=pow(1.-sat(dot(view,n)),4.),a=sat(dot(sun,r));
  float red=reds(albedo);
  vec3 day=lit(vec3(1.),N,sh),c=albedo*(cloth?day:daylight(day,albedo,red)),shine=glare();
  if(cloth){
    c+=vec3(.671,.757,.837)*(.019+.13*fres)*(.63+.37*n.y);
    c+=shine*wear*sh*(.224*pow(a,23.)+.113*pow(a,6.));
  }else if(lining){
  }else if(id==6.){
    c=mix(albedo,c,.35)+around(r,sh,.2)*(.05+.4*fres);
  }else if(id==21.){
    c=chromeAt(albedo,N,toWorld(view),pos,uv,at.y,sh);
  }else if(id==1.){
    c=mix(c,mirrored(around(r,sh,.25),red),.07+.50*fres)+shine*sh*(.62*pow(a,170.)+.06*pow(a,22.));
  }else if(id==15.){
    float real=at.x>0.?rearShown.x:rearShown.y;
    c=real<1.?climateLit(behind(normalize(r),sh),pos):vec3(0.);
    if(real>0.)c=mix(c,rearward(r,at.x>0.),real);
    c=ownArm(c,at,sh);
    c=mix(c,vec3(.70,.76,.82)*climateTone(),.06);
    vec2 q=abs(uv-.5);
    c*=1.-.35*smoothstep(.43,.50,max(q.x,q.y));
  }else if(id==17.){
    c=gauge(texture2D(dash,uv).rgb,vec2(uv.x,1.-uv.y)*canvas);
    c=c*(.94-.12*lowSun())+around(r,sh,.6)*(.030+.22*fres)+shine*.10*sh*pow(a,40.);
  }else if(id==5.){
    c=mix(c,albedo*(.05+silver(around(r,sh,.45))*1.08),.70)+shine*(sh*(.10*pow(a,17.)+.55*pow(a,190.))+.08*fres);
  }else if(id==3.||id==14.){
    // Bright castings have a satin polish, black ones only a sheen.
    c=mix(c,albedo*(.16+silver(around(r,sh,1.))),.62*smoothstep(.35,.65,albedo.g));
    c+=around(r,sh,.7)*(.055+.18*fres)+shine*sh*(.16*pow(a,60.)+.05*pow(a,12.));
  }else if(id==4.){
    c+=vec3(.8,.85,.95)*.05*fres+shine*sh*.04*pow(a,10.);
  }else{
    c+=around(r,sh,.9)*(.018+.13*fres)+shine*sh*(.055*pow(a,14.)+.05*pow(a,60.));
  }
  // It gets darker down between the tank, the bars and the nose.
  if(!cloth&&id!=17.&&id!=15.&&id!=1.)ao*=mix(.42,1.,smoothstep(shade.x,shade.y,at.y));
  c*=ao;
  c/=1.+max(vec3(0.),c-.87)*.87;
  // The dash has its own light.
  if(id==17.)nightGlow=c*.5;
  lampSide=N;
  // The street in a mirror was already lit for this hour.
  gl_FragColor=vec4(id==15.?c:climateLit(c,pos),1.);
}`;
// A curved sheet of clear plastic. Only its edge and its sheen can be seen.
const pane=scene+`
void main(){
  vec3 n=normalize(vNormal),view=normalize(-vPosition);
  if(dot(n,view)<0.)n=-n;
  vec3 pos=rider+toWorld(vPosition)-vec3(0.,.2,0.),N=toWorld(n),r=reflect(-toWorld(view),N);
  float sh=visibility(pos,N),facing=sat(dot(view,n)),film=pow(1.-facing,3.),a=sat(dot(sun,r));
  vec2 q=min(vUv,1.-vUv);
  float line=min(q.x*.62,vUv.y*.44),px=fwidth(line);
  float rim=1.-smoothstep(.0032-px,.0032+px,line),bevel=1.-smoothstep(.006,.016,line);
  vec3 c=mix(around(r,sh,.35),vec3(.90,.94,.95),.72*rim);
  c+=glare()*sh*.6*pow(a,220.);
  float alpha=.060+.30*film+.20*bevel+.55*rim+.5*sh*pow(a,220.);
  // The cut edge of the sheet: polished and bright behind, dark in front.
  // Where it is thinner than a pixel, one dark line of even width stands for
  // it, with the polished bevel as a light one inside.
  float small=smoothstep(.0009,.0015,px),drawn=small*(1.-smoothstep(px,1.8*px,line));
  float inner=small*(1.-smoothstep(2.4*px,3.4*px,line));
  c=mix(c,vec3(.86,.90,.92)*(.55+.45*sh),inner);alpha=mix(alpha,.42,inner);
  c=mix(c,vec3(.17,.20,.21),.9*drawn);alpha=mix(alpha,.72,drawn);
  if(vUv.y<0.){
    float dark=max(smoothstep(.16,.18,-vUv.y),smoothstep(.03,.07,fwidth(vUv.y)));
    c=mix(vec3(.62,.67,.68)*(.55+.45*sh)+glare()*sh*.3*pow(a,20.),vec3(.12,.14,.15),dark);alpha=.85;
  }
  lampSide=N;
  gl_FragColor=vec4(climateLit(c,pos),min(.92,alpha));
}`;

export class MotorcycleCockpit{
  constructor(light,engine,bike,model,mirrors,mode='moto'){
    Object.assign(this,{engine,bike,mode,mirrors});this.stance=stance(bike);mirrors.wear(bike);
    this.scene=new T.Scene();this.cam=new T.PerspectiveCamera(78,1,.03,5);
    this.dash=new Dash(bike,model);
    const shared={...light.u,direction:{value:new T.Vector2()},rider:{value:new V()}};
    const u=this.uniforms={...shared,...mirrors.u,swatch:{value:clothSwatch()},dash:{value:this.dash.texture},revs:{value:0},pace:{value:0},
      canvas:{value:new T.Vector2(...bike.dash)},shade:{value:new T.Vector2(...bike.view.shade)},cuff:{value:bike.cuff[2]},
      dressed:{value:new V()},bars:{value:new T.Matrix4()},brake:{value:new T.Matrix4()},throttle:{value:new T.Matrix4()}};
    this.solid=new T.Mesh(seatMesh(bike,model),material(u,vertex,(bike.mirrorsOnBars?'#define ON_BARS\n':'')+fragment(model)));
    this.solid.material.userData.motorcycle=bike.id;
    this.solid.material.userData.mirrorsOnBars=!!bike.mirrorsOnBars;
    const {position,rig}=this.solid.geometry.attributes;mirrors.fit(position,i=>rig.getX(i)===machine+mirror);
    // The machine faces +z, the camera looks along -z.
    this.machine=new T.Group();this.machine.rotation.y=Math.PI;this.machine.add(this.solid);
    this.solid.frustumCulled=false;
    if(model.screen){
      this.glass=new T.Mesh(screenMesh(bike,model),material(shared,'#define PANE\n'+vertex,pane,{transparent:true,depthWrite:false,forceSinglePass:true}));
      // Drawn last, so the street, the dash and the hands show through it.
      this.glass.material.userData.motorcycle=bike.id;
      this.glass.renderOrder=2;this.glass.frustumCulled=false;this.machine.add(this.glass)
    }
    this.arms=new CharacterLimbs(light,'arms');this.arms.mesh.rotation.y=Math.PI;
    this.tip=new T.Group();this.tip.add(this.machine);this.scene.add(this.tip);
    this.raising=this.steer=this.grade=this.dive=this.mph=this.brake=this.throttle=this.time=0;
    this.lastYaw=null;this.lastSpeed=0
  }
  wear(id){
    if(!this.arms.wear(id))return;
    race(this.arms.visitor.shader,this.bike.jacket);
    this.machine.add(this.arms.mesh);this.uniforms.dressed.value.set(...this.stance.forearm).multiplyScalar(.025)
  }
  // Bars, brake lever and throttle hand. Angles in radians, the others 0..1.
  hands(steer,brake,throttle){
    const {uniforms:u,stance:{sleeve,lever,leverAxis,palm,palmAxis}}=this;
    steering(u.bars.value,steer,this.bike);
    about(u.brake.value,lever,turn.setFromAxisAngle(leverAxis,-.125*brake));
    about(u.throttle.value,palm,turn.setFromAxisAngle(palmAxis,.20*throttle));
    for(const s of [1,-1]){
      sleeve.forEach(([[x,y,z],along],i)=>{
        const p=limb[i].set(s*x,y,z);
        if(!i&&s>0)p.applyMatrix4(u.throttle.value);
        p.lerp(sight.copy(p).applyMatrix4(u.bars.value),along);
        // To the wearer's own axes: +x on the right, the road on -z.
        p.x*=-1;p.z*=-1
      });
      // With wide bars the elbow, and then the end that is out of sight, give way before a sleeve
      // gets too long or too short.
      limb[1].sub(limb[0]).clampLength(.24,.345).add(limb[0]);
      limb[2].sub(limb[1]).clampLength(.265,.387).add(limb[1]);
      this.arms.arm(s,...limb)
    }
  }
  render(renderer,cam,p,dt,photo,reduced){
    const up=p.state.mode===this.mode&&!photo;
    this.raising=mix(this.raising,up?1:0,reduced?1:1-Math.exp(-12*dt));
    if(photo||this.raising<.01){
      this.lastYaw=null;this.steer=this.grade=this.dive=0;
      if(p.state.mode!==this.mode)this.mirrors.rest();
      return
    }
    const {state,speed=0,distance=0,ride={}}=p,{values={},road=distance}=ride,{engine,bike:{view,size:{wheelbase}}}=this;
    const aspect=cam.aspect,narrow=clamp(1.04-aspect),yaw=state.yaw*RAD,fresh=this.lastYaw===null||!dt;
    const soft=(k,still=1)=>fresh?1:still*(1-Math.exp(-k*dt));
    const c=Math.cos(yaw),s=Math.sin(yaw);
    // The bars turn as far as the bend of the ride asks for. At a standstill
    // they follow the keys.
    const bend=fresh?0:wrap(yaw-this.lastYaw)/dt/Math.max(speed,1.2);
    this.lastYaw=yaw;
    const aim=-mix((p.turn||0)*.40,Math.atan(wheelbase*bend),clamp(speed/2));
    this.steer=mix(this.steer,clamp(aim,-.5,.5),soft(9));
    this.brake=mix(this.brake,values.brake||0,soft(16));
    this.throttle=mix(this.throttle,engine.load,soft(9));
    this.hands(this.steer,this.brake,reduced?0:this.throttle);
    // Under braking the nose dips, and a slope tips the whole machine.
    const push=fresh?0:clamp((speed-this.lastSpeed)/dt/8,-1,1);this.lastSpeed=speed;
    this.dive=reduced?0:mix(this.dive,push,soft(6));
    let grade=0;
    if(p.world&&speed>.06&&!reduced){
      const {x,z,foot}=state,w=p.world,half=wheelbase/2;
      const front=w.floor(x+half*s,z-half*c),rear=w.floor(x-half*s,z+half*c);
      if(Math.abs(front-foot)<.25&&Math.abs(rear-foot)<.25)grade=clamp((front-rear)/wheelbase,-.14,.14)
    }
    this.grade=reduced?0:mix(this.grade,grade,soft(9));
    // The picture already takes part of the lean. The machine takes the rest.
    const lean=reduced?0:(ride.lean??(p.turn||0)*clamp(speed/9)*26)*RAD;
    this.time+=dt;
    // From 55 mph on the wind pulls at the machine, more and more. The horizon stays still.
    const wind=reduced?0:clamp((speed-25)/65)**2,low=reduced?0:ride.low||0,t=this.time;
    const shake=reduced?0:.00035+.00025*engine.load+.0008*wind,gust=.0022*wind*Math.sin(7.3*t)*Math.sin(4.1*t+1);
    const rumble=reduced?0:(p.bob||0)*clamp(speed/12)*(.0011*Math.cos(road*8.5)+.0007*Math.sin(road*11.1));

    // Look down at the dash while riding and level out when slow, so that a
    // stop line stays in sight above it. Less so on a phone held sideways,
    // where buttons cover the foot of the picture.
    const look=ride.look||0,aside=Math.abs(look),still=view.down[0]+2*clamp((aspect-1.85)*4);
    const tilt=(mix(still,view.down[1],ease(clamp(speed/9)))-5*narrow/.58)*RAD,pitch=((state.pitch??-4)+4)*RAD;
    this.cam.aspect=aspect;
    this.cam.fov=78+10*narrow/.58+(reduced?0:clamp(speed-4,0,22)*.2+2.5*(1-Math.exp(-Math.max(0,speed-26)/30)));
    // On an upright screen the eyes move back until both hands fit. From there
    // looking down must not show the end of the tank, where the seat would be.
    const room=view.back*narrow/.58*(1-ease(clamp(aside/40))),[high,rear]=view.end;
    const end=Math.atan2(view.y-low-high,Math.max(.01,room+rear-view.z));
    const slope=(this.grade<0?view.downhill??.6:.6)*this.grade;
    const down=Math.max(-tilt+this.raising*clamp(.66*pitch-slope,-.22,.5),this.cam.fov*RAD/2-end);
    this.cam.rotation.set(down,-look*RAD,0,'YXZ');
    this.cam.updateProjectionMatrix();
    // The machine leans about a point near the dash, below the eyes. It makes
    // way when the rider looks over a shoulder.
    const {pivot}=view,gone=1-this.raising+ease(clamp((aside-40)/30));
    this.tip.position.set(0,-pivot-gone+rumble,0);
    this.tip.rotation.set(.010*this.dive+gust,0,-lean*.58+1.6*gust,'YXZ');
    this.machine.position.set(shake*Math.sin(131*t),pivot-view.y+low+shake*Math.sin(97*t),view.z-room);
    this.mirrors.turn(view.y-low,view.z-room);

    const u=this.uniforms;
    u.direction.value.set(c,s);u.rider.value.copy(cam.position);u.revs.value=engine.rpm/1000;
    this.arms.heading(yaw,cam.position);
    this.mirrors.update(this,renderer,cam,p,dt,reduced);
    const mph=speed/.44704;
    u.pace.value=mph;
    if(Math.abs(mph-this.mph)>.6)this.mph=Math.round(mph);
    this.dash.show({mph:this.mph,gear:engine.gear,limit:Math.round(values.limit||0),trip:Math.floor(distance/160.9344)/10});
    const wipe=renderer.autoClear;renderer.autoClear=false;
    renderer.clearDepth();renderer.render(this.scene,this.cam);renderer.autoClear=wipe;
    this.mirrors.look(this,renderer,cam,p)
  }
  dispose(){
    for(const mesh of [this.solid,this.glass])if(mesh){mesh.geometry.dispose();mesh.material.dispose()}
    this.uniforms.swatch.value.dispose();this.dash.dispose();this.arms.dispose();this.mirrors.dispose()
  }
}
// Where the hands turn and what the sleeves join, from the numbers of a
// motorcycle. The right sleeve of a character starts inside the cuff and ends
// short of that shoulder, out of sight. Each joint with how far it goes along
// with the bars.
const mirrored=([x,y,z])=>[-x,y,z];
function stance({cuff,lever,grip:{centre,along,above},...bike}){
  const elbow=mirrored(bike.elbow),shoulder=mirrored(bike.shoulder),forearm=unit(vec(cuff,elbow));
  const [hinge,leverAxis,palm,palmAxis]=[lever[0],above,centre,along].map(p=>new V(...mirrored(p)));
  return {forearm,sleeve:[[plus(cuff,forearm,-.007),1],[elbow,.5],[plus(elbow,unit(vec(elbow,shoulder)),.2985),0]],lever:hinge,leverAxis,palm,palmAxis}
}
const sight=new V(),turn=new T.Quaternion(),limb=[new V(),new V(),new V()];
