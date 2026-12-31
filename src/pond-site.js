// Allen Centennial Garden. The red bridge runs from the double hedge
// towards the rock garden. Coordinates and sources in tests/garden-pond.md.
import {houseId} from './garden-site.js';
import {contains,closest,clamp} from './geo.js';

export const bx=-1100.48,bz=29.47,turn=-.289;
const c=Math.cos(turn),s=Math.sin(turn);
export const point=(u,v)=>[bx+u*c-v*s,bz+u*s+v*c];
export const span=3.965;
export const planks=v=>6.486+.0056*v-.00662*v*v;
export const width=v=>.985+.379*clamp((1.54-Math.abs(v))/.705);
export const rails=[-3.853,-3.119,-2.338,-1.54,-.835,0,.835,1.54,2.338,3.119,3.853];

export const water=5.754;
// The west basin, the rock projection on the north bank and the channel
// under the deck form one outline. Stop the barrier at the outside rail.
export const shore=[
  ...point(-1.084,2.581),-1103.83,33.02,-1105.939,33.576,-1107.14,33.482,
  -1108.58,34.216,-1110.669,34.936,-1111.911,36.045,-1113.617,36.022,
  -1115.482,34.65,-1116.4,32.787,-1118.181,31.88,-1119.334,31.843,
  -1119.68,29.184,-1118.85,27.112,-1117.058,26.184,-1115.7,24.969,
  -1114.875,23.694,-1113.766,23.638,-1112.667,24.439,-1111.577,24.827,
  -1109.876,24.753,-1109.368,23.643,-1108.717,22.821,-1107.693,22.847,
  -1106.895,24.168,-1107.332,25.842,-1106.24,27.678,-1105.026,28.59,
  -1103.504,27.835,...point(-1.09,-1.826)
];
export const pool=[...shore,...point(1.09,-1.656),...point(1.266,.188),...point(1.063,2.159)];
export const tea={x:-1124.394,z:29.052,y:7.061,r:1.469};

// Two green slatted benches face the lower loop. Their seats and
// collision rectangles share the same placement and orientation.
export const pondSeats=[[-1122.319,25.379,-1.571],[-1119.903,22.455,-.761]];
export const maple=[-1119.85,32.92,5.36,0];
export function pondMaple(w){
  if(!w.buildings.some(b=>b[0]===houseId))return;
  const t=[...maple];
  t.outerTipsOnly=true;
  w.appendTree(t)
}

export function bridgeFloor(x,z,h){
  if(x< -1121){
    const a=tea.x+tea.r+.094;
    const t=clamp(Math.min((a-x)*8,(x-tea.x+2.581)*1.254,(3.074-Math.abs(z-tea.z))*.735));
    return h+(tea.y-h)*t
  }
  const u=(x-bx)*c+(z-bz)*s,v=(z-bz)*c-(x-bx)*s;
  const t=clamp(Math.min((span+.897-Math.abs(v))/.897,(width(v)+.21-Math.abs(u))/.184));
  return h+t*(planks(v)-h)
}

export function gradePond(w){
  const [x0,z0,x1,z1]=w.bounds;
  if(x0> -1128||x1< -1094||z0>16||z1<42||!w.buildings.some(b=>b[0]===houseId))return;
  // The old terrain averaged the water surface and the arch in the
  // same 2 m cells. Depress the bed and keep the two landings level.
  for(let z=18;z<=40;z+=2)for(let x=-1126;x<=-1094;x+=2){
    const i=(x-x0)*.5+(z-z0)*.5*w.cols;
    const d=closest(pool,x,z,true).dist*(contains(pool,x,z)?-1:1);
    const u=Math.abs((x-bx)*c+(z-bz)*s),v=(z-bz)*c-(x-bx)*s;
    const mix=(h,t)=>{if(t>0)w.elevation[i]=Math.round(w.elevation[i]*(1-clamp(t))+100*h*clamp(t))};
    mix(water-.246+.193*clamp((d+.64)*.6),(2.863-d)*.77);
    mix(planks(clamp(v,-span,span))-.047,Math.min((3.082-u)*.874,(Math.abs(v)-2.061)*.669,(7.433-Math.abs(v))*.462));
    // Preserve the lower walk alongside the west retaining wall.
    mix(5.932+.012*Math.abs(z-29),Math.min((1.769-Math.abs(x+1121.75))*.961,(8.823-Math.abs(z-29))*.372));
    mix(7.016,Math.min((2.043-Math.abs(x+1125))*.965,(12.09-Math.abs(z-29))*.181));
    // Even out the north gravel walk. It crests at the bridge gate.
    mix(6.301+.046*clamp((x+1107)*.22),Math.min((2.248-Math.abs(z-20))*.768,(7.39-Math.abs(x+1106))*.398));
    if(d<.237&&u>1.163&&Math.abs(v)<5.617)mix(water-.219,clamp((.413-d)*.66))
  }
  const block=p=>w.solid.extent({type:'wall',rings:[p]},p,.72);
  // Closing the basin with a chord would cut through both wider
  // viewing bays. Follow the west rail to keep its paved recess clear.
  block([...shore,...rails.filter(v=>Math.abs(v)<=1.54).flatMap(v=>point(-width(v)-.038,v))]);
  for(const side of [-1,1]){
    const inside=rails.flatMap(v=>point(side*(width(v)-.049),v));
    const outside=rails.slice().reverse().flatMap(v=>point(side*(width(v)+.102),v));
    block([...inside,...outside])
  }
  for(const [x,z,a] of pondSeats){
    const p=(u,v)=>[x+u*Math.cos(a)-v*Math.sin(a),z+u*Math.sin(a)+v*Math.cos(a)];
    block([...p(-.942,-.28),...p(.942,-.28),...p(.942,.28),...p(-.942,.28)])
  }
  const {x,z,r}=tea;
  // The upper path continues through the open pavilion.
  for(const a of [x-r,x+r])block([a-.086,z-r,a+.086,z-r,a+.086,z+r,a-.086,z+r]);
  // The high and low paths run alongside one another. Close the edge
  // of the drop all the way to the ends of the retaining wall.
  const l=x+1.372,h=x+1.634;
  block([l,z-5.485,h,z-5.485,h,z+5.936,l,z+5.936]);
  // Keep generated lawn out. Let the existing grass and path textures
  // continue uninterrupted between the stones.
  const edge=[-4.015,-1.54,-.835,.835,1.54,4.015];
  const deck=[...edge.flatMap(v=>point(width(v)+.144,v)),
    ...edge.reverse().flatMap(v=>point(-width(v)-.144,v))];
  const pad=[x-1.71,z-1.73,x+1.71,z-1.73,x+1.71,z+1.73,x-1.71,z+1.73];
  for(const area of [pool,deck,pad])w.paved.extent([1,[area]],area);
}
