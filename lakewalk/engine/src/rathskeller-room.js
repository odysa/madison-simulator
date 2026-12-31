import {Workshop} from './rathskeller-frame.js';
import {hall} from './rathskeller-hall.js';
import {northBay} from './rathskeller-bay.js';
import {stift} from './rathskeller-stift.js';
import {lakeview} from './rathskeller-lake.js';
import {oldSeating} from './rathskeller-wood.js';
import {loungeSeating} from './rathskeller-banquette.js';
import {collections} from './rathskeller-steins.js';
import {countersAndKitchen} from './rathskeller-service.js';

// The offline bake and the browser visit the same faces in this order.
// Always construct the full interior, even on compact renderers. Differences
// in lighting, reflections and the outdoor view do not affect its charts.
export const parts=[hall,northBay,stift,lakeview,oldSeating,loungeSeating,collections,countersAndKitchen];
export function roomModel(bake=false){
  const m=new Workshop(bake);
  for(const draw of parts)draw(m);
  return m.end()
}
