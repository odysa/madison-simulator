// Shared between the walking model and the cached far shadow. This
// module only needs the survey geometry, independent of lighting code.
import {loftsPoint,loftsRim,loftsAngle} from './art-lofts-site.js';

const c=Math.cos(loftsAngle),s=Math.sin(loftsAngle);
const along=(x,z)=>(x-347.3)*c+(z-868.8)*s;
export const low=6.76;
export const lanterns=[[3.47,-15.13],[3.96,-44.31]].map(([u,v])=>({
  l:u-3.97,r:u+3.98,z:v-3.93,d:v+3.93,y:11.26,t:11.88,v
}));
const ridges=[[-39,8.57],[-15.9,10.59],[7.77,8.89],[17.2,9.81],[32.28,8.46],
  [35.93,8.78],[36,9.48],[44,10.05],[52,9.42]];

export function rise(u){
  for(let i=1;i<ridges.length;i++){
    const [v,h]=ridges[i];
    if(u>v)continue;
    const [l,t]=ridges[i-1];
    return t+(u-l)/(v-l)*(h-t)
  }
  return 9.42
}

// Carry each ridge across the whole plan, including the diagonal cut
// along the old railway. The loading wing at the east stays below it.
export function roof(m,p,slate){
  if(m.buildingLod)return m.flat([p],9.62,slate,10,4.22);
  let prev=p;
  for(let k=1;k<ridges.length;k++){
    const [u,h]=ridges[k],a=[],b=[];
    for(let i=0,j=prev.length-2;i<prev.length;j=i,i+=2){
      const x=prev[i],z=prev[i+1],X=prev[j],Z=prev[j+1],v=along(x,z),w=along(X,Z);
      if((v<u)!==(w<u)){
        const t=(u-v)/(w-v),U=x+t*(X-x),V=z+t*(Z-z);
        a.push(U,V);b.push(U,V)
      }
      (v<u?a:b).push(x,z)
    }
    const slope=(h-ridges[k-1][1])/(u-ridges[k-1][0]),q=Math.hypot(1,slope);
    m.flat([a],(x,z)=>h+slope*(along(x,z)-u),slate,10,4.22,[-c*slope/q,1/q,-s*slope/q]);
    prev=b
  }
}

export function loftsPlan(b){
  const p=loftsRim(b[6][0]);
  // Follow the measured step at the east end to its intersection
  // with the long diagonal between the last two footprint corners.
  const t=(21.67-along(p[22],p[23]))/(along(p[20],p[21])-along(p[22],p[23]));
  const seam=[...loftsPoint(0,-62.32),...loftsPoint(0,-70.51),
    p[22]+t*(p[20]-p[22]),p[23]+t*(p[21]-p[23])];
  const main=[...p.slice(0,18),...seam,...p.slice(22)];
  const apron=[...p.slice(16,22),...seam.slice(4),...seam.slice(2,4),...seam.slice(0,2)];
  return [main,apron]
}

export function lanternShells(m,wall=0xffffff,side=wall,glass=wall,paint=0,sash=0){
  for(const {l,r,z,d,y,t} of lanterns){
    m.quad([l,8.77,d],[r,8.77,d],[r,t,d],[l,y,d],wall,paint);
    m.quad([r,8.77,z],[l,8.77,z],[l,y,z],[r,t,z],wall,paint);
    m.quad([l,8.77,z],[l,8.77,d],[l,y,d],[l,y,z],side,paint);
    m.quad([r,8.77,d],[r,8.77,z],[r,t,z],[r,t,d],side,paint);
    m.quad([l,y,d],[r,t,d],[r,t,z],[l,y,z],glass,sash,7,5)
  }
}

// Split both the facade and its shadow where a ridge meets an edge.
export function wallSections(m,len,emit){
  if(m.buildingLod)return emit(0,len,9.62,9.62);
  const u=along(m.x,m.z),d=c*m.cos+s*m.sin;
  let from=0,h=rise(u);
  for(let j=0;j<ridges.length;j++){
    const [v,y]=ridges[d>0?j:ridges.length-1-j],x=(v-u)/d;
    if(x>from+.01&&x<len-.01){emit(from,x,h,y);from=x;h=y}
  }
  emit(from,len,h,rise(u+len*d))
}

// The old single outline covered the entire low wing and parts of
// both roof valleys with shadow. Use the actual roof surfaces, simple
// walls and the lanterns. Omit fixtures and the fine steelwork.
export function loftsShadow(m,b){
  const [main,apron]=loftsPlan(b);
  roof(m,main,0xffffff);
  m.flat([apron],low,0xffffff);
  for(const p of [main,apron]){
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const x=p[i],z=p[i+1],X=p[j],Z=p[j+1];
      const len=Math.hypot(X-x,Z-z);
      m.at(x,0,z,Math.atan2(Z-z,X-x));
      const wall=(l,r,a,h)=>m.quad([l,.24,0],[r,.24,0],[r,h,0],[l,a,0]);
      if(p===main)wallSections(m,len,wall);
      else wall(0,len,low,low)
    }
  }
  m.at(347.3,0,868.8,loftsAngle);
  lanternShells(m);
  m.at()
}
