// All motorcycles of the game, in the order of the list. bikeOf() gives the one
// with this id, and the first one for every id that does not exist.
import {sport} from './motorcycle-sport.js';
import {tourer} from './motorcycle-tourer.js';
import {vfour} from './motorcycle-vfour.js';
import {racer} from './motorcycle-racer.js';
import {cruiser} from './motorcycle-cruiser.js';

export const BIKES=[sport,tourer,vfour,racer,cruiser];
// What people compare, in one short line: horsepower at the crank, seconds from 0 to 60 mph and top
// speed, from the makers and from road tests of the real ones, or the closest estimate.
export const figures=({performance:{hp,sixty,top}})=>`${hp}\u00a0hp · 0–60 in\u00a0${sixty.toFixed(1)}\u00a0s · ${top}\u00a0mph`;
export const isBike=id=>BIKES.some(b=>b.id===id);
export const bikeOf=id=>BIKES.find(b=>b.id===id)??sport;
