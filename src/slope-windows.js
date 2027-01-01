// At the hospital, West High and the school on the west slope, a wall can
// climb through two storeys. Keep the window grid fixed across LODs. Only
// replace bays buried by the bank, including the lower, walk-out storeys.
export function slopeSurvey(id){
  return id===870590639||id===-2649615||id===107465448
}

// Include the recessed pane, the projecting sill and the paved apron.
// Spacing is small relative to the survey's two metre triangular cells.
function bankTop(level,left,right){
  const steps=Math.ceil((right-left)/.3);
  let peak=-Infinity;
  for(let i=0;i<=steps;i++){
    const u=left+(right-left)*i/steps;
    peak=Math.max(peak,level(u,-.22),level(u,0),level(u,.24))
  }
  return peak+.18
}

export function buriedSill(level,cx,half,sill){
  return level&&bankTop(level,cx-half-.08,cx+half+.08)>sill
}

export function slopeWindowBand(m,w,A,B,base,top,tint,material,count,levels,rows=0,entry=null,reveals=null,foot=base){
  const [x,z]=A,dx=B[0]-x,dz=B[1]-z,len=Math.hypot(dx,dz);
  const cos=dx/len,sin=dz/len,width=len/count,height=(top-base)/levels;
  // The same atlas edges used for the inset panes in building-reveals.
  const style=material%4,tile=(material-100-style)/4;
  const margin=[127,95,17][style]/512*width-.08,low=[110,103,98][style]/512;
  const level=(u,d)=>w.altitude(x+u*cos-d*sin,z+u*sin+d*cos);
  // In the far hospital mesh the footing can share a panel with either
  // a buried bay or a flat wall. Keep the first sill above every sample.
  if(foot<base){
    const peak=bankTop(level,0,len);
    let bottom=base;
    for(let i=0;i<=Math.ceil(len);i++)bottom=Math.min(bottom,level(Math.min(i,len),0)-.24);
    if(peak<bottom+low*(top-bottom)/levels){
      m.quad([x,bottom,z],[B[0],bottom,B[1]],[B[0],top,B[1]],[x,top,z],tint,material,count,levels);
      return
    }
  }
  const skip=[];
  for(let i=0;i<count;i++){
    const peak=bankTop(level,i*width+margin,(i+1)*width-margin);
    skip.push(Math.min(levels,Math.max(0,Math.ceil((peak-base)/height-low))))
  }
  // Group adjacent bays to avoid adding one quad per pane at a distance.
  for(let i=0,j;i<count;i=j){
    const n=skip[i];
    for(j=i+1;j<count&&skip[j]===n;j++);
    const a=i*width,b=j*width,u=x+a*cos,v=z+a*sin,X=x+b*cos,Z=z+b*sin,y=base+n*height;
    if(y>foot)m.quad([u,foot,v],[X,foot,Z],[X,y,Z],[u,y,v],tint,tile,(b-a)/3.4,(y-foot)/3.4);
    if(n===levels)continue;
    if(n<rows){
      let door=entry;
      if(door&&typeof door!=='object')door=n?null:{t:len/2,y:0,pad:Math.min(1.88,.265*len)};
      if(door)door={...door,t:door.t-a,y:door.y-(y-base)};
      reveals(m,u,v,Math.atan2(dz,dx),b-a,y,top,tint,tile,style,j-i,levels-n,rows-n,door)
    }else m.quad([u,y,v],[X,y,Z],[X,top,Z],[u,top,v],tint,material,j-i,levels-n,i,n)
  }
}
