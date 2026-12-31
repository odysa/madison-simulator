import {cross,unit,vec} from './mesh.js';

// The two skins share a midsurface normal so their wind displacement agrees.
// Close the cut edges with indexed strips. The cached sun pass sees this
// draped rest shape, without replaying every cascade for the fly's flutter.
export function ensign(m,x,top,z,width,height,lod,metal,rooftop=false){
  // Even at its nearest the rooftop mast is 30 m above a walker.
  const nx=(rooftop?[16,7,6]:[20,11,6])[lod],ny=(rooftop?[5,2,2]:[7,4,2])[lod],stride=nx+1;
  const side=Math.sign(width),hoist=x+side*.092;
  const cloth=(u,v)=>{
    const fold=10.8*u+1.94*v+.74*Math.sin(4.*v+u);
    const ridge=.157*Math.sin(fold)+.052*Math.sin(20.7*u-3.38*v);
    const drape=.27*u*u+.068*u*Math.sin(7.2*u-2.3*v);
    return [hoist+.93*width*u,top-height*(1-v)-drape,z+u*side*(.144+ridge)]
  };
  const first=m.tile.length,skin=stride*(ny+1);
  const quad=(a,b,c,d)=>m.idx.push(a,b,c,a,c,d);
  const hem=(a,b)=>quad(a,a+skin,b+skin,b);
  for(let k=0;k<2;k++)for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const u=i/nx,v=j/ny,p=cloth(u,v);
    const du=vec(cloth(u-.001,v),cloth(u+.001,v)),dv=vec(cloth(u,v-.001),cloth(u,v+.001));
    const n=unit(cross(du,dv));
    p[2]+=side*(k?-.0025:.0025);
    const a=m.tile.length;
    m.v(p,n,[1,1,1],u,v,21);
    if(i&&j){
      if(!k)quad(a-stride-1,a-stride,a,a-1);
      else quad(a-1,a,a-stride,a-stride-1)
    }
  }
  const last=first+skin-1;
  for(let i=0;i<nx;i++){hem(first+i,first+i+1);hem(last-i,last-i-1)}
  for(let j=0;j<ny;j++){hem(first+(j+1)*stride,first+j*stride);hem(last-(j+1)*stride,last-j*stride)}
  for(const y of [top-.042,top-height+.042]){
    if(lod<2)m.cyl(x,y,z,.062,.042,0x746a53,rooftop&&lod?5:8,.062,metal,false);
    m.tube([x+side*.045,y,z],[hoist+side*.009,y,z],.014,.014,0xd6be80,lod===2?3:5,metal)
  }
  if(lod<2)m.cyl(hoist,top-height*.5,z,.011,height,0xe9e0ce,5,.011,0,false)
}

export const clothVertex=`
uniform vec3 plantWind;
void flutterFlag(inout vec3 p,inout vec3 n){
  // Local tangent follows the stripes on either mast. The zero at u=0
  // pins both corners to the clips. Wind varies amplitude, not phase speed.
  vec3 t=normalize(vec3(n.z,0.,-n.x)),b=cross(n,t);
  float u=uv.x,v=uv.y;
  float gust=min(1.46,plantWind.z)*(.78+.22*abs(dot(n.xz,plantWind.xy)));
  float phase=time*3.82-10.7*u+1.83*v+dot(p.xz,vec2(.11,.059));
  float ripple=1.87*phase+2.61*v;
  float wave=.106*sin(phase)+.029*sin(ripple);
  float slope=.106*cos(phase)+.05423*cos(ripple);
  float du=gust*(wave-10.7*u*slope);
  float dv=gust*u*(1.83*slope+.07569*cos(ripple));
  p+=n*(gust*u*wave);
  n=normalize(n-t*(du/3.1)-b*(dv/1.73));
}`;

export const clothFragment=`
vec3 wovenFlag(vec3 p,vec3 n,vec2 st){
  vec3 view=normalize(cameraPosition-p);
  if(dot(view,n)<0.)n=-n;
  vec2 edge=min(st,1.-st),pixel=max(fwidth(st),vec2(.00001));
  vec2 hem=1.-smoothstep(vec2(.009,.016)-pixel,vec2(.009,.016)+pixel,edge);
  float seam=max(hem.x,hem.y)*(1.-smoothstep(.01,.075,max(pixel.x,pixel.y)));
  vec3 dye=tex(21.,st).rgb;
  float fibre=tex(31.,st*vec2(6.,3.)).r-.5;
  dye*=.96+.117*fibre-.145*seam-.12*precipitation.x;
  // Bias toward the sun past the nearby cached silhouette. The fabric
  // transmits some light from behind, even when the eye sees its reverse.
  float sh=visibility(p+.19*sun,n);
  float back=max(0.,-dot(n,sun));
  vec3 color=litAt(dye,n,sh,p)+dye*vec3(.35,.30,.25)*back*sh*keyStrength();
  color+=.049*pow(1.-sat(dot(view,n)),3.)*vec3(.97,.95,.93);
  return fogged(color,p);
}`;
