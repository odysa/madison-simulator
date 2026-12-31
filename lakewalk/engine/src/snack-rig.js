import * as T from 'three';
import {clip,ease,mix} from './snack-geometry.js';
import {SnackArms} from './snack-hand.js';
const {cos,sin,PI,max,min}=Math;

// The grip, rim and bite point are physical landmarks. The tasting arc
// ends just below the lens at the lips, never at the optical centre.
// Rows give rest position in metres, followed by pitch, yaw and roll.
const holds={
  cup:[.132,-.116,-.368,.166,-.134,.021],
  mug:[.081,-.113,-.342,.296,-.227,-.017],
  cone:[.142,-.127,-.349,-.043,-.097,.181],
  wrap:[.129,-.146,-.377,-.161,-.096,.348],
  bun:[.117,-.118,-.342,-.039,-.232,-.026],
  pair:[.146,-.133,-.326,-.156,-.117,.421],
  spoon:[.126,-.152,-.327,.033,-.208,.855],
  soup:[.126,-.126,-.303,-1.156,-.174,1.097],
  sundae:[.126,-.145,-.319,-.606,-.134,.967],
  slice:[.144,-.139,-.368,-.453,-.141,.872]
};
const raised={
  cup:[.719,.021,.014],mug:[.611,-.089,.022],cone:[.561,.274,1.113],
  wrap:[.492,.467,1.388],bun:[.299,-.173,.061],pair:[.472,.529,1.392],
  spoon:[.476,.517,1.421],soup:[-.97,.465,1.421],sundae:[-.117,.494,1.42],slice:[.181,.548,1.817]
};

const one=new T.Vector3(1,1,1);
const point=new T.Vector3(),center=new T.Vector3(),rim=new T.Vector3(),up=new T.Vector3();
const target=new T.Vector3();
const euler=new T.Euler(),half=new T.Quaternion(),route=new T.Quaternion(),turn=new T.Quaternion();
function orient(q,x,y,z){return q.setFromEuler(euler.set(x,y,z,'YXZ'))}

// The bite point retreats with the exposed surface. Hold the same
// starting contact through a gesture so the wrist never jumps when
// the next portion appears below the edge of the view.
function notchAt(cut,info,spec,count){
  cut.set(0,0,0,1);
  if(count===0)return;
  if(spec.pose==='bun')cut.set(-.627,0,.779,.048-.0141*count);
  if(info.kind==='brat')cut.set(0,1,0,.111-.0251*count);
  if(info.flavor==='samosa')cut.set(0,1,0,.064)
}
function contactAt(rim,info,spec,remaining,cut){
  if(spec.lip)return rim.set(0,spec.lip[0]*.001,spec.lip[1]*.001);
  rim.fromArray(spec.tips?.[remaining-1]||spec.tip).multiplyScalar(.001);
  const taken=info.portions-remaining;
  if(!taken)return rim;
  if(info.kind==='cone')rim.y-=.01463;
  if(info.kind==='corn'){
    rim.y-=.0243*taken;rim.z=.01811;rim.x=.00527
  }
  if(cut.w<.5){
    // Match the notch in the portion shader, with the same rounded
    // compression profile at the selected tooth mark.
    const {x,y,z,w}=cut;
    const lateral=y>.5?rim.x:z*rim.x-x*rim.z;
    const edge=w+(y>.5?6:14)*lateral*lateral+.00156*sin(533*lateral)+.00081*cos(841*lateral+1.21);
    const distance=max(0,rim.x*x+rim.y*y+rim.z*z-edge)*.969;
    rim.x-=x*distance;rim.y-=y*distance;rim.z-=z*distance
  }
  return rim
}

export class SnackRig{
  constructor(){
    this.poses=Array.from({length:4},()=>new T.Matrix4());
    this.arms=new SnackArms();
    this.camera=new T.PerspectiveCamera(64,1,.014,3.);
    this.orientation=new T.Quaternion();this.anchor=new T.Vector3();
    this.sidePosition=new T.Vector3();this.sideOrientation=new T.Quaternion();
    this.bite=new T.Vector3();this.tilt=new T.Vector2();this.floating=new T.Vector3();this.cut=new T.Vector4(0,0,0,1);
    this.level=0;this.portions=1;this.life=0;this.age=0;this.duration=0;
    this.lift=0;this.final=false;this.crumb=0
  }
  select(info,spec,remaining){
    this.info=info;this.spec=spec;this.life=0;this.age=0;this.duration=0;
    this.portions=this.remaining=remaining;this.presented=false;this.loaded=true;
    this.level=1-remaining/info.portions;this.lift=0;this.final=false;this.crumb=0
  }
  get busy(){return this.duration>0}
  taste(last,reduced){
    if(!this.info||this.duration)return false;
    this.age=0;this.final=last||this.remaining===1;
    this.duration=reduced?.46:this.spec.lip?1.688:
      this.spec.side&&!this.final?2.134:this.spec.pose==='spoon'?1.558:1.387;
    return true
  }
  tick(delta,frozen){
    const step=frozen?0:max(0,min(.48,delta||0));
    this.life+=step;
    if(!this.duration)return true;
    this.age+=step;
    if(this.age<this.duration)return true;
    this.age=this.duration=0;
    if(this.final)return false;
    this.portions=this.remaining=max(1,this.remaining-1);
    this.level=1-this.remaining/this.info.portions;
    return true
  }
  hand(side,hinge,q,spec,dip=0){
    center.fromArray(spec.center).multiplyScalar(.001).applyQuaternion(q).add(hinge);
    if(side<0&&spec.kind==='boat')orient(half,0,-1.473,PI);
    else if(spec.pose==='slice')orient(half,1.571,0,PI);
    else{
      const angle=spec.pose==='spoon'&&this.info.flavor==='soup'?-1.15:
        spec.pose==='spoon'&&this.info.kind==='cream'?-.38:
        spec.pose==='mug'?.821:spec.pose==='bun'?.739:
        spec.pose==='wrap'||spec.pose==='pair'||spec.pose==='cone'?.855:.603;
      // The wrist pronates as the fingers dip the utensil. Keeping the
      // initial roll would put the forearm directly through the plate.
      orient(half,0,mix(angle,-.453,dip)*side,-side*PI*.5)
    }
    half.premultiply(q);
    this.arms.pose(this.poses[side<0?2:1],side,center,half,spec.hand)
  }
  // Pick the next piece up at the serving dish. Its rim and the end of
  // the utensil share the same local frame at the bottom of the arc.
  replenish(dip,soup){
    const {sidePosition:side,sideOrientation:rotation,orientation:q,spec,info}=this;
    const tender=spec.pose==='pair';
    const dessert=info.kind==='cream';
    const dumpling=info.flavor==='momo'||info.flavor==='vegetable';
    const plate=spec.side.kind==='boat';
    if(tender){
      orient(route,.221,.232,1.982);
      target.set(-.014,.017,-.011);
      point.set(.0,spec.tip[1]*.00093,.0)
    }else{
      orient(route,soup?-.931:dessert?-.359:.147,soup?-.311:.137,soup?2.211:2.026);
      if(dumpling){
        const a=(this.remaining-2)*2.094+.861;
        target.set(.029241*cos(a),.018847,.029241*sin(a))
      }else{
        const height=plate?.014:soup?.011-.0398*this.level:dessert?.034:.022;
        target.set(.013,height,.004)
      }
      point.set(.0,.113,dessert?.011:.003)
    }
    q.slerp(route,dip);
    target.applyQuaternion(rotation).add(side);
    point.applyQuaternion(route);
    this.anchor.lerp(target.sub(point),dip);
    this.anchor.y+=.049*sin(PI*dip)
  }
  pose(view,player,{photo=false,save=false,seated=false,reduced=false}={}){
    const {spec:s,info,anchor,orientation:q}=this;
    const aspect=max(.2,view.aspect||1),narrow=1-ease(.582,1.196,aspect);
    const fov=64+13*narrow+max(0,.49-aspect)*48;
    if(this.camera.aspect!==aspect||this.camera.fov!==fov){
      this.camera.aspect=aspect;this.camera.fov=fov;this.camera.updateProjectionMatrix()
    }
    const frozen=photo||save,still=frozen||reduced,clock=still?0:this.life;
    const t=this.duration?clip(this.age/this.duration):0;
    const soup=info.flavor==='soup';
    const refill=!still&&!!s.side&&!this.final;
    const arcTime=refill?t*1.462:t;
    const dip=refill?ease(.467,.742,t)*(1-ease(.759,.989,t)):0;
    this.loaded=still||!s.side||arcTime<.506||(refill&&t>.741);
    const amount=refill?ease(.678,.812,t):ease(.411,.621,t);
    // Keep a small pool in the bottom as the last sip slides out of view.
    // This also keeps the last row of the liquid mesh from inverting.
    this.level=clip((info.portions-this.remaining+amount)/info.portions,0,s.liquid?.958:1);
    this.portions=max(1,this.remaining-(amount>.66?1:0));
    this.crumb=!still&&s.crumb&&arcTime>.511?(arcTime-.511)/.472:0;
    notchAt(this.cut,info,s,info.portions-this.remaining);
    contactAt(rim,info,s,this.remaining,this.cut);
    if(this.portions!==this.remaining)notchAt(this.cut,info,s,info.portions-this.portions);
    const lift=this.lift=still?0:ease(.0,.452,arcTime)*(1-ease(.611,.964,arcTime));
    // If a still frame is the first thing drawn, the portion is already
    // in view. Reduced motion swaps portions without a camera rush.
    if(still||this.life===0||this.life>=.387)this.presented=true;
    const arrival=this.presented?0:1-ease(.0,.387,this.life);
    const lower=(arrival+(this.final&&!still?ease(.621,.963,t):0))*(.338+.183*narrow);
    const walk=still||seated?0:clip((player?.speed||0)*.531);
    const stride=(player?.distance||0)*PI/.89;
    const pitch=clip((player?.state?.pitch||0)/49,-1,1);
    const sway=sin(clock*1.832)*.0029+sin(stride)*walk*.0097;
    const bob=sin(clock*2.113)*.00271+sin(stride*2)*walk*.0075;
    const pose=soup?'soup':info.kind==='cream'?'sundae':s.pose;
    const h=holds[pose],a=raised[pose];
    const scale=mix(1,.423,narrow),pair=!!s.side;
    let x=h[0]*scale+sway,y=h[1]+bob-.019*pitch,z=h[2]-.034*narrow;
    if(s.small){y+=.018;z+=.046}
    if(s.pose==='slice')x+=.025*narrow;
    if(pair)x+=(s.pose==='spoon'?.042:.026)*narrow;
    y-=.019*narrow;
    if(seated){y+=.017;z+=.018}
    const roll=h[5]+sway*1.63;
    orient(q,h[3]+bob*1.077-pitch*(s.lip?.161:.079),h[4],roll);
    const tilt=s.lip?.324*this.level:0;
    orient(route,a[0]+tilt,a[1],a[2]);
    q.slerp(route,lift);
    point.copy(rim).applyQuaternion(q);
    const arc=sin(lift*PI);
    const depth=s.lip?.087:s.pose==='slice'?.121:.129;
    anchor.set(mix(x,.009-point.x,lift)+.013*arc,
      mix(y,-.105-point.y,lift)+.052*arc-lower,
      mix(z,-depth-point.z,lift)+.012*arc);
    if(s.side){
      const plate=s.side.kind==='boat';
      const side=this.sidePosition,rotation=this.sideOrientation;
      side.set((plate?-.121:-.106)*scale-.011*narrow+.79*sway+.049*dip,
        (plate?-.157:-.158)+.71*bob+.012*Number(!!seated)-.012*pitch-.039*narrow-.029*lift-lower+.017*dip,
        (plate?-.474:-.417)-.068*narrow-.043*lift);
      orient(rotation,(plate?.356:soup?.107:.284)-.098*pitch+bob-.071*dip,.14,-.026+.686*sway);
      if(dip)this.replenish(dip,soup);
      this.poses[3].compose(side,rotation,one);
      this.hand(-1,side,rotation,s.side)
    }
    this.poses[0].compose(anchor,q,one);
    this.bite.copy(rim).applyMatrix4(this.poses[0]);
    this.hand(1,anchor,q,s,dip);
    if(s.liquid){
      // The liquid follows gravity rather than the surrounding vessel.
      // Limit the wave to the available headroom below the rolled rim.
      const [bottom,level,r]=s.liquid,drain=(level-bottom)*this.level;
      const head=max(1.311,s.lip[0]-level-(s.foam||0)-1.77+drain);
      const room=min(head,(level-bottom-drain)*.91);
      turn.copy(view.quaternion).multiply(q).invert();
      up.set(0,1,0).applyQuaternion(turn);
      const wave=still?0:sin(clock*3.622)*.014+walk*.031*cos(2.161*stride);
      const dy=max(.274,up.y);
      this.tilt.set(-up.x/dy+wave,-up.z/dy-wave*.771).clampLength(0,min(1.371,room/max(r,s.lip[1])));
      // A solid garnish comes to rest before the last of the drink
      // drains. Both the slope and depth are bounded at the glass foot.
      const available=level-bottom-(s.draft||0),settling=min(available,drain);
      const follow=s.draft?min(1,(available-settling)/max(.001,this.tilt.length()*r)):1;
      this.floating.set(this.tilt.x*follow,this.tilt.y*follow,-settling*.001)
    }
    return this
  }
}
