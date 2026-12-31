import {clamp,TAU} from './geo.js';
import {cross,plus,rgb,unit,vec} from './mesh.js';

// Hull frame in metres. The stem is at −1.83, the transom at +1.81.
// Positive X is starboard. The rig rotates on the gooseneck pin.
export const mastZ=-1.18,pinZ=-1.135,pinY=.91,headY=5.274;
export const boomRise=.218,boomLength=3.023;
export const boomY=z=>pinY+z*boomRise;
export const rudderZ=1.824,rudderAngle=r=>.532*r;
export const sides=[-1,1];
export const coat=1,deck=2,alloy=3,rubber=4,timber=5,braid=6,
  weave=7,foam=8,shell=9,floorGrip=10,chrome=11,cord=12;
export const citrus=0xf05924,maize=0xfab432,ivory=0xeeeae1,steel=0xbbc3c7,
  graphite=0x20272d,ink=0x151d26,blue=0x2262b4,scarlet=0xc13c2e;

// An indexed loft with smooth directional tangents across station lines.
// Keep separate rows at the rub rail and other sharp changes in material.
export function loft(m,rows,color,tile,closed=false){
  const base=m.tile.length,n=rows.length,k=rows[0].length,cols=closed?k+1:k;
  for(let i=0;i<n;i++){
    const row=rows[i],prev=rows[Math.max(i-1,0)],next=rows[Math.min(n-1,i+1)];
    for(let j=0;j<cols;j++){
      const q=j%k,a=closed?(j-1+k)%k:Math.max(0,j-1),b=closed?(j+1)%k:Math.min(k-1,j+1);
      const point=row[q],normal=unit(cross(vec(row[a],row[b]),vec(prev[q],next[q])));
      const c=typeof color==='function'?color(i,q,point):color;
      m.v(point,normal,rgb(c),j/(cols-1),i/(n-1),tile);
      if(i&&j){
        const t=base+cols*i+j;
        m.idx.push(t-cols-1,t-cols,t,t-cols-1,t,t-1)
      }
    }
  }
}

// Rounded, laminated boards, hatch frames and straps. Blend the top edge
// into a flat cap instead of reflecting a hard 90 degree silhouette.
export function board(m,x,y,z,w,h,d,r,color,tile=coat){
  const radius=clamp(r,.0005,.98*Math.min(w,d)*.5),lip=Math.min(.45*h,.71*radius);
  const outline=(y,inset)=>{
    const row=[];
    for(let side=0;side<4;side++){
      const X=x+(side===0||side===3?1:-1)*(w*.5-radius);
      const Z=z+(side<2?1:-1)*(d*.5-radius);
      for(let j=0;j<=2;j++){
        const a=TAU*(side+j*.5)/4;
        row.push([X+(radius-inset)*Math.cos(a),y,Z+(radius-inset)*Math.sin(a)])
      }
    }
    return row
  };
  const lo=y-h*.5,hi=y+h*.5;
  const rows=[outline(lo,lip),outline(lo+lip,0),outline(hi-lip,0),outline(hi-.29*lip,.29*lip),outline(hi,lip)];
  loft(m,rows,color,tile,true);
  for(const a of [0,4]){
    const start=m.tile.length,row=rows[a],n=[0,a?1:-1,0];
    for(let j=0;j<row.length;j++){
      const p=row[j];
      m.v(p,n,rgb(color),p[0],p[2],tile);
      if(j>1)m.idx.push(start,start+j-(a?0:1),start+j-(a?1:0))
    }
  }
}

export function line(m,a,b,r,c,tile=braid,n=6,caps=false){
  m.tube(a,b,r,r,c,n,tile,Math.hypot(...vec(a,b)),caps)
}
export function loop(m,p,r,axis,wire,c,tile=chrome,segments=12,crossSteps=5){
  const n=unit(axis);
  const x=unit(cross(n,Math.abs(n[1])>.97?[1,0,0]:[0,1,0])),z=cross(n,x);
  const base=m.tile.length;
  for(let i=0;i<=segments;i++){
    const v=TAU*i/segments,ray=plus(plus([0,0,0],x,Math.cos(v)),z,Math.sin(v));
    const center=plus(p,ray,r);
    for(let j=0;j<=crossSteps;j++){
      const h=TAU*j/crossSteps;
      const normal=plus(plus([0,0,0],ray,Math.cos(h)),n,Math.sin(h));
      m.v(plus(center,normal,wire),normal,rgb(c),j/crossSteps,r*v,tile);
      if(i&&j){
        const t=base+i*(crossSteps+1)+j;
        m.idx.push(t-crossSteps-2,t-crossSteps-1,t,t-crossSteps-2,t,t-1)
      }
    }
  }
}
export function bolt(m,p,n=[0,1,0],r=.0065){
  m.tube(plus(p,n,-.001),plus(p,n,.0026),r,r*.87,steel,6,chrome,0,true);
  m.tube(plus(p,n,.0026),plus(p,n,.003),r*.43,r*.41,graphite,5,rubber,0,true)
}
