import * as T from 'three';
const P=T.Vector3;
const tmpV=new P(),work=new P(),origin=new P();
const hinge=new P(.068,.175,.982).normalize(),finger=new P(-.511,-.827,.224).normalize();
const smooth=T.MathUtils.smoothstep;
// Reproduce the material's skinning on extremities. Test the visible
// sole and finger vertices, not just ankle or wrist targets.
export function position(actor,index,worldSpace=false){
 const {jointIds:j,weights:w,position:p}=actor.mesh.geometry.attributes;
 const {pose,shader:{uniforms:u}}=actor.visitor;
 const v=work.fromBufferAttribute(p,index);
 if(j.getX(index)>=13){
   const sign=-Math.sign(v.x);
   v.x*=sign;v.sub(u.knuckle.value);
   const reach=v.dot(finger),c=j.getX(index)===13?u.grasp.value.x:u.grasp.value.y;
   const a=smooth(reach,-.004,.019)*c,b=smooth(reach,.031,.051)*c*.62;
   v.addScaledVector(finger,-.033).applyAxisAngle(hinge,b).addScaledVector(finger,.033);
   v.applyAxisAngle(hinge,a).add(u.knuckle.value);
   v.x*=sign
 }
 const out=origin.setScalar(0);
 for(let k=0;k<4;k++){
   const amt=w.getComponent(index,k);
   if(!amt)break;
   out.addScaledVector(tmpV.copy(v).applyMatrix4(pose[j.getComponent(index,k)]),amt)
 }
 if(actor.visitor.cup&&j.getX(index)===13){
   const c=actor.visitor.cup,dx=out.x-c.x,dz=out.z-c.z;
   const radius=.039+.087*(out.y-c.y);
   const amount=Math.max(1,radius/Math.max(.001,Math.hypot(dx,dz)));
   out.x=c.x+dx*amount;out.z=c.z+dz*amount
 }
 return worldSpace?out.applyMatrix4(actor.mesh.matrix):out
}
export function parts(actor,...bones){
 const g=actor.mesh.geometry;
 return Array.from(new Set(g.index.array)).filter(i=>bones.includes(g.attributes.jointIds.getX(i)))
}
