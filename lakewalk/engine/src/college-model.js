import {Library} from './college-frame.js';
import {shell} from './college-structure.js';
import {center} from './college-center.js';
import {west} from './college-west.js';
import {cafe} from './college-cafe.js';
import {east} from './college-east.js';

// No draw quality flags enter geometry generation. Pack the same light
// chart at bake time and at every visit, regardless of display density.
export const parts=[...shell,...center,...west,...cafe,...east];
export function collegeModel(bake=false){
  const room=new Library(bake);
  for(const part of parts)part(room);
  return room.finish()
}
