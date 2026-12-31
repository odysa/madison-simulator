import * as T from 'three';

// Solve the arms in the paddle's frame. The fingers ride on the shaft,
// the shoulders turn with the torso and each elbow swings out and down.
// Coordinates in metres. Both arms remain part of the paddle's draw.
const forward=new T.Vector3(0,0,1);
const lower=.273,upper=.322;
const shoulder=new T.Vector3(),reach=new T.Vector3(),pole=new T.Vector3();
const forearm=new T.Vector3(),bicep=new T.Vector3(),base=new T.Vector3();
const roll=new T.Quaternion(),fold=new T.Quaternion(),inverse=new T.Quaternion();

export class Paddler{
  constructor(){
    this.joints=Array.from({length:4},()=>new T.Matrix4());
    this.arms=[-1,1].map(side=>({
      side,wrist:new T.Vector3(.29*side,-.012,.071),
      elbow:new T.Vector3(),shoulder:new T.Vector3()
    }))
  }
  fit(paddle){
    inverse.copy(paddle.quaternion).invert();
    for(let i=0;i<2;i++){
      const {wrist,elbow,shoulder:socket,side}=this.arms[i];
      // Small torso lean on the reaching side keeps a soft bend even
      // near the catch. The shoulder then recedes with the pull.
      base.copy(wrist).applyQuaternion(paddle.quaternion).add(paddle.position);
      shoulder.set(.209*side+paddle.position.x*.39,-.183+.22*(base.y+.205),
        -.108+.54*(base.z+.605));
      shoulder.sub(paddle.position).applyQuaternion(inverse);
      reach.subVectors(shoulder,wrist);
      const length=Math.min(lower+upper-.003,reach.length());
      reach.normalize();
      socket.copy(wrist).addScaledVector(reach,length);
      pole.set(.826*side,-.765+.59*(base.y+.18),.115).applyQuaternion(inverse);
      pole.addScaledVector(reach,-reach.dot(pole)).normalize();
      const along=(length*length+lower*lower-upper*upper)/(2*length);
      const lateral=Math.sqrt(Math.max(0,lower*lower-along*along));
      elbow.copy(wrist).addScaledVector(reach,along).addScaledVector(pole,lateral);

      forearm.subVectors(elbow,wrist).normalize();
      bicep.subVectors(socket,elbow).normalize();
      roll.setFromUnitVectors(forward,forearm);
      fold.setFromUnitVectors(forearm,bicep).multiply(roll);
      this.joints[2*i].makeRotationFromQuaternion(roll).setPosition(wrist);
      base.copy(elbow).addScaledVector(bicep,-lower);
      this.joints[2*i+1].makeRotationFromQuaternion(fold).setPosition(base)
    }
  }
}

export const sleeveTransform=`
uniform mat4 joints[4];
void fitSleeve(inout vec3 p,inout vec3 n){
  int id=p.x<0.?0:2;
  vec3 origin=vec3(sign(p.x)*.29,0.,0.);
  vec3 rest=p-origin;
  float t=smoothstep(.207,.348,rest.z);
  mat4 elbow=joints[id]*(1.-t)+joints[id+1]*t;
  // Keep the rib cuff inside the glove and allow the nylon to flex
  // above it. A slightly wider outer crease covers elbow compression.
  float f=smoothstep(.006,.104,rest.z);
  mat3 cuff=mat3(1.,0.,0.,0.,.913,.408,0.,-.408,.913);
  vec3 seam=joints[id][3].xyz+cuff*rest;
  p=mix(seam,(elbow*vec4(rest,1.)).xyz,f);
  n=normalize(mix(cuff*n,mat3(elbow)*n,f));
}
`;
