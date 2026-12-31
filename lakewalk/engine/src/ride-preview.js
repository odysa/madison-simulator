// A one-shot camera rail on the surveyed centre line of Alumni Way.
// Advance on elapsed foreground time, leaving ordinary input untouched
// when the preview ends. All rendering and measurement stays on device.
export const rideStart={x:85.5,z:76.8,yaw:31,pitch:-12};
export function rideFrame(player,t){
  const u=Math.min(1,Math.max(0,t/15));
  const x=85.5+7*u,z=76.8-26.3*u;
  const foot=player.world.floor(x,z);
  Object.assign(player.state,{x,z,foot,yaw:6+25*Math.cos(2*Math.PI*u),
    pitch:-12+16*Math.sin(Math.PI*u),speed:1.81});
  player.speed=1.81;player.distance=.765+27.217*u;player.eye=foot+1.02;
  return u<1
}
