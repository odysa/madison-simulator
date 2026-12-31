import * as T from 'three';
import {material} from './light.js';
import {waveMotion} from './ripples.js';
import {random,TAU,clamp} from './geo.js';
import {risen,scoop} from './fishing-rod.js';

const filamentVertex=`
attribute vec3 before,after;
attribute float signSide;
uniform mat4 eyePose;
uniform vec2 screenSize;
varying float side,height,glint,farEnd;
void main(){
  vec4 a=projectionMatrix*vec4(before,1.);
  vec4 b=projectionMatrix*vec4(after,1.);
  vec4 p=projectionMatrix*vec4(position,1.);
  vec2 axis=(b.xy/max(.02,b.w)-a.xy/max(.02,a.w))*screenSize;
  axis/=max(.001,length(axis));
  side=signSide;
  float breadth=mix(1.12,.807,smoothstep(.74,5.,-position.z));
  p.xy+=vec2(-axis.y,axis.x)*breadth*2.*signSide*p.w/screenSize;
  height=(eyePose*vec4(position,1.)).y;
  farEnd=smoothstep(1.2,9.,-position.z);
  glint=.54+.32*axis.x+.13*axis.y;
  gl_Position=p;
}`;
const filamentFragment=`
varying float side,height,glint,farEnd;
void main(){
  float line=(1.-smoothstep(.096,.99,abs(side)))*smoothstep(-.008,.023,height);
  if(line<.005)discard;
  vec3 tint=mix(vec3(.159,.207,.205),vec3(.945,.986,.919),smoothstep(-.37,.43,side+glint-.49));
  gl_FragColor=vec4(tint,line*(.79-.27*farEnd));
}`;

// Real line thickness is subpixel. A narrow screen-space ribbon keeps
// even coverage, clipped where the monofilament enters the water.
export class Filament{
  constructor(scene,rod){
    this.rod=rod;
    this.points=Array.from({length:rod.rings.length+34},()=>new T.Vector3());
    const n=this.points.length,geo=new T.BufferGeometry();
    this.paint=material({eyePose:{value:rod.eye},screenSize:{value:new T.Vector2()}},
      filamentVertex,filamentFragment,{transparent:true,depthWrite:false,forceSinglePass:true});
    const index=[],sides=[];
    for(let i=0;i<n;i++){
      sides.push(-1,1);
      if(i>0){const k=i*2;index.push(k-2,k-1,k+1,k-2,k+1,k)}
    }
    geo.setIndex(index);
    geo.setAttribute('signSide',new T.Float32BufferAttribute(sides,1));
    const attribute=name=>{
      const attr=new T.BufferAttribute(new Float32Array(n*6),3);
      attr.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,attr);
      return attr
    };
    this.position=attribute('position');this.before=attribute('before');this.after=attribute('after');
    this.mesh=new T.Mesh(geo,this.paint);this.mesh.frustumCulled=false;
    this.mesh.renderOrder=2;scene.add(this.mesh)
  }
  update(f,width,height,reduced){
    this.mesh.visible=risen(f)<=scoop;
    if(!this.mesh.visible)return;
    const {rings,tip,lureEye}=this.rod,P=this.points;
    const n=rings.length;
    this.paint.uniforms.screenSize.value.set(width,height);
    for(let i=0;i<n;i++)P[i].copy(rings[i]);
    const length=tip.distanceTo(lureEye);
    const slack=1-.913*clamp(f.tension);
    const taut=f.hooked||f.phase==='strike';
    const sag=f.aiming?0:Math.min(1.56,length*(taut?.023:.052))*slack;
    const breeze=(reduced?0:.058*Math.sin(f.clock*1.96))+Math.min(.26,length*.013);
    for(let i=n;i<P.length;i++){
      const t=(i-n+1)/(P.length-n),weight=4*t*(1-t);
      P[i].lerpVectors(tip,lureEye,t);
      P[i].x+=breeze*slack*weight*(f.aiming?.24:1);P[i].y-=sag*weight
    }
    const set=(attr,i,p)=>{
      attr.setXYZ(2*i,p.x,p.y,p.z);
      attr.setXYZ(2*i+1,p.x,p.y,p.z)
    };
    for(let i=0;i<P.length;i++){
      set(this.position,i,P[i]);
      set(this.before,i,P[i-1]||P[i]);
      set(this.after,i,P[i+1]||P[i])
    }
    this.position.needsUpdate=this.before.needsUpdate=this.after.needsUpdate=true
  }
}
const markCount=10;
const splashVertex=`
uniform float time,clock,pxScale;
uniform vec4 mirrorCenter,mirrorAxis;
uniform vec4 mark[${markCount}];
attribute vec4 spray;
attribute float slot;
varying vec2 q;
varying float age,power,splash,variation;
${waveMotion}
vec2 reflectInLake(vec3 p){
  float height=max(p.y,0.);
  return mix(p.xz,cameraPosition.xz,height/(max(.1,cameraPosition.y)+height));
}
void main(){
  // Project the head and tail of a breaching fish onto the lake plane.
  // This moving patch lies below the spray and follows the same ripples.
  if(slot<-.5){
    float lengthM=mirrorAxis.w;
    if(lengthM<.001){gl_Position=vec4(-2.,-2.,0.,1.);return;}
    vec2 head=reflectInLake(mirrorCenter.xyz-mirrorAxis.xyz);
    vec2 tail=reflectInLake(mirrorCenter.xyz+mirrorAxis.xyz);
    vec2 chord=tail-head;
    vec2 across=vec2(-chord.y,chord.x)/max(.001,length(chord));
    q=position.xy;splash=-1.;variation=0.;age=clock;
    float h=mirrorCenter.y+mirrorAxis.y*1.21*q.x;
    float width=lengthM*.288+.029+.16*max(h,0.);
    vec2 at=.5*(head+tail)+.653*chord*q.x+width*across*q.y;
    float d=length(at-cameraPosition.xz);
    power=smoothstep(-.107*lengthM,.15*lengthM,h)*(1.-smoothstep(8.,16.,d));
    vec3 world=vec3(at.x,gravityWave(at,d).z+.007+.00026*d,at.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    return;
  }
  vec4 m=mark[int(slot+.5)];
  age=clock-m.z;power=m.w;variation=spray.w;
  q=position.xy;
  splash=spray.z;
  if(power<.001||age<.0||age>2.31){
    gl_Position=vec4(-2.,-2.,0.,1.);return;
  }
  vec3 p=vec3(m.x,0.,m.y);
  if(splash<.01){
    float width=.289+.164*power+.81*age;
    p.xz+=q*width;
    q*=width;
    float d=length(cameraPosition.xz-p.xz);
    p.y=gravityWave(p.xz,d).z+.009+.00026*d;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }else{
    float t=age-.024*spray.w;
    float speed=power*(1.46+1.97*spray.z);
    float y=t*(speed-4.905*t);
    if(t<0.||y<0.||power<.32){
      gl_Position=vec4(-2.,-2.,0.,1.);return;
    }
    p.y+=y;
    p.xz+=t*power*(1.32-.64*spray.z)*spray.xy;
    vec4 eye=viewMatrix*vec4(p,1.);
    float width=.003+.006*variation+.827*(-eye.z)*pxScale;
    float trail=1.+.636*abs(speed-9.81*t);
    eye.xy+=vec2(width*(q.x+.31*spray.x*q.y),width*trail*q.y);
    gl_Position=projectionMatrix*eye;
  }
}`;
const splashFragment=`
varying vec2 q;
varying float age,power,splash,variation;
void main(){
  vec3 light=vec3(.853,.921,.929),dark=vec3(.098,.225,.244);
  if(splash<-.5){
    // A rough water surface resolves broken strips of the underside,
    // becoming diffuse as the fish rises away from its reflection.
    float chop=sin(11.*q.x+6.*q.y+age*7.)*cos(21.*q.y-5.*age-5.*q.x);
    float noise=sin(43.*q.x+28.*q.y-age*6.)*cos(36.*q.y+4.*age);
    vec2 p=q+vec2(.082*chop,.14*chop+.077*noise);
    float edge=length((p+vec2(.058,0.))*vec2(1.23,1.94));
    float ghost=(1.-smoothstep(.48,1.27,edge))*(.54+.284*chop+.217*noise);
    float belly=smoothstep(.014,.34,-p.y+.185*chop);
    vec3 tint=mix(vec3(.086,.121,.093),vec3(.433,.438,.342),.68*belly);
    gl_FragColor=vec4(tint,.714*ghost*power);return;
  }
  if(splash>.01){
    float bubble=1.-smoothstep(.21,1.,dot(q,q));
    vec3 tint=mix(light,vec3(1.,.973,.881),variation);
    gl_FragColor=vec4(tint,bubble*(.56+.44*variation));return;
  }
  float d=length(q);
  float chop=sin(q.x*15.-age*4.)*cos(q.y*24.-age*2.3);
  float wake=sin(q.x*26.+q.y*39.+age*3.7)*cos(q.x*13.-q.y*11.-age*3.23);
  float noise=sin(q.x*53.-q.y*44.+age*4.4)*cos(q.y*56.+age*3.);
  float a=d-.803*age-.051+.024*chop+.012*wake+.007*noise;
  float pixel=clamp(fwidth(d),.008,.16);
  float phase=52.*a;
  float envelope=exp(-10.7*abs(a));
  float crest=cos(phase)*mix(.91,.11,smoothstep(.05,.159,pixel))+.169;
  float splashPad=1.-smoothstep(.02,.15+.2*age,d);
  float dust=pow(.5+.5*sin(q.x*134.+q.y*81.+chop*4.),3.);
  float foam=splashPad*(1.-smoothstep(.05,.54,age))*(.56+.68*dust);
  // Successive waves lift patches of reflected sky. Break up the
  // outer arcs, where the lake's own chop absorbs the disturbance.
  float patches=smoothstep(-.328,.532,wake+.46*chop+.27*noise);
  float ring=envelope*abs(crest)*(.165+.724*patches);
  float alpha=(ring+foam)*power*(1.-smoothstep(.16,1.819,age));
  vec3 c=mix(dark,light,smoothstep(-.07,.17,crest+foam*2.3));
  if(alpha<.018)discard;
  gl_FragColor=vec4(c,min(.892,alpha));
}`;

// A small ring buffer of disturbances uses the lake's gravity-wave phase.
// Wrinkles and ballistic drops share one draw. No persistent particles.
function marks(){
  const positions=[],slots=[],spray=[],index=[];
  function point(i,x,y,a,b,c,d){
    positions.push(x,y,0);slots.push(i);spray.push(a,b,c,d)
  }
  function grid(i,n,a,b,c,d){
    const start=slots.length;
    for(let k=0;k<=n;k++)for(let j=0;j<=n;j++){
      point(i,2*j/n-1,2*k/n-1,a,b,c,d);
      if(j&&k){
        const t=start+k*(n+1)+j;
        index.push(t-n-2,t-1,t,t-n-2,t,t-n-1)
      }
    }
  }
  grid(-1,8,0,0,-1,0);
  const rng=random(318215);
  for(let i=0;i<markCount;i++){
    grid(i,9,0,0,0,0);
    for(let j=0;j<33;j++){
      const a=rng()*TAU;
      grid(i,1,Math.cos(a),Math.sin(a),.05+.94*rng(),rng())
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('slot',new T.Float32BufferAttribute(slots,1));
  g.setAttribute('spray',new T.Float32BufferAttribute(spray,4));
  g.setIndex(index);
  return g
}
export class FishingWake{
  constructor(group,light,catchModel){
    this.catch=catchModel;this.group=group;
    this.marks=Array.from({length:markCount},()=>new T.Vector4(0,0,-4,0));
    this.center=new T.Vector4();this.axis=new T.Vector4();
    this.u={time:light.u.time,mirrorCenter:{value:this.center},mirrorAxis:{value:this.axis},
      clock:{value:0},pxScale:{value:.001},mark:{value:this.marks}};
    this.paint=material(this.u,splashVertex,splashFragment,
      {transparent:true,depthWrite:false,forceSinglePass:true});
    this.mesh=new T.Mesh(marks(),this.paint);
    this.mesh.renderOrder=57;this.mesh.frustumCulled=false;group.add(this.mesh);
    this.point=new T.Vector3();
    this.clear()
  }
  clear(){
    for(const p of this.marks)p.w=0;
    this.axis.w=0;this.mesh.visible=false;this.last=-10;this.next=0;this.trail=0;this.returned=false
  }
  disturb(f,force,side=0,along=0){
    if(!f.lane)return;
    const {u,v}=f.lane;
    const p=f.point(this.point);
    this.marks[this.next].set(p.x-v*side+u*along,p.z+u*side+v*along,f.clock,force);
    this.last=f.clock;this.next=(this.next+1)%this.marks.length
  }
  event(event,f,reduced){
    const force={
      splash:.728,pop:.38,strike:.632,hook:.776,run:.549,
      miss:.32,lifting:.683,returned:.58
    }[event];
    if(force&&f.depth<1.97)this.disturb(f,reduced?.291:force);
    if(event==='release')this.returned=false;
    if(event==='lifting')this.scooped=false
  }
  update(f,height,reduced){
    const time=f.clock;
    this.u.clock.value=time;this.u.pxScale.value=1/height;
    if(!reduced&&time>=this.trail){
      this.trail=time+.258+.047*Math.cos(time*17.14);
      if(f.phase==='retrieve'&&f.velocity>.36&&f.depth<.28){
        this.disturb(f,.218-.36*f.depth)
      }else if(f.hooked&&f.depth<.23){
        const spray=f.crest>.23?.263:.0;
        this.disturb(f,.27+.218*f.energy+spray,
          .096*Math.sin(time*6.1)+.000179*f.fish.mm*f.crest)
      }else if(f.phase==='lifting'&&risen(f)>scoop&&!this.scooped){
        this.disturb(f,.497,.227);this.scooped=true
      }else if(f.phase==='release'&&f.age>1.09&&!this.returned){
        this.disturb(f,.851);this.returned=true
      }else if(f.phase==='retrieve'&&f.chase>.75&&time-this.last>.68&&f.depth<.92){
        this.disturb(f,.279,.31,.55)
      }else if(f.phase==='ready'&&f.water?.school>.696&&f.profile.reach>.575&&time-this.last>3.47){
        // A few small, offset dimples mark feeding baitfish. Keep to
        // the unobstructed strip on the shore side of the cast marker.
        const drift=.266*Math.cos(time);
        this.disturb(f,.264,drift,-.68);
        this.disturb(f,.187,-drift-.097,-1.44);
        if(f.water.school>.847)this.disturb(f,.331,-drift,-.21)
      }
    }
    const fish=this.catch?.model;
    this.axis.w=0;
    if(fish?.visible&&fish.parent===this.group){
      const length=fish.scale.x;
      const axis=this.point.set(.407*length,0,0).applyQuaternion(fish.quaternion);
      if(fish.position.y+Math.abs(axis.y)>-.107*length){
        this.center.copy(fish.position);
        this.axis.set(axis.x,axis.y,axis.z,length)
      }
    }
    this.mesh.visible=this.axis.w>0||time-this.last<2.31
  }
}
