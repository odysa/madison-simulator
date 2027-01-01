// The west hall on Level 3 of the Nick, Courts 7 and 8, in meters. The match
// court is the origin, in the middle of Court 7. -Z is east, toward the
// fourth-floor track. +X is south, the wall with the signs and high windows.
//
// Plan: the hall sizes come from the published floor maps, scaled by the
// length of the building, and are good to about half a meter.
// https://recwell.wisc.edu/wp-content/uploads/sites/659/2021/06/Nick-Floor-Maps.pdf
// Photos: maple, red borders, gray badminton lines, pads, signs and trusses.
// https://onwisconsin.uwalumni.com/welcome-to-the-nick/
// Estimates: the ceiling and track heights, lamp spacing and three badminton
// courts across each basketball court.
import {COURT} from './badminton-flight.js';

export const HALL={north:-16.6,south:16.5,east:-10.7,west:26.6,top:9.5,deck:4.6};
export const columns=[-9.6,-4.2,4.2,12.5,20.8];
export const crossColumns=Array.from({length:4},(_,i)=>HALL.north+4.1+i*8.27);
export const spots=[];
for(let x=HALL.north+3;x<HALL.south;x+=5.4)
  for(let z=HALL.east+3;z<HALL.west;z+=4.7)spots.push([x,z]);

// Painted rectangles, as x0 z0 x1 z1.
export function courtLines(cx,cz){
  const w=.04,{double:side,single,back,short,long}=COURT,lines=[];
  const down=(x,a,b)=>lines.push([cx+x-w/2,cz+a,cx+x+w/2,cz+b]);
  const across=z=>lines.push([cx-side,cz+z-w/2,cx+side,cz+z+w/2]);
  for(const s of [-1,1]){
    down(s*(side-w/2),-back,back);down(s*(single-w/2),-back,back);
    across(s*(back-w/2));across(s*(long-w/2));across(s*(short+w/2));
    down(0,s>0?short:-back,s>0?back:-short)
  }
  return lines
}
