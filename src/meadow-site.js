// Keep landmark-specific walls, removable furniture, islands and the live
// pier option in one place. No retained world after this synchronous call.
let active,sparse=false;
export function lawnSite(x,z){
  const w=active;
  if(sparse)return +w.onLawn(x,z);
  if(!w.onLawn(x,z,true))return 0;
  return w.altitude(x,z)
}
export function withLawnSite(w,build,bed=false){
  const previous=active,mode=sparse;
  sparse=bed;
  active=w;
  try{return build()}finally{active=previous;sparse=mode}
}
