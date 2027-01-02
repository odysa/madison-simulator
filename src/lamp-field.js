import * as T from 'three';

// All lamps share one map of the light on the ground. Every surface reads it
// once, so hundreds of lamps cost no more than one.
export const CELL=4;
const ALTITUDE=63.75,BRIGHTEST=1.6;
// How far a pool spreads for its height, and where it is too faint to matter.
const REACH=3.9,EDGE=.72;

export const lampField=`
uniform sampler2D lampMap;
uniform vec4 lampRect;
// The side a surface faces, for materials that know it.
vec3 lampSide=vec3(0.);
vec3 lampLight(vec3 p){
  vec4 f=texture2D(lampMap,(p.xz-lampRect.xy)*lampRect.zw);
  float power=f.g*f.g*${BRIGHTEST.toFixed(1)};
  power*=1.-smoothstep(5.5,14.,p.y-f.a*${ALTITUDE.toFixed(2)});
  vec2 level=f.rb*2.-1.;
  vec3 toward=vec3(level.x,sqrt(max(.04,1.-dot(level,level))),level.y);
  float wrap=dot(lampSide,lampSide)>.1?.34+.82*max(0.,dot(lampSide,toward)):.84;
  return power*wrap*vec3(1.42,.91,.39);
}
`;

function paintBands(wasm,lamps,width,depth,x,z,altitude){
  if(!wasm?.lamp_sources||!Array.isArray(lamps)||lamps.length>65536||
    width<1||depth<1||width>4096||depth>4096)return;
  try{
    const rows=Math.min(depth,Math.max(1,Math.floor(65536/width)));
    const ptr=wasm.lamp_sources(lamps.length,rows*width);
    const input=new Float64Array(wasm.memory.buffer,ptr,4*lamps.length);
    let k=0;
    for(const lamp of lamps){
      if(!(lamp.height>0&&lamp.power>=0))return;
      input[k++]=(lamp.x-x)/CELL-.5;input[k++]=(lamp.z-z)/CELL-.5;
      input[k++]=lamp.height;input[k++]=lamp.power
    }
    const pixels=new Uint8Array(width*depth*4);
    for(let j=0;j<depth;j+=rows){
      const n=Math.min(rows,depth-j);
      const count=wasm.lamp_band(width,depth,j,n,CELL,REACH,EDGE,BRIGHTEST);
      const mem=wasm.memory.buffer;
      pixels.set(new Uint8Array(mem,wasm.lamp_pixels(),width*n*4),4*j*width);
      const lit=new Uint32Array(mem,wasm.lamp_lit(),count);
      for(const i of lit){
        const k=j*width+i,column=i%width,row=j+Math.floor(i/width);
        pixels[4*k+3]=Math.min(255,Math.max(0,altitude(x+(column+.5)*CELL,z+(row+.5)*CELL))*255/ALTITUDE)
      }
    }
    return pixels
  }catch{/* Redraw the entire field after a failed band. */}
}

// Each lamp is {x,y,z,height,power}, where y is the ground under it.
export function paintLamps(lamps,[x,z,X,Z],altitude,wasm){
  const width=Math.ceil((X-x)/CELL),depth=Math.ceil((Z-z)/CELL);
  const rect=[x,z,1/(width*CELL),1/(depth*CELL)];
  const native=paintBands(wasm,lamps,width,depth,x,z,altitude);
  if(native)return {pixels:native,width,depth,rect};
  const power=new Float32Array(width*depth),east=power.slice(),south=power.slice();
  const pixels=new Uint8Array(width*depth*4);
  for(const lamp of lamps){
    const reach=lamp.height*REACH,u=(lamp.x-x)/CELL-.5,v=(lamp.z-z)/CELL-.5,r=reach/CELL;
    for(let j=Math.max(0,Math.ceil(v-r));j<=Math.min(depth-1,v+r);j++)
      for(let i=Math.max(0,Math.ceil(u-r));i<=Math.min(width-1,u+r);i++){
        const dx=(u-i)*CELL,dz=(v-j)*CELL,d=Math.hypot(dx,dz);
        if(d>=reach)continue;
        const fade=Math.min(1,(1-d/reach)/(1-EDGE)),slant=Math.hypot(d,lamp.height);
        const light=lamp.power*fade*(lamp.height/slant)**2.4,k=j*width+i;
        power[k]+=light;east[k]+=light*dx/slant;south[k]+=light*dz/slant
      }
  }
  for(let k=0;k<power.length;k++){
    const light=power[k],p=4*k,column=k%width,row=Math.floor(k/width);
    // The horizon and the open lake read the edge of the map, so it stays dark.
    if(!light||!column||!row||column===width-1||row===depth-1)continue;
    pixels[p]=127.5*(1+east[k]/light);pixels[p+2]=127.5*(1+south[k]/light);
    pixels[p+1]=255*Math.sqrt(Math.min(1,light/BRIGHTEST));
    pixels[p+3]=Math.min(255,Math.max(0,altitude(x+(column+.5)*CELL,z+(row+.5)*CELL))*255/ALTITUDE)
  }
  return {pixels,width,depth,rect}
}
export function lampTexture({pixels,width,depth}){
  const map=new T.DataTexture(pixels,width,depth);
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map
}
