import {RAD,clamp,mix,wrap} from './geo.js';

// The compass gives the direction the wind comes FROM. Hull coordinates
// are metres, +x to starboard and -z to the bow. Angles on the map and
// state.yaw are clockwise degrees. Rig angles are always in radians.
export const breezeFrom=299*RAD,cruiseWind=5.85;
export const tight=5*RAD,eased=84*RAD,closeHauled=49*RAD;
export const boatClearance=2.22;
export const isAfloat=mode=>mode==='kayak'||mode==='sail';
export const bearing=(dx,dz)=>Math.atan2(dx,-dz);
export const deg=a=>(a/RAD+720)%360;
export const bend=(a,b,x)=>{
  const t=clamp((x-a)/(b-a));return t*t*(3-2*t)
};

// Shared by the eye position and the skipper climbing across the hull.
export const crouch=crew=>1-bend(.137,.728,Math.abs(crew));

export const handRelease=crew=>1-bend(.304,.958,Math.abs(crew)/.68);

// A long shift and shorter gusts propagate across the bay on the same
// northwesterly air stream. Adjacent boats sample nearly identical wind.
export function lakeWind(x,z,t,out={}){
  const front=t-(x*.874+z*.486)/cruiseWind;
  out.from=breezeFrom+RAD*(2.9*Math.sin(.046*front)+1.6*Math.sin(.123*front+.008*z));
  out.speed=cruiseWind+.46*Math.cos(.216*front)+.47*Math.sin(.089*front-.005*x)+.17*Math.sin(.591*front);
  return out
}

// Adding the boat velocity to the vector pointing upwind gives the
// apparent wind on the moving mast. This is what the pennant and telltales
// see. Retain the previous tack through small oscillations on a dead run.
export function apparentWind(wind,heading,forward,side,last=1,out={}){
  const a=wrap(wind.from-heading);
  const cross=wind.speed*Math.sin(a)+side;
  const along=wind.speed*Math.cos(a)+forward;
  out.trueAngle=a;
  out.angle=Math.atan2(cross,along);
  out.speed=Math.hypot(cross,along);
  out.tack=Math.abs(cross)<.20?last:Math.sign(cross);
  return out
}

// A small displacement dinghy at 11 knots of wind. The smooth polar
// covers the stall, the rise onto a reach and the loss on a dead run.
// It is an estimate for the game and not a measured class rating.
const polar=[
  [31,0],[35,.42],[39,1.47],[45,2.24],[56,2.68],[71,3.08],[89,3.38],
  [106,3.49],[119,3.41],[136,3.17],[156,2.72],[170,2.51],[180,2.37]
];
export function polarSpeed(trueAngle){
  const degrees=Math.abs(trueAngle)/RAD;
  if(degrees<31)return 0;
  for(let i=1;i<polar.length;i++){
    const [next,b]=polar[i];
    if(degrees<=next){
      const [last,a]=polar[i-1];
      return mix(a,b,(degrees-last)/(next-last))
    }
  }
  return polar[polar.length-1][1]
}
export const idealSheet=apparent=>clamp(.53*Math.abs(apparent)-3.4*RAD,tight,eased);
export function pointOfSail(a){
  const n=Math.abs(a)/RAD;
  return n<34?'In irons':n<55?'Close-hauled':n<78?'Close reach':
    n<107?'Beam reach':n<158?'Broad reach':'Running'
}

// Reserve some speed for gusts and for the approach to a tack. In a
// short channel with no room to tack the guide sculls the rudder instead.
export function pilotLimit(heading){
  const a=Math.abs(wrap(breezeFrom-heading));
  return a<43*RAD?.76:Math.min(3.25,polarSpeed(a)*.932)
}
