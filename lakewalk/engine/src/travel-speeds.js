import {clamp,mix} from './geo.js';

// Keyboard and analogue steering share the same vehicle limits with route
// following. A tour may cruise below the physical maximum on narrow paths.
export function travelSpeed(mode,boost=false){
  if(mode==='sail')return boost?5.5:3.67;
  if(mode==='kayak')return boost?6.7:4.2;
  if(mode==='recumbent')return boost?26.8224:17.8816;
  if(mode==='bike')return boost?9.74:6.52;
  return boost?4.54:2.23
}
export function steeringRate(mode,speed){
  if(mode==='sail')return mix(46,58,clamp(Math.abs(speed)/2.2));
  if(mode==='kayak')return 78;
  if(mode==='recumbent')return mix(95,42,clamp((Math.abs(speed)-6)/20));
  return mode==='bike'?99:110
}
