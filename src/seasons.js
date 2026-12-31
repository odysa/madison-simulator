import {clamp} from './geo.js';
import {madisonParts} from './madison-time.js';

// Each season is drawn for one typical day. The dates are my estimates of
// full leaf-out, midsummer, peak color and the usual snow cover in Madison.
export const SEASONS={
  spring:{label:'Spring',day:[5,8],bare:0,green:1,fresh:1,litter:.12,snow:0},
  summer:{label:'Summer',day:[7,10],bare:0,green:1,fresh:0,litter:0,snow:0},
  fall:{label:'Fall',day:[10,14],bare:0,green:0,fresh:0,litter:1,snow:0},
  winter:{label:'Winter',day:[1,20],bare:1,green:0,fresh:0,litter:.35,snow:.86}
};
// First day of each season on campus, by what the trees look like.
const STARTS=[[4,20,'spring'],[6,1,'summer'],[9,20,'fall'],[11,15,'winter']];
export function seasonOf(date){
  const {month,day}=madisonParts(date);
  let season='winter';
  for(const [m,d,name] of STARTS)if(month>m||month===m&&day>=d)season=name;
  return season
}
// Grass tips still show through a few centimeters of snow.
const FULL_COVER=.1;
export const snowCover=depth=>depth>.004?clamp(.3+.7*depth/FULL_COVER):0;
