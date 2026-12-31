import * as T from 'three';
import {clamp,mix,TAU,RAD} from './geo.js';
import {common,material,relief} from './light.js';
import {clothSwatch,textiles} from './cockpit-fabric.js';
import {Paddler,sleeveTransform} from './kayak-arms.js';
import {rodGeometry,lureGeometry,netGeometry,netAxis,netNeck,netGripDistance,
  reelY,crankZ,crankRadius,knob,tip,guides,gripA} from './fishing-gear.js';
import {CharacterLimbs} from './character-limbs.js';
import {liftTime,releaseTime,loadRod} from './fishing-sim.js';

const vertex=`
${sleeveTransform}
attribute float tile,joint;
attribute vec3 tint;
uniform mat4 rig[6];
uniform vec2 curve;
uniform mat4 shaft,bail;
uniform float shaftTravel;
varying vec3 vPosition,vNormal,vLocal,vTint;
varying vec2 vUv;
varying float part;
void main(){
  if(dressed>.5&&tile==10.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 p=position,n=normal;
  if(tile==10.||tile==11.)fitSleeve(p,n);
  if(joint<.5&&p.z<-.154){
    // A progressive taper flexes chiefly in the top third. Shorten the
    // chord to compensate as the blank loads, carrying every line guide.
    float t=clamp((-.154-p.z)/1.68,0.,1.);
    vec2 tangent=curve*t*(.74+1.89*t)/1.68;
    float advance=.432*dot(curve,curve)*t*t*t;
    p.xy+=curve*t*t*(.37+.63*t);
    p.z+=advance+dot(tangent,p.xy-curve*t*t*(.37+.63*t));
    n.z+=dot(tangent,n.xy);
  }
  mat4 local=modelMatrix;
  if(joint<5.5)local=rig[int(joint+.5)];
  if(joint>7.5)local=bail;
  else if(joint>6.5){
    vec3 tangent=vec3(${netAxis.join(',')});
    vec3 q=p-vec3(${netNeck.join(',')});
    p+=tangent*shaftTravel*smoothstep(.008,.023,dot(q,tangent));
    local=shaft;
  }
  vPosition=(local*vec4(p,1.)).xyz;
  vNormal=normalize(mat3(local)*n);
  vLocal=position;vUv=uv;vTint=tint;part=tile;
  gl_Position=projectionMatrix*vec4(vPosition,1.);
}`;

const fragment=`uniform mat4 eyePose;
#define VIEW_EYE eyePose[3].xyz
`+common+relief+`
varying vec3 vPosition,vNormal,vLocal,vTint;
varying vec2 vUv;
varying float part;
uniform vec3 hands[2];
uniform float captured,floating,immersion;
${textiles}

vec3 environment(vec3 r,float rough){
  vec3 sky=skybox(r);
  float ripple=tex(31.,r.xz*.69+vec2(.4,-.6)*r.y).r-.53;
  vec3 water=mix(vec3(.084,.143,.16),vec3(.29,.456,.538),.49+.54*ripple);
  vec3 trees=mix(vec3(.135,.161,.106),vec3(.63,.318,.097),.5+.71*ripple);
  float height=r.y+.126*ripple;
  float blur=.009+.172*rough;
  vec3 field=mix(water,trees,smoothstep(-.027-blur,-.024+blur,height));
  return mix(field,sky,smoothstep(.054-blur,.056+blur,height));
}
float gloveShadow(vec3 delta,vec3 light){
  float along=dot(delta,light);
  float dist=length(delta-along*light);
  return smoothstep(.0,.059,along)*(1.-smoothstep(.037,.063+.048*along,dist));
}
void main(){
  exposedSurface=0.;
  float id=floor(part+.5);
  vec3 albedo=vTint,n=normalize(vNormal);
  vec3 p=vLocal;
  vec2 uv=vUv;
  vec3 world=(eyePose*vec4(vPosition,1.)).xyz;
  if(floating>.5&&world.y<-.006)discard;
  mat3 rotate=mat3(eyePose);
  float ao=1.,wear=0.,alpha=1.;
  float rough=.49,reflectivity=.09,metal=0.;
  bool cloth=(id>=9.&&id<=11.)||(id>=15.&&id<=17.);
  if(cloth){
    clothSurface(id,n,albedo,ao,wear);
    rough=.754;reflectivity=.022;
  }else if(id==1.||id==2.){
    // Anodized aluminium, stamped stainless and fine turning marks.
    float grit=tex(31.,vec2(uv.x*.66,uv.y*1.31)).g-.5;
    float spun=sin(9136.*p.z)*(1.-smoothstep(.00016,.00074,fwidth(p.z)));
    n=surfaceNormal(vPosition,n,.008*spun+grit,.000081);
    rough=id==1.?.105:.41;
    reflectivity=id==1.?.887:.61;metal=1.;
    albedo*=1.+.064*spun+.07*grit;
  }else if(id==3.){
    // Turned discs of cork with darker lenticels and compressed seams.
    vec2 grain=vec2(uv.x*.112,p.z);
    if(p.y<-.19)grain.y=dot(p,vec3(-.428,-.823,.354));
    vec3 fleck=tex(31.,grain*vec2(13.,44.)).rgb;
    vec3 burl=tex(31.,grain*vec2(6.,14.)).rgb;
    float seam=abs(fract(grain.y*83.4+.07*fleck.g)-.5)*.01199;
    float groove=traceLine(seam,.00023,clamp(fwidth(grain.y),.00011,.003));
    float pit=smoothstep(.025,.268,.568-fleck.g);
    float grainHeight=.31*fleck.r-.47*pit-.32*groove;
    albedo*=.82+.19*burl.g+.16*fleck.r-.47*pit-.21*groove;
    n=surfaceNormal(vPosition,n,grainHeight,.0018);
    rough=.82;reflectivity=.034;
  }else if(id==4.||id==8.||id==6.){
    vec2 cord=vec2(uv.x*17.,p.z*442.);
    float twist=sin(cord.y*6.2832);
    if(id==4.)twist=sin(6.283*(cord.x+cord.y*.62))*cos(6.283*(cord.x-cord.y*.62));
    if(id==6.)twist=sin(6.283*(1.48*cord.y+sin(uv.x*12.56)*1.74));
    twist*=1.-smoothstep(.17,1.25,length(fwidth(cord)));
    albedo*=.968+.193*twist;
    n=surfaceNormal(vPosition,n,twist,.000091);
    rough=id==6.?.59:.216;
    reflectivity=id==6.?.042:.166;
  }else if(id==12.){
    vec2 grain=vec2(vUv.x*.18,vUv.y*3.);
    float fiber=tex(31.,grain*vec2(18.,.63)).r;
    albedo*=.78+.43*fiber;
    n=surfaceNormal(vPosition,n,fiber,.00046);
    reflectivity=.139;rough=.244;
  }else if(id==13.){
    // Soft PVC landing net. Analytic mesh openings retain subpixel
    // coverage instead of flickering when the hoop tilts into the lake.
    vec2 knots=uv*29.;
    vec2 grid=abs(fract(knots+.5)-.5);
    vec2 coverage=clamp(.5+(.075-grid)/max(fwidth(knots),vec2(.01)),0.,1.);
    alpha=max(coverage.x,coverage.y)*.87;
    if(alpha<.003)discard;
    if(!gl_FrontFacing)n=-n;
    float h=max(coverage.x,coverage.y)+.6*min(coverage.x,coverage.y);
    n=surfaceNormal(vPosition,n,h,.00112);
    float contact=length((p.xy+vec2(.024,.021))*vec2(1.,2.88))/max(.27,captured);
    ao*=.19+.81*smoothstep(.13,.61,contact);
    albedo*=.83+.17*cos(knots.x*9.42)*cos(knots.y*9.42);
    rough=.38;reflectivity=.119;
  }else{
    float grit=tex(31.,uv*vec2(.61,1.7)).r;
    rough=id==7.?.224:.71;
    reflectivity=id==7.?.18:.041;
    n=surfaceNormal(vPosition,n,grit,id==7.?.000065:.00021);
    albedo*=.932+grit*.133;
  }
  vec3 N=rotate*n,L=transpose(rotate)*sun,view=normalize(-vPosition);
  vec3 r=rotate*reflect(-view,n);
  float sh=visibility(world,N);
  if(!cloth){
    vec3 a=hands[0]-vPosition,b=hands[1]-vPosition;
    sh*=1.-.89*max(gloveShadow(a,L),gloveShadow(b,L));
    ao*=.49+.51*smoothstep(.003,.083,min(length(a),length(b))-.031);
  }
  vec3 direct=litAt(albedo,N,sh,world);
  vec3 reflection=environment(r,rough);
  float F=pow(1.-sat(dot(n,view)),4.);
  float spec=pow(sat(dot(sun,r)),mix(308.,16.,rough));
  vec3 warm=mix(vec3(1.,.924,.785),vec3(1.038,.81,.569),lowSun());
  vec3 mirror=mix(reflection,albedo*(.085+reflection*1.14),metal);
  float edge=cloth?.073:.312;
  vec3 c=mix(direct,mirror,reflectivity+(1.-reflectivity)*edge*F);
  c+=warm*spec*sh*mix(.094,1.37,1.-rough)*(cloth?.21*wear:1.);
  c*=ao;
  if(immersion>.0&&(id==12.||id==13.)){
    float dip=immersion*(1.-smoothstep(-.023,.014,world.y));
    if(world.y<-.058&&immersion>.749)discard;
    c=mix(c,.21*c+vec3(.103,.239,.28),dip);
    if(id==13.)alpha*=1.-dip*.84;
  }
  c/=1.+.84*max(vec3(0.),c-.88);
  lampSide=N;
  gl_FragColor=vec4(climateLit(c,world),alpha);
}`;
const V=T.Vector3,Q=T.Quaternion,M=T.Matrix4;
const {sin,cos,abs,max,min}=Math;

const xAxis=new V(1,0,0),one=new V(1,1,1),hanging=new V(0,-1,0);
const neck=new V(...netNeck),netGrip=new V(...netAxis);
const gripScale=.652,gripSize=new V(gripScale,gripScale,gripScale);
const netRotation=new Q().setFromRotationMatrix((()=>{
  const x=netGrip.clone().negate(),z=x.clone().cross(new V(-1,.43,.06)).normalize();
  return new M().makeBasis(x,z.clone().cross(x),z)
})()).multiply(new Q().setFromAxisAngle(xAxis,-1.89));
export function smooth(a,b,t){
  const x=clamp((t-a)/(b-a));return x*x*(3-2*x)
}
export const scoop=.126;
export function risen(f){
  return f.phase==='lifting'?smooth(.07,liftTime*.91,f.age):
    f.phase==='landed'?1:f.phase==='release'?1-smooth(.0,releaseTime*.81,f.age):0
}
function model(scene,geometry,paint){
  const mesh=new T.Mesh(geometry,paint);
  mesh.frustumCulled=false;scene.add(mesh);
  return mesh
}
function pivot(matrix,x,y,z){
  const e=matrix.elements;
  e[12]=x-x*e[0]-y*e[4]-z*e[8];
  e[13]=y-x*e[1]-y*e[5]-z*e[9];
  e[14]=z-x*e[2]-y*e[6]-z*e[10];
  return matrix
}

// Camera-relative distances allow millimetre-scale surfaces and line
// guides to stay stable even on the far side of Picnic Point.
export class RodRig{
  constructor(scene,light,swatch){
    this.scene=scene;
    this.rig=Array.from({length:6},()=>new M());
    this.joints=Array.from({length:4},()=>new M());
    this.hands=[new V(),new V()];
    this.solver=new Paddler();
    this.curve=new T.Vector2();
    this.rings=Array.from({length:guides.length+2},()=>new V());
    this.tip=this.rings[guides.length+1];
    this.eye=new M();this.shaft=new M();this.ferrule=new V();this.bail=new M();
    this.waterPoint=new V();
    this.shaftPose=new Q();this.shaftDir=new V();this.shaftPivot=new V();
    const u={
      ...light.u,rig:{value:this.rig},joints:{value:this.joints},
      curve:{value:this.curve},hands:{value:this.hands},eyePose:{value:this.eye},
      shaft:{value:this.shaft},bail:{value:this.bail},shaftTravel:{value:0},immersion:{value:0},floating:{value:0},captured:{value:.4},dressed:{value:0},swatch:{value:swatch||clothSwatch()}
    };
    this.paint=material(u,vertex,fragment);
    this.cord=material(u,vertex,fragment,{transparent:true,depthWrite:false,forceSinglePass:true});
    this.rod=model(scene,rodGeometry(),this.paint);
    this.rod.name='Seven-foot spinning rod';
    this.lure=model(scene,lureGeometry('blade'),this.paint);this.lureId='blade';
    this.arms=new CharacterLimbs(light,'arms');scene.add(this.arms.mesh);
    this.net=new T.Group();scene.add(this.net);this.net.visible=false;
    this.pointer=new V();this.grip=new V();this.pose=new Q();this.knob=new V();this.twist=new Q();
    this.fist={position:new V(),quaternion:new Q()};
    this.axes=new T.Euler();this.axis=new V();this.lureEye=new V();
    this.crank=new V();this.carrier=new Q();this.pull=0;this.press=0
  }
  hand(side,center,q){
    const id=side>0?1:0;
    this.hands[id].copy(center);
    const fist=this.fist;
    fist.position.set(-.29*side,0,0).applyQuaternion(q).add(center);
    fist.quaternion.copy(q);
    this.rig[4+id].compose(fist.position,q,one);
    this.solver.fit(fist);
    for(let j=2*id;j<2*id+2;j++)this.joints[j].copy(this.solver.joints[j]);
    this.arms.sleeve(side,this.joints,this.rig[4+id])
  }
  wear(id){if(this.arms.wear(id))this.paint.uniforms.dressed.value=this.cord.uniforms.dressed.value=1}
  landing(f,cam,t,viewportHeight,h){
    this.net.visible=t>.002;
    if(!this.net.visible)return;
    if(!this.rim){
      const kit=netGeometry();
      this.rim=model(this.net,kit.rim,this.paint);
      this.bag=model(this.net,kit.bag,this.cord)
    }
    const a=cam.aspect,small=clamp((.94-a)*2);
    const length=f.fish.mm*.001;
    // Keep the largest muskies inside the rim when they bend the tail
    // towards the viewer. Only the hoop extends. The grip stays fixed.
    const width=clamp(max(.319+.698*length,1.068*length),.399,1.28);
    // A long northern turns slightly in the hoop. A smaller perch is
    // brought closer, keeping its size against the frame and hand.
    const long=smooth(.639,.938,length);
    const d=max(.324+length*.324,width/((1.79-.12*long)*h*a),width/(2.07*h));
    const drift=this.reduced?0:sin(f.clock*1.68)*.006;
    const angle=-.373+.091*small-(1-t)*.886;
    // Leave room for the measured length and release button on a
    // landscape phone, where the controls occupy more of the frame.
    const rise=clamp(154/viewportHeight-.251,0,.284);
    this.net.rotation.set(angle,.064*cos(f.clock*.88)*(this.reduced?0:1),.089+.248*small+drift,'YXZ');
    this.net.scale.setScalar(width);
    this.net.position.set(-.015+.072*(1-t)+.018*small+.033*long,
      d*h*(.08+.062*small+rise)+drift-d*h*1.43*(1-t),-d-.66*(1-t));
    // Dip the actual hoop under the fish at its lake coordinates.
    // Blend to the presentation pose only after it enters the bag.
    const dip=smooth(0,scoop,t)*(1-smooth(.196,.943,t));
    if(dip>0&&f.lane){
      const p=f.point(this.waterPoint);
      p.x-=f.lane.v*length*.392;p.z+=f.lane.u*length*.392;p.y=.115*width;
      this.net.position.lerp(p.applyMatrix4(cam.matrixWorldInverse),dip)
    }
    this.net.updateMatrix();
    this.paint.uniforms.immersion.value=1-smooth(.183,.393,t);
    this.paint.uniforms.captured.value=length/width;
    this.reachNet(a,h,t)
  }
  reachNet(aspect,h,t){
    // Especially on a phone, a wide net must be held further away to
    // fit a large catch. Extend the shaft, keeping the grip diameter
    // constant and both upper arms safely outside the camera frustum.
    const root=this.ferrule.copy(neck).applyMatrix4(this.net.matrix);
    const start=this.axis.copy(netGrip).applyQuaternion(this.net.quaternion);
    const grip=this.crank.copy(root).addScaledVector(start,gripScale*netGripDistance);
    const reach=smooth(.466,.818,-grip.z);
    const target=this.shaftPivot.set(-min(.213,.362*h*aspect),-.264-.31*(1-t),-.546);
    grip.lerp(target,reach);
    const shaftLength=grip.distanceTo(root);
    this.shaftDir.subVectors(grip,root).normalize();
    if(shaftLength<gripScale*netGripDistance){
      grip.copy(root).addScaledVector(this.shaftDir,gripScale*netGripDistance)
    }
    this.paint.uniforms.shaftTravel.value=max(0,shaftLength/gripScale-netGripDistance);
    this.shaftPose.setFromUnitVectors(start,this.shaftDir).multiply(this.net.quaternion);
    this.carrier.copy(this.shaftPose).multiply(netRotation);
    this.shaftPivot.copy(neck).multiplyScalar(-gripScale).applyQuaternion(this.shaftPose).add(root);
    this.shaft.compose(this.shaftPivot,this.shaftPose,gripSize)
  }
  flex(target,d,h){
    const t=clamp((d-.154)/(tip-.154));
    const side=t*t*(.37+.63*t),slope=t*(.74+1.89*t)/1.68;
    const advance=.432*this.curve.lengthSq()*t*t*t;
    return target.set(this.curve.x*side,this.curve.y*side-h,
      -d+advance-slope*this.curve.y*h).applyMatrix4(this.rig[0])
  }
  wind(angle,f){
    const r=this.rig;
    const spin=angle*5.24;
    pivot(r[1].makeRotationZ(spin),0,reelY,0).premultiply(r[0]);
    // The bail clears the spool lip on a cast. It closes when the
    // lure lands. The oscillating spool itself turns as the drag slips.
    const open=f.phase==='charging'?smooth(.028,.168,f.age):
      f.phase==='flight'?smooth(.028,.168,f.age+f.drawTime):
      f.phase==='retrieve'?1-smooth(.0,.148,f.age):0;
    pivot(this.bail.makeRotationX(open*1.79),0,reelY,-.111).premultiply(r[1]);
    const feed=.0048*cos(angle*2);
    pivot(r[2].makeRotationZ(f.payout/.0297),0,reelY,0);
    r[2].elements[14]+=feed;r[2].premultiply(r[0]);
    pivot(r[3].makeRotationX(angle),0,reelY,crankZ).premultiply(r[0]);
    this.knob.set(...knob);this.knob.y+=crankRadius;
    this.knob.applyMatrix4(r[3]);
    this.rings[0].set(.0297,reelY,-.108+feed).applyMatrix4(r[1]);
    this.rings[1].set(.04,reelY+.013,-.131).applyMatrix4(this.bail);
    this.axis.set(.036,reelY,-.136+feed).applyMatrix4(r[1]);
    this.rings[1].lerp(this.axis,smooth(.0,.56,open));
    for(let i=0;i<guides.length;i++)this.flex(this.rings[i+2],guides[i][0],guides[i][1])
  }
  update(f,cam,reduced=false,viewportHeight=800,zoom=1){
    this.eye.copy(cam.matrixWorld);this.arms.place.copy(cam.matrixWorld);
    this.reduced=reduced;
    const t=risen(f),age=f.age;
    const out=smooth(.045,.56,t);
    const winding=f.phase==='charging',casting=f.phase==='flight';
    // Carry the wrist through release. A quick tap has a short wind-up
    // of its own, while a full-power cast starts at the held posture.
    const load=winding?loadRod(age,f.power):casting?
      mix(f.backswing,.437+.496*f.force,smooth(0,.105,age))*(1-smooth(.105,.291,age)):0;
    const flick=casting?sin(clamp((age-.171)/.269)*Math.PI):0;
    const rebound=casting?sin(clamp((age-.36)/.337)*Math.PI):0;
    const pulse=f.hooked?clamp(f.tension):0;
    const dip=f.aiming&&!f.lane?.133:0;
    const snap=f.phase==='strike'?.134*(f.tension-.39):0;
    const crank=.71+f.spool*TAU;
    const factor=reduced?.26:1;
    const idle=sin(1.31*f.clock)*.009+.0051*sin(2.47*f.clock);
    // Fit the net to the original field of view. Optical zoom should
    // magnify the fish without moving the angler's arms away.
    const a=cam.aspect,h=Math.tan(cam.fov*RAD*.5)*zoom,narrow=clamp((1.09-a)*1.48);
    const depth=.562-.143*load*factor+.091*narrow+.039*flick*factor;
    // Lead a close fish past the reel before dipping the net. On a
    // narrow screen, lowering the grip clears more of the water.
    const close=(f.hooked||f.phase==='lifting')?
      (1-smooth(3.25,7.35,f.distance))*(1-out)*factor:0;
    const x=min(depth*h*a*(.486+.048*narrow),.314)+.043*(1-narrow)*close;
    const y=-.118-.054*narrow-(.018+.094*narrow)*close;
    const pickup=f.pickup?smooth(0,.612,f.clock-f.pickup.time):1;
    const lift=sin(pickup*Math.PI)*.123;
    const kick=(f.kick*(f.hooked?.225:.099)+lift)*factor;
    const side=f.side/max(2.1,f.distance);
    // Casting, cranking and a loaded rod have different wrist angles.
    // Restraint in the vertical motion keeps the horizon readable.
    const tilt=clamp((cam.matrixWorld.elements[9]-.181)*.776,0,.291);
    let pitch=.344-.041*f.pull-dip+kick+.191*pulse+tilt;
    pitch+=factor*(idle+.87*load-.25*flick+.056*rebound-snap);
    const yaw=.103-.068*narrow+factor*(.046*load+.008*sin(f.clock*.921))-.21*side;
    const roll=-.159+.062*load+.033*factor*f.pull*sin(crank);
    this.grip.set(x+.72*out+.042*load*factor,
      y-.62*out+factor*(.12*load+.018*pulse+.007*f.pull*cos(crank)+idle*.94),-depth);
    this.pose.setFromEuler(this.axes.set(pitch-.61*out,yaw-.98*out,roll,'YXZ'));
    this.rig[0].compose(this.grip,this.pose,one);
    const bend=.025+.045*f.tension+.36*pulse+.195*(f.phase==='strike'?f.tension:0);
    const jitter=sin(f.clock*15.6)*f.kick*.046+sin(f.clock*24)*.022*pulse;
    // A jig comes to rest, briefly lifting the loaded tip. The small
    // recoil belongs to the blank, not the wrist or the whole view.
    const elapsed=f.clock-f.bottomAt;
    const tap=f.phase==='retrieve'&&elapsed<.39?
      .073*sin(elapsed*23.8)*Math.exp(-elapsed*9.7):0;
    this.curve.set(.091*side+.023*factor*jitter,
      -bend+factor*(.183*flick-.101*rebound-.064*load+jitter+tap));
    this.landing(f,cam,t,viewportHeight,h);
    this.wind(crank,f);
    this.hand(1,this.grip,this.twist.copy(this.pose).multiply(gripA));
    this.twist.copy(this.pose).multiply(this.fist.quaternion.setFromAxisAngle(xAxis,.224+.247*sin(crank)));
    if(this.net.visible){
      // Move the left glove off the crank before dipping the net.
      const grasp=smooth(.008,.294,t);
      this.twist.slerp(this.carrier,grasp);
      this.knob.lerp(this.crank,grasp);
      this.knob.y-=.28*sin(grasp*Math.PI)
    }
    this.hand(-1,this.knob,this.twist);
    this.lurePose(f,cam,load,pickup)
  }
  lurePose(f,cam,load,pickup){
    if(this.lureId!==f.lure.id){
      this.lureId=f.lure.id;
      this.lure.geometry.dispose();this.lure.geometry=lureGeometry(this.lureId)
    }
    const cast=f.phase==='flight';
    const sway=this.reduced?0:sin(3.31*f.clock)*.045;
    const end=this.lureEye.copy(this.tip);
    // Gravity in the visitor's frame, including a kayak's roll.
    const e=cam.matrixWorld.elements,hang=.683-.185*load;
    end.x+=sway-.019-hang*e[1];
    end.y-=hang*e[5];end.z+=.031+.171*load-hang*e[9];
    if(!f.aiming){
      const p=f.point(this.pointer);
      if(f.floating)p.y+=.014+.006*sin(f.clock*6.1)+.019*f.kick;
      p.applyMatrix4(cam.matrixWorldInverse);
      end.lerp(p,cast?smooth(.137,.248,f.age):1)
    }else if(pickup<1){
      // Lift the lure clear of the dock lip before swinging it back.
      const p=this.pointer.copy(end).applyMatrix4(cam.matrixWorld);
      const across=smooth(.228,1,pickup);
      end.set(mix(f.pickup.x,p.x,across),
        mix(.013,p.y,smooth(.0,.62,pickup))+.116*sin(pickup*Math.PI),
        mix(f.pickup.z,p.z,across)).applyMatrix4(cam.matrixWorldInverse)
    }
    this.paint.uniforms.floating.value=f.floating?1:0;
    this.lure.visible=f.aiming||cast||f.floating;
    if(this.lure.visible){
      this.lure.position.copy(end);
      if(f.floating){
        const slope=-.233+.147*sin(f.clock*7.8)-.10*f.kick;
        const {u,v}=f.lane;
        this.axis.set(u,slope,v).normalize();
        this.lure.quaternion.copy(cam.quaternion).invert()
          .multiply(this.twist.setFromUnitVectors(hanging,this.axis));
        this.lure.rotateY(.172*sin(f.clock*4.2))
      }else{
        this.lure.rotation.set(cast?-.87*sin(f.flight*Math.PI):.096+cam.matrixWorld.elements[9],
          .4+.67*sin(f.clock*1.44),sway*2.07)
      }
      this.lure.scale.setScalar(mix(1.08,1.66,cast?f.flight:0))
    }
  }
}
