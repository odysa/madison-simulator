// What follows from the numbers of a motorcycle, worked out once for all of them.
//   export const mine=motorcycle({id,name,size,wheels,grips,...});   // see motorcycle-sport.js
// Metres and radians, origin on the ground midway between the axles, +z
// forward, +y up, +x the rider's left. No shapes and no three.js here: these
// numbers load with the page, the shapes when somebody gets on.
import {RAD,TAU} from './geo.js';

// The gloves are made for a grip as thick as this.
export const gripRadius=.017;
const vec=(a,b)=>b.map((v,i)=>v-a[i]);
const plus=(a,b,f=1)=>a.map((v,i)=>v+b[i]*f);
const unit=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const tint=c=>[16,8,0].map(s=>(c>>s&255)/255);
// Where the left lever passes the resting index finger, as millimetres in the
// frame of the grip.
const reach=[[-146.7,-10.2,-27.4],[-116.4,-10.2,-44],[-54.1,-9.9,-57.5],[17.2,-7.2,-64.7]];

// On every motorcycle: gravity, kg of the rider with helmet and boots, density of the air in kg/m3, and
// how much a tire grows with the square of the speed.
export const gravity=9.81,rider=80,density=1.2,growth=2.8e-6;

export function motorcycle(b){
  const {size,wheels,trail,engine}=b,ride={...b.ride,base:b.size.wheelbase},[near,far]=b.grips;
  // Millimetres along the grip to its end, up from it and back to the elbow,
  // as on the other cockpits. s is 1 for the right hand, on the negative side.
  const centre=plus(near,far).map(v=>v/2),along=unit(vec(near,far)),above=unit(plus([0,1,0],along,-along[1])),back=cross(above,along);
  const bar=(s,[u,v,w])=>{
    const p=centre.map((c,i)=>c+(along[i]*u+above[i]*v+back[i]*w)*.001);
    return [-s*p[0],p[1],p[2]]
  };
  const slope=Math.tan(size.rake),side=ride.side??ride.grip,full=Math.min(ride.lean,Math.atan(side)/RAD);
  return {
    gripRadius,
    // A black jacket with a band in the color of the helmet's stripe.
    jacket:{cloth:[.040,.040,.044],band:tint(b.helmet.stripe),line:[.86,.86,.86]},
    lever:reach.map(p=>bar(-1,p)),
    ...b,ride,
    size:{body:size.width,...size},
    // How far forward the line is about which the bars turn, at a height.
    stem:y=>wheels.front.z+trail-slope*y,
    bar,grip:{centre,along,above,back},
    // Where the glove ends, on the right.
    cuff:bar(1,[0,-14,88]),
    // How tight it turns with the bars at the lock. circle is the radius of the front wheel's track, as
    // makers and road tests give it for an upright motorcycle. The rear wheel cuts inside it.
    tight:Math.sqrt(size.circle**2-size.wheelbase**2),
    // Half as wide as cars and people see it. Mirrors do not count.
    half:Math.max(.4,(size.body??size.width)/2),
    // Sideways a sport tire holds more than it can push: g in a bend, and the lean in degrees, in passing
    // and at most, where the pegs scrape or the tires let go.
    side,
    lean:[Math.min(30,.85*full),full],
    // Meters per second in a held turn, round a street corner. Nobody hangs off in town.
    cornering:Math.round(100*Math.sqrt(53.5*Math.tan(Math.min(40,full)*RAD)))/100,
    // The most the brakes do, m/s2: the tires give out, or the rear wheel lifts.
    braking:gravity*Math.min(ride.grip,(1-ride.front)*ride.base/ride.height)*ride.brake[0],
    // Turns of the crank per minute at 1 m/s, for neutral and each gear, before the tire grows.
    perMeter:[0,...engine.ratios.map(r=>r*60/(TAU*ride.radius))]
  }
}
