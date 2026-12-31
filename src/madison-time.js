import {RAD,clamp} from './geo.js';

const ZONE='America/Chicago';
// Bascom Hill, close enough for the whole campus.
export const MADISON={latitude:43.0766,longitude:-89.4125};
const DAY=864e5,HOUR=36e5,MINUTE=6e4;
// The upper edge of the sun with average refraction.
const HORIZON=-.833;

const fields=new Intl.DateTimeFormat('en-US',{timeZone:ZONE,hourCycle:'h23',
  year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'});
const clock=new Intl.DateTimeFormat('en-US',{timeZone:ZONE,hour:'numeric',minute:'2-digit'});
const calendar=new Intl.DateTimeFormat('en-US',{timeZone:ZONE,weekday:'short',month:'short',day:'numeric'});

export const clockText=date=>clock.format(date).replace('\u202f',' ');
export const dateText=date=>calendar.format(date);
export function madisonParts(date){
  const parts={};
  for(const {type,value} of fields.formatToParts(date))if(type!=='literal')parts[type]=Number(value);
  return parts
}
// The moment when a clock in Madison shows this date and time of day.
export function madisonDate(year,month,day,hour=0){
  const wall=Date.UTC(year,month-1,day)+hour*HOUR;
  let instant=wall;
  // The second pass settles the offset on days when the clocks change.
  for(let i=0;i<2;i++){
    const p=madisonParts(new Date(instant));
    instant+=wall-Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)
  }
  return new Date(instant)
}

// Low-precision solar coordinates from the Astronomical Almanac, good to
// about a hundredth of a degree until 2050. Angles are in degrees.
export function sunAt(date){
  const n=date.getTime()/DAY+2440587.5-2451545;
  const mean=280.46+.9856474*n,anomaly=(357.528+.9856003*n)*RAD;
  const longitude=(mean+1.915*Math.sin(anomaly)+.02*Math.sin(2*anomaly))*RAD;
  const tilt=(23.439-4e-7*n)*RAD;
  const ascension=Math.atan2(Math.cos(tilt)*Math.sin(longitude),Math.cos(longitude));
  const declination=Math.asin(Math.sin(tilt)*Math.sin(longitude));
  const sidereal=(280.46062+360.98564737*n+MADISON.longitude)*RAD;
  const hour=sidereal-ascension,latitude=MADISON.latitude*RAD;
  const up=Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(hour);
  const east=-Math.cos(declination)*Math.sin(hour);
  const north=Math.sin(declination)*Math.cos(latitude)-Math.cos(declination)*Math.sin(latitude)*Math.cos(hour);
  return {altitude:Math.asin(clamp(up,-1,1))/RAD,
    azimuth:(Math.atan2(east,north)/RAD+360)%360,
    // The game's axes: x east, y up, z south.
    direction:[east,up,-north]}
}
function crossing(from,to){
  const rising=sunAt(to).altitude>sunAt(from).altitude;
  let a=from.getTime(),b=to.getTime();
  while(b-a>MINUTE/4){
    const middle=(a+b)/2;
    if(sunAt(new Date(middle)).altitude>HORIZON===rising)b=middle;else a=middle
  }
  return new Date(b)
}
export function sunTimes(year,month,day){
  const start=madisonDate(year,month,day);
  const late=madisonDate(year,month,day,11.5).getTime();
  let noon=madisonDate(year,month,day,12);
  for(let m=0;m<150;m+=2){
    const t=new Date(late+m*MINUTE);
    if(sunAt(t).altitude>sunAt(noon).altitude)noon=t
  }
  return {sunrise:crossing(start,noon),noon,sunset:crossing(noon,new Date(start.getTime()+DAY))}
}
export const later=(date,hours)=>new Date(date.getTime()+hours*HOUR);
