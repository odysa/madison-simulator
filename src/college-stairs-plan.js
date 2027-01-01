import {floor,pose} from './college-plan.js';
import {storey} from './college-upper-plan.js';

// Two enclosed stairs south of the corridor, one the mirror of the other.
// The library's plan gives the walls, the well and the doors. It gives no
// heights, so 28 steps of 149 by 349 mm share the height of the storey.
// Seen from the door, a visitor turns left and climbs round the well four
// times. `a` counts from the outer side wall toward the middle of the
// building, `v` is the south coordinate of the first floor.
export const riser=storey/28,going=.349;
export const near=1.89,far=7.3,end=9.48,north=23.55,south=32.46,court=[25.64,30.36],line=22.94;
export const leaf=.966,doorHeight=2.22;
// `down` and `up` are the middles of the doors on floors 1 and 2.
export const stairs=[
  {name:'West stairs',letter:'A',outer:-14.55,dir:1,start:3.86,down:2.837,up:2.01},
  {name:'East stairs',letter:'B',outer:14.95,dir:-1,start:4.26,down:3.237,up:1.86}
];
// First riser, its direction, the number of steps and the level below them.
export const runs=s=>[
  {along:'a',from:s.start,way:1,count:7,base:0},
  {along:'v',from:26.78,way:1,count:7,base:7},
  {along:'a',from:5.97,way:-1,count:8,base:14},
  {along:'v',from:29.34,way:-1,count:6,base:22}
];
export const east=(s,a)=>s.outer+s.dir*a;
export function stairAt(u,v){
  if(v<=line||v>south)return;
  return stairs.find(s=>{const a=(u-s.outer)*s.dir;return a>=0&&a<=end})
}
// Feet follow one slope through the middle of every tread, as elsewhere in
// the game. Only the corner by the doors has two levels.
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const slope=(t,n,base)=>riser*(base+clamp(t/going+.5,0,n));
export function rise(s,u,v,above){
  const a=(u-s.outer)*s.dir,[r1,r2,r3,r4]=runs(s);
  if(v<court[0])return above?storey:slope(a-r1.from,r1.count,r1.base);
  if(a>far)return slope(v-r2.from,r2.count,r2.base);
  if(v>court[1])return slope(r3.from-a,r3.count,r3.base);
  if(a<near&&above)return slope(r4.from-v,r4.count,r4.base);
  return 0
}

// Walls, rails and the closed gate at the foot of the steps to floor 3:
// [a, v, width, depth, level]. Level 1 is only for feet on the first
// floor, 2 only for feet on the second. The masonry under the steps
// closes the space below them.
const t=.08;
function boxes(s){
  const list=[
    [-.1,(line+south)*.5,.2,south-line+.4],[end+.1,(line+south)*.5,.2,south-line+.4],[end*.5,south+.1,end+.4,.2],
    [(s.start+far)*.5-.03,court[0],far-s.start+.06,t,1],[(near+s.start)*.5,court[0],s.start-near,t,2],
    [far,28,t,court[1]-court[0]],[(near+far)*.5,court[1],far-near,t],
    [near,(27.246+court[1])*.5,t,court[1]-27.246,1],[near,28,t,court[1]-court[0],2],
    [near*.5,27.27,near,t,1],
    [(s.start+.02+end)*.5,(north+court[0])*.5,end-s.start-.02,court[0]-north,2]
  ];
  for(const [level,door] of [[1,s.down],[2,s.up]]){
    const l=door-leaf,r=door+leaf,v=23.195,d=.71;
    list.push([(l-.3)*.5,v,l+.3,d,level],[(r+end+.3)*.5,v,end+.3-r,d,level]);
    // Both leaves stand open into the stairs.
    for(const a of [l+.03,r-.03])list.push([a,line+.34,.06,leaf,level])
  }
  return list
}
export class Stairwells{
  constructor(){
    this.open=true;
    this.walls=stairs.map(boxes)
  }
  level(u,v,foot){
    const s=stairAt(u,v);
    return s&&floor+rise(s,u,v,foot>floor+storey*.5)
  }
  // Also asked from the corridor, whose visitors touch the same door posts.
  blocked(u,v,r,foot){
    const k=stairs.findIndex(s=>{const a=(u-s.outer)*s.dir;return a>=-r&&a<=end+r});
    if(k<0||v<line-.8)return false;
    const s=stairs[k],a=(u-s.outer)*s.dir,level=foot>floor+storey*.5?2:1;
    const hit=([x,z,w,d,only])=>{
      if(only&&only!==level)return false;
      const i=Math.max(0,Math.abs(a-x)-w*.5),j=Math.max(0,Math.abs(v-z)-d*.5);
      return i*i+j*j<=r*r
    };
    // A shut door holds up whoever walks here. Friends on their way through
    // it are measured a little narrower, and the map is narrower still.
    return this.walls[k].some(hit)||level===1&&!this.open&&r>.2&&hit([s.down,line,2*leaf,.12])
  }
}
// The way up, for the small map.
export const stairways=stairs.map(s=>[[s.down,22.3],[s.down,24.5],[8.39,24.5],[8.39,31.4],[.95,31.4],[.95,25]]
  .map(([a,v])=>{const {x,z}=pose(east(s,a),v);return {x,z}}));
