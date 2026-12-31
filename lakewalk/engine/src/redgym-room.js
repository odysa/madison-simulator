import {Armory} from './redgym-kit.js';
import {foyer} from './redgym-foyer.js';
import {staircase} from './redgym-stair.js';
import {drillHall} from './redgym-hall.js';
import {trusses} from './redgym-iron.js';
import {gallery} from './redgym-gallery.js';
import {studentCenter} from './redgym-lounge.js';
import {seating} from './redgym-tables.js';
import {details} from './redgym-details.js';

export const parts=[foyer,staircase,drillHall,trusses,gallery,studentCenter,seating,details];
export function roomModel(bake=false){
  const m=new Armory(bake);
  for(const build of parts)build(m);
  return m.end()
}
