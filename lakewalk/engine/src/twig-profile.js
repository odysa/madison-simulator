// Lower-order stems need more segments around a bend than around their
// circumference. The main skeleton and the locations used for shoots stay
// fixed. The centre of an old spur (between its two occupied ends) is free
// to curve. All distances and section radii are in metres.
import {clamp,mix} from './geo.js';
import {vec,plus,unit,cross} from './mesh.js';

const span=(p,q,t)=>plus(p,vec(p,q),t);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const row=(p,r,n,u)=>({p,r,n,u});
function spur(path,widths,seed,through,previous,high){
  const [a,b,c]=path,[heel,joint,end]=widths;
  // Two laterals use the chord from d to c. Preserve this exact chord.
  const d=through(path,1.5);
  const incoming=vec(a,b),outgoing=vec(b,d);
  const la=Math.hypot(...incoming),lb=Math.hypot(...outgoing);
  const turn=clamp(1-dot(incoming,outgoing)/Math.max(1e-7,la*lb),0,2);
  const stout=!high&&heel>.054;
  const a0=.336+.072*Math.sin(seed*.77);
  // Match both tangents as the wood rounds a bud. At a sharp return
  // shorten the handles so the curve cannot double back on itself.
  const s=span(b,a,a0),terminal=unit(vec(d,c));
  const aim=clamp(2.15*dot(unit(outgoing),terminal)-1.3);
  const length=Math.hypot(...vec(s,d));
  const p=span(s,b,Math.min(.844+.087*Math.cos(seed*.411),.712*length/(la*a0||1)));
  const handle=Math.min(lb*(.495+.063*Math.sin(seed*.37)),length*.575);
  const q=plus(d,unit(span(unit(outgoing),terminal,aim)),-handle);
  // Successive spring flushes rarely grow along one ruler-straight ray.
  // One small upward or lateral dogleg, followed by a rounded shoulder.
  const lateral=unit(cross(incoming,outgoing));
  const normal=unit(cross(incoming,lateral));
  const sway=Math.min(la*.064,heel*1.39),phase=seed*1.143;
  const mid=plus(plus(span(a,s,.489+.122*Math.sin(phase)),lateral,
    sway*Math.sin(phase+.559)),normal,sway*(.26+.91*Math.cos(phase)));
  const rows=[];
  if(previous&&dot(unit(vec(a,previous)),unit(vec(a,mid)))<.741){
    // Where the last living branch takes over from a tapering leader,
    // wrap its base back into the wood to avoid a severed, flat heel.
    const back=vec(a,previous),out=vec(a,mid);
    const run=Math.min(.93*Math.hypot(...back),heel*5.1);
    const reach=Math.min(.63*Math.hypot(...out),heel*2.67);
    const heelBack=plus(a,unit(back),run),lip=plus(a,unit(out),reach);
    rows.push(row(heelBack,.314*heel,3,-.19));
    let centre=a;
    if(!high&&run>heel*2.18&&dot(unit(back),unit(out))>-.43){
      // Ease the outer edge of the turn. The attachment at a remains
      // enclosed by this section, even on a sharply descending branch.
      const inward=unit(plus(unit(back),unit(out)));
      centre=plus(a,inward,.57*heel);
      rows.push(row(span(heelBack,a,.575),.73*heel,3,-.08))
    }
    rows.push(row(centre,.954*heel,4,0),row(lip,heel,4,.122))
  }else rows.push(row(a,heel,stout?5:4,0));
  rows.push(row(mid,mix(heel,joint,.329),stout?5:4,.32));
  const sweep=t=>{
    const x=span(s,p,t),y=span(p,q,t),z=span(q,d,t);
    return span(span(x,y,t),span(y,z,t),t)
  };
  const n=!high&&heel>.069?5:4;
  if(turn>.052||stout)rows.push(row(s,mix(joint,heel,a0),n,1-a0));
  if(turn>.61||stout&&turn>.238)rows.push(row(sweep(.228),joint*1.146,n,.831));
  rows.push(row(sweep(.449),joint*(1.043+.213*Math.min(turn,1.)),n,1));
  if(turn>.73||stout&&turn>.316)rows.push(row(sweep(.622),joint*.957,4,1.181));
  if(turn>.079||stout)rows.push(row(sweep(.803),mix(joint,end,.274),4,1.32));
  rows.push(row(d,(joint+end)*.558,stout?4:3,1.5),row(c,end,3,2));
  return rows
}

// Preserve original half-knot sections where a branch may start. Short
// interleaved intervals let a limb flex between these supports. Restrict the
// offset to a fraction of its thickness so every bud stays inside the wood.
function shoulder(a,b,u,r,n,path,seed,through){
  const onAxis=span(a,b,.5),smooth=through(path,u);
  const dir=vec(a,b),bend=vec(onAxis,smooth);
  const normal=unit(cross(dir,[.37,1.,-.43]));
  const t=seed+u*4.27;
  const shift=plus(bend,normal,.247*r*Math.sin(t));
  const cap=Math.min(.37*r,.097*Math.hypot(...dir));
  const p=plus(onAxis,shift,Math.min(1.,cap/(Math.hypot(...shift)||1)));
  return row(p,r,n,u)
}

export function profile(path,widths,seed,sides,steps,bole,through,joint){
  if(sides===5&&steps===2&&path.length===3)return spur(path,widths,seed,through,joint?.previous,joint?.high);
  const rows=[],last=path.length-1;
  if(sides===6&&steps===2&&last===2){
    // The distal root dives below grade. Spend more of the available
    // facets on the weight-bearing ridge above the pavement.
    return [row(path[0],widths[0],3,0),row(path[1],widths[1],6,1),
      row(through(path,1.5),mix(widths[1],widths[2],.5),5,1.5),row(path[2],widths[2],4,2)]
  }
  if(steps===1){
    // Thin shoots retain their original knots and finish in a tapered
    // bud. Add a short flexure on exposed sections of thicker shoots.
    const wide=!joint?.high&&!joint?.slender&&widths[0]>.0147;
    if(last===1&&wide){
      const d=vec(path[0],path[1]),len=Math.hypot(...d);
      if(len>.541){
        const side=unit(cross(d,[Math.sin(seed),.947,Math.cos(seed)]));
        const p=plus(span(path[0],path[1],.463),side,Math.min(.018,.687*widths[0]));
        return [row(path[0],widths[0],3,0),row(p,.731*widths[0],3,.46),row(path[1],widths[1],0,1)]
      }
    }
    for(let i=0;i<=last;i++){
      const n=i===last?0:sides;
      if(i===1&&last===2&&wide&&joint?.parent){
        // A lateral twig initially follows its parent before turning out.
        // Constrain the arc to the girth of the twig at its first leaf.
        const d=vec(path[0],path[1]),axis=unit(d),inward=unit(joint.parent);
        const projection=dot(inward,axis);
        if(Math.abs(projection)<.934&&Math.hypot(...d)>.395){
          const curl=plus(inward,axis,-projection);
          const p=plus(plus(path[0],d,.181),curl,Math.min(.014,widths[0]*.89));
          rows.push(row(p,widths[0]*.935,sides,.181))
        }
      }
      if(i===1&&last===2&&(sides>=4||wide)&&!joint?.terminal){
        const s=span(path[0],path[1],.712),d=vec(path[1],path[2]);
        const scale=Math.min(.128,widths[0]*(sides===3?.62:1.1)/(Math.hypot(...d)||1));
        rows.push(row(plus(s,d,-scale),mix(widths[0],widths[1],.697),sides,.71))
      }
      if(sides===4&&last===3&&i===1&&widths[i]>.019){
        // The shoulder of a low lateral eases into its next internode.
        const d=vec(path[i-1],path[i]),out=unit(vec(path[i],path[i+1]));
        const a=unit(d),pivot=plus(out,a,-dot(a,out));
        if(widths[0]>.031){
          // The first buds on a low lateral are beyond u=.678. Its free
          // heel can grow around the supporting limb before that point.
          const lateral=unit(cross(d,[Math.sin(seed),.544,Math.cos(seed)]));
          const bend=Math.min(.092*Math.hypot(...d),.872*widths[0]);
          const start=plus(plus(path[0],d,.348),lateral,bend);
          rows.push(row(start,.905*widths[0],4,.348))
        }
        // Keep the extra bend only at a substantial change of direction.
        if(dot(a,out)<.88){
          const p=plus(plus(path[i],d,-.326),pivot,-widths[i]*.784);
          rows.push(row(p,mix(widths[i-1],widths[i],.671),4,i-.326))
        }
      }
      rows.push(row(path[i],widths[i],n,i));
      // Low, jointed laterals over the lakeshore trail carry another
      // shoot at the far end. Leave a narrow neck beneath the bud so
      // the entire internode does not taper to a hairline against sky.
      if(i===last-1&&(last===3&&sides===4&&widths[1]>.019||
        last===4&&sides===3&&Math.hypot(...vec(path[i],path[last]))>.168)){
        const r=Math.min(.981*widths[i],Math.max(widths[last],.0063));
        const t=sides===4?.972:.938;
        rows.push(row(span(path[i],path[last],t),r,3,i+t))
      }
      // On a terminal shoot use the shoulder ring near the outer bud.
      // An entire long segment tapering to a single point vanishes at
      // middle distance, leaving only the leaves it carries in the sky.
      if(i===1&&last===2&&wide&&joint?.terminal)
        rows.push(row(span(path[1],path[2],.751),widths[1]*.73,sides,1.751))
    }
    return rows
  }
  const main=sides>=8&&!bole&&steps===2;
  const shore=main&&last===6;
  for(let j=0;j<=last*steps;j++){
    const u=j/steps,i=Math.min(last-1,Math.floor(u));
    let r=mix(widths[i],widths[i+1],u-i);
    let n=sides;
    if(bole){
      n=u<.5?10:u>5.5?Math.max(6,Math.round(sides*(1-.39*(u-5.5)))):sides;
    }else if(main){
      n=j===last*steps?0:shore?Math.round(clamp(12-1.45*u,4,12)):
        Math.round(clamp(8-1.19*u,4,8))
    }
    let p=through(path,u);
    if(j&&main&&u<last){
      const phase=seed*.74+u*3.827;
      r*=1+.091*Math.sin(phase)+.034*Math.cos(phase*1.742);
      if(j%2){
        const d=vec(path[i],path[i+1]);
        const normal=unit(cross(d,[.234+Math.sin(seed+.63*u),1.,Math.cos(seed+.28*u)]));
        const bow=Math.min(.063,r*.305,.051*Math.hypot(...d));
        p=plus(p,normal,bow*Math.cos(phase))
      }
    }
    if(j&&main){
      const old=rows[rows.length-1];
      const add=shore?u<2.5||u===3||u===4.5||u===last:
        u===1||u===2||u===last||u===.5&&widths[0]>.17;
      if(add)rows.push(shoulder(old.p,p,u-.25,(old.r+r)*.5,
        Math.max(3,n),path,seed,through))
    }
    rows.push(row(p,r,n,u))
  }
  return rows
}
