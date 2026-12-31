// The near and far orthographic sun cameras are recentered on different
// schedules. Keep the same world positions at the same sub-texel phase each
// time, including on hills where the shadow camera also changes elevation.
// This works entirely in the sun's coordinate system.
export function followSun(camera,target,sun,x,y,z,range){
  camera.position.set(x,y,z).addScaledVector(sun,range);
  camera.lookAt(x,y,z);
  camera.updateMatrixWorld();
  const v=camera.matrixWorldInverse.elements,p=camera.projectionMatrix.elements;
  const sx=.5*target.width*p[0],sy=.5*target.height*p[5];
  const u=v[12]*sx+.5*target.width*p[12],w=v[13]*sy+.5*target.height*p[13];
  camera.translateX((u-Math.round(u))/sx);
  camera.translateY((w-Math.round(w))/sy);
  camera.updateMatrixWorld();
}
