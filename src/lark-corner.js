// Estimated from the 1421 Monroe storefront and its ground-floor plan.
// Both streets meet at the second point of the surveyed upper outline.
export const larkId=245021126,cut=5.4,columnRadius=.31;
export function larkCorner(p){
  const x=p[2],z=p[3];
  const along=i=>{
    const dx=p[i]-x,dz=p[i+1]-z,k=cut/Math.hypot(dx,dz);
    return [x+dx*k,z+dz*k]
  };
  const front=along(0),side=along(4);
  const column=[x+.21*(front[0]+side[0]-2*x),z+.21*(front[1]+side[1]-2*z)];
  return {front,side,column}
}
