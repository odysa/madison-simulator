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

export function grassBands(wasm){
  if(wasm?.lawn_field)try{
    const ptr=wasm.lawn_field();
    return new Uint8Array(wasm.memory.buffer,ptr,area*4).slice()
  }catch{/* Generate the same four seeded bands below. */}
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
  return data
}

export function grassField(wasm){
  if(pattern)return pattern;
  const t=pattern=new T.DataTexture(grassBands(wasm),side,side);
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
export function shadeShoots(geometry){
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

const patches=new WeakMap(),failed=new WeakSet();
function prepareGrass(wasm,data){
  let cache=patches.get(wasm.memory);
  if(!cache||cache.map!==data){
    const ptr=wasm.lawn_map();
    new Uint8Array(wasm.memory.buffer,ptr,data.length).set(data);
    patches.set(wasm.memory,cache={map:data})
  }
  return cache
}

export function reserveMeadow(wasm,capacity){
  const cache=prepareGrass(wasm,grassField(wasm).image.data);
  cache.roots=cache.tint=null;
  return wasm.lawn_buffer(capacity)
}
export function shadeMeadow(wasm,n){
  wasm.lawn_tint(a,b,c,d,n)
}

function tintPatch(wasm,roots,tint,count,data){
  // A live 4 m meadow contains at most 81, 144 or 196 roots. The
  // opt-in replay must also cover the partially populated edge cells.
  if(!wasm||failed.has(wasm)||count<1||count>131072||
    !(roots instanceof Float32Array)||!(tint instanceof Float32Array))return false;
  try{
    const capacity=roots.length/16;
    if(!Number.isInteger(capacity)||capacity<count||capacity>131072||capacity*3!==tint.length)return false;
    const cache=prepareGrass(wasm,data);
    // Same matrix and tint capacities throughout a quality tier, even
    // for partially populated cells. Copy the unused tail back unchanged.
    if(cache.roots?.buffer!==wasm.memory.buffer||cache.roots.length!==roots.length){
      const ptr=wasm.lawn_buffer(capacity);
      cache.roots=new Float32Array(wasm.memory.buffer,ptr,roots.length);
      cache.tint=new Float32Array(wasm.memory.buffer,ptr+roots.byteLength,tint.length)
    }
    cache.roots.set(roots);
    cache.tint.set(tint);
    wasm.lawn_tint(a,b,c,d,count);
    tint.set(cache.tint);
    return true
  }catch{failed.add(wasm);return false}
}

// Tinted once when a patch streams in. No new vertices, per-frame work
// or change to the position, height or wind motion of an individual stem.
export function colorGrass(mesh,wasm){
  if(!mesh)return mesh;
  shadeShoots(mesh.geometry);
  const data=grassField(wasm).image.data;
  const roots=mesh.instanceMatrix.array,tint=mesh.instanceColor.array;
  if(tintPatch(wasm,roots,tint,mesh.count,data))return mesh;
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
  vec4 growth=vec4(0.),fescue=vec4(0.);
  mat2 stemRot=mat2(.833,.553,-.553,.833);
  vec2 stems=stemRot*sod;
  vec3 lawn=vec3(0.);
  float faded=0.,roughGrass=0.;
  vec3 toEye=(cameraPosition-vP)/d;
  float eyeWidth=d*max(length(dFdx(toEye)),length(dFdy(toEye)));
  if(needLawn){
    mat2 gM0=mat2(${a},${b},-${b},${a});
    growth=textureGrad(grassMap,gM0*p,gM0*dpx,gM0*dpy)-.5;
    mat2 gM1=mat2(${c},-${d},${d},${c});
    vec2 fineGrassUV=gM1*p+.107*growth.rg;
    fescue=textureGrad(grassMap,fineGrassUV,gM1*dpx,gM1*dpy)-.5;
    vec2 laid=sod+.174*growth.rg+.023*fescue.rg;
    stems=stemRot*laid;
    vec3 shortGrass=gtex(36.,stems/2.27,stemRot*dpx/2.27,stemRot*dpy/2.27).rgb-vec3(.322,.379,.100);
    vec3 fineGrass=gtex(1.,p/2.863,dpx/2.863,dpy/2.863).rgb-vec3(.514,.529,.238);
    lawn=shortGrass*.671+fineGrass*.43;
  }`;

export const grassNear=`
      vec3 blades=rolled-vec3(.426,.493,.241);
      lawn=mix(lawn,blades*1.117,.829*nearby);`;

export const grassFinish=`
  if(needLawn){
    float stress=.765*growth.r+.478*growth.g+.227*growth.b+.413*fescue.r
               +.052*smoothstep(2.,14.,vP.y)-.039;
    float straw=.134*growth.g+.497*fescue.g+.911*fescue.b;
    faded=.091+.639*smoothstep(-.165,.374,stress)+.27*smoothstep(.013,.29,straw);
    vec3 grassTone=mix(vec3(.248,.418,.162),vec3(.477,.48,.293),faded);
    // Two adjacent mower passes lay the stems in opposite directions.
    // Keep these faint and follow the long axis of the hill paths.
    float along=.9877*p.x+.1564*p.y,across=.9877*p.y-.1564*p.x;
    float nap=sin(across*1.82+.931*growth.r+.057*sin(.186*along));
    float resolved=1.-smoothstep(.31,1.61,abs(.9877*dpx.y-.1564*dpx.x)+abs(.9877*dpy.y-.1564*dpy.x));
    float stripe=(smoothstep(-.36,.36,nap)-.5)*.031*(1.-.56*faded)*resolved;
    // The two texture footprints integrate independently at grazing angles.
    // No screen-space dither, moving grain or thresholded blade highlights.
    roughGrass=dot(growth.yzw,vec3(.018,.069,.082))
                    +dot(fescue,vec4(.064,.148,.197,.238));
    lawn=max(vec3(.023),grassTone+lawn)*(1.+stripe+roughGrass);

    // At grazing angles the ground footprint of a pixel can be 10 to 20
    // times its width. As the mesh tufts sink back into the lawn, sample
    // their upright profile across two sets of fixed, perpendicular rows.
    float pitch=max(.025,dot(toEye,vN)/max(.4,vN.y));
    float width=eyeWidth;
    float live=smoothstep(3.16,6.12,d)*(1.-smoothstep(.042,.094,width));
    live*=1.-smoothstep(.014,.17,max(max(m.r,m.g),m.b));
    live*=1.-smoothstep(.296,.521,pitch);
    if(live>.001){
      mat2 axes=mat2(.9483,.3174,-.3174,.9483);
      vec2 beam=axes*toEye.xz;
      vec2 face=abs(beam);
      // Intersect the ray 29 mm above the local grade. Its lateral slope
      // locates the same stems in adjacent rows as the camera moves.
      vec2 crown=axes*(p+toEye.xz*(.029/pitch));
      vec2 stride=vec2(.218,.244);
      vec2 strip=crown/stride,row=floor(strip),t=strip-row;
      // A pixel's transverse width selects the mip. Its longitudinal
      // footprint tells us when several rows merge into the distant turf.
      vec2 rowInv=1./max(vec2(.38),face);
      vec2 weight=smoothstep(vec2(.38),vec2(.81),face);
      weight*=inversesqrt(max(.001,dot(weight,weight)));
      weight*=1.-smoothstep(vec2(.412),vec2(2.482),width*face/(pitch*stride));
      // Keep the variance of neighbouring samples constant between rows,
      // otherwise the low contrast stripes are visible from the hilltop.
      weight*=inversesqrt(1.-2.*t*(1.-t));
      // The same growth field bends the blades. Each row samples a
      // different strip of fine tufts from the two shortest bands.
      vec2 lean=.107*fescue.gr+.065*growth.rg;
      vec2 acrossRow=lean+stride*beam.yx*sign(beam)*rowInv;
      vec2 anchor=crown.yx+.056*fescue.rg+.027*fescue.ba;
      vec2 shift=vec2(.07237,.03178),rake=vec2(.4578,.1463);
      vec2 fiber=vec2(0.);
      for(int k=0;k<2;k++){
        if(weight[k]>.001){
          float lod=log2(max(1.,48.*width*rowInv[k]));
          vec2 uv0=row[k]*shift+anchor[k]*rake;
          vec2 offset=acrossRow[k]*rake;
          vec2 a0=textureLod(grassMap,uv0-t[k]*offset,lod).ba;
          vec2 a1=textureLod(grassMap,uv0+(1.-t[k])*offset+shift,lod).ba;
          fiber+=(mix(a0,a1,t[k])-.5)*weight[k];
        }
      }
      float curl=dot(fiber,vec2(.149,.474));
      lawn*=1.+live*clamp(curl,-.26,.37);
      lawn+=vec3(.064,.037,.013)*live*smoothstep(.061,.196,curl);
    }
    #ifdef LAKESHORE_FIELDS
      lawn=turfAt(lawn,grassTone,p,abs(dpx)+abs(dpy));
    #endif
  }`;
