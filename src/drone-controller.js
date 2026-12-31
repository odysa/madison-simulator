import {Vector3,Quaternion,Euler} from 'three';
import {Batch,release} from './mesh.js';
import {clamp} from './geo.js';
import {shoulderPoint} from './people.js';

const SHELL=0xe4e5e4,DARK=0x25282b,SCREEN=0x7fb4d6,LAND=0x7f9a68,STICK=0x101214;
// From the middle of the shoulders, in metres. A lap, a table or a cockpit
// needs the controller held higher than someone standing would hold it.
export const REACH=.35,SEATED_DROP=.18,TILT=-.32,ELBOWS_OUT=.72;
const STANDING_DROP=.31;
export const WRIST=[.103,-.008,-.092];
const MOST_TURN=1.05,MOST_UP=.62,MOST_DOWN=.45,BEHIND=2.4;

function controller(){
  const m=new Batch();
  m.box(0,0,0,.176,.034,.096,SHELL);
  m.box(0,-.021,0,.15,.012,.08,DARK);
  for(const side of [-1,1]){
    m.tube([side*.082,-.004,.03],[side*.09,-.02,-.066],.021,.018,DARK,9,0,0,true);
    m.cyl(side*.052,.021,-.012,.017,.008,DARK,12);
    m.cyl(side*.052,.033,-.012,.004,.02,STICK,6);
    m.cyl(side*.052,.044,-.012,.009,.005,STICK,10);
    m.tube([side*.062,.012,.046],[side*.078,.092,.082],.007,.005,DARK,7,0,0,true)
  }
  // The display leans back from the far edge, facing the pilot.
  m.box(0,.062,.056,.152,.092,.011,DARK);
  m.box(0,.072,.0497,.138,.05,.002,SCREEN);
  m.box(0,.036,.0497,.138,.024,.002,LAND);
  return m
}

export function controllerMesh(light){
  const mesh=controller().mesh(light.solid,false);
  mesh.name='Drone controller';
  return mesh
}

/** Where the pilot looks: at the drone, or down at the display once it is
 * too far behind them to see. */
export class Gaze{
  turn=0;nod=0;
  follow(dx,dy,dz,heading,dt){
    const across=Math.atan2(dx,dz)-heading;
    const turn=Math.atan2(Math.sin(across),Math.cos(across));
    const up=Math.atan2(dy,Math.hypot(dx,dz));
    const seen=Math.abs(turn)<BEHIND;
    const ease=1-Math.exp(-4*clamp(dt,0,.1));
    this.turn+=((seen?clamp(turn,-MOST_TURN,MOST_TURN):0)-this.turn)*ease;
    this.nod+=((seen?clamp(-up,-MOST_UP,MOST_DOWN):MOST_DOWN)-this.nod)*ease
  }
}

/** Held in both hands. Company poses the rest of the body. */
export class Controller{
  constructor(game){
    this.mesh=controllerMesh(game.light);
    game.scene.add(this.mesh);
    this.grip=new Vector3();this.other=new Vector3();
    this.tilt=new Quaternion();this.euler=new Euler();
    this.gaze=new Gaze()
  }
  visible(on){this.mesh.visible=on}
  update(actor,{piloting:target,x,y,z},dt,low,hand){
    const {grip,other,tilt,mesh}=this,breath=actor.u.motion.value.y;
    grip.copy(shoulderPoint(actor,-1,actor.style,breath)).add(shoulderPoint(actor,1,actor.style,breath)).multiplyScalar(.5);
    grip.y-=low?SEATED_DROP:STANDING_DROP;grip.z+=REACH;
    tilt.setFromEuler(this.euler.set(TILT,0,0));
    for(const side of [-1,1]){
      const [out,up,back]=WRIST;
      hand(actor,side,other.set(side*out,up,back).applyQuaternion(tilt).add(grip),side*ELBOWS_OUT)
    }
    actor.mesh.updateMatrix();
    mesh.position.copy(grip).applyMatrix4(actor.mesh.matrix);
    mesh.quaternion.copy(actor.mesh.quaternion).multiply(tilt);
    this.watch(actor,target,{x,y,z},dt);
    this.visible(true)
  }
  watch(actor,target,{x,y,z},dt){
    const {head}=actor.matrices,{gaze}=this;
    gaze.follow(target.x-x,target.y-y-head.elements[13],target.z-z,actor.mesh.rotation.y,dt);
    this.other.setFromMatrixPosition(head);
    head.makeRotationFromEuler(this.euler.set(gaze.nod,gaze.turn,0,'YXZ')).setPosition(this.other);
    this.euler.order='XYZ'
  }
  dispose(){release(this.mesh)}
}
