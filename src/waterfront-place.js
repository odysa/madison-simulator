// A travel pin is a camera position. The closest pin can be on the
// other side of the park or on land behind a kayak.
import {closest,contains,inPolygon} from './geo.js';
import {isAfloat} from './sailing-rules.js';
import {waterline,stepRun,west} from './waterfront.js';
import {fishingStops} from './fishing-trip.js';
import {WINTER_CARNIVAL_CENTER} from './winter-lake-site.js';

export const WATER_MODE_RANGE=150;
export const WATER_MODE_HIDE=160;

export function waterModesVisible(world,state,interior=null,wasVisible=false){
  if(!world?.water?.length)return true;
  if(interior||world.lakeFrozen)return false;
  if(isAfloat(state?.mode)||world.onWater(state.x,state.z)||world.deck(state.x,state.z))return true;
  const d=closest(world.water[0][0],state.x,state.z,true).dist;
  return wasVisible?d<=WATER_MODE_HIDE:d<=WATER_MODE_RANGE
}

// Simplified northern section of OSM way 367889213, including the walk
// between the green and the water. Stop at the north side of the Red Gym.
const northPark=[72,4,88,2,111,7,124,7,144,4,148,10,143,18,147,23,144,36,72,36];
const [,creek,point]=fishingStops;

export function shoreName(w,x,z,mode){
  if(w.lakeFrozen&&w.onWater(x,z)){
    if(Math.hypot(x-WINTER_CARNIVAL_CENTER.x,z-WINTER_CARNIVAL_CENTER.z)<WINTER_CARNIVAL_CENTER.radius)
      return 'Winter Carnival · Lake Mendota';
    return 'Frozen Lake Mendota'
  }
  if(isAfloat(mode)||mode==='drone'&&w.onWater(x,z)){
    if(Math.hypot(x-creek.x,z-creek.z)<85)return creek.name;
    if(Math.hypot(x-point.x,z-point.z)<115)return point.name;
    return 'Lake Mendota'
  }
  if(x< -56||x>215||z< -43||z>40)return;
  if(x>140&&z<4&&inPolygon(w.goodspeed,x,z))return 'Goodspeed Family Pier';
  if(w.summerPiers&&x>47&&x<71&&z<5&&inPolygon(w.swimPier,x,z))return 'Memorial Union Swim Pier';
  if(x>=west.edge&&x<=144){
    const d=z-waterline(x);
    if(d<0)return;
    if(d<3*stepRun)return 'Lakeside Steps';
    if(x<66&&z<=39)return 'Memorial Union Terrace';
    if(x>=72&&z<=36&&contains(northPark,x,z))return 'Alumni Park'
  }
  if(x<west.edge&&x>=-52&&z>=-3&&z<12)return 'Park Street landing'
}
