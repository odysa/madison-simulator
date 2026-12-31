// Covered Howard Temin path beneath Hasler Lab (OSM way 533298161).
// The city pack has only the outline of the upper floor and the two
// surface approaches. The upper datum and lake edge remain unchanged.
const angle=.07729,c=Math.cos(angle),s=Math.sin(angle);
export const arcade={
  x:-257,z:-39.3,angle,length:32.263,width:21.565,
  front:4.834,rail:.727,deck:2.709,ceiling:5.766,roof:10.515,
};
const {x:x0,z:z0,front,length,rail,deck}=arcade;

export function underLab(u,v){
  return [x0+c*u-s*v,z0+s*u+c*v]
}

export function walkGrade(u){
  return deck-.36*Math.max(0,-u,u-length)
}

export function labSlab(x,z,y){
  const v=(z-z0)*c-(x-x0)*s;
  if(v<.56||v>5.19)return y;
  const u=(x-x0)*c+(z-z0)*s;
  if(u< -3.08||u>length+3.08)return y;
  return Math.max(y,walkGrade(u))
}

export function labRailing(x,z,r){
  const v=(z-z0)*c-(x-x0)*s;
  if(v>rail+.243+r||v<-.12-r)return false;
  const u=(x-x0)*c+(z-z0)*s;
  if(u< -2.769-r||u>length+2.769+r)return false;
  if(u<.06-r||u>length-.06+r)return Math.abs(v-rail)<r+.067;
  return v<rail+.141+r
}

export const labBase=[...underLab(.063,21.44),...underLab(.063,front),
  ...underLab(length-.522,front),...underLab(length-.522,21.44)];
export const labEdge=[...underLab(0,0),...underLab(length,0),
  ...underLab(length,rail),...underLab(0,rail)];
