/** Closed outlines for the signs at Hilldale. */
// Douglas–Peucker on a ring: drop points that are closer than `tolerance` to
// the line between the points that stay.
export function simplify(ring,tolerance){
  const p=ring.filter((a,i)=>{const b=ring[(i+1)%ring.length];return Math.hypot(a[0]-b[0],a[1]-b[1])>.5});
  if(p.length<4)return p;
  const first=p.reduce((n,a,i)=>a[0]+a[1]<p[n][0]+p[n][1]?i:n,0),turned=[...p.slice(first),...p.slice(0,first)];
  const far=turned.reduce((n,a,i)=>Math.hypot(a[0]-turned[0][0],a[1]-turned[0][1])>Math.hypot(turned[n][0]-turned[0][0],turned[n][1]-turned[0][1])?i:n,0);
  const keep=new Set([0,far]);
  const split=(a,b)=>{
    const A=turned[a],B=turned[b%turned.length],x=B[0]-A[0],y=B[1]-A[1],len=Math.hypot(x,y);
    let worst=tolerance,at=0;
    for(let i=a+1;i<b;i++){
      const q=turned[i],d=Math.abs(x*(q[1]-A[1])-y*(q[0]-A[0]))/len;
      if(d>worst){worst=d;at=i}
    }
    if(at){keep.add(at);split(a,at);split(at,b)}
  };
  split(0,far);split(far,turned.length);
  return turned.filter((_,i)=>keep.has(i))
}
const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2;
function inside([x,y],p){
  let hit=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [X,Y]=p[i],[u,v]=p[j];
    if(Y>y!==v>y&&x<(u-X)*(y-Y)/(v-Y)+X)hit=!hit
  }
  return hit
}
// Solid outlines run counter-clockwise, each with the holes it contains.
export function shapes(rings){
  const list=rings.map(ring=>({ring,size:Math.abs(area(ring))})).sort((a,b)=>b.size-a.size);
  const solid=[];
  for(const {ring} of list){
    const ccw=area(ring)>0,outer=solid.findLast(s=>inside(ring[0],s.ring)&&!s.holes.some(h=>inside(ring[0],h)));
    if(outer)outer.holes.push(ccw?[...ring].reverse():ring);
    else solid.push({ring:ccw?ring:[...ring].reverse(),holes:[]})
  }
  return solid
}
