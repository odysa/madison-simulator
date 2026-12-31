// Ground coverage is cut at z=10.22 while the sampled terrain triangles
// interpolate across the toe of the slope. Continue the solid paving
// into the slope with a short, downward-facing return. It shares the edge
// exactly. No coplanar extension, water shader mask or change to collision.
export function quaySeam(js){
  const key='if(sT(e,t,n,i+Tr*3+.011,a+Tr*3+.011,r,s,Er,u),!c)return;';
  if(js.split(key).length!==2)throw Error('Check eastern promenade boundary');
  return js.replace(key,key.slice(0,-7)+
    '{e.quad([t,Er,r],[n,Er,s],[n,Er-.055,s+.18],[t,Er-.055,r+.18],u,3,1,1,0,0,$me);return;}');
}
