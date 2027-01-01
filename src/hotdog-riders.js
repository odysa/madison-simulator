// Seated real-character riders (driver + up to 5 passengers) for the Hot Dog Mobile.
// Uses the same Visitor rig and shaders as campus visitors and sailing crew,
// solving the 15 bones directly in the vehicle's local coordinate frame.
import * as T from 'three';
import {clamp} from './geo.js';
import {Visitor,placeLimb as limb} from './life-visitor.js';
import {characterStyle,defaultCharacter,isCharacter} from './characters.js';

const M=T.Matrix4,V=T.Vector3;
const basis=new M(),body=new M(),head=new M(),frame=new M(),euler=new T.Euler();
const x=new V(),y=new V(),z=new V();
const hip=new V(),ankle=new V(),knee=new V(),pole=new V();
const shoulder=new V(),elbow=new V(),wrist=new V(),grasp=new V();
const d=new V(),h=new V(),knuckles=new V(),sideways=new V(-1,0,0);
const chair=new V(),position=new V();

// Steering wheel geometry constants matching HotdogVehicle.ensureInterior().
const WHEEL_X=-.36,WHEEL_Y=1.40,WHEEL_Z=-1.35,WHEEL_R=.195,WHEEL_TILT=-.42;
const COS_TILT=Math.cos(WHEEL_TILT),SIN_TILT=Math.sin(WHEEL_TILT);

function bendJoint(a,b,guide,first,second,middle){
  d.subVectors(b,a);
  const span=Math.max(.0001,d.length());
  d.multiplyScalar(1/span);
  const k=.5*(span+(first*first-second*second)/span);
  const rise=Math.sqrt(Math.max(.0002,first*first-k*k));
  h.copy(guide).addScaledVector(d,-guide.dot(d)).normalize();
  middle.copy(a).addScaledVector(d,k).addScaledVector(h,rise);
}

function handFrame(target,axis,from,sign){
  z.copy(axis);
  y.subVectors(target,from);
  y.addScaledVector(z,-z.dot(y)).normalize();
  x.crossVectors(y,z).normalize();
  wrist.copy(target).addScaledVector(x,.026*sign).addScaledVector(y,-.064);
  frame.makeBasis(x,y,z).setPosition(wrist);
}

export class HotdogRider{
  constructor(group,light,seatPos,isDriver){
    this.group=group;
    this.light=light;
    this.seatPos=seatPos;
    this.isDriver=isDriver;
    this.characterId=null;
    this.visitor=null;
    this.mesh=null;
    this.visible=false;
  }
  ensure(characterId){
    const id=isCharacter(characterId)?characterId:defaultCharacter(this.isDriver?0:1);
    const asset=this.light?.visitors?.get(id)||this.light?.visitors?.get('f09');
    if(!asset)return false;
    if(this.visitor&&this.characterId===asset.id)return true;
    this.dispose();
    const style=characterStyle(isCharacter(asset.id)?asset.id:'f09');
    const u={
      ...this.light.u,
      alpha:{value:1},
      expression:{value:new T.Vector2()},
      focus:{value:new T.Vector4()},
      motion:{value:new T.Vector4(style,0,0,0)},
    };
    const visitor=this.visitor=new Visitor(asset,{u,style,character:asset.id,scale:1,idle:true,seated:true});
    visitor.shader.uniforms.seatedScale.value=0;
    visitor.shader.uniforms.grasp.value.set(this.isDriver?.96:.28,this.isDriver?.96:.28);
    this.mesh=new T.Mesh(asset.geometry,visitor.shader);
    this.mesh.name=this.isDriver?'Hotdog driver':'Hotdog passenger';
    this.mesh.frustumCulled=false;
    this.mesh.userData.shared=true;
    this.characterId=asset.id;
    this.group.add(this.mesh);
    return true;
  }
  setVisible(v){
    this.visible=!!v;
    if(this.mesh)this.mesh.visible=this.visible;
  }
  update(visible,characterId,t,steerAngle,far=false){
    if(!visible){
      this.setVisible(false);
      return;
    }
    if(!this.ensure(characterId)){
      this.visible=true;
      return;
    }
    const actor=this.visitor;
    const {asset,bind:b,pose:o,shader:{uniforms:u}}=actor;
    this.visible=true;
    this.mesh.visible=true;
    this.mesh.geometry=far&&asset.distant?asset.distant:asset.geometry;

    const [sx,,sz]=this.seatPos;
    const phase=sx*3.1+sz*1.7;
    const breath=Math.sin(t*1.6+phase);
    const yaw=Math.PI;
    const pitch=(this.isDriver?-.09:-.12)+.008*breath;

    // Seat pelvis solidly in the captain's chair cushion pocket.
    chair.set(sx,1.14,sz+.06);
    body.makeRotationFromEuler(euler.set(pitch,yaw,0,'YXZ')).setPosition(chair);
    basis.makeRotationFromEuler(euler.set(.08,yaw,0,'YXZ')).setPosition(chair);
    o[0].multiplyMatrices(basis,b[0]);
    o[1].multiplyMatrices(body,b[1]);

    // Natural head pose: driver glances subtly into turns; passengers look around gently.
    position.copy(actor.head).applyMatrix4(body);
    const headYaw=this.isDriver
      ?yaw-clamp(steerAngle,-.5,.5)*.55+.04*Math.sin(t*.65)
      :yaw+.14*Math.sin(t*.52+phase);
    const headPitch=.03+.02*Math.cos(t*.9+phase);
    head.makeRotationFromEuler(euler.set(headPitch,headYaw,0,'YXZ')).setPosition(position);
    o[2].multiplyMatrices(head,b[2]);

    // Legs: thighs rest along the cushion; knees bend over the front edge into the footwell.
    for(let i=0;i<2;i++){
      const sign=i?1:-1; // i=0 -> R (-1, vehicle +X), i=1 -> L (+1, vehicle -X)
      const j=3+5*i;
      hip.copy(chair).addScaledVector(sideways,sign*.088);
      const footZ=this.isDriver?sz-.38:sz-.33;
      ankle.set(sx-sign*.105,.86,footZ);
      basis.makeRotationY(yaw).setPosition(ankle);
      o[j+2].multiplyMatrices(basis,b[j+2]);
      ankle.copy(actor.soles[i].foot).applyMatrix4(o[j+2]);
      pole.set(-sign*.12,.80,-.60);
      bendJoint(hip,ankle,pole,.437,.422,knee);
      limb(o[j],b[j],hip,knee,.459,sideways);
      limb(o[j+1],b[j+1],knee,ankle,.447,sideways);
    }

    // Arms: driver grips the rotating steering wheel at 9:30 / 2:30; passengers rest hands on lap.
    const wheelRoll=steerAngle*2.4;
    for(let i=0;i<2;i++){
      const sign=i?1:-1;
      const j=6+5*i;
      shoulder.copy(actor.shoulder[i]).applyMatrix4(body);
      if(this.isDriver){
        const ang=(i?Math.PI-.28:.28)+wheelRoll;
        const lx=Math.cos(ang)*WHEEL_R;
        const ly=Math.sin(ang)*WHEEL_R;
        grasp.set(
          WHEEL_X+lx,
          WHEEL_Y+ly*COS_TILT,
          WHEEL_Z+ly*SIN_TILT
        );
        // Align knuckles roughly along the rim tangent so fingers wrap cleanly around the wheel.
        const tx=-Math.sin(ang),ty=Math.cos(ang);
        knuckles.set(tx*sign,ty*COS_TILT*sign,ty*SIN_TILT*sign).normalize();
        pole.set(-sign*.75,-.85,.55);
        handFrame(grasp,knuckles,shoulder,sign);
        bendJoint(shoulder,wrist,pole,.31,.279,elbow);
        handFrame(grasp,knuckles,elbow,sign);
        bendJoint(shoulder,wrist,pole,.31,.279,elbow);
        u.grasp.value.setComponent(i,.98);
      }else{
        grasp.set(sx-sign*.10,1.36,sz-.16);
        knuckles.set(sign*.22,-.18,-.96).normalize();
        pole.set(-sign*.16,-.72,.66);
        handFrame(grasp,knuckles,shoulder,sign);
        bendJoint(shoulder,wrist,pole,.31,.279,elbow);
        handFrame(grasp,knuckles,elbow,sign);
        bendJoint(shoulder,wrist,pole,.31,.279,elbow);
        u.grasp.value.setComponent(i,.28);
      }
      limb(o[j],b[j],shoulder,elbow,.31,sideways);
      limb(o[j+1],b[j+1],elbow,wrist,.279,sideways);
      o[13+i].multiplyMatrices(frame,b[13+i]);
    }

    const blink=Math.max(0,1-Math.abs((t+phase)%4.3-1.4)/.09);
    u.motion.value.y=breath;
    u.expression.value.set(blink,.18);
    u.focus.value.set(.04*Math.sin(t*1.1+phase),-.02,.08,0);
  }
  dispose(){
    this.mesh?.removeFromParent();
    this.visitor?.shader.dispose();
    this.mesh=null;
    this.visitor=null;
    this.characterId=null;
    this.visible=false;
  }
}
