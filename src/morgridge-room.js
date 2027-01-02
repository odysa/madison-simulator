// node scripts/venue-bake.mjs src/morgridge-room.js public/inside/morgridge.bin 64
import {openVenue} from './venue-visit.js';
import {within} from './venue-plan.js';
import {plan,auditorium} from './morgridge-plan.js';
import {furnish} from './morgridge-fixtures.js';
import {extra as people} from './morgridge-people.js';
export {plan,furnish};

export function roomName(walk,x,z,foot){
  const area=walk.areaAt(x,z,foot);
  if(area==='Main stairs'||area==='WARF Centennial Terrace')return area;
  const [u,v]=walk.inside(x,z);
  switch(walk.levelAt(foot)){
    case 0:
      if(v<19&&u<36)return u<21?'Classroom B2550':'Classroom B2556';
      if(v>=34&&v<46&&u<45)return 'Classroom B2590';
      break;
    case 1:
      if(v>73)return 'Classroom 1524';
      if(v>54&&u<16)return 'Orchard Atrium';
      if(within(auditorium,u,v))return 'Hello World Auditorium';
      if(Math.hypot(u-23,v-42)<4.6)return 'Ground Truth';
      break;
    case 7:
      if(v>22||u>33)return 'Seventh-floor atrium'
  }
  return area
}
const extra=ctx=>({...people(ctx),areaAt:(x,z,foot)=>roomName(ctx.walk,x,z,foot)});
export const createMorgridge=options=>openVenue({plan,furnish},{...options,bake:'inside/morgridge.bin',extra});
