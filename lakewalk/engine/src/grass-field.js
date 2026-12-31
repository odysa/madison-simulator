import * as T from 'three';
import {random,clamp} from './geo.js';

// Evergreen shoots and last year's pale thatch are clustered, from the
// scale of individual crowns up to several metres of stressed lawn.
// Four bands of filtered noise describe these variations. Blurring across
// both boundaries makes the map seamless. A single 64 KiB field serves
// all terrain chunks and both full and compact material sets.
const side=128,mask=side-1,area=side*side;
let pattern;

function blur(source,target,radius){
  const weight=1/(radius+radius+1);
  for(let j=0;j<side;j++){
    const row=j*side;
    let sum=0;
    for(let i=-radius;i<=radius;i++)sum+=source[row+(i&mask)];
    for(let i=0;i<side;i++){
      // Transpose as we go. The next pass filters the other axis.
      target[j+i*side]=sum*weight;
      sum+=source[row+((i+radius+1)&mask)]-source[row+((i-radius)&mask)]
    }
  }
}

function encode(data,k,source){
  let mean=0,squares=0;
  for(let i=0;i<area;i++){
    const value=source[i];
    mean+=value;squares+=value*value;
  }
  mean/=area;
  const scale=37.8/Math.sqrt(squares/area-mean*mean);
  for(let i=0;i<area;i++)data[4*i+k]=clamp(Math.round(127.5+(source[i]-mean)*scale),0,255);
}

export function grassField(){
  if(pattern)return pattern;
  const data=new Uint8Array(area*4),r=random(7481273);
  let source=new Float32Array(area),soft=new Float32Array(area);
  const tmp=new Float32Array(area);
  for(let i=0;i<area;i++)source[i]=r()+r()+r()-1.5;
  // Remove each coarser component before packing the short wavelengths.
  // This keeps the finer channels near neutral in the distant mip levels.
  for(const [k,radius] of [[3,1],[2,2],[1,5]]){
    blur(source,tmp,radius);blur(tmp,soft,radius);
    blur(soft,tmp,radius);blur(tmp,soft,radius);
    for(let i=0;i<area;i++)source[i]-=soft[i];
    encode(data,k,source);
    [source,soft]=[soft,source];
  }
  encode(data,0,source);
  const t=pattern=new T.DataTexture(data,side,side);
  t.name='Grass growth and thatch';
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.anisotropy=4;t.generateMipmaps=true;t.needsUpdate=true;
  return t
}

// World coordinates in metres. The finer field follows the coarser
// clumps but crosses them at a different angle. Both the mesh tint and
// the scanned surface use this transform, including at negative x and z.
const a=.019078,b=.011358,c=.147231,d=.085612;
function sample(data,u,v,out,offset){
  const x=u*side-.5,z=v*side-.5;
  const i=Math.floor(x),j=Math.floor(z),s=x-i,t=z-j;
  const l=(i&mask)*4,r=((i+1)&mask)*4;
  const top=(j&mask)*side*4,bottom=((j+1)&mask)*side*4;
  for(let k=0;k<4;k++){
    const p=data[top+l+k]*(1-s)+data[top+r+k]*s;
    const q=data[bottom+l+k]*(1-s)+data[bottom+r+k]*s;
    out[offset+k]=(p*(1-t)+q*t)/255-.5;
  }
}
const ease=t=>t*t*(3-2*t);

// Adjacent shoots shade the crown, while a bleached tip stands proud.
// Each quality tier shares one swatch. Bake this into its existing colour
// attribute once so the near mesh needs no extra texture reads or lights.
const shaded=new WeakSet(),cell=new Float32Array(8);
function shadeShoots(geometry){
  if(shaded.has(geometry))return;
  const {uv,tint}=geometry.attributes;
  for(let i=0;i<tint.count;i++){
    const tip=uv.getY(i);
    tint.setXYZ(i,tint.getX(i)*(.756+.39*tip),
      tint.getY(i)*(.797+.326*tip),tint.getZ(i)*(.83+.277*tip))
  }
  tint.needsUpdate=true;
  shaded.add(geometry)
}

// Tinted once when a patch streams in. No new vertices, per-frame work
// or change to the position, height or wind motion of an individual stem.
export function colorGrass(mesh){
  if(!mesh)return mesh;
  shadeShoots(mesh.geometry);
  const data=grassField().image.data;
  const roots=mesh.instanceMatrix.array,tint=mesh.instanceColor.array;
  for(let i=0,j=12,k=0;i<mesh.count;i++,j+=16,k+=3){
    const x=roots[j],y=roots[j+1],z=roots[j+2];
    sample(data,x*a-z*b,x*b+z*a,cell,0);
    sample(data,x*c+z*d+.107*cell[0],z*c-x*d+.107*cell[1],cell,4);
    const dry=.765*cell[0]+.478*cell[1]+.227*cell[2]+.413*cell[4]
      +.052*ease(clamp((y-2)/12))-.039;
    const thatch=.134*cell[1]+.497*cell[5]+.911*cell[6];
    const faded=.091+.639*ease(clamp((dry+.165)/.539))+.27*ease(clamp((thatch-.013)/.277));
    const gain=1+.018*cell[1]+.069*cell[2]+.082*cell[3]+.064*cell[4]+.099*cell[5];
    // Account for the higher reflectance of the tips relative to the
    // exposed soil and the underlying color of the photographed lawn.
    tint[k]*=(.752+.429*faded)*gain;
    tint[k+1]*=(.877+.111*faded)*gain;
    tint[k+2]*=(.972+.437*faded)*gain;
  }
  return mesh
}

// The relative strength of each scan is chosen around its own mean.
// Switching to the closer parallax layer should increase sharpness
// without turning the grass yellow or brightening a moving foreground.
export const grassBase=`
  vec2 sod=p+detail.yx*.137;
  vec4 growth=texture2D(grassMap,mat2(${a},${b},-${b},${a})*p)-.5;
  vec2 fineGrassUV=mat2(${c},-${d},${d},${c})*p+.107*growth.rg;
  vec4 fescue=texture2D(grassMap,fineGrassUV)-.5;
  vec2 laid=sod+.174*growth.rg+.023*fescue.rg;
  vec2 stems=mat2(.833,.553,-.553,.833)*laid;
  vec3 shortGrass=tex(36.,stems/2.27).rgb-vec3(.322,.379,.100);
  vec3 fineGrass=tex(1.,p/2.863).rgb-vec3(.514,.529,.238);
  vec3 lawn=shortGrass*.671+fineGrass*.43;`;

export const grassNear=`
      vec3 blades=rolled-vec3(.426,.493,.241);
      lawn=mix(lawn,blades*1.117,.829*nearby);`;

export const grassFinish=`
  float stress=.765*growth.r+.478*growth.g+.227*growth.b+.413*fescue.r
             +.052*smoothstep(2.,14.,vP.y)-.039;
  float straw=.134*growth.g+.497*fescue.g+.911*fescue.b;
  float faded=.091+.639*smoothstep(-.165,.374,stress)+.27*smoothstep(.013,.29,straw);
  vec3 grassTone=mix(summerTurf,autumnTurf,faded);
  // Two adjacent mower passes lay the stems in opposite directions.
  // Keep these faint and follow the long axis of the hill paths.
  float along=.9877*p.x+.1564*p.y,across=.9877*p.y-.1564*p.x;
  float nap=sin(across*1.82+.931*growth.r+.057*sin(.186*along));
  float resolved=1.-smoothstep(.31,1.61,fwidth(across));
  float stripe=(smoothstep(-.36,.36,nap)-.5)*.031*(1.-.56*faded)*resolved;
  // The two texture footprints integrate independently at grazing angles.
  // No screen-space dither, moving grain or thresholded blade highlights.
  float roughGrass=dot(growth.yzw,vec3(.018,.069,.082))
                  +dot(fescue,vec4(.064,.148,.197,.238));
  lawn=max(vec3(.023),grassTone+mix(vec3(materialValue(lawn)),lawn,.62)*.87)*(1.+stripe+roughGrass);`;

// Use identical metre-scale limits on the terrain and on the grass.
// A stable per-root variation breaks up the circular silhouette.
export const turfFade=`
float turfLife(float d,float quality,float strip){
  float reach=6.27+quality*1.54+strip*1.17;
  return 1.-smoothstep(.29*reach,reach,d);
}
`;
