// Landward joints of the permanent Tong marina pier polygons, in campus
// metres. The 2 m height survey blends the submerged bank into the path.
const rim=[[-114.4,-32.3],[-98.4,-28.6],[-78.9,-23.4],[-70.2,-21.7],
  [-55.3,-18.2],[-27.9,-12.2]];
export function marinaEdge(x){
  let i=1;
  while(i<rim.length-1&&x>rim[i][0])i++;
  const [u,v]=rim[i-1],[a,b]=rim[i];
  return v+(x-u)*(b-v)/(a-u)
}
export const nearMarinaRim=(x,z)=>x> -116&&x< -27&&Math.abs(z-marinaEdge(x))<2.4;
const unit=t=>Math.min(1,Math.max(0,t));
const mix=(a,b,t)=>a+(b-a)*unit(t);
const width=3.2;
export function marinaGrade(x,z,y){
  const d=z-marinaEdge(x);
  if(d< -1.2)return y;
  // Slip the pavement just under the boards. Meet the Union landing at
  // the east end and feather back to the original path in the west.
  const level=.86+.052*unit((x+27.9)/1.9)*unit(d);
  const lane=mix(level,y,(d-width)/4);
  // Keep the picnic tables on a single pad. Carry the grade up to the
  // walk behind them over eight metres instead of through the benches.
  const pad=unit((x+76)/8)*unit((-52-x)/8)*unit((-2-z)/8);
  const bank=mix(lane,.86,pad);
  return mix(y,bank,unit((d+1.2)/1.04)*unit((x+120)/4)*unit((-24-x)/2))
}

// Fit cross-sections into the interior of the existing terrain tile.
// Preserve all four boundary polylines including the Union landing fan.
// The same vertices are shared on either side of each column.
export function fitMarina(w,step,points,indices,put){
  const columns=new Map(),lo=-120,hi=-24,north=-40,south=-8;
  for(let x=lo;x<=hi;x+=step)columns.set(x,[]);
  for(let i=0;i<points.length;i+=3){
    const x=points[i],z=points[i+2];
    if(columns.has(x)&&z>=north&&z<=south)columns.get(x).push(i/3)
  }
  const inside=i=>points[3*i]>=lo&&points[3*i]<=hi&&points[3*i+2]>=north&&points[3*i+2]<=south;
  let n=0;
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(inside(a)&&inside(b)&&inside(c))continue;
    indices[n++]=a;indices[n++]=b;indices[n++]=c
  }
  indices.length=n;
  const z=i=>points[3*i+2],distance=i=>z(i)-marinaEdge(points[3*i]);
  // Compare stations relative to the rim, not absolute z. Otherwise
  // uphill triangles can extend across the path on diagonal stretches.
  const face=(a,b,c)=>{
    if(Math.max(points[3*a+1],points[3*b+1],points[3*c+1])>0)indices.push(a,b,c)
  };
  let last;
  for(const [x,col] of columns){
    if(x!==lo&&x!==hi){
      const edge=marinaEdge(x);
      const recycle=[];
      for(let i=col.length-1;i>=0;i--){
        const v=z(col[i])-edge;
        if(v> -1.6&&v<width+2.1&&z(col[i])!==south)recycle.push(...col.splice(i,1))
      }
      const stations=[-1.2,-.15,width,width+1.75];
      // Resolve the first half metre of the picnic slope beside the bike lane.
      if(step===2&&x>=-116&&x<=-28)stations.push(width+.45);
      // The 4 m grid misses the back of the pad at z=-10.
      if(step===4&&x>=-68&&x<=-60)stations.push(-10-edge);
      for(const d of stations){
        const row=edge+d;
        if(row>=south-.05)continue;
        const i=recycle.pop()??points.length/3;
        put(i,x,w.altitude(x,row),row,d===-.15||d===width);col.push(i)
      }
    }
    col.sort((a,b)=>z(a)-z(b));
    if(last){
      let i=0,j=0;
      while(i+1<last.length||j+1<col.length){
        if(j+1===col.length||(i+1<last.length&&distance(last[i+1])<distance(col[j+1]))){
          face(last[i],last[i+1],col[j]);i++
        }else{
          face(last[i],col[j+1],col[j]);j++
        }
      }
    }
    last=col
  }
}
