// Shared stair detailing. Only the visible tops, risers and small
// underside of each nosing are meshed. Each riser is centered on the
// movement ramp, limiting the difference to half the step height.
import {shade} from './mesh.js';
import {STAIR,PAVING,ENAMEL} from './landmark-surfaces.js';

export function slab(m,x,width,z,end,height,stone){
  const l=x-width/2,r=x+width/2,y=height-m.y;
  m.quad([l,y,end],[r,y,end],[r,y,z],[l,y,z],stone,PAVING,width/1.412,
    (end-z)/1.412,l/1.412,-end/1.412)
}

export function flight(m,x,width,f,stone,nosing=true){
  const {start,end,n}=f,top=f.top-m.y,bottom=f.bottom-m.y;
  const a=x-width*.5,b=x+width*.5,unit=Math.round(width/1.619);
  if(m.buildingLod){
    m.quad([a,bottom,end],[b,bottom,end],[b,top,start],[a,top,start],stone,STAIR,unit,1);
    return
  }
  const step=(end-start)/n,rise=(top-bottom)/n;
  let back=start;
  for(let j=0;j<=n;j++){
    const y=top-rise*j,z=j===n?end:start+step*(j+.5),dy=y-rise;
    const tint=shade(stone,.987+.041*Math.sin(j*89.17));
    m.quad([a,y,z],[b,y,z],[b,y,back],[a,y,back],tint,STAIR,unit,.413,0,j+.082);
    if(j<n){
      m.quad([a,dy,z],[b,dy,z],[b,y,z],[a,y,z],shade(tint,.883),STAIR,unit,.416,0,j+.511);
      if(nosing){
        m.quad([a,y-.03,z+.012],[b,y-.03,z+.012],[b,y+.003,z],[a,y+.003,z],
          tint,STAIR,unit,.058,0,j+.017);
        m.panel(x,y-.039,z+.006,width,.017,shade(stone,.612),STAIR,unit,.04)
      }
    }
    back=z
  }
}

// The doorway slab and the city's triangulated sidewalk have different
// local bearings. Fit the last joint to the actual ground at each end.
export function joinWalk(m,w,x,width,f,tint){
  const n=m.buildingLod?1:Math.ceil(width/1.29);
  const z=f.end,end=z+.581;
  const foot=u=>{
    const [X,,Z]=m.point(u,0,end);
    return [u,w.altitude(X,Z)+.014-m.y,end]
  };
  for(let i=0;i<n;i++){
    const l=x-width*.5+i*width/n,r=l+width/n,p=foot(l),q=foot(r);
    m.quad(p,q,[r,f.bottom-m.y,z],[l,f.bottom-m.y,z],tint,STAIR,1,.52);
    m.quad([l,p[1]-.112,end],[r,q[1]-.112,end],q,p,shade(tint,.744),STAIR)
  }
}

// Two horizontal levels of light aluminum tubing, square returns on
// the contemporary Pyle steps and rounded bends at the older Union.
export function rail(m,x,f,alloy,round=false){
  if(m.buildingLod)return;
  const count=round?6:3,r=round?.025:.024,back=f.start,front=f.end;
  const high=f.top-m.y+.928,low=f.bottom-m.y+.928,drop=.224;
  const tube=(a,b,d,c=alloy)=>m.tube([x,...a],[x,...b],d,d,c,count,ENAMEL);
  const over=round?.079:.227;
  for(const [y,z,s] of [[high,back,-1],[low,front,1]]){
    if(round){
      const angle=s===1?-Math.PI*.5:Math.PI*.5;
      m.ring(x,y-drop*.5,z+s*over,drop*.5,r,alloy,6,4,'zy',angle,angle+Math.PI)
    }else tube([y,z+s*over],[y-drop,z+s*over],r);
    for(const h of [y,y-drop]){
      tube([h,z],[h,z+s*over],r)
    }
  }
  tube([high,back],[low,front],r);
  tube([high-drop,back],[low-drop,front],r);
  const intervals=Math.max(1,Math.round((front-back)/1.672));
  for(let i=0;i<=intervals;i++){
    const t=Math.round(i/intervals*f.n)/f.n;
    const y=high+(low-high)*t,z=back+(front-back)*t;
    tube([y-.941,z],[y-.003,z],round?.029:.022);
    if(round)m.cyl(x,y-.889,z,.067,.081,shade(alloy,.824),7,.047,ENAMEL)
  }
}
