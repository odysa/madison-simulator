// Approximate water column in metres for the game. Derived from the 1981
// DNR chart by scripts/mendota_depth.py. Never use for real navigation.
import {inflateSync} from 'three/addons/libs/fflate.module.js';
import {embeddedBytes} from './embedded-bytes.js';
import field from './mendota-depth.json' with {type:'json'};

const {left,top,step,width,height}=field;
let data;

// Delta codes repeat over the flats. The small table needs no extra fetch
// or network permission in the standalone build. Share the same samples
// across anglers, sailors and the water shader.
export function depthGrid(){
  if(!data){
    // Reuse the roof decoder. Accumulation wraps at 256 and starts over
    // at each row, exactly as it did for the separate base64 rows.
    const grid=inflateSync(embeddedBytes(field.deflate),{out:new Uint8Array(width*height)});
    if(grid.length!==width*height)throw Error('Incomplete lake depth grid');
    for(let row=0;row<grid.length;row+=width){
      for(let i=row+1;i<row+width;i++)grid[i]+=grid[i-1]
    }
    data=grid
  }
  return {left,top,width,height,step,data}
}

const clamp=t=>Math.max(0,Math.min(1,t));
export function lakeDepth(world,x,z){
  if(!Number.isFinite(x+z)||x<left||z<top)return 0;
  const u=(x-left)/step,v=(z-top)/step;
  if(u>=width-1||v>=height-1)return 0;
  // Under a deck or boat the bottom continues. Obstructions and the
  // seasonal swim area are handled by the water collision tests.
  const area=world.waterways;
  if(!area?.contains(x,z))return 0;
  if(!data)depthGrid();
  const i=u|0,j=v|0,k=j*width+i,fx=u-i,fz=v-j;
  const a=data[k]+(data[k+1]-data[k])*fx;
  const b=data[k+width]+(data[k+width+1]-data[k+width])*fx;
  const d=.1*(a+(b-a)*fz);
  // The lake survey can't resolve a metre-wide ledge. Follow today's
  // shoreline through the final eight metres, matching the visual shelf.
  const edges=area.shore.get(x,z);
  if(!edges.length)return Math.max(.28,d);
  let r2=64;
  for(const e of edges){
    const dx=x-e.a,dz=z-e.b,t=clamp((dx*e.u+dz*e.v)*e.k);
    r2=Math.min(r2,(dx-e.u*t)**2+(dz-e.v*t)**2)
  }
  const bank=Math.sqrt(r2),shelf=.12+.02*bank,t=bank/8;
  return shelf+Math.max(0,d-shelf)*t*t*(3-2*t)
}
