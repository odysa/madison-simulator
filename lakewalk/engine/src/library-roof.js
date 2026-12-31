import {libraryId} from './library-site.js';

// Shared by the west facade, far shadows and baked illumination. All Z coordinates
// are south of 43.077°N. Heights are relative to Lake Mendota.
// Plateaus from the 2017 USGS returns, interpreted with the UW aerial
// linked in building-langdon.js. The east stack has its own exterior.
export const LIBRARY_EAVE=19.91;
export const STACK_TOP=40.551;
export const upperVolumes=[
  [137.41,198.91,158.48,206.211,23.36,26.84],
  [145.33,157.628,162.349,201.067,26.84,34.794],
  [157.91,198.71,163.619,182.18,26.84,28.972],
  [158.16,171.77,182.932,215.44,23.36,STACK_TOP,0xcbbfae],
  [167.273,179.201,183.033,198.432,STACK_TOP,44.78,0xb8aa94]
];
export function roofVolumes(b,add){
  if(b[0]!==libraryId){add(b[6],b[3]-5,b[3]+b[4]);return}
  const y=b[3];
  const lower=b.groundRings||b[6],upper=b[6];
  add(lower,y-5,y+4.81);
  add(upper,y+4.81,y+LIBRARY_EAVE);
  for(const [l,r,a,z,base,h] of upperVolumes)add([[l,a,r,a,r,z,l,z]],base,h);
  const p=upper[0];
  add([[171.4,221.1,172.1,182.717,...p.slice(48,56)]],y+LIBRARY_EAVE,STACK_TOP)
}
