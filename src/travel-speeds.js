import {clamp,mix} from './geo.js';

// Speeds are in metres per second. Set both bike limits in HUD units.
const mph=.44704;

// Keyboard and analogue steering share the same vehicle limits with route
// following. A tour may cruise below the physical maximum on narrow paths.
export function travelSpeed(mode,boost=false){
  if(mode==='sail')return boost?5.5:3.67;
  if(mode==='kayak')return boost?6.7:4.2;
  if(mode==='hotdog')return (boost?34:22)*mph;
  if(mode==='recumbent')return (boost?20:14)*mph;
  // What an ordinary car can do. car-motion.js holds it to the posted limit without Shift.
  if(mode==='car')return 120*mph;
  if(mode==='bike')return (boost?23:16)*mph;
  return boost?4.54:2.23
}
export function steeringRate(mode,speed){
  if(mode==='sail')return mix(46,58,clamp(Math.abs(speed)/2.2));
  if(mode==='kayak')return 78;
  if(mode==='hotdog')return mix(86,38,clamp((Math.abs(speed)-4)/14));
  if(mode==='recumbent')return mix(95,42,clamp((Math.abs(speed)-6)/20));
  return mode==='bike'?99:110
}
