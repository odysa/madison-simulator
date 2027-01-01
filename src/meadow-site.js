// Keep landmark-specific walls, removable furniture, islands and the live
// pier option in one place. No retained world after this synchronous call.
let active;
export function lawnSite(x,z){
  const w=active;
  if(!w.onLawn(x,z,true))return 0;
  return w.altitude(x,z)
}
export function withLawnSite(w,build){
  const previous=active;
  active=w;
  try{return build()}finally{active=previous}
}
