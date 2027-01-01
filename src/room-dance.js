// Original eight-count gestures. Time starts on receipt in this browser.
// The same standing rig is used by the local view and nearby players.
import {Matrix4,Vector3} from 'three';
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

const {cos,sin,PI}=Math;
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const sides=[['l',-1],['r',1]];
const ankles=[new Vector3(),new Vector3()],hips=[new Vector3(),new Vector3()];
const targets=[new Vector3(),new Vector3()];
const center=new Vector3(),elbow=new Vector3();
const turn=new Matrix4(),wrist=new Matrix4();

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
  // Hidden "jntm" choreography: energetic basketball crossover bounce + rapid shoulder shimmy + wing swagger.
  const shimmy=sin(2*phase),crossBeat=sin(phase);
  const sway=stepping?lateral:jntm?.105*crossBeat:twist?.066*sin(phase-.92):.062*sin(half-.41);
  const pelvis=pace*amount*(jntm?-.28*crossBeat:twist?-.34*pulse:stepping?-.19*sweep:.127*sin(half));
  const roll=pace*amount*(jntm?.135*shimmy:stepping?.098*sweep:twist?.071*sin(phase):.057*cos(half));
  center.setFromMatrixPosition(m.body);
  center.x=mix(center.x,sway*pace,amount);
  center.y-=amount*(.011+pace*((jntm?.088:.045)*dip+(twist?.023:jntm?.035:0)));
  center.z-=pace*amount*(.016+.019*dip);

  for(let i=0;i<2;i++){
    const [s,side]=sides[i],shoe=m[s+'shoe'];
    const ankle=ankles[i];
    if(!reduce){
      if(stepping)step(ankle,space&&targets[i],side===dir,t);
      else{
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
  const yaw=jntm?.34*crossBeat:stepping?.222*sweep:twist?.465*pulse:.197*sin(half-.37);
  const lean=jntm?.12*shimmy:stepping?-.115*dir*weight:twist?.083*cos(phase):-.089*sin(half);
  orient(m.body,euler,center,(jntm?.13:.058)+pace*(.032*dip-(groove?.065:0)),yaw,lean*pace,amount);
  const look=jntm?.26*crossBeat:stepping?.21*dir*sin(t*PI/2):twist?.13*sin(phase+.36):.24*sin(half+.49);
  const neck=shoulderPoint(actor,0,style,breath);
  orient(m.head,euler,neck,(groove?-.058:jntm?.09:.04)+pace*.071*cos(2*phase-.94),look,.48*lean,amount*.86);
  turn.makeRotationY(yaw*amount);
  for(let i=0;i<2;i++){
    const [s,side]=sides[i],hip=hips[i];hip.y+=center.y;
    const swivel=-amount*pace*(side*.187+(jntm?.42*crossBeat:twist?.435*pulse:stepping?.29*sweep:.128*sin(half)));
    reachTarget(m[s+'thigh'],m[s+'shin'],hip,ankles[i],.459,.447,1,swivel);
    const arm=m[s+'arm'],fore=m[s+'fore'],hand=m[side<0?'front':'rear'];
    const shoulder=shoulderPoint(actor,side,style,breath);
    let up,out,bend,across,palm;
    if(jntm){
      // Counts 0..4: low basketball crossover dribble + shoulder pop;
      // Counts 4..8: wide rhythmic wing-swing & double-shoulder shimmy!
      if(b<4){
        const dribble=.5+.5*sin(2*phase+side*PI);
        up=.22+.36*dribble;out=.42+.24*dribble;
        bend=1.45+.55*dribble;across=-.38+.26*side*crossBeat;
        palm=.65+.35*dribble;
      }else{
        const flap=.5+.5*sin(2*phase);
        up=.68+.95*flap;out=.92+.42*flap;
        bend=1.15+.65*(1-flap);across=-.18+.22*side*shimmy;
        palm=.42+.48*flap;
      }
    }else if(stepping){
      const drive=-side*sweep;
      up=.166+.41*drive;out=.24-.066*drive;
      bend=1.46+.65*drive;across=-.29+.174*side*dir*sin(t*PI/2);
      palm=.22+.18*drive
    }else if(twist){
      up=.126+.263*side*cos(phase);out=.309+.053*side*pulse;
      bend=1.93+.43*side*sin(phase-.47);across=-.341+.205*side*pulse;
      palm=.428+.22*side*pulse
    }else{
      // The shoulders lead. The wrists trail slightly behind each accent.
      const lead=.5-.5*cos(phase+.236*side);
      const lift=ease((b-.09)/.97)*ease((7.97-b)/1.13)*(.53+.41*lead+.084*side*sin(half));
      up=.313+2.286*lift;out=.49-.172*lift;
      bend=1.821+1.247*lift-.135*sin(phase);across=-.158+.147*side*sin(half-.49);
      palm=.45+.81*lift
    }
    // Keep fingertips clear of pockets as the elbows leave the hips.
    swing(arm,shoulder,up,side*(out+.33*(1-amount)),amount,turn);
    swing(fore,elbow.set(0,.31,0).applyMatrix4(arm),bend,side*across,amount,turn);
    hand.copy(fore).multiply(wrist.makeRotationY(side*palm*amount))
  }
  return mix(.237,groove?.069:twist?.459:.366,amount)
}
