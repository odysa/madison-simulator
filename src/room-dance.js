// Original eight-count gestures. Time starts on receipt in this browser.
// The same standing rig is used by the local view and nearby players.
import {Matrix4,Quaternion,Vector3} from 'three';
import {danceMs as DANCE_MS} from './presence.js';
import {clamp,mix} from './geo.js';
import {reachTarget,shoulderPoint} from './people.js';
import {orient,swing} from './room-pose.js';

export const DANCES=[
  {kind:'step',name:'Side step'},
  {kind:'twist',name:'Twist'},
  {kind:'groove',name:'Hands up'}
];
// Hidden easter-egg dances (not listed in the public Gestures menu).
export const HIDDEN_DANCES=['jntm'];
export {DANCE_MS};

// One token per gesture. Ignore any last interpolated walking samples
// from before its arrival (FriendMotion buffers up to 310 ms). Once the
// dance starts, interrupting it must not replay it when the visitor stops.
const playing=new WeakMap();
export function danceBeat(dance,standing,moving,now=performance.now(),software=false){
  const elapsed=now-dance.started;
  if(!(elapsed>=0&&elapsed<DANCE_MS)||playing.get(dance)===false||
      (!DANCES.some(d=>d.kind===dance.kind)&&!HIDDEN_DANCES.includes(dance.kind)))return 0;
  if(!standing||moving){
    if(!standing||elapsed>320||playing.has(dance))playing.set(dance,false);
    return 0
  }
  if(elapsed>0)playing.set(dance,true);
  // A software renderer may show just one frame of the whole gesture.
  const beat=elapsed*(8/DANCE_MS);
  return software?Math.max(1.14,beat):beat
}

const {cos,sin,tanh,PI}=Math;
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
// Snappy "hit-stop" wave: accelerates rapidly across zero and briefly locks at ±1 for crisp dance pops.
const HIT_GAIN=1/tanh(2.1);
const snap=x=>tanh(2.1*sin(x))*HIT_GAIN;
const sides=[['l',-1],['r',1]];
const ankles=[new Vector3(),new Vector3()],hips=[new Vector3(),new Vector3()];
const targets=[new Vector3(),new Vector3()];
const center=new Vector3(),elbow=new Vector3();
const turn=new Matrix4(),wrist=new Matrix4(),armBasis=new Matrix4();
const armAlong=new Vector3(),foreAlong=new Vector3(),down=new Vector3(0,-1,0);
const restAxes=new Vector3(1,-1,-1);
const fromArm=new Quaternion(),toArm=new Quaternion(),liftArm=new Quaternion(),bendArm=new Quaternion();

function aimLimb(bone,joint,rotation,amount){
  armBasis.makeRotationFromQuaternion(rotation).scale(restAxes).premultiply(turn);
  fromArm.setFromRotationMatrix(bone);
  toArm.setFromRotationMatrix(armBasis);
  bone.makeRotationFromQuaternion(fromArm.slerp(toArm,amount)).setPosition(joint)
}

// Carry the upper arm's rotation through the elbow, then bend the forearm
// toward the hand. Independent rolls can wind up the sleeve at the elbow.
function liftArms(arm,fore,shoulder,side,lift,follow,amount){
  // As the hand rises, open the elbow to the side. Driving the elbow
  // straight forward rolls the sleeve under the upper arm.
  armAlong.set(side*(.28+.57*lift),-.54+.99*lift,.70-.26*lift).normalize();
  foreAlong.set(side*(.12-.16*lift+.15*follow),.34+1.14*lift,.46-.32*lift).normalize();
  liftArm.setFromUnitVectors(down,armAlong);
  aimLimb(arm,shoulder,liftArm,amount);
  bendArm.setFromUnitVectors(armAlong,foreAlong).multiply(liftArm);
  aimLimb(fore,elbow.set(0,.31,0).applyMatrix4(arm),bendArm,amount)
}

function stepSpace(dir,e,w){
  // A ledge under either landing turns this count into a tap in place.
  // Do not stretch a shoe over a stair edge or through the top of a pier.
  for(let i=0;i<2;i++){
    const foot=ankles[i],side=sides[i][1];
    const x=foot.x+dir*(side===dir?.219:.212),z=foot.z-side*.047;
    const y=w.floor(e.x+x*e.dz+z*e.dx,e.z-x*e.dx+z*e.dz)-e.y+.083;
    if(!(Math.abs(y-foot.y)<.079))return false;
    targets[i].set(x,y,z)
  }
  return true
}

function step(foot,target,first,t){
  // Step out, touch with the other foot, step back and close. Only one
  // shoe moves at a time. Plant both through the weight transfer.
  const start=first?0:1;
  const out=ease((t-start-.14)/.72),back=ease((t-3+start-.14)/.72);
  const travel=out-back;
  if(!travel)return;
  const lift=sin(travel*PI)**2;
  if(target){
    foot.lerp(target,travel);
    foot.z+=lift*.026
  }
  foot.y+=lift*(first?.073:.054)
}

function heel(actor,i,shoe,foot,angle){
  // Rotate about the planted toe. Round soles contact slightly behind
  // the toe cap, as measured for each outfit by the visitor gait solver.
  const profile=actor.visitor?.soles[i].profile;
  const index=20*angle+20,j=Math.floor(index);
  const round=profile?mix(profile[j],profile[j+1],index-j):0;
  const a=1-cos(angle),b=sin(angle);
  foot.set(0,.193*b-.082*a-round,.193*a+.082*b).applyMatrix4(shoe);
  shoe.multiply(turn.makeRotationX(angle))
}

export function dancePose(actor,entry,floor,kind,beat,reduce){
  const {matrices:m,style,euler}=actor,breath=actor.u.motion.value.y;
  const duration=reduce?1.46:.74;
  const amount=ease(beat/duration)*ease((8-beat)/duration);
  const stepping=kind==='step',twist=kind==='twist',groove=kind==='groove',jntm=kind==='jntm';
  // Reduced motion holds one distinctive pose with a slow entry and exit.
  const b=reduce?(stepping?.51:twist?1.39:jntm?2.2:3):beat;
  const dir=b<4?1:-1,t=b%4,phase=b*PI,half=phase*.5;
  ankles[0].setFromMatrixPosition(m.lshoe);ankles[1].setFromMatrixPosition(m.rshoe);
  const space=stepping&&!reduce&&stepSpace(dir,entry,floor);
  const pace=reduce?.14:1,dip=.5+.5*cos(2*phase-.6);
  const weight=ease((t-.48)/1.06)*ease((3.52-t)/1.06);
  const lateral=dir*((space?.244:.062)*weight-.065*(sin(PI*clamp(t))**2+sin(PI*clamp(t-3))**2));
  const pulse=sin(phase-.29),sweep=dir*sin(t*PI)*cos(t*PI*.25);
  // Hidden "jntm" choreography (8-count):
  //   0.0..2.2: athletic crossover basketball dribble bounce
  //   2.2..4.6: iconic "Tie Shan Kao" shoulder-drop & hip-thrust hit-stop
  //   4.6..8.0: high-elbow wide wing-swing + double-time shoulder shimmy
  const wB=jntm?ease((b-1.95)/.45)*(1-ease((b-4.45)/.45)):0;
  const wC=jntm?ease((b-4.45)/.45):0;
  const wA=jntm?Math.max(0,1-wB-wC):0;
  const hit1=snap(phase),hit2=snap(2*phase),hitHalf=snap(half);
  const bounce=.5+.5*cos(2*phase-.55);
  const jntmSway=wA*(.072*hit1)+wB*(.118*hit1)+wC*(.088*hit1);
  const jntmPelvis=wA*(-.20*hit1)+wB*(-.36*hit1)+wC*(-.24*hit1);
  const jntmRoll=wA*(.075*hit2)+wB*(.165*hit1)+wC*(.145*hit2);
  const sway=stepping?lateral:jntm?jntmSway:twist?.066*sin(phase-.92):.062*sin(half-.41);
  const pelvis=pace*amount*(jntm?jntmPelvis:twist?-.34*pulse:stepping?-.19*sweep:.127*sin(half));
  const roll=pace*amount*(jntm?jntmRoll:stepping?.098*sweep:twist?.071*sin(phase):.057*cos(half));
  center.setFromMatrixPosition(m.body);
  center.x=mix(center.x,sway*pace,amount);
  center.y-=amount*(.011+pace*((jntm?.072*bounce+wA*.058+wB*.046+wC*.032:.045*dip)+(twist?.023:0)));
  center.z-=pace*amount*(jntm?.024+.018*bounce:.016+.019*dip);

  for(let i=0;i<2;i++){
    const [s,side]=sides[i],shoe=m[s+'shoe'];
    const ankle=ankles[i];
    if(!reduce){
      if(stepping)step(ankle,space&&targets[i],side===dir,t);
      else if(jntm){
        // Iconic "Tie Shan Kao" one-legged backward heel tuck while opposite foot stays planted;
        // smoothly blend heel() out as kick rises to avoid any 1-frame snap.
        const kick=side>0?wB*amount*clamp(.55+.45*hit1):0;
        const lift=.16*Math.max(0,side*hit1)**2*(1-wB)*(1-kick);
        if(lift>1e-5)heel(actor,i,shoe,ankle,lift*amount);
        if(kick>1e-5){
          const sweep=kick*kick;
          ankle.y+=.34*kick;
          ankle.z-=.22*sweep;
          ankle.x-=.04*sweep;
          shoe.multiply(turn.makeRotationX(.68*sweep));
        }
      }else{
        const lift=twist?.208*Math.max(0,side*pulse)**2:.144*Math.max(0,side*sin(half))**2;
        heel(actor,i,shoe,ankle,lift*amount)
      }
      shoe.setPosition(ankle)
    }
    const h=side*.088;
    const hip=hips[i].set(center.x+h*cos(pelvis),h*sin(roll),center.z-h*sin(pelvis));
    // Lower the pelvis on a cross-slope instead of stretching the far leg.
    const reach=.904**2-(hip.x-ankle.x)**2-(hip.z-ankle.z)**2;
    center.y=Math.min(center.y,ankle.y+Math.sqrt(Math.max(0,reach))-hip.y)
  }
  const jntmYaw=wA*(.24*hit1)+wB*(-.42*hit1)+wC*(.28*hit1);
  const jntmPitch=wA*.22+wB*.15+wC*.11+.042*bounce;
  const jntmLean=wA*(.07*hit2)+wB*(.155*hit1)+wC*(.125*hit2);
  const yaw=jntm?jntmYaw:stepping?.222*sweep:twist?.465*pulse:.197*sin(half-.37);
  const lean=jntm?jntmLean:stepping?-.115*dir*weight:twist?.083*cos(phase):-.089*sin(half);
  orient(m.body,euler,center,(jntm?jntmPitch:.058+pace*(.032*dip-(groove?.065:0))),yaw,lean*pace,amount);
  // Counter-rotate head toward camera on the shoulder-drop hit for authentic meme swagger.
  const look=jntm?wB*(.34*hit1)+wA*(-.14*hit1)+wC*(.18*hitHalf):stepping?.21*sin(half):twist?.13*sin(phase+.36):.24*sin(half+.49);
  const neck=shoulderPoint(actor,0,style,breath);
  orient(m.head,euler,neck,(groove?-.058:jntm?.065+.055*bounce:.04+pace*.071*cos(2*phase-.94)),look,.48*lean,amount*.86);
  turn.makeRotationY(yaw*amount);
  for(let i=0;i<2;i++){
    const [s,side]=sides[i],hip=hips[i];hip.y+=center.y;
    const swivel=-amount*pace*(side*.187+(jntm?.44*hit1:twist?.435*pulse:stepping?.29*sweep:.128*sin(half)));
    reachTarget(m[s+'thigh'],m[s+'shin'],hip,ankles[i],.459,.447,1,swivel);
    const arm=m[s+'arm'],fore=m[s+'fore'],hand=m[side<0?'front':'rear'];
    const shoulder=shoulderPoint(actor,side,style,breath);
    let up,out,bend,across,palm;
    if(jntm){
      // Phase A: crisp low basketball crossover dribble (alternating pumping hand + balance arm)
      const drib=.5+.5*snap(2*phase+side*PI);
      const upA=.26+.36*drib,outA=.40+.18*drib,bendA=1.35+.55*drib,accA=-.30+.18*side*hit1,palmA=.55+.35*drib;
      // Phase B: iconic back-turned "Tie Shan Kao" (one forearm tucked up beside shoulder,
      // opposite arm tucked tight at waist, sharp shoulder drop + right-leg kick-up)
      const lead=side*hit1;
      const upB=side>0?(.44+.22*Math.max(0,hit1)):(.24+.16*Math.max(0,-hit1));
      const outB=side>0?(.38+.14*Math.max(0,hit1)):(.30+.10*Math.max(0,-hit1));
      const bendB=side>0?(2.10+.18*Math.max(0,hit1)):(1.62+.18*Math.max(0,-hit1));
      const accB=side>0?(-.12+.14*lead):(-.22+.10*lead);
      const palmB=.48+.30*Math.abs(hit1);
      // Phase C: high-elbow wide wing-swing & double-time shoulder shimmy (out strictly < 0.88 for unit-vector swing!)
      const wing=.5+.5*snap(2*phase+side*.45);
      const upC=.92+.68*wing,outC=.66+.20*wing,bendC=1.24+.50*(1-wing),accC=-.14+.16*side*hit2,palmC=.38+.42*wing;
      up=wA*upA+wB*upB+wC*upC;
      out=wA*outA+wB*outB+wC*outC;
      bend=wA*bendA+wB*bendB+wC*bendC;
      across=wA*accA+wB*accB+wC*accC;
      palm=wA*palmA+wB*palmB+wC*palmC;
    }else if(stepping){
      const drive=-side*sweep;
      up=.166+.41*drive;out=.24-.066*drive;
      // Keep the hand's lateral sweep continuous through the fourth count.
      // The feet reverse direction there, but the wrists are still moving.
      bend=1.46+.55*drive;across=-.29+.174*side*sin(half);
      palm=.22+.18*drive
    }else if(twist){
      // Pump from the shoulder. Bend relative to the upper arm so the
      // returning elbow never folds the cuff back into the sleeve.
      const drive=side*cos(phase),trail=side*sin(phase-.47);
      up=.21+.224*drive;out=.28+.046*side*pulse;
      bend=up+1.43+.19*trail;across=-.34+.16*side*pulse;
      palm=.404+.18*trail
    }else{
      // The forearms trail the upper arms and alternate overhead.
      const lead=.5-.5*cos(phase+.236*side);
      const lift=ease((b-.09)/.97)*ease((7.97-b)/1.13)*(.53+.41*lead+.084*side*sin(half));
      const follow=sin(phase-.42);
      // The collarbone rises and rolls forward as each upper arm clears
      // horizontal. Keep the relaxed pose unchanged on entry and exit.
      const shrug=amount*ease((lift-.19)/.85);
      shoulder.y+=.032*shrug;
      shoulder.z+=.009*shrug;
      liftArms(arm,fore,shoulder,side,lift,follow,amount);
      hand.copy(fore).multiply(wrist.makeRotationFromEuler(euler.set(-.06*lift*amount,side*(.30+.52*lift)*amount,side*.08*follow*amount,'YXZ')));
      continue
    }
    // Keep fingertips clear of pockets as the elbows leave the hips.
    swing(arm,shoulder,up,side*(out+.33*(1-amount)),amount,turn);
    swing(fore,elbow.set(0,.31,0).applyMatrix4(arm),bend,side*across,amount,turn);
    hand.copy(fore).multiply(wrist.makeRotationY(side*palm*amount))
  }
  return mix(.237,groove?.069:twist?.459:.366,amount)
}
