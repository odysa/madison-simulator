import * as T from 'three';
import {clamp,RAD} from './geo.js';
import {boomLength,pinZ} from './sailing-forms.js';
import {bend,crouch} from './sailing-rules.js';

// A hull-relative head position keeps the cockpit motion coherent when
// crossing a wave. Keep both the roll and pitch of the horizon modest.
const rotation=new T.Euler();
const eye=new T.Vector3();
export function boatMotion(state,pose,t,still,out={}){
  const k=still?0:1;
  const speed=clamp(state.speed/4),weight=.54+.46*speed;
  out.heave=k*weight*(.026*Math.sin(t*2.47)+.013*Math.sin(t*3.15+.75));
  out.pitch=k*weight*(.013*Math.sin(t*2.47+.94)+.006*Math.cos(t*3.15+2.9))+.015*speed;
  out.roll=-pose.heel+k*weight*(.016*Math.sin(t*1.54)+.006*Math.cos(t*3.02));
  return out
}

// Frame the swept spar and masthead in the space above the controls.
// Pan within that clearance before changing
// distance, so a gybe won't drive the chase camera through a large zoom.
const orbit={};
const extremities=[
  [0,5.55,-1.096],[0,.446,-1.862],[0,0,-1.761],
  [-.558,.442,1.81],[.558,.442,1.81],[0,-.028,2.18],
  [0,1.579,0],[-.34,-.12,1.56],[.34,-.12,1.56],
  [-.42,-.122,-.96],[.42,-.122,-.96]
];
function chaseFrame(aspect,sail,delta,tilt,heave,roll,rise){
  const orbitRadius=7.36;
  orbit.radius=orbitRadius;orbit.pan=orbit.lift=0;
  const tall=aspect<.9;
  const inset=clamp((tall?sail.inset:sail.strip)||0,0,.432);
  if(!tall&&!inset)return orbit;
  const sin=Math.sin(delta),cos=Math.cos(delta),up=Math.sin(tilt),flat=Math.cos(tilt);
  // Vertical field of view is 60° in portrait and 55° otherwise.
  const half=tall?.57735:.520567;
  const edge=.902*half*aspect,bottom=(2*inset-.944)*half;
  const roof=clamp(sail.top||0,tall?.037:.068,.146);
  const top=(.982-2*roof)*half;
  const tip=extremities[6];
  tip[0]=boomLength*Math.sin(sail.boom);
  tip[2]=pinZ+boomLength*Math.cos(sail.boom);
  rotation.set(rise,0,roll,'YXZ');
  let left=0,right=0,lower=0,upper=0;
  for(const p of extremities){
    eye.fromArray(p).applyEuler(rotation);
    const y=heave+eye.y-2.62,forward=eye.x*sin-eye.z*cos;
    const d=forward*flat+y*up,x=eye.x*cos+eye.z*sin,v=y*flat-forward*up;
    left=Math.min(left,x+d*edge);right=Math.max(right,x-d*edge);
    lower=Math.min(lower,v-d*bottom);upper=Math.max(upper,v-d*top)
  }
  const base=tall?orbitRadius*(1+.443*clamp(.72/aspect-1,0,1.46)+.57*Math.max(0,inset-.26)):
    orbitRadius*(1+.767*inset+.71*Math.max(0,roof-.08));
  const r=orbit.radius=Math.max(base,(right-left)/(2*edge),(upper-lower)/(top-bottom));
  const pan=tall?.273*(left+right):.728*r*edge*clamp((sail.right||0)-.208,0,.272);
  orbit.pan=clamp(pan,right-r*edge,left+r*edge);
  orbit.lift=clamp(-.382*(tall?inset:inset-roof)*r,upper-r*top,lower-r*bottom);
  return orbit
}

const motion={};
export function sailingView(player,cam,still,zoom){
  const {state:s,sail}=player;
  const yaw=s.yaw*RAD,view=yaw+sail.look*RAD,pitch=s.pitch*RAD;
  const {heave,roll,pitch:rise}=boatMotion(s,sail,sail.time,still,motion);
  const portrait=cam.aspect<.9;
  if(sail.chase){
    // A stern-quarter chase view gives a useful view of both the rig and
    // the course ahead. Tilt the orbit, keeping the keel out of the sky.
    const azimuth=sail.viewYaw*RAD;
    const orbitPitch=(sail.orbitPitch??s.pitch)*RAD;
    const slope=clamp(orbitPitch,-1.33,.163);
    const {radius,pan,lift}=chaseFrame(cam.aspect,sail,azimuth-yaw,slope,heave,roll,rise);
    const d=radius*Math.cos(slope),range=d+lift*Math.sin(slope);
    const sin=Math.sin(azimuth),cos=Math.cos(azimuth);
    const x=s.x-sin*range+cos*pan,z=s.z+cos*range+sin*pan;
    const floor=player.world.floor?.(x,z)||0;
    const aim=2.62+lift*Math.cos(slope);
    const y=Math.max(aim-radius*Math.sin(slope),1.14+floor);
    cam.position.set(x,y,z);
    const tilt=clamp(Math.atan2(aim-y,d)+pitch-orbitPitch,-1.47,1.47);
    cam.rotation.set(tilt,-azimuth,0,'YXZ')
  }else{
    // The skipper ducks under the boom on the way across the boat.
    const low=crouch(sail.crew),look=view-yaw;
    // Lean over the collar to inspect the sheet, the tiller or the wake.
    // The arc is smaller mid-tack so we stay behind the lower main block.
    const lean=.062+.124*bend(.036,.811,-pitch)+.067*bend(.34,1.29,Math.abs(look));
    const radius=lean*(1-.57*low);
    eye.set(.551*sail.crew+radius*Math.sin(look),1.237-.214*low,
      .616-.094*low-radius*Math.cos(look));
    eye.applyEuler(rotation.set(rise,-yaw,roll,'YXZ'));
    cam.position.set(s.x+eye.x,eye.y+heave,s.z+eye.z);
    cam.rotation.set(pitch+(still?0:.5*rise),-view,still?0:.236*roll,'YXZ')
  }
  const fov=sail.chase?(portrait?60:55):(portrait?78:cam.aspect>2.1?62:69);
  cam.fov=2*Math.atan(Math.tan(fov*RAD/2)/zoom)/RAD;
  cam.near=(sail.chase?.122:.059)+clamp(zoom-1,0,7)*.023;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true)
}
