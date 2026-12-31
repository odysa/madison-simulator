// The curb lines and footway centre lines come from the campus survey.
// Pave the remaining terraces out to the street and keep the opening
// around the existing maple at Ian's. Furniture offsets are estimates from
// the west elevation photo linked in docs/dining.md.
const plaza=[
  [342.09,448.98,349.32,449.13,349.21,474.92,343.11,474.82,342.97,468.22,341.73,465.89],
  [339.79,558.07,370.61,558.75,370.46,566.84,346.84,565.88,345.49,585.19,339.22,585.02]
];
export const patio={
  left:340.624,width:2.113,start:567,end:581,angle:.0166,
  tables:[568.716,572.349,575.633,579.178]
};
export const westEdge=z=>patio.left-(z-patio.start)*patio.angle;
export function francesSidewalks(w){
  if(!w.buildings.some(b=>b[0]===102737839))return;
  w.areas.push(...plaza.map(p=>[1,[[...p]]]));
  const well=[];
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    well.push(345.4+.829*Math.cos(a),453.1+.829*Math.sin(a))
  }
  w.areas.push([5,[well]])
}
export function outdoorDining(w){
  if(!w.buildings.some(b=>b[0]===102737839))return;
  const {start,end,width}=patio;
  // Keep both sidewalk approaches open. The west fence and tables
  // occupy the strip between the footway and the parking lane.
  const a=westEdge(start),b=westEdge(end);
  const p=[a,start,a+width,start,b+width,end,b,end];
  w.solid.extent({type:'furniture',rings:[p]},p,.61)
}
