// The South Stacks footprint includes the overhang along State Street.
// The map and the roof keep that outline. The public walk runs below it.
export const libraryId=101606146;
export const entry={
  x:150.4,z:215+.9*27.4/48.5,angle:Math.atan2(.9,48.5),radius:1.28,
  // Openings either side of the drum, measured in its frame.
  recesses:[[-5.41,-3.25,1.37],[3.25,9.34,1.77]]
};
export const arcade={
  x:171.4,z:221.1,angle:Math.atan2(.6,33),length:Math.hypot(33,.6),
  depth:3.5,width:.92,posts:Array.from({length:9},(_,i)=>.54+3.99*i)
};
// Tree centres on the north edge of the 700 block.
export const treeSeats=[[159.3,225],[168.4,225],[178.4,225.5],[190.4,226.1],
  [194.8,226.4],[197.8,226.4]];
const {x,z,angle,depth,width,posts}=arcade,c=Math.cos(angle),s=Math.sin(angle);
const point=(u,v)=>[x+c*u-s*v,z+s*u+c*v];
function doorLine(){
  const {angle,x,z,radius,recesses:[[l,,west],[,r,east]]}=entry;
  const C=Math.cos(angle),S=Math.sin(angle);
  const p=(u,v)=>[x+C*u-S*v,z+S*u+C*v];
  const drum=[];
  for(let i=0;i<=12;i++){
    const a=(6-i)*Math.PI/12;
    drum.push(...p(radius*Math.sin(a),radius*Math.cos(a)))
  }
  return [...p(r,-.12),...p(r,-east),...p(3.25,-east),...p(3.25,.275),
    ...p(2.59,.275),...p(2.59,.05),...drum,...p(-2.59,.05),...p(-2.59,.275),
    ...p(-3.25,.275),...p(-3.25,-west),...p(l,-west),...p(l,-.12)]
}

export function prepareLibrary(w){
  const b=w.buildings.find(b=>b[0]===libraryId);
  if(!b)return;
  const outline=b[6][0];
  // Vertices 0–24 run from the SW corner around Langdon to Lake Street.
  // Replace just the ground-level return and entrance in this edition.
  b.groundRings=[[...outline.slice(0,50),...point(33.85,-depth),
    ...point(0,-depth),171.5,215.78,...doorLine()]];
  const apron=[122.9,213.4,171.5,214.3,...point(0,-depth-.25),...point(34.3,-depth-.25),
    ...point(34.3,10.26),122.6,230.2];
  w.areas=[...w.areas,[1,[apron]]];
}

export function registerArcade(w,b){
  for(const [x,z] of treeSeats)w.circle(x,z,1.29,'furniture');
  for(const u of posts){
    const a=u-width/2,d=u+width/2;
    const p=[...point(a,-width),...point(d,-width),...point(d,0),...point(a,0)];
    w.solid.extent({type:'building',rings:[p],b},p,.6)
  }
}
