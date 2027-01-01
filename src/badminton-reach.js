// What a player can reach, and how long a swing takes.
import {clamp} from './badminton-flight.js';

export const HUMAN={react:.14,speed:4.7,accel:12.5};
export const SWING=.11;   // from letting go to contact
export const HOLD=.45;    // to a full backswing
export const EARLY=.34;   // let go sooner than this and the racket misses
export const SWEET=.045;  // timing error that still counts as clean
// The highest contact, standing and jumping. Elite men average 2.78 m on a
// jump smash. https://ojs.ub.uni-konstanz.de/cpa/article/download/990/903
export const TOP=2.6,LEAP=2.95;
// Matched to the arm the visitor model can really extend. The backhand is
// a little shorter and nobody reaches far behind.
export function span(p,b){
  const forward=(p.z-b.z)*p.side,right=(b.x-p.x)*p.side;
  return Math.hypot(right<0?right*1.12:right,forward<0?forward*2.1:forward)
}
export function reach(p,b,top=TOP){
  const v=(b.y-1.3)/(b.y>1.3?top-1.3:1.9);
  return (span(p,b)/1.7)**2+v*v
}
export const strain=(p,b,k)=>clamp((span(p,b)/1.7-.6)*k,0,.35);
export const canHit=(p,b,top=TOP)=>reach(p,b,top)<=1&&b.z*p.side>.03&&b.y>.1;
