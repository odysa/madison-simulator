import * as T from 'three';
import {terrain} from './henry.js';

export const scales=[8,2,.5,.25],steps=[2,4,8,16];

// Keep the JS sampler for custom grades and the quay landings. Normals
// sample beyond the tile boundary, so include a 1.5 metre margin.
export function specialTile(w,x,z){
  const touches=(west,north,east,south)=>x<=east+1.5&&z<=south+1.5&&x+129.5>=west&&z+129.5>=north;
  return touches(-42,-20,144,60)||touches(-309,177,-295,197)||
    !!(w.east&&touches(terrain.west,terrain.north,terrain.east,terrain.south))
}

export function terrainGeometry(packet){
  if(!packet)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(packet.position,3));
  g.setAttribute('normal',new T.BufferAttribute(packet.normal,3));
  g.setAttribute('uv',new T.BufferAttribute(packet.uv,2));
  g.setIndex(new T.BufferAttribute(packet.index,1));
  g.userData.step=packet.step;
  g.userData.needsClip=packet.clip;
  return g
}

// Use the same 2 m seam on the CPU fallback and the prefetched tile.
// The CPU arrays stay growable for the additional surveyed quay joints.
export function stitchTerrain(w,x,z,step,scale,core){
  const n=128/step,m=n+1;
  // The worker uses Rust's lattice as the immutable core. Only the outer
  // row needs new samples. Use transferable arrays of the final size.
  const extra=step>2?4*(n-1)+4*n*(step/2-1):0;
  const size=m*m+extra;
  const positions=core?new Float32Array(3*size):[],normals=core?new Float32Array(3*size):[];
  const uv=core?new Float32Array(2*size):[],indices=[];
  let count=0,clip=core?.clip??false;
  const dto=scale*128+4;
  const vertex=(i,j)=>{
    const X=x+i*step,Z=z+j*step;
    const y=w.altitude(X,Z);
    const k=count++;
    positions[3*k]=X;positions[3*k+1]=y;positions[3*k+2]=Z;
    if(y<=.0015)clip=true;
    const nx=w.altitude(X-1.5,Z)-w.altitude(X+1.5,Z),
      nz=w.altitude(X,Z-1.5)-w.altitude(X,Z+1.5);
    const d=Math.hypot(nx,3,nz);
    normals[3*k]=nx/d;normals[3*k+1]=3/d;normals[3*k+2]=nz/d;
    uv[2*k]=(i*step*scale+2)/dto;uv[2*k+1]=(j*step*scale+2)/dto;
  };
  if(core){
    count=m*m;
    positions.set(core.position);normals.set(core.normal);uv.set(core.uv)
  }else{
    let above=false;
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      vertex(i,j);
      if(positions[positions.length-2]>0)above=true
    }
    if(!above)return
  }
  let cursor=0;
  // A dense perimeter replaces vertical skirts. Split only the outer row
  // of coarse cells. Emit all extra edge samples on the same world lattice.
  for(let j=1;j<=n;j++)for(let i=1;i<=n;i++){
    const k=j*m+i;
    if(step>2&&(i===1||j===1||i===n||j===n)){
      const center=count;
      vertex(i-.5,j-.5);
      const edge=(a,b,u,v,du,dv,outer)=>{
        let prev=a;
        if(outer)for(let t=2;t<step;t+=2){
          const next=count;
          vertex(u+du*t/step,v+dv*t/step);
          indices.push(center,prev,next);prev=next
        }
        indices.push(center,prev,b)
      };
      edge(k-m-1,k-1,i-1,j-1,0,1,i===1);
      edge(k-1,k,i-1,j,1,0,j===n);
      edge(k,k-m,i,j,0,-1,i===n);
      edge(k-m,k-m-1,i,j-1,-1,0,j===1)
    }else if(core){
      // Rust emits six indices per dry quad, in row order. Keep only
      // interior quads, advancing over those just replaced with fans.
      const a=core.index;
      while(a[cursor]<k-m-1)cursor+=6;
      if(a[cursor]===k-m-1){
        indices.push(a[cursor],a[cursor+1],a[cursor+2],a[cursor+3],a[cursor+4],a[cursor+5]);
        cursor+=6
      }
    }else if(Math.max(positions[3*(k-m-1)+1],positions[3*(k-m)+1],positions[3*(k-1)+1],positions[3*k+1])>0)
      indices.push(k-m-1,k-1,k-m,k-1,k,k-m)
  }
  return {position:positions,normal:normals,uv,index:core?new Uint16Array(indices):indices,clip,step}
}
