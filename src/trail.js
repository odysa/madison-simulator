import * as T from 'three';

// Continuous shoulder field for the unpaved section of Howard Temin Path.
// One byte stores proximity to the path axis, normalised by road half-width.
// Use the same world grid regardless of the ground mesh's detail level. This
// prevents a sudden change in width when a tile moves to the next ring.
export const gravelWalk=([,width,surface,name])=>
  surface===4&&width>0&&name==='Howard Temin Lakeshore Path';

export const side=516;
export const pixels=4;
const failed=new WeakSet();
function pathMap(wasm,roads,x,z){
  if(!wasm||failed.has(wasm))return;
  try{
    let n=0;
    for(const road of roads)if(gravelWalk(road))n+=Math.max(0,road[4].length/2-1);
    const ptr=wasm.path_lines(n);
    const input=new Float64Array(wasm.memory.buffer,ptr,5*n);
    let k=0;
    for(const road of roads){
      if(!gravelWalk(road))continue;
      const points=road[4];
      for(let i=2;i<points.length;i+=2){
        input[k++]=points[i-2];input[k++]=points[i-1];
        input[k++]=points[i];input[k++]=points[i+1];
        input[k++]=road[1]*.5+2.36
      }
    }
    const out=wasm.path_field(x,z);
    if(!out)return null;
    const [addr,offset,length]=new Uint32Array(wasm.memory.buffer,out,3);
    const map=new Uint8Array(side*side);
    map.set(new Uint8Array(wasm.memory.buffer,addr+offset,length),offset);
    return map
  }catch{failed.add(wasm)}
}
export function shoulderField(roads,x,z,wasm){
  if(x>=-128||z>=128||!roads.some(gravelWalk))return null;
  let map=pathMap(wasm,roads,x,z);
  if(map===undefined)map=pathJS(roads,x,z);

  if(!map)return null;
  const t=new T.DataTexture(map,side,side,T.RedFormat,T.UnsignedByteType);
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;
  t.unpackAlignment=1;t.name='Temin Path shoulder';t.needsUpdate=true;
  return t
}

function pathJS(roads,x,z){
  let map;
  for(const road of roads){
    if(!gravelWalk(road))continue;
    const [,width,,,pts]=road;
    const radius=width*.5+2.36;
    for(let i=2;i<pts.length;i+=2){
      const a=pts[i-2],b=pts[i-1],c=pts[i],d=pts[i+1];
      const left=Math.max(0,Math.floor((Math.min(a,c)-x-radius)*pixels+2));
      const right=Math.min(side-1,Math.ceil((Math.max(a,c)-x+radius)*pixels+2));
      const top=Math.max(0,Math.floor((Math.min(b,d)-z-radius)*pixels+2));
      const bottom=Math.min(side-1,Math.ceil((Math.max(b,d)-z+radius)*pixels+2));
      if(left>right||top>bottom)continue;
      map??=new Uint8Array(side*side);
      const u=c-a,v=d-b,den=1/(u*u+v*v||1),R2=radius*radius;
      for(let j=top;j<=bottom;j++){
        const V=z+(j-1.5)/pixels-b;
        for(let k=left;k<=right;k++){
          const U=x+(k-1.5)/pixels-a;
          const t=Math.max(0,Math.min(1,(u*U+v*V)*den));
          const du=U-u*t,dv=V-v*t,s=du*du+dv*dv;
          if(s>=R2)continue;
          const index=j*side+k;
          const f=Math.round((1-Math.sqrt(s)/radius)*255);
          if(f>map[index])map[index]=f
        }
      }
    }
  }
  return map
}
