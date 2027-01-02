// Metres east and south of the NW corner. Level 0 is the garden.
export const origin={x:-585.4,z:423},angle=0,floor=7.47;
export const LEVELS=[-6,0,6.47,12.25,16.6,20.95,25.3,29.65];
export const pose=(u,v,yaw=0,pitch=0,level=1)=>({
  x:origin.x+u,z:origin.z+v,y:floor+LEVELS[level],yaw,pitch
});
export const thresholds=[[1.9,53.7,57,'orchard'],[66,7.9,237,'university'],[42,46.1,305,'courtyard']];
const offset=([u,v,yaw],d)=>{
  const a=yaw*Math.PI/180;
  return pose(u+d*Math.sin(a),v-d*Math.cos(a),yaw,4)
};
export const doors=thresholds.map(t=>offset(t,-1.7));
export const orchardStop={...offset(thresholds[0],-4.7),pitch:16};
export const arrivals=thresholds.map(t=>({id:'morgridge-'+t[3],stop:'uw-729',...offset(t,2.5)}));
