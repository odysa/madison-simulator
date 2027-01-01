import {flattenToWall,wallCursor} from './building-morph.js';
import {dist,closest} from './geo.js';
import {shade} from './mesh.js';
import {CUT_STONE,ENAMEL} from './landmark-surfaces.js';

// Find the public side before cutting holes. The original door selection
// used this same street-facing score, but ran after the wall was complete,
// so windows and sills could extend through the installed entrance.
export function streetFrontages(p,w,portal){
  let front,entry=-1,score=-Infinity;
  const near=new Set();
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const x=p[i],z=p[i+1],X=p[j],Z=p[j+1],a=dist(x,z,X,Z);
    const preferred=portal&&portal[2]*2===i&&a>=3.15;
    if(a<=4.5&&!preferred)continue;
    const dx=(X-x)/a,dz=(Z-z)/a,mx=(x+X)*.5,mz=(z+Z)*.5;
    let value=Math.min(a,16)*.45;
    for(const road of w.street.get(mx,mz)){
      if(road[0]===5)continue;
      const s=closest(road[4],mx,mz);
      if((s.z-mz)*dx-(s.x-mx)*dz<=0)continue;
      value=Math.max(value,13+Math.min(a,28)*.27-s.dist*.69);
      if(s.dist<12.6&&(road[0]<=2||road[1]>=5.5))near.add(i)
    }
    // Directory entrances are projected on this exact low-poly wall.
    // A future survey may subdivide the edge, so reject stale indices
    // instead of moving a door to another wing of the building.
    if(preferred){
      const t=(portal[0]-x)*dx+(portal[1]-z)*dz,u=x+dx*t,v=z+dz*t;
      if(t>=1.55&&t<=a-1.55&&dist(u,v,portal[0],portal[1])<.12){
        front=[u,v,Math.atan2(dz,dx),a,t];
        score=Infinity;entry=i;
        continue
      }
    }
    if(value>score){score=value;entry=i;front=[mx,mz,Math.atan2(dz,dx),a]}
  }
  return {near,entry,front}
}

const sash=[
  [127/512,110/512,258/512,312/512],
  [95/512,103/512,322/512,337/512],
  [17/512,98/512,478/512,360/512]
];

// Front, soffit, stool and both sides meet the pane at its actual depth.
// No extra draw, alpha mask or overlapping copy of the wall is required.
// All units, including the rear pane, retain the same UV as a flat upper
// bay so the blind pattern follows the building across the LOD boundary.
export function streetWindows(m,x,z,angle,length,base,top,co,tile,style,count,levels,rows,entry){
  const first=wallCursor(m);
  const [left,low,dw,dh]=sash[style];
  const modern=style===2;
  const width=length/count,h=(top-base)/levels;
  const door=typeof entry==='object'&&entry;
  const depth=modern?.219:tile===7?.186:.164;
  const sill=tile===7?0xb9a086:modern?0xa9acaa:0xc5b69e;
  const trim=modern?ENAMEL:CUT_STONE;
  const wallSide=shade(co,.784);
  const material=100+tile*4+style;
  const soffit=modern?0x444647:0x837764;
  const socket=(L,R,b,t,front=0)=>{
    if(R-L<.001||t-b<.001)return;
    m.quad([L,b,front],[R,b,front],[R,t,front],[L,t,front],co,tile)
  };
  // Recesses can continue up through solid masonry, but never across
  // an omitted pane. Keep each strip within the same 25 m limit as a
  // soffit. The wall material uses world coordinates on both returns.
  const stack=Math.max(1,Math.floor(25/h));
  const omitted=(l,r,j)=>{
    if(!door)return !j&&entry&&Math.abs(.5*(l+r-length))<dw*width*.5+Math.min(1.88,.265*length);
    // A rising street can put the entrance on a different course.
    const b=(j+low)*h;
    return b<door.y+3.48&&b+dh*h>door.y-.17&&l<door.t+door.pad&&r>door.t-door.pad
  };
  m.at(x,base,z,angle);
  let old=0;
  for(let j=0;j<rows;j++){
    const b=(j+low)*h,t=b+dh*h;
    socket(0,length,old,b);old=t;
    // One continuous soffit for adjacent openings. The parts between
    // lights lie inside the solid piers. End at every missing bay so
    // there is no span across a door or a skipped section. Limit runs
    // to a facade partition for culling and leave each pane independent.
    let last=0,start=-1;
    const close=()=>{
      if(start<0)return;
      m.quad([start,t,-depth],[last,t,-depth],[last,t,0],[start,t,0],soffit,trim);
      start=-1
    };
    for(let i=0;i<count;i++){
      const l=(i+left)*width,r=l+dw*width;
      if(omitted(l,r,j))continue;
      if(start>=0&&(l-last>width||r-start>25))close();
      if(start<0)start=l;
      socket(last,l,b,t);last=r;
      const far=-depth;
      // This quarter step survives interpolation and is rounded away by
      // the normal tile lookup, including the distance and shadow passes.
      m.quad([l,b,far],[r,b,far],[r,t,far],[l,t,far],co,material+.25,dw,dh,i+left,j+low);
      if(j%stack===0||omitted(l,r,j-1)){
        let k=j+1;
        while(k<rows&&k%stack&&!omitted(l,r,k))k++;
        const head=(k-1+low)*h+dh*h;
        m.quad([l,b,0],[l,b,far],[l,head,far],[l,head,0],wallSide,tile);
        m.quad([r,b,far],[r,b,0],[r,head,0],[r,head,far],wallSide,tile)
      }
      const d=modern?.038:.087,skirt=modern?.064:.119;
      const L=l-(modern?.014:.079),R=r+(modern?.014:.079);
      m.quad([L,b-.018,d],[R,b-.018,d],[R,b+.006,far],[L,b+.006,far],sill,trim);
      m.quad([L,b-skirt,d],[R,b-skirt,d],[R,b-.018,d],[L,b-.018,d],sill,trim);
      if(!modern)m.quad([L,b-skirt,0],[R,b-skirt,0],[R,b-skirt,d],[L,b-skirt,d],0x685c50,trim)
    }
    close();
    socket(last,length,b,t)
  }
  socket(0,length,old,h*rows);
  if(levels>rows){
    const b=h*rows,t=top-base;
    m.quad([0,b,0],[length,b,0],[length,t,0],[0,t,0],co,material,count,levels-rows,0,rows)
  }
  m.at();
  if(!m.buildingLod)flattenToWall(m,first,x,z,-Math.sin(angle),Math.cos(angle))
}
