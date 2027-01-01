// UW 397 (Health Sciences Learning Center, 750 Highland Ave).
// Heights are absolute metres above the Lake Mendota datum (b[3] = 4.73 m).
import {axis,middle,crown,underside,half,start} from './highland-link.js';

export const hslcId=107463323;
export const datum=4.73;
export const lowRoof=10.60,lowParapet=10.82;
export const northRoof=19.80,northParapet=20.02,stairTop=20.62;
export const mainRoof=24.35,mainParapet=24.60;
export const atriumRoof=24.50,atriumParapet=24.66;
export const pentRoof=29.68,pentParapet=29.92;

// Primary directory east entrance (edge 23), north drop-off entrance (edge 13),
// and secondary south-east walk entrance (edge 25).
export const eastDoor=[-2433.861,-60.73];
export const northDoor=[-2450.4,-101.15];
export const seDoor=[-2401.1,-50.65];

// Curved window band sweeping from HSLC's recessed east atrium into the
// west cut plane of the Highland Avenue skywalk (#317, highland-link.js).
const C=.809198768,S=-.587534981;
const uS=start(half),uN=start(-half);
const S0=[-2436.9,-68.2],N0=[-2436.9,-72.5];
const S1=axis(uS,middle(uS)+half);
const N1=axis(uN,middle(uN)-half);
const Sc1=[-2423.8,-68.2],Sc2=[S1[0]-12.2*C,S1[1]-12.2*S];
const Nc1=[-2424.8,-72.5],Nc2=[N1[0]-12.2*C,N1[1]-12.2*S];
const cS1=crown(uS),cN1=crown(uN);
const uBotS1=underside(uS),uBotN1=underside(uN);
const c0=14.32,uBot0=10.06;

function bez(p0,p1,p2,p3,t){
  const u=1-t,u2=u*u,t2=t*t;
  return [
    u2*u*p0[0]+3*u2*t*p1[0]+3*u*t2*p2[0]+t2*t*p3[0],
    u2*u*p0[1]+3*u2*t*p1[1]+3*u*t2*p2[1]+t2*t*p3[1]
  ]
}
export function bendSouth(t){return bez(S0,Sc1,Sc2,S1,t)}
export function bendNorth(t){return bez(N0,Nc1,Nc2,N1,t)}
export function bendCrown(south,t){return c0+((south?cS1:cN1)-c0)*t}
export function bendUnderside(south,t){return uBot0+((south?uBotS1:uBotN1)-uBot0)*t}

// Closed polygon of the curved skywalk bend (clockwise for flat/shadow volumes).
export function bendRing(steps=8){
  const pts=[];
  for(let k=0;k<=steps;k++)pts.push(...bendNorth(k/steps));
  for(let k=steps;k>=0;k--)pts.push(...bendSouth(k/steps));
  return pts
}

// Low NE sandstone roof plateau behind (north of) the curved skywalk bend (10.60 m).
export function neLowRing(steps=6){
  const pts=[-2432.873,-98.056,-2410.1,-97.7];
  for(let k=steps;k>=1;k--)pts.push(...bendNorth(k/steps));
  pts.push(-2432.597,-72.6);
  return pts
}

// Low west annex & hospital connector roof plateau (10.60 m).
export const westLowRing=[
  -2557.8,-58.3,-2529.8,-57.3,-2530.0,-64.9,-2526.3,-64.8,-2526.2,-72.3,
  -2519.9,-76.2,-2505.7,-59.5,-2509.9,-59.4,-2509.7,-39.5,-2526.9,-39.7,
  -2526.8,-54.1,-2555.1,-54.8,-2558.8,-51.4,-2564.0,-57.1,-2560.3,-60.8
];

// Stepped upper footprints fitted to the 2024 USGS 3DEP returns and Dane County aerial.
export const mainRing=[
  -2499.9,-90.4,-2493.209,-92.503,-2493.4,-75.5,-2492.4,-70.351,-2478.0,-70.5,
  -2477.5,-72.8,-2470.5,-72.8,-2470.5,-70.6,-2436.95,-70.894,
  -2436.95,-68.2,-2437.0,-68.2,-2436.9,-63.9,-2433.9,-63.9,
  -2433.8,-55.8,-2401.1,-54.8,-2401.1,-46.5,-2396.7,-46.5,
  -2396.9,-20.2,-2402.1,-20.2,-2402.1,-23.2,-2447.6,-24.0,
  -2447.6,-23.0,-2452.6,-22.9,-2452.6,-24.1,-2508.4,-24.8,
  -2508.3,-39.5,-2509.731,-39.515,-2509.92,-59.42,-2505.666,-59.46,
  -2519.895,-72.626,-2519.948,-76.188,-2518.0,-77.4,-2520.0,-80.1,-2513.9,-83.8
];

// Central curved atrium clerestory spine rising ~0.53 m above the main roof.
export const atriumSpine=[
  -2470.5,-73.0,-2436.95,-73.0,-2436.95,-69.1,-2470.5,-69.1
];

// Curved three-storey north library wing (excluding the projecting stair bay).
export const northRing=[
  -2448.5,-98.3,-2432.873,-98.056,-2432.597,-70.5,-2492.4,-70.351,
  -2493.4,-75.5,-2493.209,-92.503,-2485.9,-94.8,-2478.7,-96.5,-2462.3,-98.3,-2452.2,-98.3
];

// Projecting glazed stair/elevator bay centered over the north drop-off entrance.
export const stairRing=[
  -2452.2,-98.3,-2452.2,-101.2,-2448.6,-101.1,-2448.5,-98.3
];

// Central rooftop mechanical penthouse screen (L-shaped per 2024 USGS 3DEP returns).
export const penthouseRing=[
  -2486.498,-58.262,-2438.07,-58.722,-2437.902,-41.073,-2437.742,-41.075,
  -2437.693,-35.855,-2437.983,-35.852,-2437.895,-26.682,-2457.075,-26.5,
  -2457.162,-40.55,-2486.329,-40.493
];

export function hslcGround(w,apron){
  const b=w.buildings.find(b=>b[0]===hslcId);
  if(b?.[6][0].length!==86)return;
  const p=b[6][0];
  // Recess the ground collision wall cleanly into the east entrance vestibule
  // (edge 23) and north drop-off doorway (edge 13) so visitors can walk right
  // under each entrance canopy up to the doors while keeping all walls solid.
  b.groundRings=[[
    ...p.slice(0,24),
    -2452.2,-100.35,-2448.6,-100.25,
    ...p.slice(28,44),
    -2433.9,-63.9,-2433.89,-63.05,-2435.05,-63.05,-2435.05,-56.85,-2433.82,-56.85,
    ...p.slice(46)
  ]];
  // East recessed entrance vestibule & forecourt landing.
  apron([-2435.3,-64.4,-2428.0,-64.4,-2428.0,-56.2,-2435.3,-56.2]);
  // South-east walk doorway landing.
  apron([-2401.6,-53.8,-2398.4,-53.8,-2398.4,-46.9,-2401.6,-46.9]);
  // North drop-off entrance plaza connecting the turnaround curb to the north doors.
  apron([-2458.5,-112.2,-2442.5,-112.2,-2442.5,-98.0,-2458.5,-98.0])
}

export function hslcShadow(m,b,volume){
  volume(m,b.groundRings||b[6],.22,lowRoof,lowParapet);
  volume(m,[bendRing(6)],10.0,14.28,14.44);
  volume(m,[northRing],lowRoof,northRoof,northParapet);
  volume(m,[stairRing],8.35,stairTop,stairTop+.12);
  volume(m,[mainRing],lowRoof,mainRoof,mainParapet);
  volume(m,[penthouseRing],mainRoof,pentRoof,pentParapet)
}
