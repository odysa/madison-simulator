// Ebling Circle (Fire Circle #6) at the tip of Picnic Point.
// Plan follows OpenStreetMap ways (circular gathering ring, east & south
// openings, and the curved hillside retaining wall along the NW-W-SW arc)
// on the campus local metre grid (east, up, south). Individual stone sizes,
// heights, mortar joints and colors are architectural estimates based on
// UW Lakeshore Nature Preserve references.
const RAD=Math.PI/180,TAU=Math.PI*2;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));

export const EBLING_CIRCLE={
  x:-1260.05,
  z:-1406.70,
  y:5.72,
  padRadius:4.35,
  blendOuter:6.20,
  cullRadius:210,
  pitInner:.80,
  pitOuter:1.30,
  pitHeight:.42,
  apronOuter:1.86,
  benchInner:3.45,
  benchOuter:4.05,
  benchMid:3.75,
  benchSeatRadius:3.63,
  benchHeight:.46
};

// Two accessible walkable openings aligned to the surveyed OSM entrance spurs:
//   1. East opening (-15.5 deg): meets [-1257.2,-1407.5] -> [-1253.1,-1408.2]
//      leading to the Picnic Point loop path and the lake steps.
//   2. South opening (+82.0 deg): meets [-1259.6,-1403.8] -> [-1259.1,-1399.5]
//      leading south onto the main Picnic Point trail.
// Half-angle 20 deg gives a 2.42 m clear chord across the curved stone wall.
export const EBLING_OPENINGS=[
  {id:'east',angle:-15.5*RAD,halfAngle:20*RAD},
  {id:'south',angle:82.0*RAD,halfAngle:20*RAD}
];

// Two continuous curved stacked-limestone seating wall arcs separated by the
// two openings (angles in radians, atan2(z - cz, x - cx), 0 = East, +pi/2 = South).
export const EBLING_ARCS=[
  {id:'main',start:102.0*RAD,end:324.5*RAD},
  {id:'lake',start:4.5*RAD,end:62.0*RAD}
];

// Surveyed OSM curved dry-stacked stone retaining wall holding back the
// rising NW-W-SW wooded slope behind Ebling Circle.
export const EBLING_RETAINING_WALL=[
  [-1258.0,-1411.8],
  [-1260.2,-1412.2],
  [-1261.5,-1412.1],
  [-1263.9,-1410.8],
  [-1264.6,-1409.9],
  [-1265.2,-1408.7],
  [-1265.5,-1406.2],
  [-1264.6,-1403.8],
  [-1263.3,-1402.5]
];

function wrapAngle(a){
  let v=a%TAU;
  if(v<0)v+=TAU;
  return v
}

export function inEblingCircle(x,z,pad=0){
  const dx=x-EBLING_CIRCLE.x,dz=z-EBLING_CIRCLE.z,r=EBLING_CIRCLE.padRadius+pad;
  return dx*dx+dz*dz<=r*r
}

// True when angle (atan2(z-cz, x-cx)) falls inside either curved bench arc.
export function onBenchArc(angle,inset=0){
  const a=wrapAngle(angle);
  for(const arc of EBLING_ARCS){
    const lo=arc.start+inset,hi=arc.end-inset;
    if(a>=lo&&a<=hi)return true
  }
  return false
}

// True when angle falls inside one of the two accessible walkable openings.
export function inOpening(angle,margin=0){
  for(const gap of EBLING_OPENINGS){
    let d=angle-gap.angle;
    while(d>Math.PI)d-=TAU;
    while(d<-Math.PI)d+=TAU;
    if(Math.abs(d)<=gap.halfAngle-margin)return gap.id
  }
  return null
}

// Seat positions along both curved stone seating walls, facing inward across
// the unlit fire pit (the main NW/W arc looks straight out toward Lake Mendota
// and the Madison skyline).
export function picnicFireCircleSeats(world){
  const {x:cx,z:cz,benchSeatRadius:r,benchHeight:h}=EBLING_CIRCLE;
  const specs=[
    {arc:EBLING_ARCS[0],count:14,endMargin:.165},
    {arc:EBLING_ARCS[1],count:3,endMargin:.155}
  ];
  const seats=[];
  for(const {arc,count,endMargin} of specs){
    const a0=arc.start+endMargin,a1=arc.end-endMargin;
    for(let i=0;i<count;i++){
      const t=count>1?i/(count-1):.5;
      const ang=a0+(a1-a0)*t;
      const x=cx+Math.cos(ang)*r,z=cz+Math.sin(ang)*r;
      const foot=world?world.floor(x,z):EBLING_CIRCLE.y;
      // Forward vector in Madverse is (sin(yaw), -cos(yaw)); face inward toward (cx, cz).
      const yaw=(Math.atan2(cx-x,-(cz-z))/RAD+360)%360;
      seats.push({
        x,z,y:foot+h,yaw,foot,
        bench:true,noTable:true,
        arc:arc.id,angle:ang,
        place:'Picnic Point',
        label:'Seated at Picnic Point'
      })
    }
  }
  return seats
}

// Clear standing spot inside Ebling Circle facing the prime northwest stone
// bench seat (whose seated view looks SE across the unlit fire pit toward
// Lake Mendota and the Wisconsin State Capitol skyline). Used by ?start=picnic&sit=1.
export function eblingDirectApproach(world){
  const seats=picnicFireCircleSeats(world);
  // Pick the northwest seat on the main arc whose inward yaw is closest to 132 deg (SE skyline).
  let best=seats[0],bestErr=Infinity;
  for(const s of seats){
    if(s.arc!=='main')continue;
    const err=Math.abs(((s.yaw-132+540)%360)-180);
    if(err<bestErr){bestErr=err;best=s}
  }
  const a=best.yaw*RAD,standDist=.82;
  // Stand in front of the stone bench (towards the circle center), looking at the seat.
  const x=best.x+Math.sin(a)*standDist;
  const z=best.z-Math.cos(a)*standDist;
  return {
    id:'picnic',name:'Picnic Point',
    x,z,yaw:(best.yaw+180)%360,pitch:-12,
    seat:best
  }
}

// Grade the 2 m elevation grid cleanly under Ebling Circle so the stone fire
// circle, seating wall and both openings sit flush on level ground while the
// hillside behind the retaining wall, outer loop path and lake steps stay intact.
// Also converts the 3 OSM Ebling Circle ways from red campus brick (surface=3)
// to Lakeshore Preserve crushed-limestone gravel (surface=4) and registers
// collision circles for the fire pit, curved bench segments and retaining wall.
export function gradePicnicPoint(w){
  const {x:cx,z:cz,y:baseY,padRadius,blendOuter,pitOuter,pitHeight,benchMid,benchInner,benchOuter,benchHeight}=EBLING_CIRCLE;
  const [a,b,c,d]=w.bounds;
  if(a<=cx-10&&b<=cz-10&&c>=cx+10&&d>=cz+10){
    const targetCm=Math.round(baseY*100);
    const j0=Math.max(0,Math.floor((cz-b-blendOuter-2)/2));
    const j1=Math.min(Math.floor((d-b)/2),Math.ceil((cz-b+blendOuter+2)/2));
    const i0=Math.max(0,Math.floor((cx-a-blendOuter-2)/2));
    const i1=Math.min(w.cols-1,Math.ceil((cx-a+blendOuter+2)/2));
    for(let j=j0;j<=j1;j++){
      for(let i=i0;i<=i1;i++){
        const gx=a+2*i,gz=b+2*j;
        const r=Math.hypot(gx-cx,gz-cz);
        if(r>=blendOuter)continue;
        const t=clamp((r-padRadius)/(blendOuter-padRadius));
        const s=t*t*(3-2*t);
        const k=j*w.cols+i;
        w.elevation[k]=Math.round(targetCm+(w.elevation[k]-targetCm)*s)
      }
    }
  }

  // Convert the 3 surveyed Ebling Circle paths (ring + east & south openings)
  // from campus red brick (surface=3) to Preserve crushed-limestone gravel (4).
  for(const road of w.roads||[]){
    if(road[0]!==0||road[2]!==3)continue;
    const pts=road[4];
    let inside=true;
    for(let i=0;i<pts.length;i+=2){
      if(Math.hypot(pts[i]-cx,pts[i+1]-cz)>9.5){inside=false;break}
    }
    if(inside)road[2]=4
  }

  // 1. Central unlit stone fire pit ring collision.
  w.circle(cx,cz,pitOuter,'stone',{top:baseY+pitHeight});

  // 2. Curved stacked-limestone seating walls (two arcs, leaving both openings walkable).
  const halfThickness=(benchOuter-benchInner)*.5; // 0.30 m
  const endInset=(halfThickness+.01)/benchMid;
  for(const arc of EBLING_ARCS){
    const a0=arc.start+endInset,a1=arc.end-endInset;
    const arcLen=(a1-a0)*benchMid;
    const n=Math.max(2,Math.ceil(arcLen/.36));
    for(let i=0;i<=n;i++){
      const ang=a0+(a1-a0)*(i/n);
      w.circle(
        cx+Math.cos(ang)*benchMid,
        cz+Math.sin(ang)*benchMid,
        halfThickness,
        'bench',
        {top:baseY+benchHeight}
      )
    }
  }

  // 3. Outer curved dry-stacked stone retaining wall (exact OSM vertices).
  const rwRadius=.26;
  for(let i=1;i<EBLING_RETAINING_WALL.length;i++){
    const [ax,az]=EBLING_RETAINING_WALL[i-1],[bx,bz]=EBLING_RETAINING_WALL[i];
    const len=Math.hypot(bx-ax,bz-az);
    const steps=Math.max(1,Math.ceil(len/.42));
    for(let k=0;k<=steps;k++){
      if(i>1&&k===0)continue;
      const t=k/steps;
      const rx=ax+(bx-ax)*t,rz=az+(bz-az)*t;
      const top=Math.max(baseY+.56,w.altitude(rx,rz)+.18);
      w.circle(rx,rz,rwRadius,'stone',{top})
    }
  }
}
