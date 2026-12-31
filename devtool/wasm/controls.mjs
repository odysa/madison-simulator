// JS-only counterfactuals. Do not attribute savings from caches and typed
// arrays to a language switch. Keep these implementations local to the lab.
import * as T from 'three';
import {terrainGeo} from '../../src/ground.js';
import {linesFor,specialTile} from './bridge.mjs';

export function cachedWalk(){
  const memo=new WeakMap();
  const sine=Uint8Array.from({length:2048},(_,i)=>Math.round(127.5+127.5*Math.sin(2*Math.PI*i/2048)));
  const distance=d=>Math.round(255*Math.max(0,Math.min(1,.5+d)));
  return (data,roads,X,Z,left=0,top=0,right=512,bottom=512)=>{
    if(left===0&&right===512)data.fill(0,top*2048,bottom*2048);
    else for(let j=top;j<bottom;j++)data.fill(0,(j*512+left)*4,(j*512+right)*4);
    for(const road of roads){
      if(!memo.has(road))memo.set(road,linesFor(road));
      const p=memo.get(road);
      if(!p)continue;
      for(let k=0;k<p.length;k+=10){
        const a=p[k],b=p[k+1],c=p[k+2],d=p[k+3],half=p[k+4],ax=p[k+5],az=p[k+6];
        const L=p[k+7],along=p[k+8],pitch=p[k+9],pad=half+.55;
        const x0=Math.max(left,Math.floor((Math.min(a,c)-pad-X)*8));
        const x1=Math.min(right,Math.ceil((Math.max(a,c)+pad-X)*8));
        const z0=Math.max(top,Math.floor((Math.min(b,d)-pad-Z)*8));
        const z1=Math.min(bottom,Math.ceil((Math.max(b,d)+pad-Z)*8));
        if(x0>=x1||z0>=z1)continue;
        for(let j=z0;j<z1;j++){
          const z=Z+(j+.5)/8-b;
          for(let i=x0;i<x1;i++){
            const x=X+(i+.5)/8-a;
            const travel=ax*x+az*z,t=Math.max(0,Math.min(L,travel));
            const u=x-ax*t,v=z-az*t,d2=u*u+v*v;
            if(d2>pad*pad)continue;
            const index=4*(i+j*512),code=distance(half-Math.sqrt(d2));
            if(!code||code<data[index])continue;
            const axis=distance(az*x-ax*z);
            if(code===255&&data[index]===255&&Math.abs(data[index+3]-127.5)<=Math.abs(axis-127.5))continue;
            const phase=Math.round((along+travel)*pitch)&2047;
            data[index]=code;
            data[index+1]=sine[phase];
            data[index+2]=sine[(phase+512)&2047];
            data[index+3]=half>1.56?axis:255;
          }
        }
      }
    }
  };
}

export function typedTerrain(w,x,z,step,scale){
  if(specialTile(w,x,z))return terrainGeo(w,x,z,step,scale);
  const m=128/step+1,n=m-1,size=m*m+4*m;
  const p=new Float32Array(size*3),normal=new Float32Array(size*3),uv=new Float32Array(size*2);
  const idx=new Uint16Array(6*(n*n+4*n));
  const span=128*scale+4,drop=Math.min(7,step*.65);
  let count=0,above=false,clip=x+128>=-24&&x<=144&&z+128>=-20&&z<=40;
  for(let j=0;j<m;j++)for(let i=0;i<m;i++){
    const k=j*m+i,X=x+i*step,Z=z+j*step,h=w.survey(X,Z);
    if(h>0)above=true;
    if(h<=.0015)clip=true;
    const nx=w.survey(X-1.5,Z)-w.survey(X+1.5,Z),nz=w.survey(X,Z-1.5)-w.survey(X,Z+1.5);
    const len=Math.sqrt(nx*nx+9+nz*nz);
    p[3*k]=X;p[3*k+1]=h;p[3*k+2]=Z;
    normal[3*k]=nx/len;normal[3*k+1]=3/len;normal[3*k+2]=nz/len;
    uv[2*k]=(i*step*scale+2)/span;uv[2*k+1]=(j*step*scale+2)/span;
    if(i&&j&&(h>0||p[3*(k-m-1)+1]>0||p[3*(k-m)+1]>0||p[3*(k-1)+1]>0)){
      idx[count++]=k-m-1;idx[count++]=k-1;idx[count++]=k-m;
      idx[count++]=k-1;idx[count++]=k;idx[count++]=k-m;
    }
  }
  if(!above)return;
  for(let edge=0;edge<4;edge++){
    let prev=0;
    for(let t=0;t<m;t++){
      const i=edge===0||edge===2?t:edge===1?n:0,j=edge===1||edge===3?t:edge===2?n:0;
      const a=j*m+i,b=m*m+edge*m+t,raw=w.survey(p[a*3],p[a*3+2]);
      const y=raw>.002?Math.max(.002,raw-drop):raw-drop;
      if(y<=.0015)clip=true;
      p[b*3]=p[a*3];p[b*3+1]=y;p[b*3+2]=p[a*3+2];
      normal.copyWithin(b*3,a*3,a*3+3);
      uv.copyWithin(b*2,a*2,a*2+2);
      if(t){
        idx[count++]=prev;idx[count++]=b-1;idx[count++]=a;
        idx[count++]=a;idx[count++]=b-1;idx[count++]=b;
      }
      prev=a;
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(p,3));
  g.setAttribute('normal',new T.BufferAttribute(normal,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  g.setIndex(new T.BufferAttribute(idx.subarray(0,count),1));
  g.userData.needsClip=clip;
  return g;
}
