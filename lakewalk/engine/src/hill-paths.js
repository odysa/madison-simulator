// Half-metre ground-return sections across the four main walks give a
// better estimate than the fallback width for paths without a width tag.
// The drainage bands face the lawn. Stop them short of the cross paths,
// ramps and the forecourt, leaving continuous level access along each.
const geometry=[
  {anchor:[-78.6,247.3,-317,209.8],width:4.12,side:-1,
    reaches:[[-285.96,-260.985],[-255.76,-198.02],[-193.62,-153.18]]},
  {anchor:[-138.2,185.6,-309.5,158.8],width:4.68,side:1,
    reaches:[[-276.11,-253.71],[-248.96,-191.338],[-186.54,-149.89]]},
  {anchor:[-196.3,229.4,-188.2,159.7],width:3.25},
  {anchor:[-258.8,219.4,-236.5,107.9],width:3.55}
];

export function hillWalks(roads){
  const result=[];
  for(const dimensions of geometry){
    const [x,z,X,Z]=dimensions.anchor;
    const road=roads.find(r=>r[0]===0&&r[2]===1&&r[4][0]===x&&r[4][1]===z&&r[4].at(-2)===X&&r[4].at(-1)===Z);
    if(!road)continue;
    if(road[1]===2.3)road[1]=dimensions.width;
    if(dimensions.side)result.push({...dimensions,road,half:road[1]/2})
  }
  return result
}
function center(p,x){
  let i=0;
  while(i<p.length-4&&p[i+2]>x)i+=2;
  return p[i+1]+(p[i+3]-p[i+1])*(x-p[i])/(p[i+2]-p[i])
}
export function hillStation({road,side,half},x){
  const p=road[4],z=center(p,x),slope=(center(p,x+.688)-center(p,x-.688))/1.376;
  const v=side/Math.hypot(1,slope),u=-slope*v;
  return {x:x+u*half,z:z+v*half,u,v}
}
