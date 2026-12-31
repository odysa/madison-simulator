// The motorcycles a test runs over: all of them, or one with BIKE=<id>.
import {BIKES} from '../src/motorcycle-garage.js';

const {BIKE}=process.env;
export const chosen=BIKES.filter(bike=>!BIKE||bike.id===BIKE);
if(!chosen.length)throw new Error('There is no motorcycle '+BIKE);
// What fails says first on which one.
export async function each(check){
  for(const bike of chosen)try{await check(bike,await bike.load())}catch(error){
    error.message=bike.id+': '+error.message;error.stack=bike.id+': '+error.stack;throw error
  }
}
