// Walking, running and jumping for visitors who set their own pace. The
// crowd's gait in life-walk.js keeps to one stroll along a mapped route.
import {Matrix4,Vector3} from 'three';
import {clamp,mix,PI,TAU,wrap} from './geo.js';
import {support} from './life-walk.js';
import {reachTarget,shoulderPoint} from './people.js';
import {orient,swing} from './room-pose.js';

const sides=[['l',-1],['r',1]];
const THIGH=.459,SHIN=.447,UPPER_ARM=.31,HIP=.088;
// Ankle to the ground, and to the two ends of the sole it rolls about.
const SOLE=.082,HEEL=-.069,TOE=.193;
const STANDING_HIP=.976;
// Metres per second. A walk turns into a run between the last two.
const FULL_STEP=1.1,WALK_TOP=2.5,RUN_FROM=4.1;
const MOVING=.14;
// Legs follow the direction of travel up to here, then step backwards.
const BACKWARD=1.75,HIP_TURN=.85;
const FULL_LAUNCH=4.95;
// Remote visitors send only a height. Clear of the ground by this is a jump.
const CLEAR=.12;
const DIP_IN=.085,DIP_OUT=.36,DIP=.2;

// Each value is [walk, run].
const GAIT={
  duty:[.57,.348],centre:[-.056,-.117],width:[.082,.058],strike:[.3,.07],push:[.72,.98],
  lift:[.055,.27],kick:[.3,.62],hip:[.942,.902],bounce:[.018,-.026],shift:[.021,.012],
  lean:[.055,.19],pelvis:[.12,.19],chest:[.13,.23],
  arm:[.42,.68],hang:[-.06,-.27],bend:[.3,1.5],pump:[.17,.3],out:[.1,.2],across:[.05,.3],fist:[.27,.74]
};
// Shapes of a jump: leaving the ground, at the top, and reaching to land.
const AIR={
  lead:[{y:.1,z:-.03,pitch:.62},{y:.4,z:.13,pitch:.3},{y:.1,z:.12,pitch:-.04}],
  trail:[{y:.13,z:-.13,pitch:.82},{y:.35,z:-.13,pitch:.72},{y:.09,z:-.04,pitch:.2}],
  leapLead:[{y:.36,z:.3,pitch:.18},{y:.42,z:.44,pitch:-.02},{y:.12,z:.32,pitch:-.18}],
  leapTrail:[{y:.16,z:-.45,pitch:.98},{y:.44,z:-.5,pitch:1.22},{y:.34,z:-.3,pitch:.86}],
  arms:[{up:1.6,out:.24,bend:1.05},{up:.8,out:.56,bend:1.05},{up:.36,out:.62,bend:.85}],
  leapFront:[{up:1.15,out:.16,bend:1.1},{up:1.3,out:.28,bend:.75},{up:.8,out:.42,bend:.8}],
  leapBack:[{up:-.75,out:.24,bend:.9},{up:-.5,out:.45,bend:.6},{up:.1,out:.55,bend:.7}],
  lean:[{pitch:-.03},{pitch:.16},{pitch:.13}]
};

const ankles=[new Vector3(),new Vector3()],hips=[new Vector3(),new Vector3()],pitches=[0,0],planted=[false,false];
const centre=new Vector3(),elbow=new Vector3(),target=new Vector3(),turn=new Matrix4(),wrist=new Matrix4();
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const approach=(from,to,rate,dt)=>mix(from,to,1-Math.exp(-rate*dt));

// Distance covered by two steps. Longer legs of a run come from its flight.
export const strideLength=(speed,run)=>Math.max(.72,mix(.74+.4*speed,.93+.4*speed,run));

// Roll the shoe about whichever end of its sole is planted.
function roll(point,angle){
  const pivot=angle<0?HEEL:TOE,s=Math.sin(angle),c=Math.cos(angle);
  point.toe=SOLE*s+pivot*(1-c);
  point.y=SOLE*c+pivot*s
}
// One leg through a full cycle: `z` along the direction of travel, `toe`
// along the shoe. Planted feet move back exactly as fast as the body moves
// forward, so they never skate.
const lifted={},landing={};
function leg(g,stride,cycle,out){
  const f=cycle-Math.floor(cycle),front=g.centre+stride*g.duty*.5;
  if(f<g.duty){
    const q=f/g.duty;
    out.pitch=q<.16?-g.strike*(1-q/.16)**2:q>.5?g.push*((q-.5)/.5)**2:0;
    roll(out,out.pitch);out.z=front-stride*f;
    out.planted=true;
    return out
  }
  const t=(f-g.duty)/(1-g.duty),k=ease(t);
  roll(lifted,g.push);roll(landing,-g.strike);
  // Leave and meet the ground at its own speed.
  const v=-stride*(1-g.duty)*.62;
  out.toe=mix(lifted.toe,landing.toe,k);
  out.z=front-stride*g.duty*(1-k)+v*(t*(1-t)**2-t*t*(1-t));
  out.y=mix(lifted.y,landing.y,k)+g.lift*Math.sin(PI*t**1.03)**2;
  out.pitch=mix(g.push,-g.strike,ease(t*1.12))+g.kick*Math.sin(PI*clamp(t/.72))**2;
  out.planted=false;
  return out
}
// Remember the world-space contact and yaw under the shoe, independent of
// body travel and stride length. Release the offset during recovery.
// Do not drag the leg beyond reach if a remote snapshot corrects course.
function soleRoll(angle,travel){
  const k=clamp(20+20*angle,0,39.999),j=Math.floor(k);
  return SOLE*Math.sin(angle)+(angle<0?HEEL:TOE)*(1-Math.cos(angle))+
    mix(travel[j],travel[j+1],k-j)
}
function plant(contact,ankle,entry,angle,yaw,travel,f,duty){
  const {x,z,dx,dz}=entry,bodyYaw=Math.atan2(dx,dz);
  let footYaw=yaw;
  if(f<duty){
    if(contact.down&&contact.wyaw!==undefined){
      footYaw=clamp(wrap(contact.wyaw-bodyYaw),yaw-.42,yaw+.42)
    }else{
      contact.wyaw=bodyYaw+yaw
    }
  }else if(contact.wyaw!==undefined){
    const release=1-ease((f-duty)/(1-duty));
    const held=clamp(wrap(contact.wyaw-bodyYaw),yaw-.42,yaw+.42);
    footYaw=mix(yaw,held,release)
  }
  const r=soleRoll(angle,travel);
  const ax=ankle.x-r*Math.sin(footYaw),az=ankle.z-r*Math.cos(footYaw);
  const wx=x+ax*dz+az*dx,wz=z-ax*dx+az*dz;
  if(f<duty){
    if(contact.down){
      const u=contact.x-wx,v=contact.z-wz;
      const gain=Math.min(1,.205/Math.max(.001,Math.hypot(u,v)));
      contact.u=(u*dz-v*dx)*gain;
      contact.v=(u*dx+v*dz)*gain
    }else{
      contact.x=wx;contact.z=wz;contact.u=contact.v=0
    }
    contact.x=wx+contact.u*dz+contact.v*dx;
    contact.z=wz-contact.u*dx+contact.v*dz;
    contact.release=1
  }else if(contact.u!==undefined){
    contact.release=1-ease((f-duty)/(1-duty))
  }
  contact.down=f<duty;
  contact.wasDown=contact.down;
  contact.localYaw=footYaw;
  contact.stepX=ankle.x+(contact.u||0)*(contact.release||0);
  contact.stepZ=ankle.z+(contact.v||0)*(contact.release||0);
  ankle.x=contact.stepX;ankle.z=contact.stepZ;
  return footYaw
}

// `rise` runs from 1 at take-off through 0 at the top to -1 coming down.
function shape(frames,rise,out={}){
  const a=frames[1],b=frames[rise>0?0:2],k=ease(Math.abs(rise));
  for(const key in a)out[key]=mix(a[key],b[key],k);
  return out
}

/** Motion of one visitor on foot. `advance` follows where they go, and
 * `pose` lays the result over the standing pose of the same frame. */
export class Stride{
  phase=0;speed=0;weight=0;run=0;yaw=0;push=0;facing=0;
  x=0;z=0;
  contacts=null;lastHip=null;
  air=0;rise=0;leap=0;lead=0;launch=1;aloft=false;
  dip=0;landed=Infinity;impact=0;
  get active(){return this.weight>.001||this.air>.001||this.dip>.0005}
  reset(){Object.assign(this,new Stride())}
  advance({step,forward,side,moving,aloft,climb,dt,software,dance=0}){
    dt=Math.abs(dt);
    if(!dt)return;
    if(!this.active){this.contacts=null;this.lastHip=null}
    const pace=moving?Math.min(step/dt,Math.hypot(forward,side)*1.15+.35):0;
    const before=this.speed;
    this.speed=approach(this.speed,pace,13,dt);
    this.push=approach(this.push,clamp((this.speed-before)/dt*.03,-.12,.12),8,dt);
    this.moving=moving;this.dt=dt;
    this.run=ease((this.speed-WALK_TOP)/(RUN_FROM-WALK_TOP));
    this.weight=approach(this.weight,moving?clamp(this.speed/FULL_STEP):0,moving?14:9,dt);
    const total=Math.hypot(forward,side);
    if(moving&&total>.05){
      // The rig's +X is the visitor's left.
      const heading=Math.atan2(-side,forward),back=Math.abs(heading)>BACKWARD;
      // Rotate the whole visitor toward travel, leaving only the unfinished
      // part of the turn for the feet. Keep a backward gait when backing up.
      const target=back?wrap(heading+PI):heading;
      const limit=10*dt;
      this.facing+=clamp(approach(this.facing,target,15,dt)-this.facing,-limit,limit);
      const way=target-this.facing;
      // Turning through zero shortens the steps instead of crossing the legs.
      this.x=approach(this.x,Math.sin(way),11,dt);this.z=approach(this.z,Math.cos(way),11,dt);
      this.yaw=approach(this.yaw,clamp(way,-HIP_TURN,HIP_TURN),10,dt);
      if(!aloft){
        // At a slow pace the blend shortens the step. Keep cadence in
        // proportion so the stance foot travels the distance actually covered.
        if(before<.05&&this.weight<.02)this.phase=.21;
        const amplitude=clamp(pace/FULL_STEP,.5,1);
        const next=this.phase+(back?-1:1)*step/(strideLength(this.speed,this.run)*amplitude);
        this.phase=next-Math.floor(next)
      }
    }else{
      this.facing=approach(this.facing,0,7,dt);
      this.yaw=approach(this.yaw,0,9,dt)
    }
    // A dance fades in over its first beat and owns the pose from there.
    if(dance)this.weight=Math.min(this.weight,1-ease(dance));
    this.jump(aloft,climb,dt);
    if(software){
      // A still picture must not hold a pose that was only passing.
      this.weight=moving?clamp(this.speed/FULL_STEP):0;this.air=+aloft;this.dip=0
    }
  }
  jump(aloft,climb,dt){
    if(aloft){
      const leap=this.weight*ease((this.speed-1.4)/2);
      if(!this.aloft){
        this.launch=clamp(climb/FULL_LAUNCH,.45,1);
        this.rise=clamp(climb/FULL_LAUNCH,-1,1);
        this.leap=leap;
        // Leap off the planted foot. The leg already swinging leads.
        this.lead=this.phase<.5?1:0
      }
      // Speed can still build after take-off.
      this.leap=approach(this.leap,leap,7,dt);
      this.rise=approach(this.rise,clamp(climb/(FULL_LAUNCH*this.launch),-1,1),22,dt);
      this.impact=Math.max(0,-climb)
    }else if(this.aloft){
      this.landed=0;
      // Touch down on the leading foot and run on from there.
      if(this.leap>.3)this.phase=this.lead?.5:0
    }
    this.aloft=aloft;
    this.air=approach(this.air,+aloft,aloft?20:16,dt);
    if(this.landed>DIP_IN+DIP_OUT){this.dip=0;return}
    this.landed+=dt;
    const t=this.landed,deep=DIP*clamp(this.impact/FULL_LAUNCH)*(1-.55*this.weight);
    this.dip=deep*(t<DIP_IN?ease(t/DIP_IN):1-ease((t-DIP_IN)/DIP_OUT))
  }
  /** Returns how far the fingers close. `floor` is in world units. */
  pose(actor,entry,floor,open){
    const {matrices:m,euler,style}=actor,{run,phase,weight,air,rise,leap,dip}=this;
    const breath=actor.u.motion.value.y;
    const g=this.g??={};
    for(const key in GAIT)g[key]=mix(GAIT[key][0],GAIT[key][1],run);
    const stride=strideLength(this.speed,run),grade=clamp(entry.grade,-.27,.27);
    const height=(x,z)=>clamp(floor.floor(entry.x+x*entry.dz+z*entry.dx,entry.z-x*entry.dx+z*entry.dz)-entry.y,-.3,.3);
    const wave=Math.cos(phase*TAU),mid=phase-g.duty*.5;
    const ground=weight*(1-air);
    // Only live locomotion owns contacts. Venue actors have their own
    // path solver. Reset across jumps, stops, seats and teleports.
    const track=this.moving&&actor.visitor&&air<.01&&weight>.001;
    if(!actor.visitor||air>.01||weight<.001)this.contacts=null;
    const contacts=track?(this.contacts??=[{},{}]):null;

    // Hips and feet. Everything starts from the standing pose.
    const twist=weight*(this.yaw+(1-air)*g.pelvis*wave);
    const cos=Math.cos(twist),sin=Math.sin(twist);
    centre.setFromMatrixPosition(m.body);
    const crouch=air*.05*(1-Math.abs(rise));
    centre.x=mix(centre.x,-g.shift*Math.cos(mid*TAU),ground);
    centre.y=mix(centre.y,g.hip+g.bounce*Math.cos(mid*2*TAU),ground);
    centre.y=mix(centre.y,STANDING_HIP-crouch,air)-dip;
    centre.z=mix(centre.z,.012*g.lean,Math.max(ground,air))-.3*dip;
    const uncurbed=centre.y;
    for(let i=0;i<2;i++){
      const [s,side]=sides[i],ankle=ankles[i].setFromMatrixPosition(m[s+'shoe']);
      euler.setFromRotationMatrix(m[s+'shoe'],'YXZ');
      let pitch=euler.x,yaw=euler.y;
      let isPlanted=true;
      if(weight>.001){
        const step=leg(g,stride,phase+(i?.5:0),this.step??={});
        isPlanted=step.planted;
        const across=side*g.width;
        const u=Math.sin(this.yaw),v=Math.cos(this.yaw);
        const x=across*v+step.z*this.x+step.toe*u,z=-across*u+step.z*this.z+step.toe*v;
        const y=step.y+height(x,z)+(step.planted?0:.02*Math.abs(grade));
        ankle.lerp(target.set(x,y,z),weight);
        pitch=mix(pitch,step.pitch-Math.atan(grade)*this.z,weight);
        yaw=mix(yaw,this.yaw+side*.07,weight);
        if(contacts){
          const f=(phase+i*.5)%1;
          yaw=plant(contacts[i],ankle,entry,pitch+Math.atan(grade)*this.z,yaw,
            actor.visitor.soles[i].travel,f,g.duty);
          contacts[i].weight=weight
        }else if(this.contacts){
          const saved=this.contacts[i];
          const u=ease(1-weight/Math.max(.001,saved.weight)),fade=u*u;
          const heldYaw=saved.wyaw!==undefined?clamp(wrap(saved.wyaw-Math.atan2(entry.dx,entry.dz)),yaw-.42,yaw+.42):yaw;
          yaw=mix(heldYaw,yaw,fade);
          if(saved.wasDown&&saved.x!==undefined){
            const r=soleRoll(pitch+Math.atan(grade)*this.z,actor.visitor.soles[i].travel);
            const ux=saved.x-entry.x,uz=saved.z-entry.z;
            const heldX=ux*entry.dz-uz*entry.dx+r*Math.sin(yaw);
            const heldZ=ux*entry.dx+uz*entry.dz+r*Math.cos(yaw);
            ankle.x=mix(heldX,ankle.x,fade);
            ankle.z=mix(heldZ,ankle.z,fade)
          }else{
            ankle.x=mix(saved.stepX,ankle.x,fade);
            ankle.z=mix(saved.stepZ,ankle.z,fade)
          }
          saved.down=false
        }
      }
      if(air>.001){
        const leads=i===this.lead,a=shape(leads?AIR.lead:AIR.trail,rise,this.a??={}),b=shape(leads?AIR.leapLead:AIR.leapTrail,rise,this.b??={});
        const reach=mix(a.z,b.z,leap),tuck=SOLE+(mix(a.y,b.y,leap)-SOLE)*this.launch;
        ankle.lerp(target.set(side*.095+reach*this.x*leap,tuck,reach*mix(1,this.z,leap)),air);
        pitch=mix(pitch,mix(a.pitch,b.pitch,leap),air);
        yaw=mix(yaw,this.yaw*leap+side*.1,air);
        isPlanted=true
      }
      planted[i]=isPlanted;
      pitches[i]=pitch;
      m[s+'shoe'].makeRotationFromEuler(euler.set(pitch,yaw,0,'YXZ')).setPosition(ankle);
      const hip=hips[i].set(centre.x+side*HIP*cos,0,centre.z-side*HIP*sin);
      if(isPlanted){
        centre.y=support(centre.y,hip,ankle,0)
      }
    }
    // Standing legs are already within reach. Do not settle them again.
    if(weight+air+dip<.02)centre.y=mix(uncurbed,centre.y,(weight+air+dip)/.02);

    // A leg that was on the limit of its reach can suddenly release all
    // its compression at take-off. Ease the rise without moving the foot.
    if(this.dt){
      if(this.lastHip!==null)centre.y=Math.min(centre.y,this.lastHip+this.dt*2.6);
      this.lastHip=centre.y
    }
    const upper=Math.max(weight,air,clamp(dip*8));
    const chest=weight*(.42*this.yaw-(1-air)*g.chest*wave);
    const tilt=shape(AIR.lean,rise,this.c??={}).pitch;
    const lean=mix(weight*(this.z*(g.lean+this.push)+.25*grade),tilt+.06*leap,air)+1.7*dip;
    // Transfer the shoulders over the stance leg a little after the pelvis.
    const sway=ground*(.026*Math.cos(mid*TAU-.22)-this.x*.5*g.lean);
    orient(m.body,euler,centre,lean,chest,sway,upper);
    // Stabilize the head toward the travel horizon and lead smoothly into turns.
    const neck=shoulderPoint(actor,0,style,breath);
    orient(m.head,euler,neck,-.28*grade+.16*dip-.025*run,this.yaw*.52,-.42*sway,upper*.72);

    turn.makeRotationY(chest);
    const hipDrop=ground*mix(.006,.0085,run)*Math.cos(mid*TAU);
    for(let i=0;i<2;i++){
      const [s,side]=sides[i],hip=hips[i];
      hip.y=centre.y-side*hipDrop;
      if(!planted[i]){
        // Keep an airborne swinging ankle cleanly inside leg reach instead
        // of pulling the pelvis down mid-flight.
        const d=hip.distanceTo(ankles[i]);
        if(d>.896){
          const k=.896/d;
          ankles[i].set(
            hip.x+(ankles[i].x-hip.x)*k,
            Math.max(ankles[i].y,hip.y+(ankles[i].y-hip.y)*k),
            hip.z+(ankles[i].z-hip.z)*k
          );
          m[s+'shoe'].setPosition(ankles[i])
        }
      }else{
        const dx=hip.x-ankles[i].x,dz=hip.z-ankles[i].z;
        hip.y=Math.min(hip.y,ankles[i].y+Math.sqrt(Math.max(.35,.900**2-dx*dx-dz*dz)))
      }
      reachTarget(m[s+'thigh'],m[s+'shin'],hip,ankles[i],THIGH,SHIN,1,-side*.06*upper);
      const arm=m[s+'arm'],fore=m[s+'fore'],hand=m[i?'rear':'front'];
      // Arms swing against the legs, and the hands trail a little behind.
      const rhythm=phase*TAU;
      const beat=side*Math.cos(rhythm-.19)*clamp(this.speed/1.9);
      const late=side*Math.cos(rhythm-.64);
      // The elbow relaxes through the bottom of the swing. A running
      // forearm stays tucked, with less travel at the shoulder.
      let up=g.hang+g.arm*beat+lean*.4,out=g.out+.022*(1-beat*beat);
      let bend=g.bend+g.pump*late-.065*(1-run)*(1-beat*beat),over=g.across;
      if(air>.001){
        const a=shape(AIR.arms,rise,this.a??={}),b=shape(i===this.lead?AIR.leapBack:AIR.leapFront,rise,this.b??={});
        const k=mix(.55,1,this.launch);
        up=mix(up,mix(a.up,b.up,leap)*k,air);out=mix(out,mix(a.out,b.out,leap)*k,air);
        bend=mix(bend,mix(a.bend,b.bend,leap),air);over=mix(over,0,air)
      }
      if(dip>0)up+=1.9*dip;
      swing(arm,shoulderPoint(actor,side,style,breath),up,side*out,upper,turn);
      swing(fore,elbow.set(0,UPPER_ARM,0).applyMatrix4(arm),up+bend,-side*over,upper,turn);
      const wristLag=-.09*(1-run)*ground*side*Math.sin(rhythm-.85);
      hand.copy(fore).multiply(wrist.makeRotationFromEuler(euler.set(wristLag,side*mix(.14,.34,run)*upper,0,'YXZ')))
    }
    return mix(open,g.fist,ground)
  }
}

/** Whether a visitor is in the air, and what is under them. Only the local
 * visitor knows about a jump. For everyone else the height tells. */
export function footing(world,s,base,radius=.219){
  const top=Math.max(base,world.support?.(s.x,s.z,radius,s.y)??-Infinity);
  const aloft=s.airborne??s.y-top>CLEAR;
  return {top,aloft,raised:top>base+.03}
}
